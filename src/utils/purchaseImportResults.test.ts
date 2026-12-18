import * as XLSX from 'xlsx'
import { expect, it } from 'vitest'
import { buildPurchaseImportResults } from './purchaseImportResults'

it('incluye cada registro del archivo y explica los pendientes en vez de omitirlos del resultado', () => {
  const rows = [
    { rowIndex: 2, cufe: 'a'.repeat(96), issuerName: 'Proveedor', errors: [], status: 'IMPORTED', attempts: 1 },
    { rowIndex: 4, cufe: 'b'.repeat(96), issuerName: '=SUM(A1)', errors: [], status: 'ERROR', attempts: 5, error: 'NextPyme no devolvió el XML' },
    { rowIndex: 5, cufe: 'c'.repeat(96), issuerName: '', errors: [], status: 'REUSED' },
  ]
  const book = XLSX.read(buildPurchaseImportResults(rows), { type: 'array' })
  const sheet = book.Sheets[book.SheetNames[0]]
  const values = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 })
  expect(values).toHaveLength(4)
  expect(values[2]).toEqual([4, rows[1].cufe, '=SUM(A1)', 'Por revisar', 5, rows[1].error])
  expect(sheet.C3.t).toBe('s')
  expect(sheet.C3.f).toBeUndefined()
})
