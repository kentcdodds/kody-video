import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PRODUCTION_PAYMENT_LINK_ID } from '../../src/lib/purchase-session'
import { createKodyApp } from './kody-app-handler'
import { createKodyStorage, type KodySql } from './kody-storage'

const assets: Record<string, string> = {
  '/index.html': '<html>App shell</html>',
  '/app.html': '<html>App shell</html>',
  '/404.html': '<html>Not found</html>',
  '/sw.js': 'self.skipWaiting()',
  '/workbox-test.js': '/* Workbox */',
  '/version.json': '{"commit":"test"}',
  '/assets/index-test.js': '/* app */',
}

const databases: DatabaseSync[] = []

function setup(options: { stripe?: 'missing' | 'failing' } = {}) {
  const db = new DatabaseSync(':memory:')
  databases.push(db)
  const sql: KodySql = {
    async sql(query, params = []) {
      return { rows: db.prepare(query).all(...params) }
    },
    async sqlBatch(statements) {
      db.exec('BEGIN')
      try {
        const results = []
        for (const { query, params } of statements) results.push(await sql.sql(query, params))
        db.exec('COMMIT')
        return results
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  }
  const stripeFetch = vi.fn(async () => {
    if (options.stripe === 'failing') throw new Error('stripe unreachable')
    return Response.json({
      status: 'complete',
      payment_status: 'paid',
      payment_link: PRODUCTION_PAYMENT_LINK_ID,
    })
  })
  const fetchAsset = vi.fn(async (url: URL, init: RequestInit) => {
    const asset = assets[url.pathname.slice('/_assets'.length)]
    const body = init.method === 'HEAD' ? null : asset
    return asset === undefined
      ? new Response(null, { status: 404 })
      : new Response(body, {
          headers: { 'cache-control': 'private, max-age=300', 'x-content-type-options': 'nosniff' },
        })
  })
  const app = createKodyApp({
    context: () => ({ assetBasePath: '/_assets', appBasePath: '' }),
    storage: () => createKodyStorage(() => sql),
    openStripeFetch: async () => options.stripe === 'missing' ? null : stripeFetch,
    fetchAsset,
  })
  return {
    db,
    sql,
    fetchAsset,
    stripeFetch,
    request(path: string, init?: RequestInit) {
      return app.fetch(new Request(`https://kody.video${path}`, init))
    },
  }
}

afterEach(() => {
  for (const db of databases.splice(0)) db.close()
  vi.useRealTimers()
})

describe('Kody package storage', () => {
  it('shares rows across adapters, overwrites values, and expires and removes them', async () => {
    const { db, sql } = setup()
    let now = 1000
    const first = createKodyStorage(() => sql, () => now)
    const second = createKodyStorage(() => sql, () => now)
    expect(await first.get('absent', 'text')).toBeNull()
    await first.put('key', 'before', { expirationTtl: 60 })
    await first.put('key', 'after', { expirationTtl: 10 })
    now = 10_999
    expect(await second.get('key', 'text')).toBe('after')
    now += 1
    expect(await second.get('key', 'text')).toBeNull()
    await second.put('another', 'value')
    expect(db.prepare('SELECT key, expires_at FROM video_kv').all()).toEqual([
      { key: 'another', expires_at: now + 600_000 },
    ])
    await first.delete('another')
    expect(await second.get('another', 'text')).toBeNull()
  })
})

describe('Kody package app', () => {
  it('creates, reads, and updates a sync room without extending its lifetime', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(0)
    const { request } = setup()
    const created = await request('/api/sync/rooms', { method: 'POST' })
    expect(created.status).toBe(201)
    expect(created.headers.get('cache-control')).toBe('no-store')
    const { code } = await created.json()
    const url = `/api/sync/rooms/${code}`
    expect(await (await request(url)).json()).toMatchObject({ status: 'waiting' })
    vi.setSystemTime(595_000)
    const updated = await request(url, { method: 'PUT', body: '{"offer":"offer"}' })
    expect(await updated.json()).toMatchObject({ status: 'offered', offer: 'offer' })
    vi.setSystemTime(600_000)
    expect((await request(url)).status).toBe(404)
    expect((await request('/api/sync/rooms/IIIIII')).status).toBe(400)
    expect((await request('/api/sync/rooms')).status).toBe(405)
  })

  it('preserves the 30-request limit, per IP, for a 10-minute idle window', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(0)
    const { request } = setup()
    const createRoom = (ip: string) => request('/api/sync/rooms', {
      method: 'POST',
      headers: { 'CF-Connecting-IP': ip },
    })
    for (let i = 0; i < 29; i += 1) {
      expect((await createRoom('192.0.2.10')).status).toBe(201)
    }
    vi.setSystemTime(2000)
    expect((await createRoom('192.0.2.10')).status).toBe(201)
    vi.setSystemTime(601_999)
    expect((await createRoom('192.0.2.10')).status).toBe(429)
    expect((await createRoom('192.0.2.20')).status).toBe(201)
    vi.setSystemTime(602_000)
    expect((await createRoom('192.0.2.10')).status).toBe(201)
  })

  it('verifies purchases and mints a restorable code with a 30-minute lifetime', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(0)
    const { request, stripeFetch } = setup()
    const sessionId = 'cs_test_paid'
    const verified = await request(`/api/verify-purchase?session_id=${sessionId}`)
    expect(await verified.json()).toEqual({ unlocked: true, sessionId })
    expect(stripeFetch).toHaveBeenLastCalledWith(
      `https://api.stripe.com/v1/checkout/sessions/${sessionId}`,
    )
    const created = await request('/api/restore-codes', {
      method: 'POST',
      body: JSON.stringify({ session_id: sessionId }),
    })
    expect(created.status).toBe(201)
    const { code } = await created.json()
    const url = `/api/verify-purchase?code=${code}`
    vi.setSystemTime(1_799_999)
    expect(await (await request(url)).json()).toEqual({ unlocked: true, sessionId })
    vi.setSystemTime(1_800_000)
    expect((await request(url)).status).toBe(404)
  })

  it('returns purchase validation, missing credential and network errors', async () => {
    const missing = setup({ stripe: 'missing' })
    expect((await missing.request('/api/verify-purchase')).status).toBe(400)
    expect((await missing.request('/api/restore-codes', { method: 'POST' })).status).toBe(400)
    expect((await missing.request('/api/restore-codes')).status).toBe(404)
    expect((await missing.request('/api/verify-purchase', { method: 'HEAD' })).status).toBe(404)
    expect((await missing.request('/api/verify-purchase?session_id=cs_test')).status).toBe(503)
    const failing = setup({ stripe: 'failing' })
    expect((await failing.request('/api/verify-purchase?session_id=cs_test')).status).toBe(502)
  })

  it('serves diagnostic and recovery documents without caching', async () => {
    const { request, fetchAsset } = setup()
    for (const path of ['/api/diag', '/api/recover']) {
      const response = await request(path)
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(response.headers.get('content-type')).toContain('text/html')
      expect(await response.text()).toContain('</html>')
    }
    expect(fetchAsset).not.toHaveBeenCalled()
    expect((await request('/api/diag', { method: 'HEAD' })).status).toBe(404)
  })

  it('preserves service worker scope, revalidation, and version no-store headers', async () => {
    const { request } = setup()
    const worker = await request('/sw.js', { method: 'HEAD' })
    expect(worker.headers.get('service-worker-allowed')).toBe('/')
    expect(worker.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate')
    expect(worker.headers.get('x-content-type-options')).toBe('nosniff')
    expect(worker.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
    expect(await worker.text()).toBe('')
    expect((await request('/workbox-test.js')).headers.get('cache-control')).toBe(
      'public, max-age=0, must-revalidate',
    )
    expect((await request('/version.json')).headers.get('cache-control')).toBe('no-store')
  })

  it('serves known SPA routes and real assets, but never uses the shell for missing paths', async () => {
    const { request, fetchAsset } = setup()
    const home = await request('/')
    expect(home.headers.get('link')).toContain('</sitemap.xml>')
    expect(home.headers.get('cache-control')).toBe('public, max-age=86400, stale-while-revalidate=604800')
    for (const path of ['/about', '/project/new', '/receive/ABC234', '/unlocked?session_id=cs_test']) {
      const response = await request(path)
      expect(response.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate')
      expect(await response.text()).toBe(assets['/index.html'])
    }
    expect(fetchAsset.mock.calls.at(-1)?.[0].href).toBe(
      'https://kody.video/_assets/index.html',
    )
    const index = await request('/index.html')
    expect(index.status).toBe(308)
    expect(index.headers.get('location')).toBe('/')
    expect((await request('/404.html')).headers.get('location')).toBe('/404')
    expect((await request('/404')).status).toBe(200)
    expect(await (await request('/assets/index-test.js')).text()).toBe(assets['/assets/index-test.js'])
    for (const path of ['/about/', '/assets/index-missing.js', '/unknown']) {
      const missing = await request(path)
      expect(missing.status).toBe(404)
      expect(await missing.text()).toBe(assets['/404.html'])
    }
  })

  it('negotiates Markdown before fetching assets and varies HTML responses by Accept', async () => {
    const { request, fetchAsset } = setup()
    const headers = { accept: 'text/markdown, text/html;q=0.8' }
    const markdown = await request('/about', { headers })
    expect(markdown.headers.get('content-type')).toContain('text/markdown')
    expect(markdown.headers.get('vary')).toBe('Accept')
    expect(await markdown.text()).toContain('https://kody.video/about')
    expect(await (await request('/about', { method: 'HEAD', headers })).text()).toBe('')
    expect(fetchAsset).not.toHaveBeenCalled()
    const html = await request('/about', { headers: { accept: 'text/html, text/markdown;q=0.1' } })
    expect(html.headers.get('vary')).toBe('Accept')
    expect(await html.text()).toBe(assets['/index.html'])
  })
})
