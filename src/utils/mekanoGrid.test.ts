import { expect, it } from 'vitest'
import { mekanoGridRows, mekanoGridHeaders } from './mekanoGrid'
import type { MekanoDocument, MekanoSettings } from '../services/mekanoService'

const settings = { prefix: '_', bankCode: 'CG' } as MekanoSettings
const document = { invoiceNumber: 'FV22', documentType: 'FC1', partyNit: '900123456', issueDate: '2026-12-01', dueDate: '2026-12-31', rows: [
  { reference: 'MERC', quantityIn: 1, quantityOut: 0, value: 119000 },
  { reference: 'GASTO', quantityIn: 1, quantityOut: 0, value: 50000 },
] } as MekanoDocument

it('muestra una fila por referencia con las columnas del Excel y sin reservar consecutivos', () => {
  const rows = mekanoGridRows(document, settings)
  expect(rows).toHaveLength(2)
  expect(rows[0]).toEqual(['FC1', '_', 'Al exportar', '2026-12-01', '2026-12-31', 'CG', '900123456', 'MERC', 1, 119000, 0, 'FV22'])
  expect(rows.every(row => row.length === mekanoGridHeaders.length)).toBe(true)
})
it('conserva los consecutivos de una exportación anterior', () => {
  expect(mekanoGridRows({ ...document, exported: { document_type: 'GF1', prefix: 'M', number: '25' } }, settings)[0].slice(0, 3)).toEqual(['GF1', 'M', '25'])
})
it('mantiene visible el documento si todavía no tiene referencias y usa la fecha de emisión si no hay vencimiento', () => {
  const rows = mekanoGridRows({ ...document, rows: [], dueDate: null }, settings)
  expect(rows).toHaveLength(1)
  expect(rows[0][4]).toBe('2026-12-01')
  expect(rows[0][7]).toBe('')
})
