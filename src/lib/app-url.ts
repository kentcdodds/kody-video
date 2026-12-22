function appBasePath(): string {
  return typeof document === 'undefined' ? '' : document.documentElement.dataset.appBase ?? ''
}

export function appHref(path: string): string {
  return path.startsWith('/') && !path.startsWith('//') ? appBasePath() + path : path
}

export function isAppPath(pathname: string): boolean {
  const base = appBasePath()
  return !base || pathname === base || pathname.startsWith(base + '/')
}

export function appPathname(pathname = window.location.pathname): string {
  return isAppPath(pathname) ? pathname.slice(appBasePath().length) || '/' : pathname
}

export function assetHref(path: string): string {
  const base = typeof document === 'undefined' ? undefined : document.documentElement.dataset.assets
  return (base ?? '/_assets') + path
}
