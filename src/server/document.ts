export interface AppContext {
  appBasePath: string
  assetBasePath: string
  clientModuleUrl: string | null
}

export const stylesheets = ['boot', 'global', 'fonts', 'home', 'record', 'editor'].map(
  (name) => `styles/${name}.css`,
)

export const browserModules = {
  mediabunny: 'vendor/mediabunny-1.52.1.min.mjs',
  '@mediabunny/aac-encoder': 'vendor/mediabunny-aac-encoder-1.52.1.min.mjs',
}

export function documentHtml(
  { appBasePath, assetBasePath, clientModuleUrl }: AppContext,
  pathname: string,
): string {
  const imports = Object.fromEntries(
    Object.entries(browserModules).map(([name, path]) => [name, `${assetBasePath}/${path}`]),
  )
  return `<!doctype html>
<html lang="en" data-app-base="${appBasePath}" data-assets="${assetBasePath}" data-shell="${pathname.startsWith('/project/') ? 'narrow' : 'adaptive'}">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/png" href="${assetBasePath}/favicon.png" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0, viewport-fit=cover, interactive-widget=resizes-content"
    />
    <!-- Default first: older iOS ignores media on theme-color and otherwise
         falls back to white chrome behind a hung splash. -->
    <meta name="theme-color" content="#2F3E46" />
    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#2F3E46" />
    <meta name="theme-color" media="(prefers-color-scheme: light)" content="#EEF5F1" />
    <!-- iOS home-screen apps only draw under the status bar when asked:
         black-translucent makes the web view truly full screen (the page
         background paints behind the clock instead of an opaque system
         strip). Content clearance comes from the --safe-top padding that
         every top-anchored element already uses. Status bar text follows
         the system light/dark mode, which matches our color-scheme theming. -->
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Kody Video" />
    <meta
      name="description"
      content="Kody Video — hold anywhere to record clips. Privacy-first camera for the web."
    />
    <link rel="canonical" href="https://kody.video/" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Kody Video" />
    <meta property="og:title" content="Kody Video — hold to record, tap Go to share" />
    <meta
      property="og:description"
      content="A private, on-device clips camera for the web. Record shot by shot, trim on a filmstrip, export one video. Free & open source."
    />
    <meta property="og:url" content="https://kody.video/" />
    <meta property="og:image" content="https://kody.video/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Kody the koala filming a vertical video on his phone — Kody Video" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="Kody Video — hold to record, tap Go to share" />
    <meta
      name="twitter:description"
      content="A private, on-device clips camera for the web. Free & open source."
    />
    <meta name="twitter:image" content="https://kody.video/og-image.png" />
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "Kody Video",
        "url": "https://kody.video/",
        "applicationCategory": "MultimediaApplication",
        "operatingSystem": "Any",
        "offers": [
          { "@type": "Offer", "name": "Kody Video", "price": "0", "priceCurrency": "USD" },
          { "@type": "Offer", "name": "Kody Video Plus", "price": "0.99", "priceCurrency": "USD" }
        ],
        "description": "A private, on-device clips camera for the web. Record shot by shot, trim on a filmstrip, export one video. Free and open source. No accounts and no clip uploads."
      }
    </script>
    <link rel="apple-touch-icon" href="${assetBasePath}/apple-touch-icon.png" />
    <link
      rel="preload"
      as="image"
      href="${assetBasePath}/art/kody-holding-camera-192.webp"
      type="image/webp"
      fetchpriority="high"
      media="not (display-mode: standalone)"
    />
    <!-- Critical first-paint styles for the permanent boot hero. Lives outside
         #app so SPA boot cannot destroy it; that was lantern's multi-second
         LCP "render delay" when the hero was re-created by JS. -->
    <link rel="manifest" href="${appBasePath}/manifest.webmanifest" />
    ${stylesheets.map(
      (path) => `<link rel="stylesheet" href="${assetBasePath}/${path}" />`,
    ).join('\n    ')}
    <script>
      // Fathom Analytics (cookieless, anonymous page-view counts). Loaded
      // only on real deployments so dev servers and test runs stay out of
      // the stats; data-spa covers client-side route changes.
      if (location.hostname === 'kody.video') {
        var fathomScript = document.createElement('script')
        fathomScript.src = 'https://cdn.usefathom.com/script.js'
        fathomScript.setAttribute('data-site', 'YKYNNRMZ')
        fathomScript.setAttribute('data-spa', 'auto')
        fathomScript.defer = true
        document.head.appendChild(fathomScript)
      }
    </script>
    <title>Kody Video</title>
  </head>
  <body>
    <div id="root">
      <header id="boot-hero">
        <img
          class="brand-hero-art"
          width="96"
          height="96"
          src="${assetBasePath}/art/kody-holding-camera-192.webp"
          alt=""
          decoding="sync"
          fetchpriority="high"
        />
        <h1 class="brand">Kody <span>Video</span></h1>
        <p class="lede">Hold to record. Tap Go to share.</p>
      </header>
      <!-- Single main landmark for screen readers (and Lighthouse a11y). -->
      <main id="app"></main>
    </div>
    <script type="importmap">${JSON.stringify({ imports })}</script>
    <script type="module" id="kody-client" src="${clientModuleUrl}"></script>
  </body>
</html>`
}
