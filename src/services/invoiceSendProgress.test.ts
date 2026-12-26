import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fetchInvoiceDraft } from './invoiceDraftService'
import { observeInvoiceSendProgress } from './invoiceSendProgress'

vi.mock('./invoiceDraftService', () => ({ fetchInvoiceDraft: vi.fn() }))
const fetchDraft = vi.mocked(fetchInvoiceDraft)
beforeEach(() => { vi.useFakeTimers(); fetchDraft.mockReset() })
afterEach(() => { vi.useRealTimers() })

it('confirma DIAN solo al leer SENT y deja de consultar al confirmarlo', async () => {
  fetchDraft.mockResolvedValueOnce({ documentKind: 'ELECTRONIC_INVOICE', state: {}, numbering: { prefix: 'FE', number: 1, formNumber: null, status: 'SENDING' } })
    .mockResolvedValueOnce({ documentKind: 'ELECTRONIC_INVOICE', state: {}, numbering: { prefix: 'FE', number: 1, formNumber: null, status: 'SENT' } })
  const sent = vi.fn()
  const stop = observeInvoiceSendProgress('draft', sent)
  await vi.advanceTimersByTimeAsync(1000)
  expect(sent).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1000)
  expect(sent).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(5000)
  expect(fetchDraft).toHaveBeenCalledTimes(2)
  stop()
})

it('un error o una reserva incierta no se presentan como aceptación DIAN', async () => {
  fetchDraft.mockRejectedValueOnce(new Error('Network unavailable'))
    .mockResolvedValue({ documentKind: 'ELECTRONIC_INVOICE', state: {}, numbering: { prefix: 'FE', number: 1, formNumber: null, status: 'UNCERTAIN' } })
  const sent = vi.fn()
  const stop = observeInvoiceSendProgress('draft', sent)
  await vi.advanceTimersByTimeAsync(3000)
  expect(sent).not.toHaveBeenCalled()
  stop()
})

it('no solapa consultas y descarta una respuesta recibida tras cancelar', async () => {
  let resolve!: (value: Awaited<ReturnType<typeof fetchInvoiceDraft>>) => void
  fetchDraft.mockImplementation(() => new Promise(done => { resolve = done }))
  const sent = vi.fn()
  const stop = observeInvoiceSendProgress('draft', sent)
  await vi.advanceTimersByTimeAsync(10000)
  expect(fetchDraft).toHaveBeenCalledTimes(1)
  const signal = fetchDraft.mock.calls[0][1]!.signal
  stop()
  expect(signal.aborted).toBe(true)
  resolve({ documentKind: 'ELECTRONIC_INVOICE', state: {}, numbering: { prefix: 'FE', number: 1, formNumber: null, status: 'SENT' } })
  await vi.advanceTimersByTimeAsync(5000)
  expect(sent).not.toHaveBeenCalled()
  expect(fetchDraft).toHaveBeenCalledTimes(1)
})
