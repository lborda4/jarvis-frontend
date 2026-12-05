import XLSX from 'xlsx-js-style'
import * as CFB from 'cfb'
import type { PurchaseInvoiceDownload } from '../types/electronicDocument'

/** One row per certified XML item; document totals are explicitly labeled, not added across items. */
export function buildDetailedPurchasesWorkbook(documents: PurchaseInvoiceDownload[]) {
  const rows: (string | number | null)[][] = [[
    'CUFE', 'Factura', 'Fecha emisión', 'NIT proveedor', 'Proveedor', 'Moneda',
    'Ítem', 'Código', 'Descripción', 'Unidad', 'Cantidad', 'Valor unitario', 'Descuento ítem', 'Recargo ítem',
    'IVA ítem (%)', 'IVA ítem (valor)', 'INC ítem (valor)', 'Otros impuestos del ítem', 'Total ítem (según XML)',
    'Subtotal factura (global)', 'IVA factura (global)', 'Retenciones factura (global)', 'Total factura (global)',
  ]]
  for (const doc of documents) {
    if (!doc.items.length) throw new Error(`La factura ${doc.invoiceNumber ?? doc.cufe} no tiene detalle de ítems en el XML.`)
    for (const [index, item] of doc.items.entries()) rows.push([
      doc.cufe, doc.invoiceNumber, doc.issueDate, doc.issuer.documentNumber, doc.issuer.name, doc.currency,
      index + 1, item.code, item.description, item.unitCode ?? null, item.quantity, item.unitValue, item.discount,
      item.surcharge ?? null, item.ivaPercentage, item.ivaAmount ?? null, item.incAmount ?? null,
      item.taxes?.map(tax => `${tax.type}: ${tax.amount}`).join('; ') ?? '', item.total,
      doc.subtotal, doc.iva, doc.withholdings.map(tax => `${tax.name}: ${tax.amount ?? ''}`).join('; '), doc.total,
    ])
  }
  const sheet = XLSX.utils.aoa_to_sheet(rows)
  sheet['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: rows[0].length - 1 } }) }
  sheet['!cols'] = rows[0].map((_, i) => ({ wch: [0, 8, 17, 21].includes(i) ? 44 : 22 }))
  const notes = XLSX.utils.aoa_to_sheet([['Detalle de compras'], ['Cada fila corresponde a un ítem del XML original.'], ['Los campos globales se repiten para identificar la factura: no deben sumarse por ítem.'], ['Los valores se conservan en la moneda y con la precisión del XML.']])
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, 'Detalle de compras')
  XLSX.utils.book_append_sheet(book, notes, 'Cómo leer el detalle')
  return book
}
export function purchaseArchiveName(invoice: string | null, cufe: string) {
  return `${(invoice || 'factura').replace(/[^\p{L}\p{N}_-]/gu, '_').slice(0, 65)}_${cufe.replace(/[^a-f\d]/gi, '').slice(-16)}`
}
export function buildPurchasesZip(files: { name: string; data: Uint8Array }[]): Blob {
  const archive = CFB.utils.cfb_new()
  for (const file of files) CFB.utils.cfb_add(archive, '/' + file.name, file.data)
  const bytes = new Uint8Array(CFB.write(archive, { type: 'buffer', fileType: 'zip', compression: true }))
  return new Blob([bytes.buffer], { type: 'application/zip' })
}
