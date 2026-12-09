import type { AdminCompanyListItem, AdminIntegrationItem, AdminJarvisTopUp } from '../types/admin'

interface PendingInitialTopUps {
  id: string
  provider: AdminIntegrationItem['provider']
  createdAt: string
  status: 'ORDERED'
  topUps: AdminJarvisTopUp[]
}

/** Recargas del pedido inicial que todavía no tienen movimiento operativo en el historial. */
export function pendingInitialTopUps(company: AdminCompanyListItem): PendingInitialTopUps[] {
  return company.integrations.flatMap(integration => {
    if (integration.provider !== 'JARVIS' || !integration.active || !(integration.pendingInitialDocuments && integration.pendingInitialDocuments > 0)) return []
    const recorded = new Map<string, number>()
    for (const operation of integration.topUpOperations ?? []) {
      if (integration.jarvisDocumentCycle && operation.cycleId !== integration.jarvisDocumentCycle.id) continue
      for (const item of operation.topUps) recorded.set(item.code, (recorded.get(item.code) ?? 0) + 1)
    }
    const topUps = (integration.commercialTopUps ?? []).filter(item => {
      if (item.kind !== 'DOCUMENTS') return false
      const count = recorded.get(item.code) ?? 0
      if (!count) return true
      recorded.set(item.code, count - 1)
      return false
    })
    return topUps.length ? [{ id: `pending-initial-${integration.id}`, provider: integration.provider,
      createdAt: integration.jarvisDocumentCycle?.startedAt ?? integration.subscriptionStartedAt ?? company.createdAt,
      status: 'ORDERED' as const, topUps }] : []
  })
}
