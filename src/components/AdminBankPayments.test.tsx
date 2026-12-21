import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { PaymentReportDetails } from './AdminBankPayments'
import type { AdminBillingOrder } from '../types/billing'

it('muestra la fecha y hora de carga del soporte y permite descargarlo sin llamarlo pago confirmado', () => {
  const order = { id: 'order', reportedAt: '2026-12-21T20:23:00Z', paymentReport: { paidOn: '2026-12-20', notes: 'Transferencia del cliente', receipt: { name: 'soporte.pdf', size: 123, mimeType: 'application/pdf' } } } as AdminBillingOrder
  const html = renderToStaticMarkup(<PaymentReportDetails order={order} />)
  expect(html).toContain('Soporte reportado:')
  expect(html).toContain('21/12/2026')
  expect(html).toContain('3:23:00')
  expect(html).toContain('Descargar comprobante')
  expect(html).toContain('Transferido: 2026-12-20')
  expect(html).not.toContain('Pagado')
})

it('no inventa una fecha ni un comprobante cuando no hay soporte', () => {
  const html = renderToStaticMarkup(<PaymentReportDetails order={{ id: 'order', reportedAt: null, paymentReport: null } as AdminBillingOrder} />)
  expect(html).toContain('Sin reporte')
  expect(html).not.toContain('Descargar comprobante')
  expect(html).not.toContain('Invalid Date')
})
