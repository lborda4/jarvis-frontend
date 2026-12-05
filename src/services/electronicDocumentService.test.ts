import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ElectronicDocumentListResponse } from '../types/electronicDocument'
import { apiClient } from './apiClient'
import XLSX from 'xlsx-js-style'
import { buildElectronicDocumentListFilters } from '../utils/buildElectronicDocumentListFilters'
import { EMPTY_SUPPORT_DOCUMENT_COLUMN_FILTERS } from '../types/supportDocumentTableFilters'
import { buildPurchaseInvoicePeriodWorkbook, resolveExportDisplayPeriod } from '../utils/purchaseInvoicePeriodExport'
import {
  fetchElectronicDocuments,
  fetchAllElectronicDocuments,
  fetchImportedDocuments,
  invalidateElectronicDocumentsCache,
  peekElectronicDocuments,
} from './electronicDocumentService'
import { invalidateQueryCache, setActiveCompanyId } from './queryCache'

vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn() } }))

it('exporta todas las páginas de SIIGO sin excluir meses anteriores y conserva filas y totales en el Excel', async () => {
  vi.resetAllMocks()
  invalidateQueryCache()
  setActiveCompanyId('company-export')
  const documents = Array.from({ length: 101 }, (_, index) => ({
    id: `purchase-${index}`, invoiceNumber: `FV${index + 1}`, supplierName: 'Proveedor de prueba',
    supplierNit: '900123456', issueDate: index < 100 ? '2026-11-30' : '2026-12-01',
    documentSubtotal: 100, documentIva: 19, total: 119,
  }))
  vi.mocked(apiClient.get)
    .mockResolvedValueOnce({ data: { items: documents.slice(0, 100), total: 101, page: 1, limit: 100 } })
    .mockResolvedValueOnce({ data: { items: documents.slice(100), total: 101, page: 2, limit: 100 } })
  const filters = buildElectronicDocumentListFilters({
    provider: 'SIIGO', electronicDocumentType: 'PURCHASE_INVOICE',
    columnFilters: EMPTY_SUPPORT_DOCUMENT_COLUMN_FILTERS, selectedSupplierNits: [],
  })
  const exported = await fetchAllElectronicDocuments(filters)
  expect(exported).toHaveLength(101)
  expect(apiClient.get).toHaveBeenCalledTimes(2)
  for (const [, request] of vi.mocked(apiClient.get).mock.calls) {
    expect(request?.params).toMatchObject({ provider: 'SIIGO', electronicDocumentType: 'PURCHASE_INVOICE' })
    expect(request?.params.issueDateFrom).toBeUndefined()
    expect(request?.params.issueDateTo).toBeUndefined()
  }
  const period = resolveExportDisplayPeriod({ documents: exported, usedDefaultMonth: false })
  expect(period).toEqual({ from: '2026-11-30', to: '2026-12-01' })
  const workbook = buildPurchaseInvoicePeriodWorkbook({
    documents: exported, company: { name: 'Empresa', nit: '902086460' },
    periodFrom: period.from, periodTo: period.to,
  })
  const file = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
  const sheet = XLSX.read(file, { type: 'array' }).Sheets['Compras-por-prov']
  expect(sheet.D7.v).toBe('Proveedor de prueba')
  expect(sheet.F7.v).toBe('30/11/2026')
  expect(sheet.F107.v).toBe('01/12/2026')
  expect(sheet.L108.v).toBe(12019)
})

describe('actualizar documentos después de la clasificación de IA', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    invalidateQueryCache()
    setActiveCompanyId('company-test')
  })

  it('descarta el listado sin cuentas y vuelve a consultar todas las páginas cacheadas', async () => {
    const empty = { items: [] } as unknown as ElectronicDocumentListResponse
    const classified = {
      items: [{ id: 'EFPE9690', items: [{ accountMapping: { code: '51953001' } }] }],
    } as unknown as ElectronicDocumentListResponse
    vi.mocked(apiClient.get).mockResolvedValue({ data: empty })
    await fetchElectronicDocuments({ page: 1 })
    await fetchElectronicDocuments({ page: 2 })
    vi.mocked(apiClient.get).mockResolvedValue({ data: classified })
    expect(await fetchElectronicDocuments({ page: 1 })).toBe(empty)

    invalidateElectronicDocumentsCache()

    expect(peekElectronicDocuments({ page: 1 })).toBeUndefined()
    expect(peekElectronicDocuments({ page: 2 })).toBeUndefined()
    expect(await fetchElectronicDocuments({ page: 1 })).toBe(classified)
    expect(apiClient.get).toHaveBeenCalledTimes(3)
  })
})


describe('consultar el lote importado por IDs', () => {
  beforeEach(() => { vi.resetAllMocks(); invalidateQueryCache(); setActiveCompanyId('company-test') })
  it('consulta más de cien documentos en lotes y recupera IDs antiguos fuera de la primera página', async () => {
    const ids = Array.from({ length: 205 }, (_, index) => 'document-' + index)
    for (let offset = 0; offset < ids.length; offset += 100) {
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: {
        items: [...ids.slice(offset, offset + 100).map((id) => ({ id })), { id: 'not-requested' }],
      } })
    }
    const result = await fetchImportedDocuments([...ids, ids[0], ' '], 'PURCHASE_INVOICE')
    expect(result.map(({ id }) => id)).toEqual(ids)
    expect(apiClient.get).toHaveBeenCalledTimes(3)
    expect(vi.mocked(apiClient.get).mock.calls.map(([, config]) => config?.params.documentIds.split(',').length)).toEqual([100, 100, 5])
    expect(apiClient.get).toHaveBeenLastCalledWith('/electronic-documents', expect.objectContaining({
      params: expect.objectContaining({ documentIds: ids.slice(200).join(','), page: 1, limit: 100 }),
    }))
  })
  it('consulta al servidor en cada sondeo, aunque exista caché para el lote', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { items: [{ id: 'old-document', aiConfidence: null }] } })
      .mockResolvedValueOnce({ data: { items: [{ id: 'old-document', aiConfidence: 85 }] } })
    expect((await fetchImportedDocuments(['old-document'], 'PURCHASE_INVOICE'))[0].aiConfidence).toBeNull()
    expect((await fetchImportedDocuments(['old-document'], 'PURCHASE_INVOICE'))[0].aiConfidence).toBe(85)
    expect(apiClient.get).toHaveBeenCalledTimes(2)
  })
})

describe('aislar documentos por integración', () => {
  beforeEach(() => { vi.resetAllMocks(); invalidateQueryCache(); setActiveCompanyId('company-test') })
  it('mantiene respuestas y cachés independientes para SIIGO y JARVIS', async () => {
    const siigo = { items: [{ id: 'siigo-doc' }] } as unknown as ElectronicDocumentListResponse
    const jarvis = { items: [{ id: 'jarvis-doc' }] } as unknown as ElectronicDocumentListResponse
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: siigo }).mockResolvedValueOnce({ data: jarvis })
    expect(await fetchElectronicDocuments({ provider: 'SIIGO' })).toBe(siigo)
    expect(await fetchElectronicDocuments({ provider: 'JARVIS' })).toBe(jarvis)
    expect(peekElectronicDocuments({ provider: 'SIIGO' })).toBe(siigo)
    expect(peekElectronicDocuments({ provider: 'JARVIS' })).toBe(jarvis)
    expect(vi.mocked(apiClient.get).mock.calls.map(([, options]) => options?.params.provider)).toEqual(['SIIGO', 'JARVIS'])
  })
  it('conserva la integración durante el seguimiento del lote', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { items: [{ id: 'doc' }] } })
    await fetchImportedDocuments(['doc'], 'PURCHASE_INVOICE', 'JARVIS')
    expect(apiClient.get).toHaveBeenCalledWith('/electronic-documents', expect.objectContaining({ params: expect.objectContaining({ provider: 'JARVIS' }) }))
  })
})
