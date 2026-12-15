import { apiClient } from './apiClient'
export type ServicePaymentSource = 'sale' | 'activity' | 'order'
export interface ServiceInvoiceReference { companyId: string; source: ServicePaymentSource; paymentId: string }
export interface ServiceInvoiceDocument { id: string; issued: boolean }
export interface ServiceInvoiceContext {
  issuer: { id: string; name: string; nit: string }
  purchases: { name: string; code: string; amountCop: number }[]
  document: ServiceInvoiceDocument | null
  buyer: { name: string; documentNumber: string; existing: boolean; documentType: string; email: string; address: string; municipalityId: number | null }
  products: { id: string; name: string; sku: string; description: string | null; priceIncludesIva: boolean; prices: { id: string; name: string; price: number }[] }[]
  methods: { id: string; name: string }[]
  municipalities: { id: number; name: string; code: string | null }[]
}
export interface PrepareServiceInvoice {
  selections: { productId: string; priceId: string }[]
  recipientEmail: string; documentType: string; address: string; municipalityId: number; paymentMethodId: string
}
const endpoint = (ref: ServiceInvoiceReference) => `/admin/companies/${encodeURIComponent(ref.companyId)}/service-invoicing/${ref.source}/${encodeURIComponent(ref.paymentId)}`
export async function fetchServiceInvoiceContext(ref: ServiceInvoiceReference, signal?: AbortSignal) {
  return (await apiClient.get<ServiceInvoiceContext>(endpoint(ref), { signal })).data
}
export async function prepareServiceInvoice(ref: ServiceInvoiceReference, request: PrepareServiceInvoice) {
  return (await apiClient.post<{ issuer: ServiceInvoiceContext['issuer']; document: ServiceInvoiceDocument }>(endpoint(ref), request)).data
}
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
export function suggestedServiceProduct(purchase: ServiceInvoiceContext['purchases'][number], products: ServiceInvoiceContext['products']) {
  const matches = products.filter(p => (purchase.code && normalize(p.sku) === normalize(purchase.code)) || normalize(p.name) === normalize(purchase.name))
  return matches.length === 1 ? matches[0] : undefined
}
