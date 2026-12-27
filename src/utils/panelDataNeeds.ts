export function adminNeedsCompanies(tab: string, overviewRequested = false, creating = false): boolean {
  if (tab === 'overview') return overviewRequested
  if (tab === 'jarvis' && creating) return false
  return ['tracking', 'jarvis', 'bold', 'advisors'].includes(tab)
}

export function advisorNeedsDashboard(tab: string, overviewRequested = false): boolean {
  return tab === 'clients' || (tab === 'overview' && overviewRequested)
}

/** Manual refresh affects the open section, keeping unrelated session catalogs. */
export function adminSectionCachePrefixes(tab: string): string[] {
  switch (tab) {
    case 'tracking': return ['admin:companies']
    case 'jarvis': return ['admin:companies', 'admin:plans', 'admin:top-ups', 'admin:cities']
    case 'plans': return ['admin:plans', 'admin:top-ups', 'admin:mekano']
    case 'advisors': return ['admin:advisors', 'admin:companies']
    case 'bold': return ['admin:companies']
    case 'commissions': return ['advisor:commissions']
    default: return []
  }
}

export function companyNeedsDianNotice(path: string): boolean {
  return /^\/(factura-venta|factura-compra|documento-soporte|nota-credito|nota-debito|nota-ajuste|nomina|eventos-radian)(\/|$)/.test(path)
}
