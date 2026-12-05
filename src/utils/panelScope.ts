export function isPanelPath(pathname = typeof window === 'undefined' ? '' : window.location?.pathname ?? ''): boolean {
  return /^\/(admin|asesor)(\/|$)/.test(pathname)
}
