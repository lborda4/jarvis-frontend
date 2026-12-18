import XLSX from 'xlsx-js-style'
import * as CFB from 'cfb'
import type { PurchaseInvoiceDownload } from '../types/electronicDocument'
import type { UnitMeasure } from '../services/productService'

const SEPARATE_ITEM_TAXES = new Set([
  'IVA', 'INC', '01', '04',
  'IMPUESTO SOBRE LAS VENTAS', 'IMPUESTO NACIONAL AL CONSUMO',
  'IMPUESTO NACIONAL DE CONSUMO', 'IMPUESTO AL CONSUMO',
])

function isOtherItemTax(type: string, dianTaxCode?: string) {
  // El código del XML prevalece sobre nombres libres o abreviados del emisor.
  if (dianTaxCode?.trim()) return !['01', '04'].includes(dianTaxCode.trim())
  const normalized = type.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toUpperCase()
  return !SEPARATE_ITEM_TAXES.has(normalized)
}

function excelIssueDate(value: string | null): XLSX.CellObject | string | null {
  const parts = value?.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/)
  if (!parts) return value
  const [, year, month, day] = parts.map(Number)
  const timestamp = Date.UTC(year, month - 1, day)
  const date = new Date(timestamp)
  if (year < 1900 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return value
  // Serial de Excel calculado en UTC para conservar el día del XML en cualquier zona horaria.
  return { t: 'n', v: timestamp / 86400000 + 25569, z: 'dd/mm/yyyy' }
}

/** One row per certified XML item; document totals are explicitly labeled, not added across items. */
export function buildDetailedPurchasesWorkbook(documents: PurchaseInvoiceDownload[], units: readonly UnitMeasure[] = []) {
  const unitNames = new Map(units.map(unit => [unit.code.trim().toUpperCase(), unit.name]))
  const unitName = (value?: string | null) => {
    const code = value?.trim().toUpperCase()
    return code ? unitNames.get(code) || `Unidad no identificada (${code})` : null
  }
  const otherTaxes = (item: PurchaseInvoiceDownload['items'][number]) => item.taxes?.filter(tax => isOtherItemTax(tax.type, tax.dianTaxCode)) ?? []
  const otherTaxCount = documents.reduce((count, doc) => doc.items.reduce((max, item) => Math.max(max, otherTaxes(item).length), count), 1)
  const otherTaxHeaders = Array.from({ length: otherTaxCount }, (_, index) => {
    const suffix = index ? ` ${index + 1}` : ''
    return [`Nombre del otro impuesto${suffix}`, `Porcentaje del otro impuesto${suffix} (%)`, `Valor del otro impuesto${suffix}`]
  }).flat()
  const rows: (string | number | null | XLSX.CellObject)[][] = [[
    'CUFE', 'Factura', 'Fecha emisión', 'NIT proveedor', 'Proveedor', 'Moneda',
    'Ítem', 'Código', 'Descripción', 'Unidad', 'Cantidad', 'Valor unitario', 'Descuento ítem', 'Recargo ítem',
    'IVA ítem (%)', 'IVA ítem (valor)', 'INC ítem (%)', 'INC ítem (valor)', ...otherTaxHeaders, 'Total ítem (según XML)',
    'Subtotal factura (global)', 'IVA factura (global)', 'Retenciones factura (global)', 'Total factura (global)',
  ]]
  for (const doc of documents) {
    if (!doc.items.length) throw new Error(`La factura ${doc.invoiceNumber ?? doc.cufe} no tiene detalle de ítems en el XML.`)
    for (const [index, item] of doc.items.entries()) {
      const taxes = otherTaxes(item)
      rows.push([
        doc.cufe, doc.invoiceNumber, excelIssueDate(doc.issueDate), doc.issuer.documentNumber, doc.issuer.name, doc.currency,
        index + 1, item.code, item.description, unitName(item.unitCode), item.quantity, item.unitValue, item.discount,
        item.surcharge ?? null, item.ivaPercentage, item.ivaAmount ?? null, item.incPercentage ?? null, item.incAmount ?? null,
        ...Array.from({ length: otherTaxCount }, (_, taxIndex) => [taxes[taxIndex]?.type ?? null, taxes[taxIndex]?.percentage ?? null, taxes[taxIndex]?.amount ?? null]).flat(), item.total,
        doc.subtotal, doc.iva, doc.withholdings.map(tax => `${tax.name}: ${tax.amount ?? ''}`).join('; '), doc.total,
      ])
    }
  }
  const sheet = XLSX.utils.aoa_to_sheet(rows)
  const moneyHeaders = new Set([
    'Valor unitario', 'Descuento ítem', 'Recargo ítem', 'IVA ítem (valor)', 'INC ítem (valor)',
    'Total ítem (según XML)', 'Subtotal factura (global)', 'IVA factura (global)', 'Total factura (global)',
  ])
  const moneyColumns = rows[0].flatMap((header, column) => typeof header === 'string'
    && (moneyHeaders.has(header) || header.startsWith('Valor del otro impuesto')) ? [column] : [])
  for (let row = 1; row < rows.length; row++) {
    const currency = String(rows[row][5] ?? '').trim().toUpperCase()
    const symbol = currency === 'COP' ? '$' : /^[A-Z]{3}$/.test(currency) ? currency : '$'
    for (const column of moneyColumns) {
      const cell = sheet[XLSX.utils.encode_cell({ r: row, c: column })]
      // Solo presentación: conservar el importe original, incluso si trae más de dos decimales.
      if (cell?.t === 'n') cell.z = `"${symbol}" #,##0.00;-"${symbol}" #,##0.00`
    }
  }
  sheet['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: rows[0].length - 1 } }) }
  sheet['!cols'] = rows[0].map(header => ({ wch: typeof header === 'string' && (['CUFE', 'Descripción', 'Retenciones factura (global)'].includes(header) || header.startsWith('Nombre del otro impuesto')) ? 44 : 22 }))
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, 'Detalle de compras')
  return book
}

/** xlsx-js-style no serializa paneles inmovilizados: añadirlos al XML del archivo final. */
export function writeDetailedPurchasesWorkbook(book: XLSX.WorkBook): ArrayBuffer {
  const archive = CFB.read(new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' })), { type: 'buffer' })
  const path = '/xl/worksheets/sheet1.xml'
  const entry = CFB.find(archive, path)
  if (!entry?.content) throw new Error('No se encontró la hoja de detalle de compras.')
  const xml = new TextDecoder().decode(new Uint8Array(entry.content))
  const views = /<sheetViews\b[^>]*>[\s\S]*?<\/sheetViews>/
  if (!views.test(xml)) throw new Error('No se pudo inmovilizar la fila de encabezados.')
  const frozenViews = '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>'
  CFB.utils.cfb_add(archive, path, new TextEncoder().encode(xml.replace(views, frozenViews)))
  return new Uint8Array(CFB.write(archive, { type: 'buffer', fileType: 'zip', compression: true })).buffer
}
export function purchaseArchiveName(
  document: Pick<PurchaseInvoiceDownload, 'invoiceNumber' | 'prefix' | 'issuer' | 'buyer'>,
  companyNit: string,
  usedNames = new Set<string>(),
) {
  let number = document.invoiceNumber?.trim() ?? ''
  const prefix = document.prefix?.trim()
  if (prefix && number) {
    const consecutive = number.toLowerCase().startsWith(prefix.toLowerCase())
      ? number.slice(prefix.length).replace(/^[\s_-]+/u, '')
      : number
    number = consecutive ? `${prefix}-${consecutive}` : prefix
  } else if (number) {
    // Algunos XML traen el prefijo solo dentro del número completo de factura.
    const parts = number.match(/^([^\d]+?)[\s_-]*(\d+)$/u)
    if (parts) number = `${parts[1].replace(/[\s_-]+$/u, '')}-${parts[2]}`
  }
  // El escritor ZIP usa nombres ASCII; quitar diacríticos evita corromper tildes y eñes.
  const clean = (value: string, limit: number) => value.normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^a-zA-Z0-9 _().&-]/g, '_').replace(/\s+/gu, ' ')
    .slice(0, limit).replace(/^[. ]+|[. ]+$/g, '')
  // Comparar identificaciones, no nombres: la empresa activa puede ser emisora o receptora.
  const nit = (value: string | null) => (value ?? '').split('-')[0].replace(/\D/g, '')
  const ownNit = nit(companyNit)
  const ownIssuer = Boolean(ownNit && nit(document.issuer.documentNumber) === ownNit)
  const ownBuyer = Boolean(ownNit && nit(document.buyer.documentNumber) === ownNit)
  const thirdParty = ownBuyer && !ownIssuer ? document.issuer : ownIssuer && !ownBuyer ? document.buyer : null
  const thirdPartyName = thirdParty?.name?.trim() || thirdParty?.tradeName?.trim()
    || (thirdParty && nit(thirdParty.documentNumber) ? `Tercero ${nit(thirdParty.documentNumber)}` : '')
  const base = `${clean(number, 65) || 'Factura sin número'} ${clean(thirdPartyName, 100) || 'Tercero sin identificar'}`
  let name = base, duplicate = 2
  while (usedNames.has(name.toLowerCase())) name = `${base} (${duplicate++})`
  usedNames.add(name.toLowerCase())
  return name
}
export function buildPurchasesZip(files: { name: string; data: Uint8Array }[]): Blob {
  const archive = CFB.utils.cfb_new()
  for (const file of files) CFB.utils.cfb_add(archive, '/' + file.name, file.data)
  const bytes = new Uint8Array(CFB.write(archive, { type: 'buffer', fileType: 'zip', compression: true }))
  return new Blob([bytes.buffer], { type: 'application/zip' })
}
