const dismissedInSession = new Set<string>()
export type CreationTutorialKind = 'sales' | 'credit' | 'product'
const tutorialKeys: Record<CreationTutorialKind, string> = { sales: 'sales-invoice', credit: 'credit-note', product: 'product' }
const storageKey = (userId: string, kind: CreationTutorialKind) => `jarvis:tutorial:${tutorialKeys[kind]}:v1:${encodeURIComponent(userId)}`

export function hasSeenCreationTutorial(userId: string, kind: CreationTutorialKind = 'sales') {
  const key = storageKey(userId, kind)
  if (dismissedInSession.has(key)) return true
  try { return localStorage.getItem(key) === 'seen' }
  catch { return false }
}

export function markCreationTutorialSeen(userId: string, kind: CreationTutorialKind = 'sales') {
  const key = storageKey(userId, kind)
  dismissedInSession.add(key)
  try { localStorage.setItem(key, 'seen') }
  catch { /* Keep the dismissal for this session when browser storage is unavailable. */ }
}
