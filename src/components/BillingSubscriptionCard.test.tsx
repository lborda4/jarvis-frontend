import { expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import BillingSubscriptionCard from './BillingSubscriptionCard'
import type { BillingOverview } from '../types/billing'

type Subscription = BillingOverview['subscriptions'][number]
const subscription = {
  provider: 'JARVIS', plan: { name: 'Básico' }, documentLimit: 100, documentsUsed: 28, documentsRemaining: 72,
  access: { canWrite: true, expiresAt: '2027-07-21T13:55:27Z' }, employeeLimit: null,
} as Subscription
const render = (patch: Partial<Subscription> = {}) => renderToStaticMarkup(<BillingSubscriptionCard subscription={{ ...subscription, ...patch }} busy={false} onRenew={() => {}} />)

it('muestra la barra de disponibles con la fecha y los totales del mismo plan', () => {
  const html = render()
  expect(html).toContain('aria-valuenow="72"')
  expect(html).toContain('aria-valuetext="72 de 100 documentos disponibles"')
  expect(html).toContain('width:72%')
  expect(html).toContain('28 usados')
  expect(html).toContain('Cupo total: 100')
  expect(html).toContain('21/07/2027')
})
it('calcula el saldo si falta y mantiene el progreso entre cero y cien', () => {
  expect(render({ documentsRemaining: null })).toContain('aria-valuenow="72"')
  expect(render({ documentsRemaining: 0 })).toContain('aria-valuenow="0"')
  expect(render({ documentLimit: 0, documentsRemaining: 0 })).not.toContain('NaN')
  expect(render({ documentsRemaining: 150 })).toContain('aria-valuenow="100"')
})
it('muestra el cupo con la recarga de 250 aunque el plan inicial incluya 50 documentos', () => {
  const html = render({ plan: { ...subscription.plan!, name: 'Plan inicial de 50 documentos', documentLimit: 50 }, documentLimit: 300, documentsUsed: 12, documentsRemaining: 288 })
  expect(html).toContain('Plan inicial de 50 documentos')
  expect(html).toContain('aria-valuetext="288 de 300 documentos disponibles"')
  expect(html).toContain('Cupo total: 300')
  expect(html).toContain('12 usados')
})
it('no presenta un cupo sin asignar como ilimitado ni inventa una barra para planes ilimitados', () => {
  const unlimited = render({ documentLimit: null, documentsRemaining: null })
  expect(unlimited).toContain('Sin límite')
  expect(unlimited).not.toContain('role="progressbar"')
  const noPlan = render({ plan: null, documentLimit: null })
  expect(noPlan).toContain('Sin cupo asignado')
  expect(noPlan).not.toContain('Sin límite')
})
