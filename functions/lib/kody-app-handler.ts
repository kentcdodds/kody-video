import { handleRestoreCodesRequest, handleVerifyPurchaseRequest } from '../../src/lib/purchase-http'
import type { PurchaseEnv } from '../../src/lib/purchase-session'
import { handleSyncRequest, type SyncKv } from '../../src/lib/sync-rooms'
import { onRequestGet as diagnose } from '../api/diag'
import { onRequestGet as recover } from '../api/recover'
import { agentMarkdownResponse, pageIdForPath } from './agent-markdown'

interface KodyAppDependencies {
  context(): { assetBasePath?: string; appBasePath?: string | null } | null
  storage(): SyncKv
  openStripeFetch: NonNullable<PurchaseEnv['openStripeFetch']>
  fetchAsset(url: URL, init: RequestInit): Promise<Response>
}

const SHELL_CACHE = 'public, max-age=86400, stale-while-revalidate=604800'
const WORKER_CACHE = 'public, max-age=0, must-revalidate'
const HOME_LINKS =
  '</sitemap.xml>; rel="describedby"; type="application/xml", </about>; rel="about", </auth.md>; rel="describedby"; type="text/markdown"'
const SPA_ROUTES = /^(?:\/(?:about|privacy|terms)|\/(?:unlocked|receive)(?:\/.*)?|\/project\/.*)$/
const WORKBOX_PATH = /^\/workbox-[^/]+\.js$/
const STATIC_SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
}

function methodNotAllowed(allow: string) {
  return new Response(null, { status: 405, headers: { allow, 'cache-control': 'no-store' } })
}

export function createKodyApp(deps: KodyAppDependencies) {
  async function serveStatic(request: Request, url: URL, serveAsset = true): Promise<Response> {
    const context = deps.context()
    const assetBasePath = context?.assetBasePath
    if (!assetBasePath) {
      return new Response('App assets are not configured.', {
        status: 503,
        headers: { 'cache-control': 'no-store' },
      })
    }

    const path = url.pathname
    const canonicalPath = path === '/index.html' ? '/'
      : path === '/app.html' || path === '/app/' ? '/app'
      : path === '/404.html' || path === '/404/' ? '/404'
      : null
    if (serveAsset && canonicalPath !== null) {
      return new Response(null, {
        status: 308,
        headers: {
          ...STATIC_SECURITY_HEADERS,
          ...(canonicalPath !== '/404' ? { 'cache-control': SHELL_CACHE } : {}),
          location: `${context?.appBasePath ?? ''}${canonicalPath}${url.search}`,
        },
      })
    }

    const asset = path === '/' || SPA_ROUTES.test(path)
      ? '/index.html'
      : path === '/app' ? '/app.html' : path === '/404' ? '/404.html' : path
    const headers = new Headers()
    for (const name of ['if-none-match', 'if-modified-since', 'range', 'if-range']) {
      const value = request.headers.get(name)
      if (value !== null) headers.set(name, value)
    }
    const method = request.method === 'HEAD' ? 'HEAD' : 'GET'
    function assetUrl(assetPath: string) {
      const target = new URL(url)
      target.pathname = assetBasePath + assetPath
      target.search = ''
      return target
    }

    const response = !serveAsset || path === '/_headers' || path === '/_redirects'
      ? new Response(null, { status: 404 })
      : await deps.fetchAsset(assetUrl(asset), { method, headers })
    const body = method === 'HEAD' ? null : response.body
    if (response.status === 404) {
      const notFound = await deps.fetchAsset(assetUrl('/404.html'), { method })
      return new Response(method === 'HEAD' ? null : notFound.body, {
        status: 404,
        headers: {
          ...STATIC_SECURITY_HEADERS,
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
        },
      })
    }

    const responseHeaders = new Headers(response.headers)
    for (const [name, value] of Object.entries(STATIC_SECURITY_HEADERS)) {
      if (!responseHeaders.has(name)) responseHeaders.set(name, value)
    }
    if (response.ok || response.status === 304) {
      if (path === '/' || path === '/app') {
        responseHeaders.set('cache-control', SHELL_CACHE)
      } else if (asset.endsWith('.html')) {
        responseHeaders.set('cache-control', WORKER_CACHE)
      }
      if (path === '/') responseHeaders.set('link', HOME_LINKS)
      if (path === '/sw.js' || WORKBOX_PATH.test(path)) {
        responseHeaders.set('cache-control', WORKER_CACHE)
        if (path === '/sw.js') {
          responseHeaders.set('service-worker-allowed', `${context?.appBasePath ?? ''}/`)
        }
      }
      if (path === '/version.json') responseHeaders.set('cache-control', 'no-store')
      if (path === '/manifest.webmanifest') {
        responseHeaders.set('content-type', 'application/manifest+json; charset=utf-8')
      }
      if (pageIdForPath(path)) responseHeaders.append('vary', 'Accept')
    }
    return new Response(body, { status: response.status, headers: responseHeaders })
  }

  return {
    async fetch(request: Request): Promise<Response> {
      const markdown = agentMarkdownResponse(request)
      if (markdown) return markdown

      const url = new URL(request.url)
      const path = url.pathname.replace(/\/+$/, '')
      switch (path) {
        case '/api/verify-purchase':
          if (request.method !== 'GET') return serveStatic(request, url, false)
          return handleVerifyPurchaseRequest(request, {
            SYNC_ROOMS: deps.storage(),
            openStripeFetch: deps.openStripeFetch,
          })
        case '/api/restore-codes':
          if (request.method !== 'POST') return serveStatic(request, url, false)
          return handleRestoreCodesRequest(request, {
            SYNC_ROOMS: deps.storage(),
            openStripeFetch: deps.openStripeFetch,
          })
        case '/api/diag':
        case '/api/recover':
          if (request.method !== 'GET') return serveStatic(request, url, false)
          return path === '/api/diag' ? diagnose() : recover()
      }
      if (path === '/api/sync' || path.startsWith('/api/sync/')) {
        return handleSyncRequest(request, { SYNC_ROOMS: deps.storage() })
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return methodNotAllowed('GET, HEAD')
      }
      return serveStatic(request, url)
    },
  }
}
