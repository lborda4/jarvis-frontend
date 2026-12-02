import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as XLSX from 'xlsx'
import * as CFB from 'cfb'
import type { JarvisTercero } from '../types/jarvis'
import { apiClient } from './apiClient'
import { setActiveCompanyId } from './queryCache'
import { assignSupportDraftIds } from './supportDocumentsImportService'
import { assignSalesDraftIds, downloadSalesImportTemplate, fetchSalesImportCatalogs, MissingSalesCustomersError, saveImportedSalesInvoices } from './salesInvoicesImportService'
import { LEGACY_SALES_INVOICE_EXCEL_COLUMNS, readSalesInvoicesWorkbook } from '../utils/salesInvoicesExcel'
import { triggerBrowserDownload } from '../utils/downloadFile'

vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn(), put: vi.fn(), post: vi.fn() }, getApiErrorMessage: (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback }))
vi.mock('../utils/downloadFile', () => ({ triggerBrowserDownload: vi.fn() }))
const customer = { id: 'client', document_type: 'NIT', document_number: '900123', name: 'Cliente' } as JarvisTercero
function rows(references = ['FV-1']) {
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([[...LEGACY_SALES_INVOICE_EXCEL_COLUMNS]]), 'Facturas de venta')
  XLSX.utils.sheet_add_aoa(book.Sheets['Facturas de venta'], references.map(reference => [reference, '2026-11-07', 'NIT', '900123', 'Servicio', 1, 100, 'Efectivo']), { origin: 'A2' })
  return readSalesInvoicesWorkbook(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), { currencies: ['COP'], taxes: [], paymentMethods: [{ id: 'cash', name: 'Efectivo', negotiation: 'CASH', nextpymeMethodId: 10, nextpymeMethodName: 'Efectivo' }] }, [customer])
}
describe('guardado masivo de facturas de venta', () => {
  beforeEach(() => {
    vi.resetAllMocks(); setActiveCompanyId(null); setActiveCompanyId('company-a')
    vi.mocked(apiClient.get).mockImplementation(async url => ({ data: { items: url === '/integrations/jarvis/terceros' ? [customer] : [] } }))
    vi.mocked(apiClient.put).mockResolvedValue({ data: {} })
  })
  it('guarda una factura editable como ELECTRONIC_INVOICE y consulta únicamente sus borradores', async () => {
    const result = await saveImportedSalesInvoices(rows(), vi.fn())
    expect(result[0].status).toBe('saved')
    expect(apiClient.get).toHaveBeenCalledWith('/integrations/jarvis/drafts', { params: { kind: 'ELECTRONIC_INVOICE' } })
    expect(apiClient.put).toHaveBeenCalledWith(`/integrations/jarvis/drafts/${result[0].draftId}`, { documentKind: 'ELECTRONIC_INVOICE', state: expect.objectContaining({ selectedCustomer: expect.objectContaining({ id: 'client' }), importReference: 'FV-1', importSource: 'sales-excel-v1', documentTotal: 100 }) })
    expect(apiClient.post).not.toHaveBeenCalled()
  })
  it('aísla referencias entre facturas de venta, documentos soporte y empresas', async () => {
    const sales = await assignSalesDraftIds(rows(), 'company-a')
    const support = await assignSupportDraftIds(rows(), 'company-a')
    expect(sales[0].draftId).not.toBe(support[0].draftId)
    expect(sales[0].draftId).toBe((await assignSalesDraftIds(sales, 'company-a'))[0].draftId)
    expect(sales[0].draftId).not.toBe((await assignSalesDraftIds(rows(), 'company-a'))[0].draftId)
    expect(sales[0].draftId).not.toBe((await assignSalesDraftIds(rows(), 'company-b'))[0].draftId)
  })
  it('crea facturas diferentes al volver a cargar el grupo 1 y conserva el ID al reintentar', async () => {
    const first = await saveImportedSalesInvoices(await assignSalesDraftIds(rows(['1']), 'company-a'), vi.fn())
    vi.mocked(apiClient.get).mockImplementation(async url => ({ data: { items: url === '/integrations/jarvis/terceros' ? [customer] : [{ id: first[0].draftId }] } }))
    const second = await saveImportedSalesInvoices(await assignSalesDraftIds(rows(['1']), 'company-a'), vi.fn())
    expect(second[0].status).toBe('saved')
    expect(second[0].draftId).not.toBe(first[0].draftId)
    expect((await assignSalesDraftIds(second, 'company-a'))[0].draftId).toBe(second[0].draftId)
    expect(apiClient.put).toHaveBeenCalledTimes(2)
  })
  it('no guarda ninguna factura si un cliente falta al revalidar en el servidor', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { items: [] } })
    await expect(saveImportedSalesInvoices(rows(['FV-1', 'FV-2']), vi.fn())).rejects.toBeInstanceOf(MissingSalesCustomersError)
    await expect(saveImportedSalesInvoices(rows(), vi.fn())).rejects.toThrow('facturas de venta')
    expect(apiClient.put).not.toHaveBeenCalled()
    expect(apiClient.post).not.toHaveBeenCalled()
  })
  it('omite referencias guardadas sin sobrescribirlas', async () => {
    const input = await assignSalesDraftIds(rows(), 'company-a')
    vi.mocked(apiClient.get).mockImplementation(async url => ({ data: { items: url === '/integrations/jarvis/terceros' ? [customer] : [{ id: input[0].draftId }] } }))
    expect((await saveImportedSalesInvoices(input, vi.fn()))[0].status).toBe('duplicate')
    expect(apiClient.put).not.toHaveBeenCalled()
  })
  it('mantiene los resultados parciales y reintenta solamente los pendientes con el mismo ID', async () => {
    vi.mocked(apiClient.put).mockRejectedValueOnce(new Error('Sin conexión'))
    const first = await saveImportedSalesInvoices(rows(['FV-1', 'FV-2']), vi.fn())
    expect(first.map(row => row.status)).toEqual(['failed', 'saved'])
    vi.mocked(apiClient.put).mockClear()
    const second = await saveImportedSalesInvoices(first, vi.fn())
    expect(apiClient.put).toHaveBeenCalledTimes(1)
    expect(second[0].draftId).toBe(first[0].draftId)
    expect(second.every(row => row.status === 'saved')).toBe(true)
  })
  it('actualiza los vendedores guardados y bloquea vendedores que ya no existen', async () => {
    const input = rows(); input[0].state.selectedSellers = [{ id: 'seller', name: 'Nombre antiguo' }]
    await expect(saveImportedSalesInvoices(input, vi.fn())).rejects.toThrow('vendedor')
    expect(apiClient.put).not.toHaveBeenCalled()
    vi.mocked(apiClient.get).mockImplementation(async url => ({ data: { items: url === '/integrations/jarvis/terceros' ? [customer] : url === '/integrations/jarvis/sellers' ? [{ id: 'seller', name: 'Nombre actual' }] : [] } }))
    const result = await saveImportedSalesInvoices(input, vi.fn())
    expect(result[0].state.selectedSellers).toEqual([{ id: 'seller', name: 'Nombre actual' }])
  })
  it('consulta vendedores al preparar los catálogos de ventas', async () => {
    vi.mocked(apiClient.get).mockImplementation(async url => ({ data: url === '/integrations/jarvis/catalogs' ? { taxes: [], currencies: [] } : { items: [] } }))
    const catalogs = await fetchSalesImportCatalogs()
    expect(catalogs.sellers).toEqual([])
    expect(apiClient.get).toHaveBeenCalledWith('/integrations/jarvis/sellers')
  })
  it('detiene los guardados si cambia la empresa activa', async () => {
    vi.mocked(apiClient.get).mockImplementation(async () => { setActiveCompanyId('company-b'); return { data: { items: [] } } })
    await expect(saveImportedSalesInvoices(rows(), vi.fn())).rejects.toThrow('empresa activa cambió')
    expect(apiClient.put).not.toHaveBeenCalled()
  })
  it('descarga una sola hoja con productos, vendedores y formas de pago, sin catálogo de monedas', async () => {
    vi.mocked(apiClient.get).mockImplementation(async url => ({ data: url === '/integrations/jarvis/catalogs' ? { taxes: [], currencies: [{ code: 'USD' }] }
      : { items: url === '/integrations/jarvis/sellers' ? [{ id: 'seller', name: 'Ana' }]
        : url === '/products' ? [{ sku: '00042', name: 'Mi producto' }]
          : url === '/integrations/jarvis/payment-methods' ? [{ id: 'cash', name: 'Mi efectivo', negotiation: 'CASH', nextpymeMethodId: 10, nextpymeMethodName: 'Efectivo' }] : [] } }))
    await downloadSalesImportTemplate()
    const [blob, filename] = vi.mocked(triggerBrowserDownload).mock.calls[0]
    expect(filename).toBe('plantilla-facturas-venta-jarvis.xlsx')
    const buffer = await blob.arrayBuffer()
    const book = XLSX.read(buffer, { type: 'array' })
    expect(book.SheetNames).toEqual(['Facturas de venta'])
    const sheet = book.Sheets['Facturas de venta']
    const catalogValue = (name: string, offset = 0) => {
      const reference = book.Workbook!.Names!.find(item => item.Name === name)!.Ref
      const start = XLSX.utils.decode_cell(reference.split('!')[1].split(':')[0].replaceAll('$', ''))
      return sheet[XLSX.utils.encode_cell({ r: start.r + offset, c: start.c })].v
    }
    expect(catalogValue('CodigosProductosVenta')).toBe('00042 - Mi producto')
    expect(book.Workbook!.Names!.some(item => item.Name === 'MonedasVenta')).toBe(false)
    expect(catalogValue('VendedoresVenta')).toBe('Ana')
    const archive = CFB.read(new Uint8Array(buffer), { type: 'buffer' })
    const xml = new TextDecoder().decode(new Uint8Array(CFB.find(archive, '/xl/worksheets/sheet1.xml')!.content))
    for (const name of ['CodigosProductosVenta', 'VendedoresVenta', 'FormasPagoVenta']) expect(xml).toContain(`<formula1>${name}</formula1>`)
    expect(xml).not.toContain('MonedasVenta')
  })
  it('no descarga la plantilla con datos de otra empresa si cambia durante la consulta', async () => {
    vi.mocked(apiClient.get).mockImplementation(async url => {
      setActiveCompanyId('company-b')
      return { data: url === '/integrations/jarvis/catalogs' ? { taxes: [], currencies: [] } : { items: [] } }
    })
    await expect(downloadSalesImportTemplate()).rejects.toThrow('empresa activa cambió')
    expect(triggerBrowserDownload).not.toHaveBeenCalled()
  })
})
