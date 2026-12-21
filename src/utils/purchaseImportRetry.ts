export const NOT_SALES_INVOICE_MESSAGE = 'Este CUFE no es una factura electrónica de venta.'
export function isNotSalesInvoiceMessage(message?: string): boolean {
  const text = (message ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLowerCase()
  return /no corresponde(?: a)+ una factura electronica de venta|cufe no es una factura electronica de venta/.test(text)
}
export function canRetryPurchaseRow(row: { status?: string; retryable?: boolean; error?: string }): boolean {
  return row.status === 'ERROR' && row.retryable !== false && !isNotSalesInvoiceMessage(row.error)
}
