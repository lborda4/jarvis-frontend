import { afterEach, expect, it, vi } from 'vitest'
import { fetchSharedInvoiceAttachment, sharedInvoiceAttachmentUrl } from './publicInvoiceAttachments'

afterEach(() => vi.unstubAllGlobals())
it('consulta el archivo compartido sin enviar credenciales de sesión ni referente', async () => {
  const metadata = { name: 'soporte.pdf', mimeType: 'application/pdf', size: 50, expiresAt: '2027-03-11T00:00:00Z' }
  const request = vi.fn().mockResolvedValue({ ok: true, json: async () => metadata })
  vi.stubGlobal('fetch', request)
  expect(await fetchSharedInvoiceAttachment('signed.token')).toEqual(metadata)
  expect(request).toHaveBeenCalledWith(`${sharedInvoiceAttachmentUrl('signed.token')}/metadata`, expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer' }))
})
it('explica enlaces vencidos o archivos eliminados sin solicitar iniciar sesión', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
  await expect(fetchSharedInvoiceAttachment('expired.token')).rejects.toThrow('Solicita un nuevo correo al emisor')
})
