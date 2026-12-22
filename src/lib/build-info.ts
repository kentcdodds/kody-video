declare const __COMMIT_SHA__: string | undefined
declare const __BUILD_DATE__: string | undefined

/** Full commit SHA when available, otherwise a build identifier or 'dev'. */
export const COMMIT_SHA = typeof __COMMIT_SHA__ === 'string' ? __COMMIT_SHA__ : 'dev'
/** ISO timestamp of when the bundle was built. */
export const BUILD_DATE = typeof __BUILD_DATE__ === 'string' ? __BUILD_DATE__ : ''

export function shortVersion(): string {
  return COMMIT_SHA.startsWith('build-') ? COMMIT_SHA : COMMIT_SHA.slice(0, 7)
}

/** GitHub commit URL for this build, or null for local/dev builds. */
export function commitUrl(): string | null {
  if (COMMIT_SHA === 'dev' || COMMIT_SHA.startsWith('build-')) return null
  return `https://github.com/kentcdodds/kody-video/commit/${COMMIT_SHA}`
}

export function buildDateLabel(): string {
  const date = new Date(BUILD_DATE)
  if (Number.isNaN(date.getTime())) return BUILD_DATE
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
