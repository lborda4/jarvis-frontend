import { apiClient } from './apiClient'
import type { AdminBillingOrder, BillingOrder, BillingOrders, BillingOverview, BillingPaymentInstructions, BillingPaymentReport, BillingWidgetCheckout, CreateBillingOrder } from '../types/billing'
import { invalidateQueryCache } from './queryCache'
export const fetchBillingOverview = async (signal?: AbortSignal): Promise<BillingOverview> => (await apiClient.get('/billing/overview', { signal })).data
export const fetchBillingOrders = async (page = 1, signal?: AbortSignal): Promise<BillingOrders> => (await apiClient.get('/billing/orders', { params: { page, pageSize: 10 }, signal })).data
export const createBillingOrder = async (input: CreateBillingOrder): Promise<BillingOrder> => (await apiClient.post('/billing/orders', input)).data
export const cancelBillingOrder = async (id: string): Promise<BillingOrder> => (await apiClient.post('/billing/orders/' + encodeURIComponent(id) + '/cancel')).data
export const startBillingCheckout = async (id: string): Promise<BillingWidgetCheckout> => (await apiClient.post('/billing/orders/' + encodeURIComponent(id) + '/checkout')).data
export const fetchBillingPaymentInstructions = async (id: string): Promise<BillingPaymentInstructions> => (await apiClient.get(`/billing/orders/${encodeURIComponent(id)}/payment-instructions`)).data
export const reportBillingPayment = async (id: string, report: Pick<BillingPaymentReport, 'paidOn' | 'notes'>, receipt: File): Promise<BillingOrder> => {
  const body = new FormData()
  body.append('paidOn', report.paidOn)
  body.append('notes', report.notes)
  body.append('file', receipt)
  return (await apiClient.post(`/billing/orders/${encodeURIComponent(id)}/report-payment`, body)).data
}
export const fetchBillingReceipt = async (id: string, admin = false): Promise<Blob> =>
  (await apiClient.get(`${admin ? '/admin' : ''}/billing/orders/${encodeURIComponent(id)}/receipt`, { responseType: 'blob' })).data
export const fetchAdminBillingOrders = async (page = 1, companyId?: string, signal?: AbortSignal): Promise<Omit<BillingOrders, 'items'> & { items: AdminBillingOrder[] }> =>
  (await apiClient.get('/admin/billing/orders', { params: { page, ...(companyId ? { companyId } : {}) }, signal })).data
const refreshPaymentCaches = () => {
  for (const prefix of ['admin:companies', 'admin:company-details', 'advisor:dashboard', 'admin:advisors']) invalidateQueryCache(prefix)
}
export const confirmBillingBankPayment = async (id: string, input: { reference: string; amountCents: number }): Promise<BillingOrder> => {
  const result = (await apiClient.post(`/admin/billing/orders/${encodeURIComponent(id)}/confirm`, input)).data
  refreshPaymentCaches(); return result
}
export const retryBillingActivation = async (id: string): Promise<BillingOrder> => {
  const result = (await apiClient.post(`/admin/billing/orders/${encodeURIComponent(id)}/activate`)).data
  refreshPaymentCaches(); return result
}
export const rejectBillingPaymentReport = async (id: string, reason: string): Promise<BillingOrder> => (await apiClient.post(`/admin/billing/orders/${encodeURIComponent(id)}/reject`, { reason })).data

