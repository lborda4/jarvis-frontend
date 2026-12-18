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
  it('da formato de moneda a importes y totales sin redondear los datos ni formatear cantidades y porcentajes como dinero', () => {
    const doc = { ...invoice, items: [{ ...invoice.items[0], unitValue: 12345.6789, discount: -1000.25, surcharge: 0,
      incPercentage: 8, incAmount: 16, taxes: [{ type: 'ICUI', percentage: 20, amount: 2634.4526 }],
    }] }
    const book = XLSX.read(writeDetailedPurchasesWorkbook(buildDetailedPurchasesWorkbook([doc])), { type: 'array', cellNF: true })
    const sheet = book.Sheets['Detalle de compras']
    const headers = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1 })[0]
    for (const header of ['Valor unitario', 'Descuento ítem', 'Recargo ítem', 'IVA ítem (valor)', 'INC ítem (valor)',
      'Valor del otro impuesto', 'Total ítem (según XML)', 'Subtotal factura (global)', 'IVA factura (global)', 'Total factura (global)']) {
      const cell = sheet[XLSX.utils.encode_cell({ r: 1, c: headers.indexOf(header) })]
      expect(cell.t).toBe('n')
      expect(cell.z).toBe('"$" #,##0.00;-"$" #,##0.00')
    }
    expect(sheet.L2.v).toBe(12345.6789)
    expect(sheet.L2.w).toBe('$ 12,345.68')
    expect(sheet.M2.w).toBe('-$ 1,000.25')
    expect(sheet.N2.w).toBe('$ 0.00')
    expect(sheet.U2.v).toBe(2634.4526)
    for (const address of ['G2', 'K2', 'O2', 'Q2', 'T2']) expect(sheet[address].z).not.toContain('$')
    expect(sheet.C2.z).toBe('dd/mm/yyyy')
  })
  it('identifica la moneda original de las facturas extranjeras en el formato de los importes', () => {
    const sheet = buildDetailedPurchasesWorkbook([{ ...invoice, currency: 'USD' }]).Sheets['Detalle de compras']
    expect(sheet.L2.z).toBe('"USD" #,##0.00;-"USD" #,##0.00')
  })
  it('inmoviliza solo la primera fila en el archivo final y conserva datos, fechas y filtros', () => {
    const data = writeDetailedPurchasesWorkbook(buildDetailedPurchasesWorkbook([invoice]))
    const archive = CFB.read(new Uint8Array(data), { type: 'buffer' })
    const xml = new TextDecoder().decode(new Uint8Array(CFB.find(archive, '/xl/worksheets/sheet1.xml')!.content!))
    expect(xml).toContain('<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>')
    expect(xml).not.toContain('xSplit=')
    expect(xml).toContain('<selection pane="bottomLeft" activeCell="A2" sqref="A2"/>')
    const book = XLSX.read(data, { type: 'array', cellNF: true })
    expect(book.SheetNames).toEqual(['Detalle de compras'])
    const sheet = book.Sheets['Detalle de compras']
    expect(sheet.I2.v).toBe('Producto A')
    expect(sheet.K2).toMatchObject({ t: 'n', v: 2 })
    expect(sheet.C2.z).toBe('dd/mm/yyyy')
    expect(sheet['!autofilter']?.ref).toBeDefined()
  })
  it('genera un Excel real con todos los ítems, importes numéricos y campos globales diferenciados', () => {
    const original = buildDetailedPurchasesWorkbook([invoice])
    const book = XLSX.read(XLSX.write(original, { type: 'array', bookType: 'xlsx' }), { type: 'array' })
    expect(book.SheetNames).toEqual(['Detalle de compras'])
    const rows = XLSX.utils.sheet_to_json<(string | number)[]>(book.Sheets['Detalle de compras'], { header: 1 })
    expect(rows).toHaveLength(3)
    expect(rows[0]).toContain('Total factura (global)')
    expect(rows[1][8]).toBe('Producto A')
    expect(rows[1][10]).toBe(2)
    expect(rows[2][8]).toBe('Producto B')
    expect(rows[2][rows[0].indexOf('Total factura (global)')]).toBe(288)
  })
  it('no permite un Excel sin el detalle certificado del XML', () => {
    expect(() => buildDetailedPurchasesWorkbook([{ ...invoice, items: [] }])).toThrow('no tiene detalle')
  })
  it('separa IVA e INC de los otros impuestos del ítem sin modificar sus valores', () => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, items: [{ ...invoice.items[0], ivaAmount: 38, incPercentage: 8, incAmount: 16,
      taxes: [{ type: 'IVA', amount: 38 }, { type: 'INC', amount: 16 }, { type: 'IBUA', amount: 10 }, { type: 'ICUI', percentage: 20, amount: 20 }],
    }] }])
    const exported = XLSX.read(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), { type: 'array' })
    const sheet = exported.Sheets['Detalle de compras']
    expect(sheet.P2.v).toBe(38)
    expect(sheet.Q1.v).toBe('INC ítem (%)')
    expect(sheet.Q2).toMatchObject({ t: 'n', v: 8 })
    expect(sheet.R2.v).toBe(16)
    expect(sheet.S1.v).toBe('Nombre del otro impuesto')
    expect(sheet.T1.v).toBe('Porcentaje del otro impuesto (%)')
    expect(sheet.U1.v).toBe('Valor del otro impuesto')
    expect(sheet.S2.v).toBe('IBUA')
    expect(sheet.T2).toBeUndefined()
    expect(sheet.U2).toMatchObject({ t: 'n', v: 10 })
    expect(sheet.V2.v).toBe('ICUI')
    expect(sheet.W2).toMatchObject({ t: 'n', v: 20 })
    expect(sheet.X2).toMatchObject({ t: 'n', v: 20 })
    expect(sheet.Y2.v).toBe(invoice.items[0].total)
    expect(XLSX.utils.sheet_to_json(sheet)).toHaveLength(1)
  })
  it.each(['IVA', ' inc ', '01', '04', 'Impuesto sobre las ventas', 'Impuesto nacional al consumo'])('deja Otros impuestos vacío cuando el XML solo trae %s', type => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, items: [{ ...invoice.items[0], taxes: [{ type, amount: 0 }] }] }])
    expect(book.Sheets['Detalle de compras'].S2).toBeUndefined()
    expect(book.Sheets['Detalle de compras'].T2).toBeUndefined()
    expect(book.Sheets['Detalle de compras'].U2).toBeUndefined()
  })
  it('crea todos los grupos adicionales aunque los impuestos aparezcan en la última factura', () => {
    const taxes = [
      { type: 'ICUI', percentage: 20, amount: 40 },
      { type: 'IBUA', percentage: null, amount: 5.1256 },
      { type: 'Otra tasa XML', percentage: 2.5, amount: 5 },
    ]
    const data = writeDetailedPurchasesWorkbook(buildDetailedPurchasesWorkbook([
      invoice,
      { ...invoice, invoiceNumber: 'FV-2', items: [{ ...invoice.items[0], taxes }] },
    ]))
    const sheet = XLSX.read(data, { type: 'array', cellNF: true }).Sheets['Detalle de compras']
    const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, { header: 1, defval: null })
    const headers = rows[0]
    taxes.forEach((tax, index) => {
      const suffix = index ? ` ${index + 1}` : ''
      const column = headers.indexOf(`Nombre del otro impuesto${suffix}`)
      expect(headers.slice(column, column + 3)).toEqual([
        `Nombre del otro impuesto${suffix}`, `Porcentaje del otro impuesto${suffix} (%)`, `Valor del otro impuesto${suffix}`,
      ])
      expect(rows[3].slice(column, column + 3)).toEqual([tax.type, tax.percentage, tax.amount])
      expect(rows[1].slice(column, column + 3)).toEqual([null, null, null])
      expect(sheet[XLSX.utils.encode_cell({ r: 3, c: column + 2 })].z).toContain('"$"')
    })
    expect(rows[3][headers.indexOf('Total factura (global)')]).toBe(invoice.total)
  })
  it('conserva un solo grupo de columnas con un valor numérico cuando hay un único impuesto adicional', () => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, items: [{ ...invoice.items[0], taxes: [{ type: 'ICUI', percentage: 0, amount: 0 }] }] }])
    const sheet = book.Sheets['Detalle de compras']
    expect(sheet.S2.v).toBe('ICUI')
    expect(sheet.T2).toMatchObject({ t: 'n', v: 0 })
    expect(sheet.U2).toMatchObject({ t: 'n', v: 0 })
    expect(sheet.V1.v).toBe('Total ítem (según XML)')
    expect(sheet.V2.v).toBe(invoice.items[0].total)
  })
  it('homologa por código antes que por nombre y conserva nombres desconocidos sin inventar tarifas', () => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, items: [{ ...invoice.items[0], taxes: [
      { type: 'Nombre libre de consumo', dianTaxCode: '04', percentage: 8, amount: 8 },
      { type: 'IVA', dianTaxCode: 'ZZ', amount: 4.125 },
    ] }] }])
    const sheet = book.Sheets['Detalle de compras']
    expect(sheet.S2.v).toBe('IVA')
    expect(sheet.T2).toBeUndefined()
    expect(sheet.U2.v).toBe(4.125)
    expect(sheet.V1.v).toBe('Total ítem (según XML)')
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
    const rows = XLSX.utils.sheet_to_json<(string | number)[]>(book.Sheets['Detalle de compras'], { header: 1 })
    expect(rows[0][9]).toBe('Unidad')
    expect(rows.slice(1).map(row => row[9])).toEqual(units.map(unit => unit.name))
  })
  it('mantiene vacías las unidades ausentes y señala las que no están en el catálogo sin inventar un nombre', () => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, items: [{ ...invoice.items[0], unitCode: null }, { ...invoice.items[0], unitCode: 'XYZ' }] }])
    expect(book.Sheets['Detalle de compras'].J2).toBeUndefined()
    expect(book.Sheets['Detalle de compras'].J3.v).toBe('Unidad no identificada (XYZ)')
  })
  it.each([
    ['2026-09-23', '23/09/2026', 2026, 9, 23],
    ['2024-02-29', '29/02/2024', 2024, 2, 29],
    ['2026-01-01T00:00:00Z', '01/01/2026', 2026, 1, 1],
  ])('exporta %s como fecha numérica de Excel con formato día/mes/año', (issueDate, display, year, month, day) => {
    const original = buildDetailedPurchasesWorkbook([{ ...invoice, issueDate }])
    const book = XLSX.read(XLSX.write(original, { type: 'array', bookType: 'xlsx' }), { type: 'array', cellNF: true })
    for (const address of ['C2', 'C3']) {
      const cell = book.Sheets['Detalle de compras'][address]
      expect(cell.t).toBe('n')
      expect(cell.z).toBe('dd/mm/yyyy')
      expect(cell.w).toBe(display)
      expect(XLSX.SSF.parse_date_code(cell.v)).toMatchObject({ y: year, m: month, d: day })
    }
  })
  it('no convierte fechas vacías ni inválidas en fechas diferentes', () => {
    const book = buildDetailedPurchasesWorkbook([{ ...invoice, issueDate: null }, { ...invoice, issueDate: '2026-02-30' }])
    expect(book.Sheets['Detalle de compras'].C2).toBeUndefined()
    expect(book.Sheets['Detalle de compras'].C4.v).toBe('2026-02-30')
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
