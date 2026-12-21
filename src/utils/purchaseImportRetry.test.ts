import { expect, it } from 'vitest'
import { canRetryPurchaseRow, isNotSalesInvoiceMessage, NOT_SALES_INVOICE_MESSAGE } from './purchaseImportRetry'
import { clientFacingError } from './clientFacingError'

it.each(['Este QR o CUFE no corresponde a una FACTURA ELECTRONICA DE VENTA.', 'Este QR o CUFE no corresponde a a una FACTURA ELECTRONICA DE VENTA.', 'Este QR o CUFE no corresponde a una factura electrónica de venta.', NOT_SALES_INVOICE_MESSAGE])('excluye el error definitivo %s y muestra el mensaje solicitado', error => {
  expect(isNotSalesInvoiceMessage(error)).toBe(true)
  expect(canRetryPurchaseRow({ status: 'ERROR', error })).toBe(false)
  expect(clientFacingError(error)).toBe(NOT_SALES_INVOICE_MESSAGE)
})
it('permite reintentar solo los errores recuperables dentro de un grupo mixto', () => {
  const rows = [
    { status: 'ERROR', error: NOT_SALES_INVOICE_MESSAGE, retryable: false },
    { status: 'ERROR', error: 'Fallo temporal', retryable: true },
    { status: 'IMPORTED' },
    { status: 'ERROR', error: 'Otro error permanente', retryable: false },
  ]
  expect(rows.filter(canRetryPurchaseRow)).toEqual([rows[1]])
})
