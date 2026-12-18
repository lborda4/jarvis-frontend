import { beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { allPurchaseIds } from './purchasesService'

vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn() } }))
const filters = { search: 'Proveedor', from: '2026-12-01', to: '2026-12-31' }
beforeEach(() => vi.clearAllMocks())

it('selecciona las 249 facturas filtradas de todas las páginas, sin el límite de 200', async () => {
  vi.mocked(apiClient.get).mockImplementation(async (_url, options) => {
    const page = options?.params.page as number
    return { data: { page, limit: 20, total: 249, items: Array.from({ length: Math.min(20, 249 - (page - 1) * 20) }, (_, index) => ({ id: String((page - 1) * 20 + index) })) } }
  })
  const progress = vi.fn()
  const ids = await allPurchaseIds(filters, progress)
  expect(ids.size).toBe(249)
  expect(ids.has('248')).toBe(true)
  expect(apiClient.get).toHaveBeenCalledTimes(13)
  expect(apiClient.get).toHaveBeenLastCalledWith('/purchases', { params: { ...filters, page: 13 } })
  expect(progress).toHaveBeenLastCalledWith(249, 249)
})

it('devuelve una selección vacía cuando no hay resultados', async () => {
  vi.mocked(apiClient.get).mockResolvedValue({ data: { page: 1, limit: 20, total: 0, items: [] } })
  expect((await allPurchaseIds(filters)).size).toBe(0)
  expect(apiClient.get).toHaveBeenCalledTimes(1)
})

it('interrumpe la selección si una página se repite en vez de devolver un resultado parcial como completo', async () => {
  vi.mocked(apiClient.get).mockImplementation(async (_url, options) => ({ data: { page: options?.params.page, limit: 20, total: 249, items: [{ id: 'same' }] } }))
  await expect(allPurchaseIds(filters)).rejects.toThrow('lista de compras cambió')
  expect(apiClient.get).toHaveBeenCalledTimes(2)
})

it('no consulta páginas si la vista ya se cerró', async () => {
  expect((await allPurchaseIds(filters, undefined, () => false)).size).toBe(0)
  expect(apiClient.get).not.toHaveBeenCalled()
})
