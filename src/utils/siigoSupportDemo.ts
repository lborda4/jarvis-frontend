import * as XLSX from 'xlsx'

export const SIIGO_DEMO_MAX_BYTES = 5 * 1024 * 1024

const aliases = {
  date: ['fecha', 'fecha emision'],
  type: ['tipo de identificacion', 'tipo de documento', 'tipo documento', 'tipo doc', 'tipo de doc'],
  identification: ['numero de identificacion', 'numero de documento', 'numero documento', 'nro documento', 'no documento', 'documento', 'identificacion', 'identificacion proveedor', 'nit emisor', 'nit proveedor', 'nit'],
  prefix: ['prefijo', 'prefijo documento'],
  number: ['consecutivo', 'numero', 'nro consecutivo', 'no consecutivo'],
  description: ['descripcion', 'detalle', 'concepto', 'descripcion item'],
  quantity: ['cantidad', 'cant'],
  price: ['valor unitario', 'vr unitario', 'precio unitario', 'v unitario'],
  total: ['total', 'valor total', 'vr total', 'total linea'],
  tax: ['iva', 'valor iva', 'impuesto', 'valor impuesto'],
  name: ['nombre tercero', 'nombre emisor', 'nombre proveedor'],
  account: ['cuenta contable', 'codigo cuenta contable', 'cuenta puc'],
  costCenter: ['centro de costos', 'centro de costo', 'centro costos', 'centro costo'],
  observations: ['observaciones', 'comentarios', 'observacion', 'comentario'],
  currency: ['moneda'],
} as const
type Column = keyof typeof aliases
const required: Column[] = ['date', 'type', 'identification', 'prefix', 'number', 'description']
const normalize = (value: unknown) => String(value ?? '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ')
const text = (value: unknown) => String(value ?? '').trim()
const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

export interface SiigoDemoItem {
  row: number
  description: string
  quantity: number
  price: number
  total: number
  account: string
  costCenter: string
}
export interface SiigoDemoDocument {
  row: number
  reference: string
  date: string
  type: string
  identification: string
  name: string
  currency: string
  observations: string
  items: SiigoDemoItem[]
  total: number
  errors: string[]
  status: 'ready' | 'invalid' | 'validating' | 'sending' | 'sent'
  simulatedNumber?: string
}

function numeric(value: unknown): number {
  if (typeof value === 'number') return value
  const input = text(value).replace(/\s/g, '')
  if (!input) return NaN
  // Excel numeric cells are preferred; also accept Colombian formatted text.
  const cleaned = input.includes(',') ? input.replace(/\./g, '').replace(',', '.') : input
  return /^[+-]?\d+(?:\.\d+)?$/.test(cleaned) ? Number(cleaned) : NaN
}

function dateValue(value: unknown): string {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
  }
  if (typeof value === 'number') {
    const parsed = XLSX.SSF.parse_date_code(value)
    return parsed ? dateValue(`${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`) : ''
  }
  const input = text(value)
  const dmy = input.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  const iso = dmy ? `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}` : input
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return ''
  const parsed = new Date(`${iso}T12:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === iso ? iso : ''
}

/** Local preview only. This module has no API client or provider connection. */
export function readSiigoDemoWorkbook(buffer: ArrayBuffer): SiigoDemoDocument[] {
  // Keep Excel date serials to avoid timezone and midnight rounding shifts.
  const book = XLSX.read(buffer, { type: 'array', cellDates: false, sheetRows: 502 })
  const sheet = book.Sheets[book.SheetNames[0]]
  if (!sheet) throw new Error('El Excel no contiene hojas.')
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: true })
  let columns: Partial<Record<Column, number>> = {}
  const headerIndex = matrix.findIndex(row => {
    const candidate: Partial<Record<Column, number>> = {}
    for (const key of Object.keys(aliases) as Column[]) {
      const index = row.findIndex(cell => (aliases[key] as readonly string[]).includes(normalize(cell)))
      if (index >= 0) candidate[key] = index
    }
    if (!required.every(key => candidate[key] !== undefined)) return false
    columns = candidate
    return true
  })
  if (headerIndex < 0) throw new Error('Usa la plantilla de Siigo con Fecha, Tipo de identificación, Número de identificación, Prefijo, Consecutivo y Descripcion.')
  const originalRange = sheet['!fullref'] ?? sheet['!ref']
  if (originalRange && XLSX.utils.decode_range(originalRange).e.r - headerIndex > 500) throw new Error('La demo admite hasta 500 filas por archivo.')
  const groups = new Map<string, SiigoDemoDocument>()
  matrix.slice(headerIndex + 1).forEach((cells, index) => {
    if (cells.every(cell => !text(cell))) return
    const row = headerIndex + index + 2
    const get = (column: Column) => columns[column] === undefined ? '' : cells[columns[column]!]
    const type = text(get('type')).toUpperCase()
    const identification = text(get('identification'))
    const prefix = text(get('prefix'))
    const number = text(get('number'))
    const date = dateValue(get('date'))
    const quantity = text(get('quantity')) ? numeric(get('quantity')) : 1
    const price = numeric(get('price'))
    const total = text(get('total')) ? numeric(get('total')) : quantity * price
    const tax = text(get('tax')) ? numeric(get('tax')) : 0
    const errors: string[] = []
    if (!date) errors.push('Fecha inválida; usa día/mes/año.')
    if (!['NIT', 'CC', 'CE', 'PA'].includes(type)) errors.push('Tipo de identificación: usa NIT, CC, CE o PA.')
    if (!identification || !/^[a-z\d]+$/i.test(identification)) errors.push('Identificación inválida; usa letras o números sin separadores.')
    if (!prefix || !/^\d+$/.test(number) || Number(number) <= 0) errors.push('Completa el prefijo y un consecutivo entero positivo.')
    if (!text(get('description'))) errors.push('Falta la descripción del ítem.')
    if (!Number.isFinite(quantity) || quantity <= 0) errors.push('Cantidad inválida; debe ser mayor que cero.')
    if (!Number.isFinite(total) || total < 0 || (text(get('price')) && (!Number.isFinite(price) || price < 0))) errors.push('Valor unitario / total inválido; usa valores numéricos no negativos.')
    if (!Number.isFinite(tax) || tax < 0) errors.push('IVA inválido; usa un valor numérico no negativo.')
    const key = JSON.stringify([type, identification, prefix, number])
    const currency = text(get('currency')).toUpperCase() || 'COP'
    const doc = groups.get(key) ?? { row, reference: `${prefix}-${number}`, date, type, identification,
      name: text(get('name')), currency, observations: text(get('observations')), items: [], total: 0, errors: [], status: 'ready' as const }
    if (doc.date !== date || doc.currency !== currency) errors.push('Los ítems del mismo documento deben tener la misma fecha y moneda.')
    doc.items.push({ row, description: text(get('description')), quantity, price: Number.isFinite(price) ? price : total / quantity,
      total: Number.isFinite(total) ? round(total) : 0, account: text(get('account')), costCenter: text(get('costCenter')) })
    doc.total = round(doc.total + (Number.isFinite(total) ? round(total) : 0) + (Number.isFinite(tax) ? round(tax) : 0))
    doc.errors.push(...errors.map(error => `Fila ${row}: ${error}`))
    doc.status = doc.errors.length ? 'invalid' : 'ready'
    groups.set(key, doc)
  })
  if (!groups.size) throw new Error('El Excel no contiene documentos. Agrega datos debajo de los encabezados.')
  return [...groups.values()]
}

export function createSiigoDemoTemplate(): ArrayBuffer {
  const book = XLSX.utils.book_new()
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota' }).format(new Date())
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ['Fecha', 'Tipo de identificación', 'Número de identificación', 'Prefijo', 'Consecutivo', 'Descripcion', 'Cantidad', 'Valor unitario', 'Cuenta contable', 'Centro de costos', 'Observaciones'],
    [date, 'CC', '1000000001', 'DS', 1, 'Servicio de mantenimiento demo', 1, 150000, '513515', '', 'Demostración sin envío real'],
    [date, 'CC', '1000000001', 'DS', 1, 'Materiales demo', 2, 25000, '513515', '', 'Demostración sin envío real'],
    [date, 'NIT', '900000001', 'DS', 2, 'Servicio de transporte demo', 1, 80000, '513550', '', 'Demostración sin envío real'],
  ]), 'Documentos soporte')
  return XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}

export async function simulateSiigoSupportSend(
  documents: SiigoDemoDocument[], onProgress: (document: SiigoDemoDocument) => void, signal?: AbortSignal,
): Promise<number> {
  const pause = async () => {
    await new Promise(resolve => setTimeout(resolve, 350))
    signal?.throwIfAborted()
  }
  let count = 0
  for (const doc of documents) {
    signal?.throwIfAborted()
    if (doc.errors.length || doc.status !== 'ready') continue
    onProgress({ ...doc, status: 'validating' })
    await pause()
    onProgress({ ...doc, status: 'sending' })
    await pause()
    onProgress({ ...doc, status: 'sent', simulatedNumber: `DEMO-DS-${doc.row}` })
    count++
  }
  return count
}
