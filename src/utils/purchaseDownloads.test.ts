import { describe, expect, it } from 'vitest'
import XLSX from 'xlsx-js-style'
import * as CFB from 'cfb'
import { buildDetailedPurchasesWorkbook, writeDetailedPurchasesWorkbook, buildPurchasesZip, purchaseArchiveName } from './purchaseDownloads'
import type { PurchaseInvoiceDownload } from '../types/electronicDocument'
const invoice = {
  cufe: 'a'.repeat(96), invoiceNumber: 'FV-1', issueDate: '2026-12-01', currency: 'COP',
  issuer: { name: 'Proveedor', documentNumber: '900123456' },
  buyer: { name: 'Empresa que descarga', documentNumber: '901987654' },
  items: [
    { code: 'A', description: 'Producto A', quantity: 2, unitValue: 100, discount: 0, ivaPercentage: 19, ivaAmount: 38, total: 200 },
    { code: 'B', description: 'Producto B', quantity: 1, unitValue: 50, discount: 0, ivaPercentage: 0, ivaAmount: 0, total: 50 },
  ], subtotal: 250, iva: 38, total: 288, withholdings: [],
} as unknown as PurchaseInvoiceDownload
describe('descargas de Tu token', () => {
  it('omite códigos inválidos de impuestos y retenciones sin crear columnas adicionales ni modificar los datos originales', () => {
    const invalidCodes = ['ZZ', '99', '', undefined]
    const doc = { ...invoice,
      items: [{ ...invoice.items[0], taxes: [
        ...invalidCodes.map(dianTaxCode => ({ type: `Impuesto omitido ${dianTaxCode}`, dianTaxCode, percentage: 10, amount: 1000 })),
        { type: 'ICUI', dianTaxCode: '35', percentage: 20, amount: 40 },
      ] }],
      withholdings: [
        ...invalidCodes.map(dianTaxCode => ({ name: `Retención omitida ${dianTaxCode}`, dianTaxCode, percentage: 10, amount: 1000 })),
        { name: 'ReteIVA', dianTaxCode: '05', percentage: 15, amount: 5 },
      ] as PurchaseInvoiceDownload['withholdings'],
    }
    const original = structuredClone(doc)
    const sheet = XLSX.read(writeDetailedPurchasesWorkbook(buildDetailedPurchasesWorkbook([doc])), { type: 'array', cellNF: true }).Sheets['Detalle de compras']
    const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, { header: 1, range: 7, defval: null })
    const headers = rows[0]
    const taxColumn = headers.indexOf('Nombre del otro impuesto')
    const retentionColumn = headers.indexOf('Nombre retención factura (global)')
    expect(rows[1].slice(taxColumn, taxColumn + 3)).toEqual(['ICUI', 20, 40])
    expect(rows[1].slice(retentionColumn, retentionColumn + 3)).toEqual(['ReteIVA', 15, 5])
    expect(headers).not.toContain('Nombre del otro impuesto 2')
    expect(headers).not.toContain('Nombre retención 2 factura (global)')
    expect(JSON.stringify(rows)).not.toContain('omitid')
    expect(doc).toEqual(original)
  })
  it('suma subtotal, IVA, INC y todos los otros impuestos en Total ítem con fórmulas y formato de moneda', () => {
    const doc = { ...invoice, items: [
      { ...invoice.items[0], total: 100, ivaAmount: 19, incAmount: 8, taxes: [
        { type: 'ICUI', dianTaxCode: '35', percentage: 20, amount: 20 },
        { type: 'IBUA', dianTaxCode: '34', percentage: 5, amount: 5 },
        { type: 'No válido', dianTaxCode: 'ZZ', percentage: 50, amount: 50 },
      ] },
      { ...invoice.items[1], total: 50.25, ivaAmount: null, incAmount: null, taxes: [] },
    ] }
    const sheet = XLSX.read(writeDetailedPurchasesWorkbook(buildDetailedPurchasesWorkbook([doc])), { type: 'array', cellNF: true }).Sheets['Detalle de compras']
    const headers = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, range: 7 })[0]
    expect(headers).not.toContain('Total ítem (según XML)')
    const subtotal = headers.indexOf('Subtotal ítem')
    const total = headers.indexOf('Total ítem')
    expect(headers).not.toContain('Total ítem con IVA')
    const iva = headers.indexOf('IVA ítem (valor)')
    const inc = headers.indexOf('INC ítem (valor)')
    const otherTaxValues = ['Valor del otro impuesto', 'Valor del otro impuesto 2'].map(header => headers.indexOf(header))
    for (const [index, expected] of [152, 50.25].entries()) {
      const row = index + 8
      const subtotalCell = sheet[XLSX.utils.encode_cell({ r: row, c: subtotal })]
      const totalCell = sheet[XLSX.utils.encode_cell({ r: row, c: total })]
      expect(subtotalCell.v).toBe(doc.items[index].total)
      expect(totalCell).toMatchObject({ t: 'n', v: expected, f: [subtotal, iva, inc, ...otherTaxValues].map(column => `${XLSX.utils.encode_col(column)}${row + 1}`).join('+') })
      expect(totalCell.z).toBe(subtotalCell.z)
      expect(totalCell.z).toContain('"$"')
    }
  })
  it('crea un grupo de nombre, porcentaje y valor por cada retención global, incluso en la última factura', () => {
    const withholdings = [
      { name: 'ReteIVA', dianTaxCode: '05', percentage: 15, amount: 35739 },
      { name: 'ReteFuente', dianTaxCode: '06', percentage: 11, amount: 49084.03 },
      { name: 'ReteICA', dianTaxCode: '07', percentage: 0, amount: 0 },
    ] as PurchaseInvoiceDownload['withholdings']
    const book = buildDetailedPurchasesWorkbook([invoice, { ...invoice, withholdings, currency: 'USD' }])
    const sheet = XLSX.read(writeDetailedPurchasesWorkbook(book), { type: 'array', cellNF: true }).Sheets['Detalle de compras']
    const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, { header: 1, range: 7, defval: null })
    const headers = rows[0]
    withholdings.forEach((tax, index) => {
      const suffix = index ? ` ${index + 1}` : ''
      const column = headers.indexOf(`Nombre retención${suffix} factura (global)`)
      expect(headers.slice(column, column + 3)).toEqual([`Nombre retención${suffix} factura (global)`, `Porcentaje retención${suffix} (%)`, `Valor retención${suffix} factura (global)`])
      expect(rows[1].slice(column, column + 3)).toEqual([null, null, null])
      expect(rows[3].slice(column, column + 3)).toEqual([null, null, null])
      expect(rows[4].slice(column, column + 3)).toEqual([tax.name, tax.percentage, tax.amount])
      const percentage = sheet[XLSX.utils.encode_cell({ r: 11, c: column + 1 })]
      expect(percentage).toMatchObject({ t: 'n', v: tax.percentage })
      expect(percentage.z).not.toContain('$')
      expect(sheet[XLSX.utils.encode_cell({ r: 11, c: column + 2 })]).toMatchObject({ t: 'n', v: tax.amount, z: '"USD" #,##0.00;-"USD" #,##0.00' })
    })
    expect(headers).not.toContain('Retenciones factura (global)')
  })
  it('deja vacío el importe de una retención sin valor, conservando su nombre', () => {
    const withholdings = [{ name: 'Retención XML', dianTaxCode: '06', percentage: 2.5, amount: null }] as PurchaseInvoiceDownload['withholdings']
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, withholdings }])
    const sheet = XLSX.read(writeDetailedPurchasesWorkbook(book), { type: 'array' }).Sheets['Detalle de compras']
    const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, { header: 1, range: 7, defval: null })
    const column = rows[0].indexOf('Nombre retención factura (global)')
    expect(rows[1].slice(column, column + 3)).toEqual([null, null, null])
    expect(rows[2].slice(column, column + 3)).toEqual(['Retención XML', 2.5, null])
  })
  it('ubica las retenciones una sola vez al final de cada factura, incluso si tiene un solo ítem', () => {
    const withholding = (amount: number) => [{ name: 'ReteIVA', dianTaxCode: '05', amount }] as PurchaseInvoiceDownload['withholdings']
    const book = buildDetailedPurchasesWorkbook([
      { ...invoice, items: [...invoice.items, invoice.items[0]], withholdings: withholding(17) },
      { ...invoice, invoiceNumber: 'FV-2', items: [invoice.items[0]], withholdings: withholding(5) },
    ])
    const sheet = XLSX.read(writeDetailedPurchasesWorkbook(book), { type: 'array' }).Sheets['Detalle de compras']
    const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, { header: 1, range: 7, defval: null })
    const column = rows[0].indexOf('Nombre retención factura (global)')
    expect(rows.slice(1).map(row => row.slice(column, column + 3))).toEqual([
      [null, null, null], [null, null, null], ['ReteIVA', null, 17], ['ReteIVA', null, 5],
    ])
    expect(rows.slice(1).reduce((sum, row) => sum + Number(row[column + 2] ?? 0), 0)).toBe(22)
  })
  it('muestra el CUFE completo en una sola línea y conserva sus 96 caracteres como texto', () => {
    const original = buildDetailedPurchasesWorkbook([invoice])
    const sheet = original.Sheets['Detalle de compras']
    expect(sheet.A9).toMatchObject({ t: 's', v: invoice.cufe, s: { alignment: { wrapText: false } } })
    expect(sheet['!cols']?.[0].wch).toBeGreaterThanOrEqual(100)
    expect(sheet['!rows']?.[8].hpt).toBe(15)
    const exported = XLSX.read(writeDetailedPurchasesWorkbook(original), { type: 'array' }).Sheets['Detalle de compras']
    expect(exported.A9).toMatchObject({ t: 's', v: invoice.cufe })
  })
  it.each([
    ['G9C4372144', null, 'G9C', '4372144'],
    ['VT37271', null, 'VT', '37271'],
    ['FV-000123', 'FV', 'FV', '000123'],
    ['FEV16968', 'FEV', 'FEV', '16968'],
    ['0016968', 'FEV', 'FEV', '0016968'],
    ['0016968', null, null, '0016968'],
    ['FV-1', null, 'FV', '1'],
    [null, 'FEV', 'FEV', null],
  ])('separa el prefijo y consecutivo de %s sin perder ceros iniciales', (invoiceNumber, prefix, expectedPrefix, expectedNumber) => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, invoiceNumber, prefix }])
    const sheet = XLSX.read(writeDetailedPurchasesWorkbook(book), { type: 'array' }).Sheets['Detalle de compras']
    expect(sheet.B8.v).toBe('Prefijo')
    expect(sheet.C8.v).toBe('Consecutivo')
    expect(sheet.B9?.v ?? null).toBe(expectedPrefix)
    expect(sheet.C9?.v ?? null).toBe(expectedNumber)
    if (expectedNumber !== null) expect(sheet.C9.t).toBe('s')
  })
  it('aplica el diseño de referencia y enlaza el logo dentro de un Excel independiente', () => {
    const original = buildDetailedPurchasesWorkbook([invoice])
    const sheet = original.Sheets['Detalle de compras']
    expect(sheet.B2.v).toBe('Detalle de ítems')
    expect(sheet['!merges']).toEqual([XLSX.utils.decode_range('B2:E3'), XLSX.utils.decode_range('B4:E4')])
    expect(sheet.A8.s).toMatchObject({ font: { color: { rgb: 'FFFFFF' }, bold: true }, fill: { fgColor: { rgb: '0B1530' } }, alignment: { wrapText: true } })
    expect(sheet.W6.s.fill.fgColor.rgb).toBe('1AB8B2')
    expect(sheet['!autofilter']?.ref).toBe('A8:AA10')
    const archive = CFB.read(new Uint8Array(writeDetailedPurchasesWorkbook(original)), { type: 'buffer' })
    const xml = (path: string) => new TextDecoder().decode(new Uint8Array(CFB.find(archive, path)!.content!))
    const worksheet = xml('/xl/worksheets/sheet1.xml')
    expect(worksheet).toContain('xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"')
    expect(worksheet).toContain('<drawing r:id="rIdReportLogo"/>')
    expect(xml('/xl/worksheets/_rels/sheet1.xml.rels')).toContain('Target="../drawings/drawing1.xml"')
    expect(xml('/xl/drawings/drawing1.xml')).toContain('r:embed="rIdLogo"')
    expect(xml('/xl/drawings/_rels/drawing1.xml.rels')).toContain('Target="../media/report-logo.png"')
    expect(xml('/[Content_Types].xml')).toContain('ContentType="image/png"')
    expect(xml('/[Content_Types].xml')).toContain('PartName="/xl/drawings/drawing1.xml"')
    expect(Array.from(new Uint8Array(CFB.find(archive, '/xl/media/report-logo.png')!.content!).slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  })
  it('da formato de moneda a importes y totales sin redondear los datos ni formatear cantidades y porcentajes como dinero', () => {
    const doc = { ...invoice, items: [{ ...invoice.items[0], unitValue: 12345.6789, discount: -1000.25, surcharge: 0,
      incPercentage: 8, incAmount: 16, taxes: [{ type: 'ICUI', dianTaxCode: '35', percentage: 20, amount: 2634.4526 }],
    }] }
    const book = XLSX.read(writeDetailedPurchasesWorkbook(buildDetailedPurchasesWorkbook([doc])), { type: 'array', cellNF: true })
    const sheet = book.Sheets['Detalle de compras']
    const headers = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, range: 7 })[0]
    for (const header of ['Valor unitario', 'Descuento ítem', 'Recargo ítem', 'IVA ítem (valor)', 'INC ítem (valor)',
      'Valor del otro impuesto', 'Subtotal ítem']) {
      const cell = sheet[XLSX.utils.encode_cell({ r: 8, c: headers.indexOf(header) })]
      expect(cell.t).toBe('n')
      expect(cell.z).toBe('"$" #,##0.00;-"$" #,##0.00')
    }
    expect(sheet.M9.v).toBe(12345.6789)
    expect(sheet.M9.w).toBe('$ 12,345.68')
    expect(sheet.N9.w).toBe('-$ 1,000.25')
    expect(sheet.O9.w).toBe('$ 0.00')
    expect(sheet.V9.v).toBe(2634.4526)
    for (const address of ['H9', 'L9', 'P9', 'R9', 'U9']) expect(sheet[address].z).not.toContain('$')
    expect(sheet.D9.z).toBe('dd/mm/yyyy')
  })
  it('identifica la moneda original de las facturas extranjeras en el formato de los importes', () => {
    const sheet = buildDetailedPurchasesWorkbook([{ ...invoice, currency: 'USD' }]).Sheets['Detalle de compras']
    expect(sheet.M9.z).toBe('"USD" #,##0.00;-"USD" #,##0.00')
  })
  it('inmoviliza hasta los encabezados de la fila 8 y conserva datos, fechas y filtros', () => {
    const data = writeDetailedPurchasesWorkbook(buildDetailedPurchasesWorkbook([invoice]))
    const archive = CFB.read(new Uint8Array(data), { type: 'buffer' })
    const xml = new TextDecoder().decode(new Uint8Array(CFB.find(archive, '/xl/worksheets/sheet1.xml')!.content!))
    expect(xml).toContain('<pane ySplit="8" topLeftCell="A9" activePane="bottomLeft" state="frozen"/>')
    expect(xml).not.toContain('xSplit=')
    expect(xml).toContain('<selection pane="bottomLeft" activeCell="A9" sqref="A9"/>')
    const book = XLSX.read(data, { type: 'array', cellNF: true })
    expect(book.SheetNames).toEqual(['Detalle de compras'])
    const sheet = book.Sheets['Detalle de compras']
    expect(sheet.J9.v).toBe('Producto A')
    expect(sheet.L9).toMatchObject({ t: 'n', v: 2 })
    expect(sheet.D9.z).toBe('dd/mm/yyyy')
    expect(sheet['!autofilter']?.ref).toBeDefined()
  })
  it('genera un Excel real con todos los ítems sin las columnas de subtotal, IVA y total globales', () => {
    const original = buildDetailedPurchasesWorkbook([invoice])
    const book = XLSX.read(XLSX.write(original, { type: 'array', bookType: 'xlsx' }), { type: 'array' })
    expect(book.SheetNames).toEqual(['Detalle de compras'])
    const rows = XLSX.utils.sheet_to_json<(string | number)[]>(book.Sheets['Detalle de compras'], { header: 1, range: 7 })
    expect(rows).toHaveLength(3)
    for (const header of ['Subtotal factura (global)', 'IVA factura (global)', 'Total factura (global)']) {
      expect(rows[0]).not.toContain(header)
    }
    expect(rows[0]).not.toContain('Retenciones factura (global)')
    expect(rows[0]).toContain('Nombre retención factura (global)')
    expect(rows[0]).toContain('Porcentaje retención (%)')
    expect(rows[0]).toContain('Valor retención factura (global)')
    expect(rows[1][9]).toBe('Producto A')
    expect(rows[1][11]).toBe(2)
    expect(rows[2][9]).toBe('Producto B')
    expect(rows[2][rows[0].indexOf('Subtotal ítem')]).toBe(50)
  })
  it('no permite un Excel sin el detalle certificado del XML', () => {
    expect(() => buildDetailedPurchasesWorkbook([{ ...invoice, items: [] }])).toThrow('no tiene detalle')
  })
  it('separa IVA e INC de los otros impuestos del ítem sin modificar sus valores', () => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, items: [{ ...invoice.items[0], ivaAmount: 38, incPercentage: 8, incAmount: 16,
      taxes: [{ type: 'IVA', dianTaxCode: '01', amount: 38 }, { type: 'INC', dianTaxCode: '04', amount: 16 }, { type: 'IBUA', dianTaxCode: '34', amount: 10 }, { type: 'ICUI', dianTaxCode: '35', percentage: 20, amount: 20 }],
    }] }])
    const exported = XLSX.read(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), { type: 'array' })
    const sheet = exported.Sheets['Detalle de compras']
    expect(sheet.Q9.v).toBe(38)
    expect(sheet.R8.v).toBe('INC ítem (%)')
    expect(sheet.R9).toMatchObject({ t: 'n', v: 8 })
    expect(sheet.S9.v).toBe(16)
    expect(sheet.T8.v).toBe('Nombre del otro impuesto')
    expect(sheet.U8.v).toBe('Porcentaje del otro impuesto (%)')
    expect(sheet.V8.v).toBe('Valor del otro impuesto')
    expect(sheet.T9.v).toBe('IBUA')
    expect(sheet.U9).toBeUndefined()
    expect(sheet.V9).toMatchObject({ t: 'n', v: 10 })
    expect(sheet.W9.v).toBe('ICUI')
    expect(sheet.X9).toMatchObject({ t: 'n', v: 20 })
    expect(sheet.Y9).toMatchObject({ t: 'n', v: 20 })
    expect(sheet.Z9.v).toBe(invoice.items[0].total)
    expect(XLSX.utils.sheet_to_json(sheet, { range: 7 })).toHaveLength(1)
  })
  it.each(['IVA', ' inc ', '01', '04', 'Impuesto sobre las ventas', 'Impuesto nacional al consumo'])('deja Otros impuestos vacío cuando el XML solo trae %s', type => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, items: [{ ...invoice.items[0], taxes: [{ type, amount: 0 }] }] }])
    expect(book.Sheets['Detalle de compras'].T9).toBeUndefined()
    expect(book.Sheets['Detalle de compras'].U9).toBeUndefined()
    expect(book.Sheets['Detalle de compras'].V9).toBeUndefined()
  })
  it('crea todos los grupos adicionales aunque los impuestos aparezcan en la última factura', () => {
    const taxes = [
      { type: 'ICUI', dianTaxCode: '35', percentage: 20, amount: 40 },
      { type: 'IBUA', dianTaxCode: '34', percentage: null, amount: 5.1256 },
      { type: 'Otra tasa XML', dianTaxCode: '02', percentage: 2.5, amount: 5 },
    ]
    const data = writeDetailedPurchasesWorkbook(buildDetailedPurchasesWorkbook([
      invoice,
      { ...invoice, invoiceNumber: 'FV-2', items: [{ ...invoice.items[0], taxes }] },
    ]))
    const sheet = XLSX.read(data, { type: 'array', cellNF: true }).Sheets['Detalle de compras']
    const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, { header: 1, defval: null, range: 7 })
    const headers = rows[0]
    taxes.forEach((tax, index) => {
      const suffix = index ? ` ${index + 1}` : ''
      const column = headers.indexOf(`Nombre del otro impuesto${suffix}`)
      expect(headers.slice(column, column + 3)).toEqual([
        `Nombre del otro impuesto${suffix}`, `Porcentaje del otro impuesto${suffix} (%)`, `Valor del otro impuesto${suffix}`,
      ])
      expect(rows[3].slice(column, column + 3)).toEqual([tax.type, tax.percentage, tax.amount])
      expect(rows[1].slice(column, column + 3)).toEqual([null, null, null])
      expect(sheet[XLSX.utils.encode_cell({ r: 10, c: column + 2 })].z).toContain('"$"')
    })
    expect(rows[3][headers.indexOf('Subtotal ítem')]).toBe(invoice.items[0].total)
  })
  it('conserva un solo grupo de columnas con un valor numérico cuando hay un único impuesto adicional', () => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, items: [{ ...invoice.items[0], taxes: [{ type: 'ICUI', dianTaxCode: '35', percentage: 0, amount: 0 }] }] }])
    const sheet = book.Sheets['Detalle de compras']
    expect(sheet.T9.v).toBe('ICUI')
    expect(sheet.U9).toMatchObject({ t: 'n', v: 0 })
    expect(sheet.V9).toMatchObject({ t: 'n', v: 0 })
    expect(sheet.W8.v).toBe('Subtotal ítem')
    expect(sheet.W9.v).toBe(invoice.items[0].total)
  })
  it('no exporta ZZ aunque su nombre diga IVA y mantiene separados los códigos 01 y 04', () => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, items: [{ ...invoice.items[0], taxes: [
      { type: 'Nombre libre de consumo', dianTaxCode: '04', percentage: 8, amount: 8 },
      { type: 'IVA', dianTaxCode: 'ZZ', amount: 4.125 },
    ] }] }])
    const sheet = book.Sheets['Detalle de compras']
    expect(sheet.T9).toBeUndefined()
    expect(sheet.U9).toBeUndefined()
    expect(sheet.V9).toBeUndefined()
    expect(sheet.W8.v).toBe('Subtotal ítem')
  })
  it('exporta el nombre del catálogo de unidades en lugar del código del XML', () => {
    const units = [
      { code: 'NIU', name: 'número de unidades internacionales' },
      { code: 'KGM', name: 'Kilogramo' }, { code: '94', name: 'Unidad' },
      { code: 'MTR', name: 'Metro' }, { code: 'PR', name: 'Par' },
      { code: 'EA', name: 'Cada' }, { code: 'PA', name: 'Paquete' },
    ]
    const original = buildDetailedPurchasesWorkbook([{ ...invoice, items: units.map(unit => ({ ...invoice.items[0], unitCode: ` ${unit.code.toLowerCase()} ` })) }], units)
    const book = XLSX.read(XLSX.write(original, { type: 'array', bookType: 'xlsx' }), { type: 'array' })
    const rows = XLSX.utils.sheet_to_json<(string | number)[]>(book.Sheets['Detalle de compras'], { header: 1, range: 7 })
    expect(rows[0][10]).toBe('Unidad')
    expect(rows.slice(1).map(row => row[10])).toEqual(units.map(unit => unit.name))
  })
  it('mantiene vacías las unidades ausentes y señala las que no están en el catálogo sin inventar un nombre', () => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, items: [{ ...invoice.items[0], unitCode: null }, { ...invoice.items[0], unitCode: 'XYZ' }] }])
    expect(book.Sheets['Detalle de compras'].K9).toBeUndefined()
    expect(book.Sheets['Detalle de compras'].K10.v).toBe('Unidad no identificada (XYZ)')
  })
  it.each([
    ['2026-09-23', '23/09/2026', 2026, 9, 23],
    ['2024-02-29', '29/02/2024', 2024, 2, 29],
    ['2026-01-01T00:00:00Z', '01/01/2026', 2026, 1, 1],
  ])('exporta %s como fecha numérica de Excel con formato día/mes/año', (issueDate, display, year, month, day) => {
    const original = buildDetailedPurchasesWorkbook([{ ...invoice, issueDate }])
    const book = XLSX.read(XLSX.write(original, { type: 'array', bookType: 'xlsx' }), { type: 'array', cellNF: true })
    for (const address of ['D9', 'D10']) {
      const cell = book.Sheets['Detalle de compras'][address]
      expect(cell.t).toBe('n')
      expect(cell.z).toBe('dd/mm/yyyy')
      expect(cell.w).toBe(display)
      expect(XLSX.SSF.parse_date_code(cell.v)).toMatchObject({ y: year, m: month, d: day })
    }
  })
  it('no convierte fechas vacías ni inválidas en fechas diferentes', () => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, issueDate: null }, { ...invoice, issueDate: '2026-02-30' }])
    expect(book.Sheets['Detalle de compras'].D9).toBeUndefined()
    expect(book.Sheets['Detalle de compras'].D11.v).toBe('2026-02-30')
  })
  it('conserva XML y PDF dentro de un ZIP válido y nombres sin rutas', async () => {
    const name = purchaseArchiveName({ ...invoice, invoiceNumber: '../../FV/1', prefix: null, issuer: { ...invoice.issuer, name: '../Proveedor\\: *?' } }, '901987654')
    expect(name).not.toMatch(/[/\\:*?]/)
    expect(name).not.toMatch(/^\./)
    const blob = buildPurchasesZip([{ name: `${name}.xml`, data: new TextEncoder().encode('<Invoice>Original</Invoice>') }, { name: `${name}.pdf`, data: new TextEncoder().encode('%PDF-1.7') }])
    const archive = CFB.read(new Uint8Array(await blob.arrayBuffer()), { type: 'buffer' })
    expect(new TextDecoder().decode(new Uint8Array(CFB.find(archive, '/' + name + '.xml')!.content!))).toBe('<Invoice>Original</Invoice>')
    expect(new TextDecoder().decode(new Uint8Array(CFB.find(archive, '/' + name + '.pdf')!.content!))).toBe('%PDF-1.7')
  })
  it.each([
    ['FEV16968', 'FEV', 'FEV-16968 Proveedor SAS'],
    ['FEV-16968', 'FEV', 'FEV-16968 Proveedor SAS'],
    ['16968', 'FEV', 'FEV-16968 Proveedor SAS'],
    ['FEV16968', null, 'FEV-16968 Proveedor SAS'],
    ['0016968', null, '0016968 Proveedor SAS'],
  ])('nombra %s con prefijo %s y el proveedor de la factura', (invoiceNumber, prefix, expected) => {
    expect(purchaseArchiveName({ ...invoice, invoiceNumber, prefix, issuer: { ...invoice.issuer, name: 'Proveedor SAS' } }, '901987654')).toBe(expected)
  })
  it('conserva archivos distintos cuando coinciden factura y proveedor', () => {
    const usedNames = new Set<string>()
    expect(purchaseArchiveName(invoice, '901987654', usedNames)).toBe('FV-1 Proveedor')
    expect(purchaseArchiveName(invoice, '901987654', usedNames)).toBe('FV-1 Proveedor (2)')
  })
  it('mantiene legible el nombre del proveedor con tildes dentro del ZIP', async () => {
    const name = purchaseArchiveName({ ...invoice, issuer: { ...invoice.issuer, name: 'Compañía Álvarez S.A.S.' } }, '901987654')
    expect(name).toBe('FV-1 Compania Alvarez S.A.S')
    const blob = buildPurchasesZip([{ name: `${name}.pdf`, data: new TextEncoder().encode('%PDF-1.7') }])
    const archive = CFB.read(new Uint8Array(await blob.arrayBuffer()), { type: 'buffer' })
    expect(CFB.find(archive, '/' + name + '.pdf')).toBeTruthy()
  })
  it('usa el emisor en una factura recibida, comparando NIT sin formato ni dígito de verificación', () => {
    expect(purchaseArchiveName(invoice, '901.987.654-3')).toBe('FV-1 Proveedor')
  })
  it('usa el receptor en una factura emitida por la empresa activa', () => {
    expect(purchaseArchiveName({ ...invoice, buyer: { ...invoice.buyer, name: 'Cliente SAS' } }, '900123456')).toBe('FV-1 Cliente SAS')
  })
  it.each(['', '999999999'])('no adivina el nombre cuando no puede identificar la empresa activa (%s)', companyNit => {
    expect(purchaseArchiveName(invoice, companyNit)).toBe('FV-1 Tercero sin identificar')
  })
  it('no usa el nombre propio cuando ambos participantes tienen el NIT de la empresa activa', () => {
    expect(purchaseArchiveName({ ...invoice, issuer: invoice.buyer }, '901987654')).toBe('FV-1 Tercero sin identificar')
  })
  it('usa el NIT del tercero si no se conoce su nombre, sin sustituirlo por el de la empresa activa', () => {
    expect(purchaseArchiveName({ ...invoice, issuer: { ...invoice.issuer, name: null } }, '901987654')).toBe('FV-1 Tercero 900123456')
  })
})
