import { beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { allPurchaseIds, deletePurchases, listPurchases, listPurchaseImports, purchaseImportDetails, retryPurchaseImport } from './purchasesService'

vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn(), delete: vi.fn(), post: vi.fn() } }))
beforeEach(() => vi.clearAllMocks())

it('reintenta la importación elegida y deja la elección de las filas fallidas al servidor', async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'batch' } })
  expect(await retryPurchaseImport('batch/id')).toEqual({ id: 'batch' })
  expect(apiClient.post).toHaveBeenCalledExactlyOnceWith('/purchases/imports/batch%2Fid/retry')
})

it('elimina únicamente los IDs confirmados y devuelve el número de registros eliminados', async () => {
  const ids = ['document-a', 'document-b']
  vi.mocked(apiClient.delete).mockResolvedValue({ data: { deleted: 2 } })
  expect(await deletePurchases(ids)).toEqual({ deleted: 2 })
  expect(apiClient.delete).toHaveBeenCalledExactlyOnceWith('/purchases', { data: { ids } })
  expect(apiClient.get).not.toHaveBeenCalled()
})

it('propaga el rechazo del servidor para conservar la selección y permitir reintentar', async () => {
  const failure = new Error('Espera a que termine la carga')
  vi.mocked(apiClient.delete).mockRejectedValue(failure)
  await expect(deletePurchases(['document-a'])).rejects.toBe(failure)
})

it('conserva la importación al listar y seleccionar todos sus documentos para descargar', async () => {
  const filters = { search: '', from: '', to: '', importId: 'batch-id' }
  vi.mocked(apiClient.get).mockResolvedValue({ data: { ids: ['reused', 'new'], items: [], total: 2, page: 1 } })
  await listPurchases(filters)
  expect(apiClient.get).toHaveBeenCalledWith('/purchases', { params: { ...filters, page: 1 } })
  expect(await allPurchaseIds(filters)).toEqual(['reused', 'new'])
  expect(apiClient.get).toHaveBeenLastCalledWith('/purchases/ids', { params: filters })
})

it('consulta el historial paginado y abre la carga seleccionada', async () => {
  const history = { items: [{ id: 'batch', fileName: 'compras.xlsx' }], page: 2, total: 21 }
  vi.mocked(apiClient.get).mockResolvedValueOnce({ data: history }).mockResolvedValueOnce({ data: history.items[0] })
  expect(await listPurchaseImports(2)).toEqual(history)
  expect(apiClient.get).toHaveBeenCalledWith('/purchases/imports', { params: { page: 2 } })
  expect(await purchaseImportDetails('batch')).toEqual(history.items[0])
  expect(apiClient.get).toHaveBeenLastCalledWith('/purchases/imports/batch')
})

it('resuelve las 249 facturas filtradas con una sola petición para la descarga', async () => {
  const ids = Array.from({ length: 249 }, (_, index) => String(index))
  vi.mocked(apiClient.get).mockResolvedValue({ data: { ids } })
  const filters = { search: 'Proveedor', from: '2026-12-01', to: '2026-12-31' }
  expect(await allPurchaseIds(filters)).toEqual(ids)
  expect(apiClient.get).toHaveBeenCalledTimes(1)
  expect(apiClient.get).toHaveBeenCalledWith('/purchases/ids', { params: filters })
})

it.each(['ALL', 'EMITIDO', 'RECIBIDO'] as const)('envía la misma selección de documentos %s al resolver la descarga', async group => {
  vi.mocked(apiClient.get).mockResolvedValue({ data: { ids: ['a', 'b'] } })
  const filters = { search: '', from: '', to: '', group }
  expect(await allPurchaseIds(filters)).toEqual(['a', 'b'])
  expect(apiClient.get).toHaveBeenCalledWith('/purchases/ids', { params: filters })
})
