import { beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { cancelBillingOrder, createBillingOrder, fetchBillingOrders, startBillingCheckout, reportBillingPayment, fetchBillingPaymentInstructions, confirmBillingBankPayment, fetchAdminBillingOrders, rejectBillingPaymentReport } from './billingService'
vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }))
beforeEach(() => { vi.clearAllMocks(); vi.mocked(apiClient.get).mockResolvedValue({ data: {} }); vi.mocked(apiClient.post).mockResolvedValue({ data: {} }) })
it('uses the authenticated company endpoints and preserves the purchase reference on retries', async () => {
  const input = { clientRequestId: 'request', kind: 'TOP_UP' as const, topUpCodes: ['documents_10'], snapshot: { dueDate: null, integrations: [] } }
  await createBillingOrder(input)
  await createBillingOrder(input)
  expect(apiClient.post).toHaveBeenCalledTimes(2)
  expect(apiClient.post).toHaveBeenLastCalledWith('/billing/orders', input)
  expect(input).not.toHaveProperty('companyId')
  expect(input).not.toHaveProperty('amountCents')
})

it('reports a bank transfer without accepting client-supplied balances or confirmed-payment fields', async () => {
  await fetchBillingPaymentInstructions('order')
  expect(apiClient.get).toHaveBeenLastCalledWith('/billing/orders/order/payment-instructions')
  const report = { paidOn: '2026-11-30', notes: '' }
  await reportBillingPayment('order', report, new File(['%PDF-1.7'], 'comprobante.pdf', { type: 'application/pdf' }))
  expect(apiClient.post).toHaveBeenLastCalledWith('/billing/orders/order/report-payment', expect.any(FormData))
  const body = vi.mocked(apiClient.post).mock.calls.at(-1)![1] as FormData
  expect(body.has('paidAt')).toBe(false); expect(body.has('companyId')).toBe(false)
})
it('uses admin-only endpoints for actual bank verification and returning a report', async () => {
  await fetchAdminBillingOrders(2, 'company')
  expect(apiClient.get).toHaveBeenLastCalledWith('/admin/billing/orders', { params: { page: 2, companyId: 'company' }, signal: undefined })
  await confirmBillingBankPayment('order', { reference: 'BANK-1234', amountCents: 2500000 })
  expect(apiClient.post).toHaveBeenLastCalledWith('/admin/billing/orders/order/confirm', { reference: 'BANK-1234', amountCents: 2500000 })
  await rejectBillingPaymentReport('order', 'No se encontró el ingreso.')
  expect(apiClient.post).toHaveBeenLastCalledWith('/admin/billing/orders/order/reject', { reason: 'No se encontró el ingreso.' })
})
it('keeps payment initiation separate from cancellation and does not mark purchases paid', async () => {
  await fetchBillingOrders(2)
  expect(apiClient.get).toHaveBeenCalledWith('/billing/orders', { params: { page: 2, pageSize: 10 }, signal: undefined })
  await startBillingCheckout('order')
  await cancelBillingOrder('order')
  expect(apiClient.post).toHaveBeenNthCalledWith(1, '/billing/orders/order/checkout')
  expect(apiClient.post).toHaveBeenNthCalledWith(2, '/billing/orders/order/cancel')
})
