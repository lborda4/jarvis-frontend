import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import CompanyJarvisCommercialEditor from './CompanyJarvisCommercialEditor'
import type { AdminCompanyListItem, AdminIntegrationItem, AdminJarvisTopUp, AdminPlan } from '../types/admin'

const catalog: AdminJarvisTopUp[] = [
  { code: 'documents_250', name: 'Recarga 250', kind: 'DOCUMENTS', units: 250, priceCop: 300000 },
  { code: 'documents_500', name: 'Recarga 500', kind: 'DOCUMENTS', units: 500, priceCop: 500000 },
]
const plan = { id: 'plan', name: 'Plan anual', documentLimit: 100, commercialTerms: { modules: ['BILLING'], billingMonths: 12, priceCop: 100000 } } as AdminPlan
const integration = {
  id: 'jarvis', provider: 'JARVIS', active: true, plan, pendingInitialDocuments: 500,
  jarvisDocumentCycle: { id: 'cycle', startedAt: '2026-12-09T12:00:00Z' },
  commercialTopUps: catalog,
  topUpOperations: [{ id: 'applied', cycleId: 'cycle', status: 'APPLIED', topUps: [catalog[0]] }],
} as AdminIntegrationItem
const company = { id: 'company', name: 'Cliente', createdAt: '2026-12-09T12:00:00Z', integrations: [integration] } as AdminCompanyListItem

function renderEditor(item: AdminIntegrationItem) {
  return renderToStaticMarkup(<CompanyJarvisCommercialEditor company={company} integration={item} plans={[plan]} catalog={catalog} initialMode="topUps" onSaved={() => {}} />)
}

it('selecciona solo las recargas iniciales que aún no tienen movimiento en el ciclo actual', () => {
  const html = renderEditor(integration)
  expect(html).toMatch(/<input[^>]*value="documents_250"/)
  expect(html).not.toMatch(/<input[^>]*checked=""[^>]*value="documents_250"/)
  expect(html).toMatch(/<input[^>]*checked=""[^>]*value="documents_500"/)
  expect(html).toContain('Total recarga: $500.000 COP')
})

it('mantiene la selección bloqueada de una operación pendiente para consultar su estado', () => {
  const html = renderEditor({ ...integration, topUpOperations: [{ ...integration.topUpOperations![0], status: 'UNCERTAIN' }] })
  expect(html).toMatch(/<input[^>]*checked=""[^>]*value="documents_250"/)
  expect(html).not.toMatch(/<input[^>]*checked=""[^>]*value="documents_500"/)
  expect(html).toContain('disabled=""')
  expect(html).toContain('Consultar estado')
})
