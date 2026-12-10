import { apiClient } from './apiClient'
import { hasSeenCreationTutorial, markCreationTutorialSeen, type CreationTutorialKind } from '../utils/creationTutorial'

const requests = new Map<string, Promise<boolean>>()
const synchronized = new Set<string>()

/** Claim the account's one automatic presentation; local storage only migrates older dismissals. */
export function claimCreationTutorial(userId: string, kind: CreationTutorialKind): Promise<boolean> {
  const key = `${userId}:${kind}`
  const pending = requests.get(key)
  if (pending) return pending
  if (synchronized.has(key)) return Promise.resolve(false)
  const seenLocally = hasSeenCreationTutorial(userId, kind)
  const request = apiClient.post<{ show: boolean }>(`/auth/tutorials/${kind}/view`, { seenLocally })
    .then(({ data }) => {
      synchronized.add(key)
      markCreationTutorialSeen(userId, kind)
      return data.show === true && !seenLocally
    })
    // If the account cannot be checked, keep manual playback available without replaying automatically.
    .catch(() => false)
    .finally(() => { requests.delete(key) })
  requests.set(key, request)
  return request
}
