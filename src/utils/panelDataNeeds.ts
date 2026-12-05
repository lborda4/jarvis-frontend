export function adminNeedsCompanies(tab: string, overviewRequested = false, creating = false): boolean {
  if (tab === 'overview') return overviewRequested
  if (tab === 'jarvis' && creating) return false
  return ['tracking', 'jarvis', 'bold', 'advisors'].includes(tab)
}

export function advisorNeedsDashboard(tab: string, overviewRequested = false): boolean {
  return tab === 'clients' || (tab === 'overview' && overviewRequested)
}
