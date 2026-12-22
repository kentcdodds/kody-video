import { browserModules, stylesheets, type AppContext } from './document'

export function serviceWorker({ appBasePath, assetBasePath, clientModuleUrl }: AppContext) {
  const shell = [
    appBasePath + '/',
    clientModuleUrl,
    ...stylesheets.map((path) => `${assetBasePath}/${path}`),
    ...Object.values(browserModules).map((path) => `${assetBasePath}/${path}`),
    `${assetBasePath}/art/kody-holding-camera-192.webp`,
    `${assetBasePath}/pwa-192.png`,
  ]
  return `
const home = ${JSON.stringify(appBasePath + '/')};
const assets = ${JSON.stringify(assetBasePath + '/')};
const cacheName = 'kody-video-shell:' + self.registration.scope;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(${JSON.stringify(shell)});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await caches.delete('workbox-precache-v2-' + self.registration.scope);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const navigation = request.mode === 'navigate' &&
    !url.pathname.startsWith(home + 'api/') && !url.pathname.startsWith(assets);
  if (!navigation && !url.pathname.startsWith(assets)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const key = navigation ? home : request;
    try {
      const response = await fetch(request);
      if (response.ok && (!navigation || url.pathname === home) &&
          !url.pathname.endsWith('/__version.json')) {
        try { await cache.put(key, response.clone()); } catch {}
      }
      return response;
    } catch {
      return await cache.match(key) ?? Response.error();
    }
  })());
});
`
}
