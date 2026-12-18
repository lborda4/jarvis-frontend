import { expect, it } from 'vitest'
import XLSX from 'xlsx-js-style'
import type { PurchaseInvoiceDownload, PurchaseInvoiceDownloadTax } from '../types/electronicDocument'
import { purchaseReportOtherTaxes } from './purchaseReportTaxes'
import { buildDetailedPurchasesWorkbook, writeDetailedPurchasesWorkbook } from './purchaseDownloads'

const zz = (amount: number): PurchaseInvoiceDownloadTax => ({ dianTaxCode: 'ZZ', type: 'ICLicores', percentage: 0, amount })
const invoice = (overrides: Partial<PurchaseInvoiceDownload> = {}): PurchaseInvoiceDownload => ({
  cufe: 'b'.repeat(96), invoiceNumber: 'FECB2717', currency: 'COP', issuer: { documentNumber: '900', name: 'Proveedor' },
  total: 138, taxInclusiveAmount: 138, discount: 0, surcharge: 0, withholdings: [],
  items: [{ total: 100, ivaAmount: 19, incAmount: 8, taxes: [zz(11)] }], ...overrides,
} as PurchaseInvoiceDownload)

it('incluye ZZ únicamente si completa la diferencia y conserva el documento original', () => {
  const doc = invoice(), original = structuredClone(doc)
  expect(purchaseReportOtherTaxes(doc)).toEqual([[zz(11)]])
  expect(doc).toEqual(original)
  expect(purchaseReportOtherTaxes(invoice({ taxInclusiveAmount: 127 }))).toEqual([[]])
  expect(purchaseReportOtherTaxes(invoice({ taxInclusiveAmount: 150 }))).toEqual([[]])
})
it('incluye todos los ZZ que concilian, sin duplicar los repetidos en los totales de factura', () => {
  const doc = invoice({ taxInclusiveAmount: 140, taxes: [zz(11), zz(2)], items: [{ ...invoice().items[0], taxes: [zz(11), zz(2)] }] })
  expect(purchaseReportOtherTaxes(doc)).toEqual([[zz(11), zz(2)]])
})
it('agrega los ZZ globales una sola vez al último ítem si no aparecen en las líneas', () => {
  const doc = invoice({ taxInclusiveAmount: 161, taxes: [zz(11)], items: [{ ...invoice().items[0], taxes: [] }, { ...invoice().items[0], total: 23, ivaAmount: null, incAmount: null, taxes: [] }] })
  expect(purchaseReportOtherTaxes(doc)).toEqual([[], [zz(11)]])
})
it('considera ajustes globales y usa el total con impuestos antes de retenciones y anticipos', () => {
  const doc = invoice({ taxInclusiveAmount: 133, total: 113, discount: 10, surcharge: 5, prepaidAmount: 15,
    withholdings: [{ dianTaxCode: '05', name: 'ReteIVA', percentage: 15, amount: 5 }] })
  expect(purchaseReportOtherTaxes(doc)).toEqual([[zz(11)]])
  expect(purchaseReportOtherTaxes({ ...doc, taxInclusiveAmount: null })).toEqual([[zz(11)]])
})
it('tolera diferencias de centavos sin incluir ZZ cuando el total ya coincide', () => {
  expect(purchaseReportOtherTaxes(invoice({ taxInclusiveAmount: 138.01 }))).toEqual([[zz(11)]])
  expect(purchaseReportOtherTaxes(invoice({ taxInclusiveAmount: 127.01 }))).toEqual([[]])
})
it.each([NaN, Infinity, -11])('no usa un ZZ inválido %s para conciliar', amount => {
  expect(purchaseReportOtherTaxes(invoice({ items: [{ ...invoice().items[0], taxes: [zz(amount)] }] }))).toEqual([[]])
})
it('conserva impuestos numéricos y limita la excepción a ZZ', () => {
  const valid = { dianTaxCode: '35', type: 'ICUI', percentage: 20, amount: 20 }
  const doc = invoice({ taxInclusiveAmount: 158, items: [{ ...invoice().items[0], taxes: [valid, zz(11), { ...zz(500), dianTaxCode: '99' }] }] })
  expect(purchaseReportOtherTaxes(doc)).toEqual([[valid, zz(11)]])
})
it('exporta el caso FECB2717 con ICLicores en otros impuestos y Total ítem conciliado a 126000', () => {
  const amounts = [[3000, 0, 0], [29595.82, 5623.2, 4781], [6012.6, 1142.39, 845], [14931.09, 2836.91, 2232], [14285.71, 2714.28, 0], [23529.41, 4470.59, 0], [7914.29, 395.71, 1690]]
  const doc = invoice({ total: 126000, taxInclusiveAmount: 126000, taxExclusiveAmount: 96268.92,
    items: amounts.map(([total, ivaAmount, amount]) => ({ ...invoice().items[0], total, ivaAmount, incAmount: null, taxes: amount ? [zz(amount)] : [] })),
    taxes: amounts.filter(row => row[2]).map(row => zz(row[2])),
  })
  const sheet = XLSX.read(writeDetailedPurchasesWorkbook(buildDetailedPurchasesWorkbook([doc])), { type: 'array', cellNF: true }).Sheets['Detalle de compras']
  const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, { header: 1, range: 7, defval: null })
  const names = rows[0].indexOf('Nombre del otro impuesto'), values = rows[0].indexOf('Valor del otro impuesto'), totals = rows[0].indexOf('Total ítem')
  expect(rows.slice(1).filter(row => row[names] === 'ICLicores')).toHaveLength(4)
  expect(rows.slice(1).reduce((total, row) => total + Number(row[values] ?? 0), 0)).toBe(9548)
  expect(rows.slice(1).reduce((total, row) => total + Number(row[totals]), 0)).toBeCloseTo(126000, 2)
})
