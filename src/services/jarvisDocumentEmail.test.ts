import { beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { sendJarvisDocumentEmail } from './jarvisService'

vi.mock('./apiClient', () => ({ apiClient: { post: vi.fn() } }))
beforeEach(() => vi.clearAllMocks())

it('reenvía el documento existente con los destinatarios adicionales y el mensaje', async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { success: true } })
  const request = { recipientEmail: 'nuevo@empresa.com', additionalEmails: ['contabilidad@empresa.com'], message: 'Hola, adjuntamos la nota.' }
  expect(await sendJarvisDocumentEmail('note-1', request)).toEqual({ success: true })
  expect(apiClient.post).toHaveBeenCalledExactlyOnceWith('/integrations/jarvis/invoices/note-1/send-email', request, { timeout: 90000 })
})

it('propaga los errores de envío', async () => {
  vi.mocked(apiClient.post).mockRejectedValue(new Error('Servicio no disponible'))
  await expect(sendJarvisDocumentEmail('note-1', { additionalEmails: [], message: '' })).rejects.toThrow('Servicio no disponible')
})

it.each([{ recipientCopyEmails: ['editado@empresa.com'] }, { recipientCopyEmails: [] }])('envía la selección explícita de copias: $recipientCopyEmails', async ({ recipientCopyEmails }) => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { success: true } })
  const request = { recipientCopyEmails, additionalEmails: [], message: '' }
  await sendJarvisDocumentEmail('note-1', request)
  expect(apiClient.post).toHaveBeenCalledExactlyOnceWith('/integrations/jarvis/invoices/note-1/send-email', request, { timeout: 90000 })
})
