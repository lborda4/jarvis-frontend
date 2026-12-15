import { expect, it, vi } from 'vitest'
import { fetchServiceInvoiceContext, prepareServiceInvoice, suggestedServiceProduct, type ServiceInvoiceContext } from './adminServiceInvoicing'
import { apiClient } from './apiClient'
vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }))
it('consulta un pago específico y prepara solamente un borrador mediante endpoints admin', async () => {
  const ref = { companyId: 'buyer', source: 'sale' as const, paymentId: 'sale-id' }
  vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { document: null } })
  vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { document: { id: 'draft', issued: false } } })
  await fetchServiceInvoiceContext(ref)
  const request = { selections: [{ productId: 'product', priceId: 'price' }], recipientEmail: 'envio@example.com', documentType: 'NIT', address: 'Calle 1', municipalityId: 149, paymentMethodId: 'bank' }
  expect(await prepareServiceInvoice(ref, request)).toEqual({ document: { id: 'draft', issued: false } })
  expect(apiClient.get).toHaveBeenCalledWith('/admin/companies/buyer/service-invoicing/sale/sale-id', { signal: undefined })
  expect(apiClient.post).toHaveBeenCalledWith('/admin/companies/buyer/service-invoicing/sale/sale-id', request)
})
it('sugiere solamente una coincidencia única por código o nombre y permite seleccionar en casos ambiguos', () => {
  const product = { id: 'initial', name: 'Plan Inicial JARVIS', sku: 'INICIAL', prices: [] } as unknown as ServiceInvoiceContext['products'][number]
  expect(suggestedServiceProduct({ name: 'plan inicial jarvis', code: '', amountCop: 139900 }, [product])).toBe(product)
  expect(suggestedServiceProduct({ name: 'Otro nombre', code: 'inicial', amountCop: 139900 }, [product])).toBe(product)
  expect(suggestedServiceProduct({ name: 'Plan inicial', code: '', amountCop: 139900 }, [product])).toBeUndefined()
  expect(suggestedServiceProduct({ name: product.name, code: '', amountCop: 139900 }, [product, { ...product, id: 'duplicate' }])).toBeUndefined()
})
