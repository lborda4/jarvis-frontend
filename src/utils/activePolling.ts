/** Actualiza con interacción; una pestaña abandonada no consulta la API. */
export function startActivePolling(refresh: () => void | Promise<void>, intervalMs: number, idleMs = 2 * 60_000): () => void {
  let lastActivityAt = Date.now()
  const activity = () => {
    const wasIdle = Date.now() - lastActivityAt >= idleMs
    lastActivityAt = Date.now()
    if (wasIdle && !document.hidden) void refresh()
  }
  const resume = () => {
    if (document.hidden) return
    lastActivityAt = Date.now()
    void refresh()
  }
  const timer = window.setInterval(() => {
    if (!document.hidden && Date.now() - lastActivityAt < idleMs) void refresh()
  }, intervalMs)
  const events = ['pointerdown', 'keydown', 'scroll'] as const
  for (const event of events) window.addEventListener(event, activity, { passive: true })
  document.addEventListener('visibilitychange', resume)
  window.addEventListener('focus', resume)
  return () => {
    window.clearInterval(timer)
    for (const event of events) window.removeEventListener(event, activity)
    document.removeEventListener('visibilitychange', resume)
    window.removeEventListener('focus', resume)
  }
}
