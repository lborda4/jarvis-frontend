import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import AdminTracking from './AdminTracking'
import AdvisorClientsPanel from './AdvisorClientsPanel'
import { ClientSummary, RechargeHistory } from '../pages/AdminClientDetailPage'
import { ClientPaymentSummary } from './ClientPaymentCard'
import type { AdminCompanyListItem } from '../types/admin'
import type { AdvisorSale } from '../types/advisor'

const company = { id: 'client/1', name: 'Cliente', nit: '900123456', createdAt: '2026-01-01T15:00:00Z', integrations: [{ id: 'integration', active: true, provider: 'JARVIS', subscriptionStatus: 'ACTIVE', plan: { id: 'plan', name: 'Facturación', documentLimit: 50 }, documentQuota: { documentLimit: 50, documentsUsed: 12, remaining: 38 } }] } as AdminCompanyListItem
it.each([
  [undefined, '/asesor/clientes/client%2F1'],
  ['advisor/1', '/admin/asesores/advisor%2F1/clientes/client%2F1'],
])('abre Editar en la ficha y mantiene la ruta del comercial %s', (advisorId, clientPath) => {
  const html = renderToStaticMarkup(<MemoryRouter><AdvisorClientsPanel advisorId={advisorId} clients={[{ id: company.id, name: company.name, nit: company.nit, createdAt: company.createdAt, plans: [], tracking: company }]} /></MemoryRouter>)
  expect(html).toContain(`href="${clientPath}?edit=credentials#editar-cliente"`)
  expect(html).toContain('>Editar</a>')
  expect(html).not.toContain('role="dialog"')
  expect(html).not.toContain('Configurar seguimiento')
  expect(html).not.toContain('Reenviar correo')
})
it('opens an advisor client route from the same tracking table used by administration', () => {
  const html = renderToStaticMarkup(<MemoryRouter><AdminTracking advisor companies={[company]} loading={false} onUpdated={() => {}} onCreate={() => {}} /></MemoryRouter>)
  expect(html).toContain('href="/asesor/clientes/client%2F1"')
  expect(html).not.toContain('/admin/clientes/')
})
it('reuses the administrative summaries and histories without granting administrative payment or recharge actions', () => {
  const pending = { id: 'sale', productName: 'Facturación', priceCop: 139900, commissionCop: 13990 } as AdvisorSale
  const paymentCard = <section><ClientPaymentSummary activity={[]} pending={[pending]} readOnly /></section>
  const html = renderToStaticMarkup(<ClientSummary company={company} paymentCard={paymentCard} />)
  for (const text of ['Información general del cliente', 'Planes y suscripción', 'Recargas y documentos', '>38</strong>', 'Verificar pago']) expect(html).toContain(text)
  for (const text of ['Ya pagó', 'Asignar plan', 'Agregar recarga', '/admin']) expect(html).not.toContain(text)
  const history = renderToStaticMarkup(<RechargeHistory company={company} />)
  expect(history).toContain('Recargas del cliente')
  expect(history).not.toContain('+ Agregar recarga')
  expect(history).not.toContain('Siguiente')
})
