import { expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import BillingInitialPurchases from './BillingInitialPurchases'
import type { BillingInitialPurchase } from '../types/billing'

const purchase: BillingInitialPurchase = {
  id: 'initial-JARVIS', provider: 'JARVIS', createdAt: '2026-12-09T15:00:00Z', paymentStatus: 'PAID', amountCents: 33990000,
  items: [
    { id: 'plan', kind: 'PLAN', code: 'initial', name: 'Inscripción inicial de 50 documentos', amountCents: 13990000 },
    { id: 'topup', kind: 'TOP_UP', code: 'documents_250', name: '250 documentos adicionales', amountCents: 20000000 },
  ],
}
it('muestra la primera compra con el plan, la recarga, el total y el estado guardado', () => {
  const html = renderToStaticMarkup(<BillingInitialPurchases purchases={[purchase]} />)
  expect(html).toContain('Compra inicial')
  expect(html).toContain('Plan: Inscripción inicial de 50 documentos')
  expect(html).toContain('Recarga: 250 documentos adicionales')
  expect(html).toContain('339.900')
  expect(html).toContain('09/12/2026')
  expect(html).toContain('Pago registrado')
  expect(html).not.toMatch(/<button|paginación|Cancelar|Reportar pago/)
})
it.each([['PARTIALLY_PAID', 'Pago parcial'], ['UNPAID', 'Pendiente de pago']] as const)('no presenta %s como pagado', (paymentStatus, label) => {
  const html = renderToStaticMarkup(<BillingInitialPurchases purchases={[{ ...purchase, paymentStatus }]} />)
  expect(html).toContain(label)
  expect(html).not.toContain('Pago registrado')
})
it('no inventa una compra cuando el servidor no tiene el pedido inicial', () => {
  expect(renderToStaticMarkup(<BillingInitialPurchases purchases={[]} />)).toBe('')
})
