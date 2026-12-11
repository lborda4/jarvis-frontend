import { expect, it, vi } from 'vitest'
import { quotationFilename, quotationPdfBase64, sendQuotationEmail } from './quotationService'

const post = vi.hoisted(() => vi.fn().mockResolvedValue({ data: { sent: true } }))
vi.mock('./apiClient', () => ({ apiClient: { post } }))
it('adjunta el PDF binario completo, incluso con caracteres no ASCII', () => {
  const bytes = Uint8Array.from({ length: 20000 }, (_, index) => index % 256)
  expect(Buffer.from(quotationPdfBase64(bytes), 'base64')).toEqual(Buffer.from(bytes))
  expect(quotationFilename('JAR/001', 'Compañía prueba')).toBe('JAR_001_Compania_prueba.pdf')
})
it('usa el correo propio de Jarvis y conserva el identificador en los reintentos', async () => {
  const request = { requestId: 'same-request', recipient: 'cliente@example.test', clientName: 'Cliente', quotationNumber: 'JAR-1', advisorName: 'Asesor', total: 139900, message: '', pdfBase64: 'JVBERg==' }
  await sendQuotationEmail(request)
  await sendQuotationEmail(request)
  expect(post).toHaveBeenCalledTimes(2)
  expect(post).toHaveBeenLastCalledWith('/advisor/quotations/email', request, { timeout: 45_000 })
})
