import XLSX from 'xlsx-js-style'
import * as CFB from 'cfb'
import type { PurchaseInvoiceDownload } from '../types/electronicDocument'
import type { UnitMeasure } from '../services/productService'
import reportLogo from '../assets/purchase-report-logo.base64?raw'

const REPORT_HEADER_ROW = 7 // A8, como en el diseño de referencia.
const REPORT_COLORS = { navy: '0B1530', teal: '1AB8B2', white: 'FFFFFF', muted: '6B7280' }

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

function purchaseInvoiceParts(doc: Pick<PurchaseInvoiceDownload, 'invoiceNumber' | 'prefix'>) {
  const number = doc.invoiceNumber?.trim() || null
  const prefix = doc.prefix?.trim() || null
  if (prefix) return { prefix, consecutive: number?.toLowerCase().startsWith(prefix.toLowerCase())
    ? number.slice(prefix.length).replace(/^[\s_-]+/u, '') || null : number }
  const parts = number?.match(/^(.*?)(\d+)$/u)
  return parts ? { prefix: parts[1].replace(/[\s_-]+$/u, '') || null, consecutive: parts[2] }
    : { prefix: null, consecutive: number }
}

/** Una fila por ítem del XML, con el diseño de reporte y sus columnas de impuestos. */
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
  const withholdingCount = documents.reduce((count, doc) => Math.max(count, doc.withholdings.length), 1)
  const withholdingHeaders = Array.from({ length: withholdingCount }, (_, index) => {
    const suffix = index ? ` ${index + 1}` : ''
    return [`Nombre retención${suffix} factura (global)`, `Valor retención${suffix} factura (global)`]
  }).flat()
  const rows: (string | number | null | XLSX.CellObject)[][] = [[
    'CUFE', 'Prefijo', 'Consecutivo', 'Fecha emisión', 'NIT proveedor', 'Proveedor', 'Moneda',
    'Ítem', 'Código', 'Descripción', 'Unidad', 'Cantidad', 'Valor unitario', 'Descuento ítem', 'Recargo ítem',
    'IVA ítem (%)', 'IVA ítem (valor)', 'INC ítem (%)', 'INC ítem (valor)', ...otherTaxHeaders, 'Subtotal ítem', 'Total ítem con IVA',
    ...withholdingHeaders,
  ]]
  for (const doc of documents) {
    if (!doc.items.length) throw new Error(`La factura ${doc.invoiceNumber ?? doc.cufe} no tiene detalle de ítems en el XML.`)
    const { prefix, consecutive } = purchaseInvoiceParts(doc)
    for (const [index, item] of doc.items.entries()) {
      const taxes = otherTaxes(item)
      const withholdings = index === doc.items.length - 1 ? doc.withholdings : []
      const excelRow = REPORT_HEADER_ROW + rows.length + 1
      const totalWithIva: XLSX.CellObject = { t: 'n', v: item.total + (item.ivaAmount ?? 0),
        f: `${XLSX.utils.encode_col(rows[0].indexOf('Subtotal ítem'))}${excelRow}+${XLSX.utils.encode_col(rows[0].indexOf('IVA ítem (valor)'))}${excelRow}` }
      rows.push([
        doc.cufe, prefix, consecutive, excelIssueDate(doc.issueDate), doc.issuer.documentNumber, doc.issuer.name, doc.currency,
        index + 1, item.code, item.description, unitName(item.unitCode), item.quantity, item.unitValue, item.discount,
        item.surcharge ?? null, item.ivaPercentage, item.ivaAmount ?? null, item.incPercentage ?? null, item.incAmount ?? null,
        ...Array.from({ length: otherTaxCount }, (_, taxIndex) => [taxes[taxIndex]?.type ?? null, taxes[taxIndex]?.percentage ?? null, taxes[taxIndex]?.amount ?? null]).flat(), item.total, totalWithIva,
        ...Array.from({ length: withholdingCount }, (_, taxIndex) => [withholdings[taxIndex]?.name ?? null, withholdings[taxIndex]?.amount ?? null]).flat(),
      ])
    }
  }
  const sheet = XLSX.utils.aoa_to_sheet([])
  XLSX.utils.sheet_add_aoa(sheet, rows, { origin: { r: REPORT_HEADER_ROW, c: 0 } })
  const moneyHeaders = new Set([
    'Valor unitario', 'Descuento ítem', 'Recargo ítem', 'IVA ítem (valor)', 'INC ítem (valor)',
    'Subtotal ítem', 'Total ítem con IVA',
  ])
  const moneyColumns = rows[0].flatMap((header, column) => typeof header === 'string'
    && (moneyHeaders.has(header) || header.startsWith('Valor del otro impuesto') || header.startsWith('Valor retención')) ? [column] : [])
  for (let row = 1; row < rows.length; row++) {
    const currency = String(rows[row][rows[0].indexOf('Moneda')] ?? '').trim().toUpperCase()
    const symbol = currency === 'COP' ? '$' : /^[A-Z]{3}$/.test(currency) ? currency : '$'
    for (const column of moneyColumns) {
      const cell = sheet[XLSX.utils.encode_cell({ r: row + REPORT_HEADER_ROW, c: column })]
      // Solo presentación: conservar el importe original, incluso si trae más de dos decimales.
      if (cell?.t === 'n') cell.z = `"${symbol}" #,##0.00;-"${symbol}" #,##0.00`
    }
  }
  sheet['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: REPORT_HEADER_ROW, c: 0 }, e: { r: rows.length + REPORT_HEADER_ROW - 1, c: rows[0].length - 1 } }) }
  sheet['!cols'] = rows[0].map(header => ({ wch: header === 'CUFE' ? 110 : typeof header === 'string' && (header === 'Descripción' || header.startsWith('Nombre del otro impuesto') || header.startsWith('Nombre retención')) ? 44 : 22 }))
  sheet['!rows'] = [15, 25, 15, 15, 15, 8, 9, 28].map(hpt => ({ hpt }))
  sheet['!merges'] = [XLSX.utils.decode_range('B2:E3'), XLSX.utils.decode_range('B4:E4')]
  for (let row = 0; row < REPORT_HEADER_ROW; row++) {
    for (let column = 0; column < rows[0].length; column++) {
      sheet[XLSX.utils.encode_cell({ r: row, c: column })] = { t: 's', v: '', s: {
        font: { name: 'Arial', sz: 10 },
        fill: { patternType: 'solid', fgColor: { rgb: row === 5 ? REPORT_COLORS.teal : REPORT_COLORS.white } },
      } }
    }
  }
  sheet.B2 = { t: 's', v: 'Detalle de ítems', s: { font: { name: 'Arial', sz: 24, bold: true, color: { rgb: REPORT_COLORS.navy } }, alignment: { horizontal: 'left', vertical: 'center' } } }
  sheet.B4 = { t: 's', v: 'Líneas de cada factura', s: { font: { name: 'Arial', sz: 10, color: { rgb: REPORT_COLORS.muted } }, alignment: { horizontal: 'left', vertical: 'center' } } }
  for (let column = 0; column < rows[0].length; column++) {
    sheet[XLSX.utils.encode_cell({ r: REPORT_HEADER_ROW, c: column })].s = {
      font: { name: 'Arial', sz: 10, bold: true, color: { rgb: REPORT_COLORS.white } },
      fill: { patternType: 'solid', fgColor: { rgb: REPORT_COLORS.navy } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
    }
  }
  for (let row = 1; row < rows.length; row++) {
    let lines = 1
    for (let column = 0; column < rows[0].length; column++) {
      const cell = sheet[XLSX.utils.encode_cell({ r: row + REPORT_HEADER_ROW, c: column })]
      if (!cell) continue
      const wrapText = cell.t === 's' && !['CUFE', 'Prefijo', 'Consecutivo', 'Fecha emisión'].includes(String(rows[0][column]))
      cell.s = { font: { name: 'Arial', sz: 10 }, alignment: { vertical: 'center', horizontal: cell.t === 'n' ? 'right' : 'left', wrapText } }
      if (wrapText) lines = Math.max(lines, String(cell.v).split('\n').reduce((count, line) => count + Math.max(1, Math.ceil(line.length / (sheet['!cols']![column].wch! - 2))), 0))
    }
    sheet['!rows'][row + REPORT_HEADER_ROW] = { hpt: lines * 15 }
  }
  sheet['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length + REPORT_HEADER_ROW - 1, c: rows[0].length - 1 } })
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, 'Detalle de compras')
  return book
}

/** xlsx-js-style no serializa paneles ni imágenes: incorporarlos al archivo final. */
export function writeDetailedPurchasesWorkbook(book: XLSX.WorkBook): ArrayBuffer {
  const archive = CFB.read(new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' })), { type: 'buffer' })
  const path = '/xl/worksheets/sheet1.xml'
  const entry = CFB.find(archive, path)
  if (!entry?.content) throw new Error('No se encontró la hoja de detalle de compras.')
  const xml = new TextDecoder().decode(new Uint8Array(entry.content))
  const views = /<sheetViews\b[^>]*>[\s\S]*?<\/sheetViews>/
  if (!views.test(xml)) throw new Error('No se pudo inmovilizar la fila de encabezados.')
  const firstDataRow = REPORT_HEADER_ROW + 2
  const frozenViews = `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${firstDataRow - 1}" topLeftCell="A${firstDataRow}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${firstDataRow}" sqref="A${firstDataRow}"/></sheetView></sheetViews>`
  const addXml = (name: string, value: string) => CFB.utils.cfb_add(archive, name, new TextEncoder().encode(value))
  addXml(path, xml.replace(views, frozenViews).replace('</worksheet>', '<drawing r:id="rIdReportLogo"/></worksheet>'))
  addXml('/xl/worksheets/_rels/sheet1.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdReportLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>')
  addXml('/xl/drawings/drawing1.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>190500</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>12700</xdr:rowOff></xdr:from><xdr:ext cx="1384300" cy="1003300"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="1" name="Logo Jarvis"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rIdLogo"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>')
  addXml('/xl/drawings/_rels/drawing1.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/report-logo.png"/></Relationships>')
  CFB.utils.cfb_add(archive, '/xl/media/report-logo.png', Uint8Array.from(atob(reportLogo.trim()), char => char.charCodeAt(0)))
  const types = CFB.find(archive, '/[Content_Types].xml')
  if (!types?.content) throw new Error('No se pudo incorporar el logo del reporte.')
  const typesXml = new TextDecoder().decode(new Uint8Array(types.content))
  addXml('/[Content_Types].xml', typesXml.replace('</Types>', `${/Extension="png"/.test(typesXml) ? '' : '<Default Extension="png" ContentType="image/png"/>'}<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`))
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
