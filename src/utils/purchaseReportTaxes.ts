import type { PurchaseInvoiceDownload, PurchaseInvoiceDownloadTax } from '../types/electronicDocument'
import { isNumericDianTaxCode } from '../constants/dianTaxCodes'

const isOtherTax = (tax: PurchaseInvoiceDownloadTax) => isNumericDianTaxCode(tax.dianTaxCode?.trim()) && !['01', '04'].includes(tax.dianTaxCode!.trim())
const isZZ = (tax: PurchaseInvoiceDownloadTax) => tax.dianTaxCode?.trim() === 'ZZ'
const sum = (taxes: PurchaseInvoiceDownloadTax[]) => taxes.reduce((total, tax) => total + tax.amount, 0)
const matches = (left: number, right: number) => Math.abs(left - right) <= 0.0200001

/** Keep a ZZ tax only when all its amounts explain the invoice's missing total. */
export function purchaseReportOtherTaxes(doc: PurchaseInvoiceDownload): PurchaseInvoiceDownloadTax[][] {
  const result = doc.items.map(item => item.taxes?.filter(isOtherTax) ?? [])
  const lineZZ = doc.items.map(item => item.taxes?.filter(isZZ) ?? [])
  const hasLineZZ = lineZZ.some(taxes => taxes.length > 0)
  // The invoice totals repeat line taxes: use one source to avoid counting them twice.
  const candidates = hasLineZZ ? lineZZ.flat() : doc.taxes?.filter(isZZ) ?? []
  if (!candidates.length || candidates.some(tax => !Number.isFinite(tax.amount) || tax.amount < 0)) return result
  const missing = sum(candidates)
  if (missing <= 0) return result

  const inclusive = doc.taxInclusiveAmount != null
  const target = inclusive ? doc.taxInclusiveAmount! : doc.total
  let calculated = doc.items.reduce((total, item, index) => total + item.total + (item.ivaAmount ?? 0) + (item.incAmount ?? 0) + sum(result[index]), 0)
    + (doc.surcharge ?? 0) - (doc.discount ?? 0)
  if (!inclusive) {
    calculated -= (doc.prepaidAmount ?? 0) + doc.withholdings.reduce((total, tax) => total + (tax.amount ?? 0), 0)
  }
  if (!Number.isFinite(target) || !Number.isFinite(calculated) || matches(calculated, target) || !matches(calculated + missing, target)) return result

  if (hasLineZZ) return result.map((taxes, index) => [...taxes, ...lineZZ[index]])
  // A tax declared only at invoice level appears once on its last item.
  if (result.length) result[result.length - 1] = [...result[result.length - 1], ...candidates]
  return result
}
