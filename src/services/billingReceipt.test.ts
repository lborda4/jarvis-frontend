import { expect, it, vi } from 'vitest'
vi.mock('./apiClient', () => ({ apiClient: { post: vi.fn(async () => ({ data: { status: 'PAYMENT_REPORTED' } })), get: vi.fn(async () => ({ data: new Blob(['receipt']) })) } }))
import { apiClient } from './apiClient'
import { fetchBillingReceipt, reportBillingPayment } from './billingService'

it('sends the actual file and payment date as multipart without a customer bank reference', async () => {
  const file = new File(['%PDF-receipt'], 'comprobante.pdf', { type: 'application/pdf' })
  await reportBillingPayment('order', { paidOn: '2026-11-30', notes: 'Transferencia' }, file)
  const [url, body] = vi.mocked(apiClient.post).mock.calls[0]
  expect(url).toBe('/billing/orders/order/report-payment')
  expect(body).toBeInstanceOf(FormData)
  expect((body as FormData).get('file')).toBeInstanceOf(File)
  expect((body as FormData).get('paidOn')).toBe('2026-11-30')
  expect((body as FormData).has('reference')).toBe(false)
})
it('uses private company and administrative endpoints to download receipts', async () => {
  await fetchBillingReceipt('order')
  await fetchBillingReceipt('order', true)
  expect(apiClient.get).toHaveBeenCalledWith('/billing/orders/order/receipt', { responseType: 'blob' })
  expect(apiClient.get).toHaveBeenCalledWith('/admin/billing/orders/order/receipt', { responseType: 'blob' })
})
