import { describe, expect, it } from 'vitest'
import XLSX from 'xlsx-js-style'
import * as CFB from 'cfb'
import { buildDetailedPurchasesWorkbook, buildPurchasesZip, purchaseArchiveName } from './purchaseDownloads'
import type { PurchaseInvoiceDownload } from '../types/electronicDocument'
const invoice = {
  cufe: 'a'.repeat(96), invoiceNumber: 'FV-1', issueDate: '2026-12-01', currency: 'COP',
  issuer: { name: 'Proveedor', documentNumber: '900123456' },
  items: [
    { code: 'A', description: 'Producto A', quantity: 2, unitValue: 100, discount: 0, ivaPercentage: 19, ivaAmount: 38, total: 200 },
    { code: 'B', description: 'Producto B', quantity: 1, unitValue: 50, discount: 0, ivaPercentage: 0, ivaAmount: 0, total: 50 },
  ], subtotal: 250, iva: 38, total: 288, withholdings: [],
} as unknown as PurchaseInvoiceDownload
describe('descargas de Mis compras', () => {
  it('genera un Excel real con todos los ítems, importes numéricos y campos globales diferenciados', () => {
    const original = buildDetailedPurchasesWorkbook([invoice])
    const book = XLSX.read(XLSX.write(original, { type: 'array', bookType: 'xlsx' }), { type: 'array' })
    expect(book.SheetNames).toEqual(['Detalle de compras', 'Cómo leer el detalle'])
    const rows = XLSX.utils.sheet_to_json<(string | number)[]>(book.Sheets['Detalle de compras'], { header: 1 })
    expect(rows).toHaveLength(3)
    expect(rows[0]).toContain('Total factura (global)')
    expect(rows[1][8]).toBe('Producto A')
    expect(rows[1][10]).toBe(2)
    expect(rows[2][8]).toBe('Producto B')
    expect(rows[2][22]).toBe(288)
  })
  it('no permite un Excel sin el detalle certificado del XML', () => {
    expect(() => buildDetailedPurchasesWorkbook([{ ...invoice, items: [] }])).toThrow('no tiene detalle')
  })
  it('conserva XML y PDF dentro de un ZIP válido y nombres sin rutas', async () => {
    const name = purchaseArchiveName('../../FV/1', invoice.cufe)
    expect(name).not.toMatch(/[./\\]/)
    const blob = buildPurchasesZip([{ name: `${name}.xml`, data: new TextEncoder().encode('<Invoice>Original</Invoice>') }, { name: `${name}.pdf`, data: new TextEncoder().encode('%PDF-1.7') }])
    const archive = CFB.read(new Uint8Array(await blob.arrayBuffer()), { type: 'buffer' })
    expect(new TextDecoder().decode(new Uint8Array(CFB.find(archive, '/' + name + '.xml')!.content!))).toBe('<Invoice>Original</Invoice>')
    expect(new TextDecoder().decode(new Uint8Array(CFB.find(archive, '/' + name + '.pdf')!.content!))).toBe('%PDF-1.7')
  })
})
