import { beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { confirmAssistantInvoice, sendAssistantMessage, type InvoiceAssistantSession } from './invoiceAssistantService'
vi.mock('./apiClient', () => ({ apiClient: { post: vi.fn(), get: vi.fn() } }))
beforeEach(() => vi.clearAllMocks())
const session = { id: 'session', companyId: 'company', revision: 4, status: 'READY' } as InvoiceAssistantSession
it('sends messages with a stable caller reference and the last reviewed revision', async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: session })
  await sendAssistantMessage(session, 'Dos asesorías', 'request-id')
  expect(apiClient.post).toHaveBeenCalledWith('/admin/invoice-assistant/sessions/session/messages', { text: 'Dos asesorías', requestId: 'request-id', revision: 4 }, { timeout: 65000 })
})
it('confirms only the current server-side snapshot, without sending editable totals or credentials', async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: session })
  await confirmAssistantInvoice(session)
  expect(apiClient.post).toHaveBeenCalledWith('/admin/invoice-assistant/sessions/session/confirm', { confirm: true, revision: 4 }, { timeout: 120000 })
})
