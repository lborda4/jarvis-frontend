import { expect, it } from 'vitest'
import { pendingInitialTopUps } from './pendingInitialTopUps'
import type { AdminCompanyListItem } from '../types/admin'

const company = { id: 'company', createdAt: '2026-12-09T12:00:00Z', integrations: [{ id: 'jarvis', provider: 'JARVIS', active: true, pendingInitialDocuments: 51,
  jarvisDocumentCycle: { id: 'cycle', startedAt: '2026-12-09T12:00:00Z' },
  commercialTopUps: [{ code: 'documents_250', name: 'Recarga 250 documentos', kind: 'DOCUMENTS', units: 250, priceCop: 300000 }],
  topUpOperations: [],
}] } as unknown as AdminCompanyListItem
it('muestra el pedido guardado sin crear movimientos ni cambiar estados', () => {
  const original = structuredClone(company)
  expect(pendingInitialTopUps(company)[0].topUps[0]).toMatchObject({ units: 250, priceCop: 300000 })
  expect(company).toEqual(original)
})
it('no repite recargas que ya están en el historial del período actual', () => {
  const assigned = structuredClone(company)
  assigned.integrations[0].topUpOperations = [{ id: 'operation', cycleId: 'cycle', periodStart: '2026-12-09', createdAt: '2026-12-09T12:00:00Z', status: 'APPLIED', topUps: assigned.integrations[0].commercialTopUps! }]
  expect(pendingInitialTopUps(assigned)).toEqual([])
  assigned.integrations[0].topUpOperations[0].cycleId = 'old-cycle'
  expect(pendingInitialTopUps(assigned)[0].topUps).toHaveLength(1)
})
