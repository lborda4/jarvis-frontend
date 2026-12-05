import { apiClient } from './apiClient'

export interface AssistantCompany { id: string; name: string; isDemo: boolean }
export interface AssistantSummary {
  company: AssistantCompany
  customer: { id: string; name: string; document: string }
  lines: Array<{ code: string; name: string; quantity: number; unitValue: number; taxRate: number; taxAmount: number; total: number }>
  subtotal: number; taxes: number; total: number; payment: string; dueDate: string; observations: string | null
}
export interface InvoiceAssistantSession {
  id: string; companyId: string; revision: number
  status: 'COLLECTING' | 'THINKING' | 'READY' | 'ISSUING' | 'ISSUED' | 'REVIEW_REQUIRED' | 'CANCELLED'
  expiresAt: string
  messages: Array<{ role: 'user' | 'assistant'; text: string }>
  questions: string[]
  summary: AssistantSummary | null
  result: { invoiceId: string; number: string; message: string } | null
}
const base = '/admin/invoice-assistant'
export const fetchAssistantCapabilities = async (signal?: AbortSignal) => (await apiClient.get<{ aiConfigured: boolean; whatsappConnected: boolean; companies: AssistantCompany[] }>(`${base}/capabilities`, { signal })).data
export const createAssistantSession = async (companyId: string) => (await apiClient.post<InvoiceAssistantSession>(`${base}/sessions`, { companyId })).data
export const fetchAssistantSession = async (id: string, signal?: AbortSignal) => (await apiClient.get<InvoiceAssistantSession>(`${base}/sessions/${encodeURIComponent(id)}`, { signal })).data
export const sendAssistantMessage = async (session: InvoiceAssistantSession, text: string, requestId: string) => (await apiClient.post<InvoiceAssistantSession>(`${base}/sessions/${session.id}/messages`, { text, requestId, revision: session.revision }, { timeout: 65000 })).data
export const confirmAssistantInvoice = async (session: InvoiceAssistantSession) => (await apiClient.post<InvoiceAssistantSession>(`${base}/sessions/${session.id}/confirm`, { revision: session.revision, confirm: true }, { timeout: 120000 })).data
