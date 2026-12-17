import { apiClient } from './apiClient'

/** Only operations that may consume or reserve the JARVIS document quota. */
export function affectsJarvisQuota(config?: { method?: string; url?: string }): boolean {
  if (config?.method?.toLowerCase() !== 'post') return false
  const path = config.url?.split('?')[0].replace(/\/$/, '') ?? ''
  return /^\/integrations\/jarvis\/(?:credentials|invoices|support-documents(?:\/(?:manual|issue))?|radian\/events|documents\/(?:prepare|resume)|payroll\/(?:documents\/[^/]+|months\/[^/]+\/employees\/[^/]+)\/send)$/.test(path)
}

/** Also pick up purchases applied by administration in another session. */
export function observeJarvisQuota(refresh: (force: boolean) => Promise<void>, options: { refreshOnMount?: boolean; refreshOnFocus?: boolean; poll?: boolean } = {}): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let forceRefresh = false
  const schedule = (force: boolean) => {
    forceRefresh ||= force
    clearTimeout(timer)
    timer = setTimeout(() => {
      const force = forceRefresh
      forceRefresh = false
      timer = undefined
      void refresh(force).catch(() => { /* Retain the last confirmed quota. */ })
    }, 1000)
  }
  const focus = () => schedule(true)
  const visible = () => { if (document.visibilityState === 'visible') focus() }
  const interceptor = apiClient.interceptors.response.use(
    response => {
      if (affectsJarvisQuota(response.config)) schedule(true)
      return response
    },
    error => {
      // Timeouts and provider failures can leave quota reserved for an uncertain transmission.
      if (affectsJarvisQuota(error.config)) schedule(true)
      return Promise.reject(error)
    },
  )
  if (options.refreshOnFocus !== false) {
    window.addEventListener('focus', focus)
    document.addEventListener('visibilitychange', visible)
  }
  const polling = options.poll === false ? undefined : window.setInterval(() => {
    if (document.visibilityState === 'visible') schedule(false)
  }, 60_000)
  if (options.refreshOnMount !== false) schedule(true)
  return () => {
    clearTimeout(timer)
    window.clearInterval(polling)
    apiClient.interceptors.response.eject(interceptor)
    window.removeEventListener('focus', focus)
    document.removeEventListener('visibilitychange', visible)
  }
}
