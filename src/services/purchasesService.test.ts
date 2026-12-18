import { beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { allPurchaseIds } from './purchasesService'

vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn() } }))
beforeEach(() => vi.clearAllMocks())

it('resuelve las 249 facturas filtradas con una sola petición para la descarga', async () => {
  const ids = Array.from({ length: 249 }, (_, index) => String(index))
  vi.mocked(apiClient.get).mockResolvedValue({ data: { ids } })
  const filters = { search: 'Proveedor', from: '2026-12-01', to: '2026-12-31' }
  expect(await allPurchaseIds(filters)).toEqual(ids)
  expect(apiClient.get).toHaveBeenCalledTimes(1)
  expect(apiClient.get).toHaveBeenCalledWith('/purchases/ids', { params: filters })
})
