import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import * as CFB from 'cfb'
import type { JarvisTercero } from '../types/jarvis'
import { createSupportDocumentsTemplate, PREVIOUS_SALES_INVOICE_EXCEL_COLUMNS, SALES_INVOICE_EXCEL_COLUMNS_WITHOUT_ORDER, SALES_INVOICE_EXCEL_COLUMNS_WITH_CURRENCY, SALES_INVOICE_EXCEL_COLUMNS_WITHOUT_TAX_GROUPS } from './supportDocumentsExcel'
import { createSalesInvoicesTemplate, createSalesInvoicesTemplateFile, readSalesInvoicesWorkbook, resolveSalesCustomers, SALES_INVOICE_EXCEL_COLUMNS, LEGACY_SALES_INVOICE_EXCEL_COLUMNS, type SalesInvoiceImportCatalogs } from './salesInvoicesExcel'

const customer = { id: 'client', document_type: 'CC', document_number: '001234', name: 'Cliente', check_digit: null } as JarvisTercero
const catalogs: SalesInvoiceImportCatalogs = { currencies: ['COP'], paymentMethods: [{ id: 'cash', name: 'Efectivo', negotiation: 'CASH', nextpymeMethodId: 10, nextpymeMethodName: 'Efectivo' }, { id: 'credit', name: 'Crédito clientes', negotiation: 'CREDIT', nextpymeMethodId: 1, nextpymeMethodName: 'Otro' }], sellers: [{ id: 'ana', name: 'Ana' }, { id: 'luis', name: 'Luis' }], taxes: [{ id: 'iva', name: 'IVA', type: 'IVA', percentage: 19, category: 'IMPUESTO', catalogId: 1 }] }
const line = (changes: Record<number, unknown> = {}) => {
  const row: unknown[] = ['FV-1', '2026-11-07', 'CC', '001234', 'Servicio', 2, '1250,50', 'Efectivo']
  Object.entries(changes).forEach(([column, value]) => { row[Number(column)] = value })
  return row
}
function buffer(rows: unknown[][], edit?: (sheet: XLSX.WorkSheet) => void) {
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([[...LEGACY_SALES_INVOICE_EXCEL_COLUMNS]]), 'Facturas de venta')
  XLSX.utils.sheet_add_aoa(book.Sheets['Facturas de venta'], rows, { origin: 'A2' })
  edit?.(book.Sheets['Facturas de venta'])
  return XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}
const read = (rows: unknown[][]) => readSalesInvoicesWorkbook(buffer(rows), catalogs, [customer])
const modernCatalogs = { ...catalogs, products: [{ sku: '001', name: 'Mi producto' }] }
function modernBuffer(rows: unknown[][], edit?: (sheet: XLSX.WorkSheet) => void, options: SalesInvoiceImportCatalogs = modernCatalogs) {
  const book = createSalesInvoicesTemplate(options)
  XLSX.utils.sheet_add_aoa(book.Sheets['Facturas de venta'], rows, { origin: 'A2' })
  edit?.(book.Sheets['Facturas de venta'])
  return XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}
const modernLine = (changes: Record<string, unknown> = {}) => SALES_INVOICE_EXCEL_COLUMNS.map(header => {
  const values = {
  'Grupo de documento *': 'VENTA-A', 'Fecha de emisión *': '2026-11-19', 'Tipo de documento *': 'CC',
  'NIT / identificación *': '001234', 'Producto': '001', 'Descripción *': 'Mi producto', 'Cantidad *': 2,
  'Valor unitario *': 100, 'Forma de pago *': 'Efectivo', ...changes,
  } as Record<string, unknown>
  return values[header] ?? values[header.replace(/^(?:Por ítem|Global) · /, '')] ?? ''
})

describe('plantilla Excel de facturas de venta', () => {
  it('sigue leyendo las tarifas de la plantilla anterior sin etiquetas de grupo', () => {
    const book = XLSX.utils.book_new()
    const current = modernLine({ 'IVA (%)': 19 })
    const base = Object.fromEntries(SALES_INVOICE_EXCEL_COLUMNS.map((header, index) => [header.replace(/^(?:Por ítem|Global) · /, ''), current[index]]))
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([[...SALES_INVOICE_EXCEL_COLUMNS_WITHOUT_TAX_GROUPS], SALES_INVOICE_EXCEL_COLUMNS_WITHOUT_TAX_GROUPS.map(header => base[header] ?? '')]), 'Facturas de venta')
    const [row] = readSalesInvoicesWorkbook(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), modernCatalogs, [customer])
    expect(row.errors).toEqual([])
    expect(row.state.documentTotal).toBe(238)
    expect(row.state.lines[0].taxChargeId).toBe('iva')
  })
  it('distingue los impuestos por ítem de los globales con encabezados, colores y ayudas', () => {
    const sheet = createSalesInvoicesTemplate(modernCatalogs).Sheets['Facturas de venta']
    const cell = (header: string) => sheet[XLSX.utils.encode_cell({ r: 0, c: SALES_INVOICE_EXCEL_COLUMNS.indexOf(header) })]
    expect(SALES_INVOICE_EXCEL_COLUMNS.slice(11, 15)).toEqual(['Por ítem · IVA (%)', 'Por ítem · Retefuente (%)', 'Global · ReteICA (por mil)', 'Global · ReteIVA (%)'])
    expect(cell('Por ítem · IVA (%)').s.fill.fgColor.rgb).not.toBe(cell('Global · ReteIVA (%)').s.fill.fgColor.rgb)
    expect(cell('Por ítem · IVA (%)').c?.[0].t).toContain('Puede variar')
    expect(cell('Global · ReteIVA (%)').c?.[0].t).toContain('Repite la misma tarifa')
  })
  it('permite distintas tarifas por ítem y aplica las retenciones globales una sola vez', () => {
    const options = { ...modernCatalogs, taxes: [...modernCatalogs.taxes,
      { id: 'iva5', name: 'IVA 5', type: 'IVA', percentage: 5, category: 'IMPUESTO' as const, catalogId: 1 },
      { id: 'ret4', name: 'Retefuente 4', type: 'RETERENTA', percentage: 4, category: 'RETENCION' as const, catalogId: 2 },
      { id: 'ret2', name: 'Retefuente 2.5', type: 'RETERENTA', percentage: 2.5, category: 'RETENCION' as const, catalogId: 2 },
      { id: 'ica', name: 'ReteICA', type: 'RETEICA', percentage: 9.66, category: 'RETENCION' as const, catalogId: 3 },
      { id: 'riva', name: 'ReteIVA', type: 'RETEIVA', percentage: 15, category: 'RETENCION' as const, catalogId: 5 },
    ] }
    const global = { 'Global · ReteICA (por mil)': 9.66, 'Global · ReteIVA (%)': 15, 'Cantidad *': 1 }
    const rows = [modernLine({ ...global, 'Por ítem · IVA (%)': 19, 'Por ítem · Retefuente (%)': 4 }), modernLine({ ...global, 'Por ítem · IVA (%)': 5, 'Por ítem · Retefuente (%)': 2.5 })]
    const [row] = readSalesInvoicesWorkbook(modernBuffer(rows, undefined, options), options, [customer])
    expect(row.errors).toEqual([])
    expect(row.state.lines.map(item => [item.taxChargeId, item.taxRetentionId])).toEqual([['iva', 'ret4'], ['iva5', 'ret2']])
    expect(row.state).toMatchObject({ reteIcaId: 'ica', reteIvaId: 'riva', documentTotal: 211.97 })
    const [invalid] = readSalesInvoicesWorkbook(modernBuffer([rows[0], modernLine({ ...global, 'Global · ReteIVA (%)': '' })], undefined, options), options, [customer])
    expect(invalid.status).toBe('invalid')
    expect(invalid.errors.join(' ')).toContain('retenciones globales')
  })
  it('no incluye Moneda y usa COP incluso con un catálogo sin monedas', () => {
    expect(SALES_INVOICE_EXCEL_COLUMNS).not.toContain('Moneda')
    const [row] = readSalesInvoicesWorkbook(modernBuffer([modernLine()]), { ...modernCatalogs, currencies: [] }, [customer])
    expect(row.errors).toEqual([])
    expect(row.state.currency).toBe('COP')
  })
  it('lee la plantilla anterior con moneda y orden conservando la orden y usando COP', () => {
    const book = XLSX.utils.book_new()
    const base = Object.fromEntries(SALES_INVOICE_EXCEL_COLUMNS.map((header, index) => [header, modernLine()[index]]))
    const values = { ...base, Moneda: 'USD', 'Prefijo de la orden de compra': 'OC', 'Consecutivo de la orden de compra': '00123', 'Fecha de la orden de compra': '2026-11-18' } as Record<string, unknown>
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([[...SALES_INVOICE_EXCEL_COLUMNS_WITH_CURRENCY], SALES_INVOICE_EXCEL_COLUMNS_WITH_CURRENCY.map(header => values[header] ?? '')]), 'Facturas de venta')
    const [row] = readSalesInvoicesWorkbook(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), modernCatalogs, [customer])
    expect(row.errors).toEqual([])
    expect(row.state.currency).toBe('COP')
    expect(row.state.purchaseOrder).toEqual({ prefix: 'OC', consecutive: '00123', issueDate: '2026-11-18' })
  })
  it.each(['2026-11-18', '18/11/2026', 46344])('importa la orden opcional y conserva ceros iniciales con fecha %s', date => {
    const input = modernBuffer([modernLine({ 'Prefijo de la orden de compra': 'OC', 'Consecutivo de la orden de compra': '00123', 'Fecha de la orden de compra': date })])
    const [row] = readSalesInvoicesWorkbook(input, modernCatalogs, [customer])
    expect(row.errors).toEqual([])
    expect(row.state.purchaseOrder).toEqual({ prefix: 'OC', consecutive: '00123', issueDate: '2026-11-18' })
  })
  it('permite dejar los tres campos de orden vacíos y leer la plantilla anterior sin orden', () => {
    expect(readSalesInvoicesWorkbook(modernBuffer([modernLine()]), modernCatalogs, [customer])[0].state.purchaseOrder).toBeUndefined()
    const book = XLSX.utils.book_new()
    const base = Object.fromEntries(SALES_INVOICE_EXCEL_COLUMNS.map((header, index) => [header, modernLine()[index]]))
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([[...SALES_INVOICE_EXCEL_COLUMNS_WITHOUT_ORDER], SALES_INVOICE_EXCEL_COLUMNS_WITHOUT_ORDER.map(header => base[header] ?? '')]), 'Facturas de venta')
    const [row] = readSalesInvoicesWorkbook(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), modernCatalogs, [customer])
    expect(row.errors).toEqual([])
    expect(row.state.purchaseOrder).toBeUndefined()
  })
  it.each([
    { 'Prefijo de la orden de compra': 'OC' },
    { 'Fecha de la orden de compra': '31/02/2026', 'Prefijo de la orden de compra': 'OC', 'Consecutivo de la orden de compra': '001' },
  ])('rechaza una orden incompleta o con fecha inválida: %j', order => {
    const [row] = readSalesInvoicesWorkbook(modernBuffer([modernLine(order)]), modernCatalogs, [customer])
    expect(row.status).toBe('invalid')
    expect(row.errors.join(' ')).toContain('orden de compra')
  })
  it('exige la misma orden en los ítems de una factura y rechaza fórmulas en sus campos', () => {
    const order = { 'Prefijo de la orden de compra': 'OC', 'Consecutivo de la orden de compra': '00123', 'Fecha de la orden de compra': '2026-11-18' }
    const [different] = readSalesInvoicesWorkbook(modernBuffer([modernLine(order), modernLine({ ...order, 'Consecutivo de la orden de compra': '002' })]), modernCatalogs, [customer])
    expect(different.errors.join(' ')).toContain('deben coincidir')
    const [formula] = readSalesInvoicesWorkbook(modernBuffer([modernLine(order)], sheet => { sheet.T2 = { t: 'n', v: 123, f: '100+23' } }), modernCatalogs, [customer])
    expect(formula.errors.join(' ')).toContain('fórmulas')
  })
  it('acepta 200 registros y rechaza 201 aunque pertenezcan a la misma factura', () => {
    const rows = Array.from({ length: 200 }, () => line())
    expect(read(rows)[0].sourceRows).toHaveLength(200)
    expect(() => read([...rows, line()])).toThrow('Solo se pueden subir 200 registros por archivo.')
  })
  it('muestra código y nombre en el desplegable y guarda solo el código original', () => {
    const book = createSalesInvoicesTemplate(modernCatalogs)
    const range = book.Workbook!.Names!.find(item => item.Name === 'CodigosProductosVenta')!.Ref
    const first = range.split('!')[1].split(':')[0].replaceAll('$', '')
    expect(book.Sheets['Facturas de venta'][first].v).toBe('001 - Mi producto')
    const [row] = readSalesInvoicesWorkbook(modernBuffer([modernLine({ Producto: '001 - Mi producto' })]), modernCatalogs, [customer])
    expect(row.errors).toEqual([])
    expect(row.state.lines[0].code).toBe('001')
    expect(row.state.lines[0].productSearch).toBe('001')
  })
  it('conserva los códigos con guiones y nombres con separadores sin dividirlos', () => {
    const options = { ...modernCatalogs, products: [{ sku: 'AB-001', name: 'Servicio - Especial' }] }
    const [row] = readSalesInvoicesWorkbook(modernBuffer([modernLine({ Producto: 'AB-001 - Servicio - Especial' })], undefined, options), options, [customer])
    expect(row.errors).toEqual([])
    expect(row.state.lines[0].code).toBe('AB-001')
  })
  it('continúa leyendo los archivos anteriores con las tres columnas de notas', () => {
    const book = XLSX.utils.book_new()
    const values: Record<string, unknown> = { 'Nota del ítem': 'Detalle anterior', 'Nota de encabezado': 'Encabezado anterior', 'Nota al pie': 'Pie anterior' }
    const base = Object.fromEntries(SALES_INVOICE_EXCEL_COLUMNS.map((header, index) => [header, modernLine()[index]]))
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([[...PREVIOUS_SALES_INVOICE_EXCEL_COLUMNS], PREVIOUS_SALES_INVOICE_EXCEL_COLUMNS.map(header => values[header] ?? base[header] ?? '')]), 'Facturas de venta')
    const [row] = readSalesInvoicesWorkbook(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), modernCatalogs, [customer])
    expect(row.errors).toEqual([])
    expect(row.state).toMatchObject({ headNote: 'Encabezado anterior', footNote: 'Pie anterior' })
    expect(row.state.lines[0].notes).toBe('Detalle anterior')
  })
  it('genera una sola hoja de ventas con ocho obligatorios, ejemplo y catálogos ocultos', () => {
    const book = XLSX.read(createSalesInvoicesTemplateFile(catalogs), { type: 'array', cellNF: true, cellStyles: true })
    expect(book.SheetNames).toEqual(['Facturas de venta'])
    expect(SALES_INVOICE_EXCEL_COLUMNS.filter(header => header.endsWith('*'))).toHaveLength(8)
    expect(book.Sheets['Facturas de venta'].D2.z).toBe('@')
    expect(book.Sheets['Facturas de venta'].R201.z).toBe('@')
    for (const removed of ['Nota del ítem', 'Nota de encabezado', 'Nota al pie']) expect(SALES_INVOICE_EXCEL_COLUMNS).not.toContain(removed)
    expect(book.Sheets['Facturas de venta'].A2.v).toBe('FV-001')
    expect(book.Sheets['Facturas de venta']['!cols']?.slice(SALES_INVOICE_EXCEL_COLUMNS.length).every(column => column.hidden)).toBe(true)
    const sellerRange = book.Workbook!.Names!.find(item => item.Name === 'VendedoresVenta')!
    expect(sellerRange.Ref).toContain("'Facturas de venta'!")
  })
  it('agrupa ítems y conserva los importes, el cliente y un estado editable', () => {
    const [row] = read([line(), line({ 4: 'Otro servicio', 5: 1, 6: 100 })])
    expect(row.status).toBe('ready')
    expect(row.state.selectedCustomer?.name).toBe('Cliente')
    expect(row.identification).toBe('001234')
    expect(row.state.lines).toHaveLength(2)
    expect(row.state.documentTotal).toBe(2601)
    expect(row.state.paymentEntries[0]).toMatchObject({ methodId: 'cash', amount: '2601', automatic: true })
  })
  it('incluye ocho desplegables reales en el archivo de Excel y congela los encabezados', () => {
    const buffer = createSalesInvoicesTemplateFile(modernCatalogs)
    const archive = CFB.read(new Uint8Array(buffer), { type: 'buffer' })
    const xml = new TextDecoder().decode(new Uint8Array(CFB.find(archive, '/xl/worksheets/sheet1.xml')!.content))
    for (const name of ['TiposIdentificacionVenta', 'FormasPagoVenta', 'TarifasIVAVenta', 'TarifasRetefuenteVenta', 'TarifasReteICAVenta', 'TarifasReteIVAVenta', 'CodigosProductosVenta', 'VendedoresVenta']) expect(xml).toContain(`<formula1>${name}</formula1>`)
    expect(xml).not.toContain('MonedasVenta')
    expect(xml).toContain('errorStyle="stop"')
    expect(xml).toContain('state="frozen"')
    expect(xml).toContain('sqref="Q2:Q201"')
  })
  it('importa la plantilla nueva agrupando productos y conserva moneda, vendedores y tarifas sin las notas retiradas', () => {
    const changes = { 'Moneda': 'COP', 'Vendedores': 'Ana', 'Nota de encabezado': 'Encabezado', 'Nota al pie': 'Pie', 'IVA (%)': 19 }
    const input = modernBuffer([modernLine({ ...changes, 'Nota del ítem': 'Nota producto' }), modernLine({ ...changes, 'Descripción *': 'Otro producto', 'Cantidad *': 1 })])
    const [row] = readSalesInvoicesWorkbook(input, modernCatalogs, [customer])
    expect(row.errors).toEqual([])
    expect(row.sourceRows).toEqual([2, 3])
    expect(row.identification).toBe('001234')
    expect(row.state).toMatchObject({ documentTotal: 357, currency: 'COP', selectedSellers: [{ id: 'ana', name: 'Ana' }], headNote: '', footNote: '' })
    expect(row.state.lines[0]).toMatchObject({ code: '001', taxChargeId: 'iva', taxPercent: '19' })
    expect(row.state.lines[0].notes).toBeUndefined()
    expect(row.state.lines).toHaveLength(2)
  })
  it('valida productos, vendedores y fórmulas de la plantilla nueva antes de guardar', () => {
    const input = modernBuffer([modernLine({ 'Producto': 'NO-EXISTE', 'Moneda': 'XYZ', 'Vendedores': 'Ajeno' }), modernLine({ 'Grupo de documento *': 'B' })], sheet => { sheet.Q3 = { t: 's', v: 'Nota', f: '"Nota"' } })
    const rows = readSalesInvoicesWorkbook(input, modernCatalogs, [customer])
    expect(rows.every(row => row.status === 'invalid')).toBe(true)
    expect(rows[0].errors).toHaveLength(2)
    expect(rows[1].errors.join(' ')).toContain('fórmulas')
  })
  it('conserva los catálogos ocultos sin contarlos como filas y rechaza columnas extra visibles', () => {
    const options = { ...modernCatalogs, products: Array.from({ length: 1100 }, (_, i) => ({ sku: `P${i}` })) }
    const input = modernBuffer([modernLine({ 'Producto': 'P1099' })], undefined, options)
    expect(readSalesInvoicesWorkbook(input, options, [customer])).toHaveLength(1)
    const invalid = modernBuffer([modernLine()], sheet => { sheet['!cols']![SALES_INVOICE_EXCEL_COLUMNS.length].hidden = false })
    expect(() => readSalesInvoicesWorkbook(invalid, modernCatalogs, [customer])).toThrow('formato')
  })
  it('conserva los vendedores, notas, descuento e IVA elegidos en la factura', () => {
    const [row] = read([line({ 5: 1, 6: 100, 11: 10, 12: 19, 18: 'Luis;Ana;ANA', 19: 'Encabezado', 20: 'Nota al pie' })])
    expect(row.errors).toEqual([])
    expect(row.state).toMatchObject({ selectedSellers: catalogs.sellers, headNote: 'Encabezado', footNote: 'Nota al pie', documentTotal: 107.1 })
    expect(row.state.lines[0]).toMatchObject({ discount: '10', taxChargeId: 'iva', taxPercent: '19' })
  })
  it('bloquea clientes faltantes y permite volver a validarlos tras crearlos', () => {
    const rows = readSalesInvoicesWorkbook(buffer([line()]), catalogs, [])
    expect(rows[0].status).toBe('missing_supplier')
    expect(rows[0].message).toContain('facturas de venta')
    expect(resolveSalesCustomers(rows, [customer])[0].status).toBe('ready')
    expect(resolveSalesCustomers(rows, [{ ...customer, document_type: 'NIT' }])[0].status).toBe('missing_supplier')
  })
  it('valida el vencimiento y la forma de pago a crédito', () => {
    expect(read([line({ 7: 'Crédito clientes' })])[0].status).toBe('invalid')
    const [row] = read([line({ 7: 'Crédito clientes', 8: '2026-12-07' })])
    expect(row.errors).toEqual([])
    expect(row.state.paymentFormId).toBe('2')
    expect(row.state.paymentEntries[0].methodId).toBe('credit')
  })
  it('usa COP al leer archivos antiguos con otra moneda', () => {
    const [row] = readSalesInvoicesWorkbook(buffer([line({ 9: 'USD' })]), { ...catalogs, currencies: ['COP', 'USD'] }, [customer])
    expect(row.errors).toEqual([])
    expect(row.state.currency).toBe('COP')
  })
  it('no asigna vendedores desconocidos o ambiguos', () => {
    expect(read([line({ 18: 'Desconocido' })])[0].status).toBe('invalid')
    const ambiguous = { ...catalogs, sellers: [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Ana' }] }
    expect(readSalesInvoicesWorkbook(buffer([line({ 18: 'Ana' })]), ambiguous, [customer])[0].status).toBe('invalid')
  })
  it('exige que vendedores y notas coincidan en los ítems de una misma referencia', () => {
    expect(read([line({ 18: 'Ana' }), line({ 18: 'Luis' })])[0].errors.join(' ')).toContain('vendedores')
    expect(read([line({ 19: 'Nota' }), line({ 19: 'Diferente' })])[0].status).toBe('invalid')
  })
  it('rechaza plantillas de soporte, encabezados alterados y fórmulas', () => {
    const support = createSupportDocumentsTemplate(catalogs)
    expect(() => readSalesInvoicesWorkbook(XLSX.write(support, { type: 'array', bookType: 'xlsx' }), catalogs, [])).toThrow('hoja Facturas de venta')
    expect(() => readSalesInvoicesWorkbook(buffer([], sheet => { sheet.A1.v = 'Otro' }), catalogs, [])).toThrow('encabezados')
    expect(readSalesInvoicesWorkbook(buffer([line()], sheet => { sheet.S2 = { t: 's', f: '"Ana"', v: 'Ana' } }), catalogs, [customer])[0].status).toBe('invalid')
  })
})
