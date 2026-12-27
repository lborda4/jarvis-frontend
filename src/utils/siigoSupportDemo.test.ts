import * as XLSX from 'xlsx'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSiigoDemoTemplate, readSiigoDemoWorkbook, simulateSiigoSupportSend } from './siigoSupportDemo'

const headers = ['Fecha', 'Tipo de identificación', 'Número de identificación', 'Prefijo', 'Consecutivo', 'Descripcion', 'Cantidad', 'Valor unitario', 'Cuenta contable', 'Centro de costos', 'Observaciones']
const line = ['20/12/2026', 'CC', '00123456', 'DS', 1, 'Servicio', 2, 150000, '513515', '01', 'Prueba']
function workbook(rows: unknown[][]) {
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), 'Documentos soporte')
  return XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('plantilla de documento soporte para demo Siigo', () => {
  it('acepta la plantilla diligenciada y agrupa todos los ítems sin perder identificaciones ni cuentas', () => {
    const [doc, other] = readSiigoDemoWorkbook(workbook([headers, line, [...line.slice(0, 5), 'Materiales', 1, 50000, '513520'], [...line.slice(0, 4), 2, ...line.slice(5)]]))
    expect(doc).toMatchObject({ identification: '00123456', reference: 'DS-1', date: '2026-12-20', total: 350000, errors: [], status: 'ready', observations: 'Prueba' })
    expect(doc.items.map(item => item.account)).toEqual(['513515', '513520'])
    expect(doc.items[0].costCenter).toBe('01')
    expect(other.reference).toBe('DS-2')
  })

  it('incluye una plantilla demo con datos lista para cargar y simular', () => {
    const docs = readSiigoDemoWorkbook(createSiigoDemoTemplate())
    expect(docs).toHaveLength(2)
    expect(docs.map(doc => doc.total)).toEqual([200000, 80000])
    expect(docs.every(doc => doc.status === 'ready' && doc.errors.length === 0)).toBe(true)
  })

  it('acepta encabezados anteriores, fechas Excel y valores de texto colombianos', () => {
    const docs = readSiigoDemoWorkbook(workbook([
      ['Fecha Emisión', 'Tipo de documento', 'NIT', 'Prefijo', 'Número', 'Detalle', 'Cant', 'Vr unitario', 'IVA'],
      [46376, 'NIT', '900000001', 'DS', 1, 'Servicio', '1,5', '150.000,50', '100,25'],
    ]))
    expect(docs[0]).toMatchObject({ date: '2026-12-20', errors: [], total: 225101 })
  })

  it('marca el documento completo si un ítem tiene errores o una fecha inconsistente', () => {
    const [doc] = readSiigoDemoWorkbook(workbook([headers, line, ['31/02/2026', ...line.slice(1, 6), 0, 'texto']]))
    expect(doc.items).toHaveLength(2)
    expect(doc.status).toBe('invalid')
    expect(doc.errors.join(' ')).toContain('Fila 3: Fecha inválida')
    expect(doc.errors.join(' ')).toContain('Cantidad inválida')
    expect(doc.errors.join(' ')).toContain('Valor unitario / total inválido')
    expect(doc.errors.join(' ')).toContain('misma fecha y moneda')
  })

  it('rechaza archivos vacíos, columnas incorrectas y archivos mayores de 500 filas sin truncarlos', () => {
    expect(() => readSiigoDemoWorkbook(workbook([headers]))).toThrow('no contiene documentos')
    expect(() => readSiigoDemoWorkbook(workbook([['CUFE'], ['abc']]))).toThrow('plantilla de Siigo')
    expect(readSiigoDemoWorkbook(workbook([headers, ...Array.from({ length: 500 }, () => line)]))[0].items).toHaveLength(500)
    const oversized = workbook([headers, ...Array.from({ length: 501 }, () => line)])
    expect(() => readSiigoDemoWorkbook(oversized)).toThrow('500 filas')
  })
})

describe('envío simulado sin servicios externos', () => {
  it('muestra progreso, omite inválidos y enviados, y no hace peticiones de red', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn(() => { throw new Error('No debe haber red en la demo') })
    vi.stubGlobal('fetch', fetch)
    const [doc] = readSiigoDemoWorkbook(createSiigoDemoTemplate())
    const progress = vi.fn()
    const result = simulateSiigoSupportSend([doc, { ...doc, status: 'sent' }, { ...doc, errors: ['Error'] }], progress)
    expect(progress.mock.calls[0][0].status).toBe('validating')
    await vi.runAllTimersAsync()
    expect(await result).toBe(1)
    expect(progress.mock.calls.map(([update]) => update.status)).toEqual(['validating', 'sending', 'sent'])
    expect(progress.mock.lastCall?.[0].simulatedNumber).toMatch(/^DEMO-DS-/)
    expect(fetch).not.toHaveBeenCalled()
    const retry = vi.fn()
    expect(await simulateSiigoSupportSend([progress.mock.lastCall![0]], retry)).toBe(0)
    expect(retry).not.toHaveBeenCalled()
  })

  it('cancela el progreso al salir antes de completar un envío', async () => {
    vi.useFakeTimers()
    const controller = new AbortController()
    const progress = vi.fn()
    const result = simulateSiigoSupportSend(readSiigoDemoWorkbook(createSiigoDemoTemplate()), progress, controller.signal)
    const rejection = expect(result).rejects.toThrow()
    controller.abort()
    await vi.runAllTimersAsync()
    await rejection
    expect(progress.mock.calls.map(([update]) => update.status)).toEqual(['validating'])
  })
})
