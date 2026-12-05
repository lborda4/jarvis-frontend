import { apiClient } from './apiClient'
import { invalidateQueryCache } from './queryCache'
import type { PurchaseInvoiceDownload } from '../types/electronicDocument'
export interface PurchaseAccount { name: string; documentLimit: number | null; documentsUsed: number; remaining: number | null; expiresAt: string | null; expired: boolean; configured: boolean; priceCop: number | null }
export interface PurchaseRow { id: string; cufe: string; invoice_number: string | null; supplier_name: string | null; supplier_nit: string | null; issue_date: string | null; total: number | string; currency?: string }
export interface PurchaseFilters { search: string; from: string; to: string }
export interface PurchasePreviewRow { rowIndex: number; cufe: string; issuerName: string; errors: string[]; status?: string; error?: string; documentId?: string }
export interface PurchaseJob { id: string; status: 'PENDING' | 'RUNNING' | 'DONE'; rows: PurchasePreviewRow[] }
export const purchasesStatus = async () => (await apiClient.get<PurchaseAccount>('/purchases/status')).data
export const listPurchases = async (filters: PurchaseFilters, page = 1) => (await apiClient.get<{ items: PurchaseRow[]; total: number; page: number; limit: number }>('/purchases', { params: { ...filters, page } })).data
export const purchaseJobs = async () => (await apiClient.get<PurchaseJob[]>('/purchases/jobs')).data
export const purchaseDocument = async (id: string, includeXml = true) => (await apiClient.get<{ id: string; detail: PurchaseInvoiceDownload; xml: string | null }>(`/purchases/${encodeURIComponent(id)}`, { params: { includeXml } })).data
export async function previewPurchases(file: File) {
  const data = new FormData(); data.append('file', file)
  return (await apiClient.post<PurchasePreviewRow[]>('/purchases/preview', data)).data
}
export async function importPurchases(file: File, selectedRows: number[]) {
  const data = new FormData(); data.append('file', file); data.append('selectedRows', JSON.stringify(selectedRows))
  return (await apiClient.post<{ id: string }>('/purchases/import', data)).data
}
export interface PurchaseAdminAccount { plan_id: string; active: boolean; expires_at: string | null }
export const adminPurchaseAccount = async (companyId: string) => (await apiClient.get<PurchaseAdminAccount | null>(`/admin/purchases/companies/${encodeURIComponent(companyId)}`)).data
export const saveAdminPurchaseAccount = async (companyId: string, body: { planId: string; active: boolean; expiresAt: string | null }) => {
  const result = await apiClient.put(`/admin/purchases/companies/${encodeURIComponent(companyId)}`, body)
  invalidateQueryCache(['company', companyId, 'integrations'].join(':'))
  return result.data
}
