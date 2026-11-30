import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import BankTransferPaymentModal from './BankTransferPaymentModal'
import type { BillingPaymentInstructions } from '../types/billing'
import { billingOrderLabel } from '../utils/billingOrder'

const payment: BillingPaymentInstructions = {
  bankTransfer: { bank: 'Bancolombia', holder: 'Jarvis Colombia SAS', key: '0093651379', qrImageUrl: '/payments/bancolombia-qr.png', qrDocumentUrl: '/payments/bancolombia-qr.pdf' },
  order: { id: 'test-order', status: 'AWAITING_PAYMENT', currency: 'COP', amountCents: 2500000, kind: 'TOP_UP', items: [], createdAt: '2026-11-30T05:00:00Z', expiresAt: '2026-12-01T05:00:00Z', paidAt: null },
}
it('shows the original bank QR and preserves the leading zeros of the receiving key', () => {
  const html = renderToStaticMarkup(<BankTransferPaymentModal payment={payment} onClose={() => {}} onReported={() => {}} />)
  for (const text of ['0093651379', 'Jarvis Colombia SAS', 'Bancolombia', '25.000', '/payments/bancolombia-qr.png', '/payments/bancolombia-qr.pdf', 'Reportar pago']) expect(html).toContain(text)
  expect(html).not.toContain('Wompi')
  expect(html).toContain('Reportar el pago no confirma')
  expect(html).toContain('type="file"')
  expect(html).toContain('application/pdf,image/jpeg,image/png')
  expect(html).toContain('Máximo 10 MB')
  expect(html).not.toContain('Referencia del movimiento bancario')
})
it('allows reporting an already-made payment after expiration without showing a QR for a new transfer', () => {
  const html = renderToStaticMarkup(<BankTransferPaymentModal payment={payment} reportOnly onClose={() => {}} onReported={() => {}} />)
  expect(html).toContain('Reportar un pago realizado')
  expect(html).not.toContain('<img')
  expect(html).toContain('prepara otra compra')
  expect(billingOrderLabel({ ...payment.order, status: 'PAYMENT_REPORTED' }, Date.now())).toBe('Pago reportado · en verificación')
})
