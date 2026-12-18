import * as XLSX from 'xlsx'
import type { PurchasePreviewRow } from '../services/purchasesService'
import { isNotSalesInvoiceMessage, NOT_SALES_INVOICE_MESSAGE } from './purchaseImportRetry'

export function buildPurchaseImportResults(rows: PurchasePreviewRow[]): ArrayBuffer {
  const status: Record<string, string> = { IMPORTED: 'Cargado', REUSED: 'Ya guardado', ERROR: 'Por revisar', RETRY: 'Reintento pendiente' }
  const data = [['Fila del Excel', 'CUFE', 'Proveedor', 'Resultado', 'Intentos', 'Detalle'], ...rows.map(row => [
    row.rowIndex, row.cufe, row.issuerName, status[row.status ?? ''] ?? 'Pendiente', row.attempts ?? 0,
    isNotSalesInvoiceMessage(row.error) ? NOT_SALES_INVOICE_MESSAGE : row.error ?? row.errors.join(' '),
  ])]
  const book = XLSX.utils.book_new()
  const sheet = XLSX.utils.aoa_to_sheet(data)
  sheet['!cols'] = [{ wch: 16 }, { wch: 98 }, { wch: 32 }, { wch: 24 }, { wch: 12 }, { wch: 85 }]
  XLSX.utils.book_append_sheet(book, sheet, 'Resultado de la carga')
  return XLSX.write(book, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer
}
