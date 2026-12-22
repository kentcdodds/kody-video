import { handleRestoreCodesRequest, handleVerifyPurchaseRequest, type PurchaseHttpEnv } from '../lib/purchase-http'
import { handleSyncRequest, type SyncKv } from '../lib/sync-rooms'
import { agentMarkdownResponse } from './agent-markdown'
import { documentHtml, type AppContext } from './document'
import { serviceWorker } from './service-worker'

type AppDependencies = {
  context: () => AppContext | null
  storage: SyncKv
  openStripeFetch?: PurchaseHttpEnv['openStripeFetch']
}

const pages = /^\/(?:about|privacy|terms|project\/[^/]+|(?:unlocked|receive)(?:\/[^/]+)?)?\/?$/
const publicFiles = new Set(['/favicon.png', '/apple-touch-icon.png', '/og-image.png', '/robots.txt', '/sitemap.xml', '/llms.txt'])

export function createApp({ context, storage, openStripeFetch }: AppDependencies) {
  return {
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url)
      const { pathname } = url
      const env = { SYNC_ROOMS: storage, openStripeFetch }
      if (pathname === '/api/verify-purchase') return handleVerifyPurchaseRequest(request, env)
      if (pathname === '/api/restore-codes') return handleRestoreCodesRequest(request, env)
      if (pathname.startsWith('/api/sync/')) return handleSyncRequest(request, env)

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } })
      }
      const head = request.method === 'HEAD'
      const markdown = agentMarkdownResponse(request)
      if (markdown) return head ? new Response(null, markdown) : markdown

      const app = context()
      if (!app?.clientModuleUrl) {
        return new Response('Kody Video client bundle unavailable.', { status: 503 })
      }
      const client = new URL(app.clientModuleUrl, url)
      const pageContext = { ...app, clientModuleUrl: client.pathname + client.search }
      if (publicFiles.has(pathname)) {
        // Keep the existing public metadata URLs working on kody.video.
        return new Response(null, { status: 302, headers: { location: app.assetBasePath + pathname } })
      }
      if (pathname === '/manifest.webmanifest') {
        return new Response(null, {
          status: 302,
          headers: { location: app.assetBasePath + '/manifest.webmanifest' },
        })
      }
      if (pathname === '/sw.js') {
        return new Response(head ? null : serviceWorker(pageContext), {
          headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' },
        })
      }
      if (!pages.test(pathname)) return new Response('Not Found', { status: 404 })

      return new Response(head ? null : documentHtml(pageContext, pathname), {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-cache',
          vary: 'Accept',
        },
      })
    },
  }
}
