import { beforeEach, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'
import { inspectInvoiceSubmissionFailure } from './invoiceSubmissionFailure'
import { fetchInvoiceDraft } from './invoiceDraftService'

vi.mock('./invoiceDraftService', () => ({ fetchInvoiceDraft: vi.fn() }))
const failure = (status?: number) => new AxiosError('Failed', undefined, undefined, undefined, status ? { status } as never : undefined)
beforeEach(() => vi.resetAllMocks())

it.each(['SENT', 'SENDING', 'UNCERTAIN'] as const)('bloquea el reenvío según la reserva %s incluso si HTTP devuelve un error de validación', async status => {
  vi.mocked(fetchInvoiceDraft).mockResolvedValue({ documentKind: 'ELECTRONIC_INVOICE', state: {}, numbering: { prefix: 'FE', number: 5, formNumber: null, status } })
  const result = await inspectInvoiceSubmissionFailure('draft', failure(422))
  expect(fetchInvoiceDraft).toHaveBeenCalledExactlyOnceWith('draft')
  expect(result.numbering?.status).toBe(status)
  expect(result.warning).not.toBe('')
  expect(result.warning).not.toContain('Intenta nuevamente')
})

it('permite corregir un rechazo de datos cuando la reserva continúa disponible', async () => {
  vi.mocked(fetchInvoiceDraft).mockResolvedValue({ documentKind: 'ELECTRONIC_INVOICE', state: {}, numbering: { prefix: 'FE', number: 5, formNumber: null, status: 'RESERVED' } })
  expect((await inspectInvoiceSubmissionFailure('draft', failure(422))).warning).toBe('')
})

it('permite corregir un rechazo definitivo de DIAN devuelto como HTTP 502', async () => {
  vi.mocked(fetchInvoiceDraft).mockResolvedValue({ documentKind: 'ELECTRONIC_INVOICE', state: {}, numbering: { prefix: 'FE', number: 5, formNumber: null, status: 'RESERVED' } })
  const rejected = new AxiosError('Rechazado', undefined, undefined, undefined, { status: 502, data: { code: 'JARVIS_DOCUMENT_REJECTED' } } as never)
  expect((await inspectInvoiceSubmissionFailure('draft', rejected)).warning).toBe('')
})

it.each([undefined, 408, 409, 500, 502, 504])('conserva la incertidumbre tras HTTP %s aunque todavía se lea RESERVED', async status => {
  vi.mocked(fetchInvoiceDraft).mockResolvedValue({ documentKind: 'ELECTRONIC_INVOICE', state: {}, numbering: { prefix: 'FE', number: 5, formNumber: null, status: 'RESERVED' } })
  expect((await inspectInvoiceSubmissionFailure('draft', failure(status))).warning).toContain('puede estar emitido en la DIAN')
})

it('no asegura que falló la emisión si tampoco logra consultar la reserva', async () => {
  vi.mocked(fetchInvoiceDraft).mockRejectedValue(new Error('Offline'))
  const result = await inspectInvoiceSubmissionFailure('draft', failure())
  expect(result.numbering).toBeUndefined()
  expect(result.warning).toContain('revisa el historial')
})
