import { getActiveCompanyId } from './queryCache'
import { queryCacheScope } from './persistentQueryCache'

// Persist only the draft ID. Its contents and reservation remain on the server.
function key(): string | null {
  const company = getActiveCompanyId(), user = queryCacheScope()
  return company && user ? `jarvis.active-support-draft:${encodeURIComponent(user)}:${encodeURIComponent(company)}` : null
}
export function readActiveSupportDraft(): string | null {
  try { const name = key(); return name ? localStorage.getItem(name) : null } catch { return null }
}
export function rememberActiveSupportDraft(id: string): void {
  try { const name = key(); if (name) localStorage.setItem(name, id) } catch { /* The URL still preserves the draft when storage is unavailable. */ }
}
export function clearActiveSupportDraft(id: string): void {
  try { const name = key(); if (name && localStorage.getItem(name) === id) localStorage.removeItem(name) } catch { /* Storage is optional. */ }
}
