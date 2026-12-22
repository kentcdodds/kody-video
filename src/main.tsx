// Must run before Router / @remix-run/route-pattern (KODY-VIDEO-M).
import './lib/array-at-polyfill'
import { createRoot } from 'remix/component'
import { App } from './app'
import { initErrorReporting, reportComponentError } from './lib/error-reporting'
import { sweepExportCache } from './lib/export/export-cache'
import { appHref, appPathname } from './lib/app-url'
import { onNavigate } from './router'
import './lib/install-prompt'

initErrorReporting()
// Export temp files and zip scratch can be gigabytes; reclaim anything no
// longer referenced. No export can be running at boot, so this is safe.
void sweepExportCache().catch(() => undefined)

const appEl = document.getElementById('app')
if (!appEl) throw new Error('#app mount point missing')

/**
 * Keep the document's shell-layout attribute in step with navigation. Home and static
 * pages are 'adaptive' (wide on landscape viewports); project pages own
 * the attribute themselves — the width there depends on the project's
 * locked orientation, which only the project page knows.
 */
function syncRouteChrome(): void {
  const path = appPathname()
  // Project routes start narrow — the phone-column default — so a wide
  // adaptive page (landscape home) can't linger over a portrait project
  // while its data loads. The project page upgrades to 'wide' as soon as it
  // knows the project is landscape-locked (same brief narrow-first paint a
  // hard reload of a landscape project has).
  document.documentElement.dataset.shell = path.startsWith('/project/')
    ? 'narrow'
    : 'adaptive'
}

const root = createRoot(appEl)
root.addEventListener('error', (event) => {
  reportComponentError(event.error)
})
root.render(<App />)

void navigator.serviceWorker?.register(appHref('/sw.js')).catch(() => undefined)

queueMicrotask(() => {
  syncRouteChrome()
  onNavigate({ signal: new AbortController().signal }, syncRouteChrome)
})
