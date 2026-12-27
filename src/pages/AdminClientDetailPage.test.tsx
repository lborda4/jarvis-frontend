import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import { ClientSummary, PaymentHistory, RechargeHistory, ProfileEditor } from './AdminClientDetailPage'
import ClientPaymentCard, { ClientPaymentSummary } from '../components/ClientPaymentCard'
import AdminTracking from '../components/AdminTracking'
import type { AdminCommercialActivity, AdminCompanyListItem } from '../types/admin'
import type { AdvisorSale } from '../types/advisor'

const company = {
  id: 'client-a', name: 'Cliente de prueba', nit: '900123456', createdAt: '2026-01-01T15:00:00Z', billingMonths: 12,
  subscriptionDueDate: '2099-01-01', integrations: [{ id: 'jarvis-a', provider: 'JARVIS', active: true, subscriptionStatus: 'ACTIVE',
    jarvisCertificateTerm: { startsAt: '2098-01-01T15:00:00Z', endsAt: '2099-01-01T15:00:00Z' },
    documentQuota: { documentLimit: 75, documentsUsed: 33, remaining: 42 },
    plan: { id: 'plan-a', name: 'Facturación electrónica', commercialTerms: { priceCop: 139900 } },
  }],
} as AdminCompanyListItem

it('incluye el correo de bienvenida editable y el reenvío dentro de Editar cliente de admin', () => {
  const html = renderToStaticMarkup(<ProfileEditor company={{ ...company, registrationEmail: 'bienvenida@example.com' }} onSaved={() => {}} onCancel={() => {}} />)
  expect(html).toContain('Editar cliente')
  expect(html).toContain('Correo de bienvenida')
  expect(html).toContain('value="bienvenida@example.com"')
  expect(html).toContain('Reenviar correo')
  expect(html).toContain('Guardar')
})

it('conserva la recarga de 250 del pedido inicial sin cambiar el estado pendiente de pago del cliente', () => {
  const withTopUp = { ...company, clientStatus: 'VERIFY_PAYMENT' as const, integrations: company.integrations.map(item => ({ ...item,
    pendingInitialDocuments: 51, commercialTopUps: [{ code: 'documents_250', name: 'Recarga 250 documentos', kind: 'DOCUMENTS' as const, units: 250, priceCop: 300000 }],
    topUpOperations: [],
  })) }
  const summary = renderToStaticMarkup(<ClientSummary company={withTopUp} />)
  expect(summary).toContain('Recarga 250 documentos')
  expect(summary).toContain('300.000')
  expect(summary).toContain('Verificar pago')
  expect(summary).not.toContain('Pendiente de activación')
  const history = renderToStaticMarkup(<RechargeHistory company={withTopUp} />)
  expect(history).toContain('Recarga 250 documentos')
  expect(history).toContain('Incluida en el pedido inicial')
  expect(history).toContain('>250</td>')
  expect(history).not.toContain('Siguiente')
})

it('abre la ficha del cliente desde seguimiento y conserva el saldo real', () => {
  const html = renderToStaticMarkup(<MemoryRouter><AdminTracking companies={[company]} loading={false} onUpdated={() => {}} onCreate={() => {}} /></MemoryRouter>)
  expect(html).toContain('href="/admin/clientes/client-a"')
  const summary = renderToStaticMarkup(<ClientSummary company={company} />)
  expect(summary).toContain('Facturación electrónica')
  expect(summary).toContain('>42</strong>')
  expect(summary).toContain('139.900')
  expect(summary).toContain('2099')
})

it('muestra Mekano junto al plan existente conservando el saldo y vencimiento del principal', () => {
  const mekanoPlan = { product: { code: 'MEKANO_TEMPLATE', name: 'Plantilla Mekano', priceCop: 105000, active: true, billingMode: 'ANNUAL' as const }, enabled: true, canRead: true, expiresAt: '2098-06-01T00:00:00Z' }
  const combined = renderToStaticMarkup(<ClientSummary company={company} mekanoPlan={mekanoPlan} />)
  expect(combined).toContain('Facturación electrónica')
  expect(combined).toContain('Plantilla Mekano')
  expect(combined).toContain('>42</strong>')
  expect(combined).toContain('2099')
  const standalone = renderToStaticMarkup(<ClientSummary company={{ ...company, integrations: [] }} mekanoPlan={mekanoPlan} onPlan={() => {}} />)
  expect(standalone).toContain('Plantilla Mekano')
  expect(standalone).toContain('Asignar plan')
  expect(standalone).not.toContain('Sin plan asignado')
  expect(standalone).not.toContain('Facturación electrónica')
})

it('muestra el vencimiento del certificado aunque la periodicidad produzca otra fecha', () => {
  const differentDate = { ...company, subscriptionDueDate: '2097-06-01' }
  const html = renderToStaticMarkup(<MemoryRouter><AdminTracking companies={[differentDate]} loading={false} onUpdated={() => {}} onCreate={() => {}} /></MemoryRouter>)
  expect(html).toContain('2099')
  expect(html).not.toContain('2097')
  const withoutCertificate = { ...differentDate, integrations: company.integrations.map(item => ({ ...item, jarvisCertificateTerm: null })) }
  expect(renderToStaticMarkup(<ClientSummary company={withoutCertificate} />)).toContain('Certificado sin consultar')
})

it('oculta la paginación en pagos vacíos o de una página y la muestra para más registros', () => {
  const rows: AdminCommercialActivity[] = Array.from({ length: 11 }, (_, index) => ({ id: String(index), kind: 'PAYMENT', createdAt: '2026-11-20T15:00:00Z', amountCop: 139900, planName: 'Plan anual' }))
  for (const activity of [[], rows.slice(0, 9), rows.slice(0, 10)]) {
    expect(renderToStaticMarkup(<PaymentHistory activity={activity} />)).not.toContain('Siguiente')
  }
  const html = renderToStaticMarkup(<PaymentHistory activity={rows} />)
  expect(html).toContain('Siguiente')
  expect(html.match(/Pago registrado/g)).toHaveLength(10)
})
it('organiza la ficha en información, suscripción y recargas sin historial de actividad ni datos privados', () => {
  const html = renderToStaticMarkup(<ClientSummary company={{ ...company, cityName: 'Bogotá', commercial: 'Laura', registrationEmail: 'cliente@example.test', responsible: { name: 'Ana', phone: '3101234567', email: 'oculto@example.test' }, nextPymeToken: 'token-privado' }} />)
  for (const label of ['Información general del cliente', 'Planes y suscripción', 'Recargas y documentos', 'Comercial asignado', 'Laura', 'Información de contacto', 'Bogotá', '3101234567', 'cliente@example.test']) expect(html).toContain(label)
  expect(html).not.toContain('Historial de actividad')
  expect(html).not.toContain('token-privado')
  expect(html).not.toContain('oculto@example.test')
})
it('ofrece Ya pagó por cada venta pendiente y muestra Pagado después del registro', () => {
  const sale = { id: 'sale-a', productName: 'Facturación', priceCop: 139900, commissionCop: 13990, paidAt: null } as AdvisorSale
  const pending = renderToStaticMarkup(<ClientPaymentSummary activity={[]} pending={[sale]} />)
  expect(pending).toContain('Ya pagó')
  expect(pending).toContain('Verificar pago')
  expect(pending).toContain('13.990')
  const paid = renderToStaticMarkup(<ClientPaymentSummary activity={[{ id: 'p', kind: 'PAYMENT', createdAt: '2026-11-22T15:00:00Z', amountCop: 139900 }]} pending={[]} />)
  expect(paid).toContain('Pagado')
  expect(paid).toContain('139.900')
  expect(paid).not.toContain('Ya pagó')
})
it.each(['VERIFY_PAYMENT', 'PAID', 'ACTIVE'] as const)('ofrece confirmar el pago directo solo cuando está pendiente; estado=%s', clientStatus => {
  const html = renderToStaticMarkup(<MemoryRouter><ClientPaymentCard company={{ ...company, advisorId: null, clientStatus }} activity={[]} onPaid={() => {}} onRegisterPayment={() => {}} /></MemoryRouter>)
  expect(html.includes('>Ya pagó</button>')).toBe(clientStatus === 'VERIFY_PAYMENT')
})
it.each(['VERIFY_PAYMENT', 'PAID', 'ACTIVE'] as const)('permite revisar soportes para un cliente con comercial aunque figure %s', clientStatus => {
  const html = renderToStaticMarkup(<MemoryRouter><ClientPaymentCard company={{ ...company, advisorId: 'advisor', clientStatus }} activity={[]} onPaid={() => {}} /></MemoryRouter>)
  expect(html).toContain('>Ver soportes de pago</button>')
})
it.each([['VERIFY_PAYMENT', 'Verificar pago'], ['PAID', 'Pagado'], ['ACTIVE', 'Activo']] as const)('muestra el estado comercial %s sin inferirlo de la suscripción', (clientStatus, label) => {
  const html = renderToStaticMarkup(<ClientSummary company={{ ...company, clientStatus }} />)
  expect(html).toContain(`>${label}</span>`)
})
