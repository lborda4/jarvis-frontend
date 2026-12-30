import { apiClient } from './apiClient'
import { clearActiveSupportDraft } from './activeSupportDraft'
import { companyQueryKey, invalidateQueryCache } from './queryCache'

export type InvoiceDraftKind = 'ELECTRONIC_INVOICE' | 'SUPPORT_DOCUMENT' | 'CREDIT_NOTE' | 'DEBIT_NOTE' | 'SUPPORT_CREDIT_NOTE'
export interface InvoiceDraftNumbering {
  prefix: string
  number: number
  formNumber: string | null
  toNumber?: number
  status: 'RESERVED' | 'SENDING' | 'SENT' | 'UNCERTAIN'
}
export interface InvoiceDraftSummary {
  id: string
  documentKind: InvoiceDraftKind
  customerName: string | null
  issueDate: string | null
  updatedAt: string
}
const endpoint = '/integrations/jarvis/drafts'
export async function confirmSupportDocumentNotSent(id: string): Promise<void> {
  await apiClient.post(`${endpoint}/${encodeURIComponent(id)}/support-confirm-not-sent`, { confirmedNotSent: true })
  invalidateQueryCache(companyQueryKey(['jarvis', 'history']))
}
export async function saveInvoiceDraft(id: string, documentKind: InvoiceDraftKind, state: object): Promise<InvoiceDraftNumbering | undefined> {
  const response = await apiClient.put<{ draft: { numbering?: InvoiceDraftNumbering } }>(`${endpoint}/${encodeURIComponent(id)}`, { documentKind, state })
  invalidateQueryCache(companyQueryKey(['jarvis', 'history']))
  invalidateQueryCache(companyQueryKey(['jarvis', 'credentials-status']))
  return response?.data?.draft?.numbering
}
export async function fetchInvoiceDraft<T>(id: string, options?: { signal: AbortSignal }): Promise<{ documentKind: InvoiceDraftKind; state: T; numbering?: InvoiceDraftNumbering }> {
  return (await apiClient.get<{ draft: { documentKind: InvoiceDraftKind; state: T; numbering?: InvoiceDraftNumbering } }>(`${endpoint}/${encodeURIComponent(id)}`, options)).data.draft
}
export async function claimSalesImportDraft(id: string, state: object): Promise<string> {
  const { data } = await apiClient.post<{ token: string }>(`${endpoint}/${encodeURIComponent(id)}/sales-import-claim`, { state })
  if (!data.token) throw new Error('No se pudo confirmar la reserva del envío. Revisa el historial.')
  return data.token
}
export async function completeSalesImportDraft(id: string, token: string, invoiceId?: string): Promise<void> {
  await apiClient.post(`${endpoint}/${encodeURIComponent(id)}/sales-import-complete`, { token, ...(invoiceId ? { invoiceId } : {}) })
}
export async function fetchInvoiceDrafts(kind: InvoiceDraftKind): Promise<InvoiceDraftSummary[]> {
  return (await apiClient.get<{ items: InvoiceDraftSummary[] }>(endpoint, { params: { kind } })).data.items
}
export async function deleteInvoiceDraft(id: string): Promise<void> {
  await apiClient.delete(`${endpoint}/${encodeURIComponent(id)}`)
  clearActiveSupportDraft(id)
  invalidateQueryCache(companyQueryKey(['jarvis', 'history']))
}
