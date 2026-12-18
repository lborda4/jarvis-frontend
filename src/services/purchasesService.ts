import { apiClient } from './apiClient'
import type { PurchaseInvoiceDownload } from '../types/electronicDocument'
export interface PurchaseAccount { name: string; documentLimit: number | null; documentsUsed: number; remaining: number | null; expiresAt: string | null; expired: boolean; configured: boolean; priceCop: number | null }
export interface PurchaseRow { id: string; cufe: string; invoice_number: string | null; supplier_name: string | null; supplier_nit: string | null; issue_date: string | null; total: number | string; currency?: string }
export interface PurchaseFilters { search: string; from: string; to: string; group?: 'ALL' | 'EMITIDO' | 'RECIBIDO'; importId?: string }
export interface PurchasePreviewRow { rowIndex: number; cufe: string; issuerName: string; errors: string[]; status?: string; error?: string; documentId?: string; attempts?: number; nextAttemptAt?: string; retryable?: boolean }
export interface PurchaseJob { id: string; status: 'PENDING' | 'RUNNING' | 'DONE'; rows: PurchasePreviewRow[] }
export interface PurchaseImportSummary {
  id: string; fileName: string | null; createdAt: string; status: PurchaseJob['status'];
  totalRows: number; importedRows: number; reusedRows: number; errorRows: number
}
export interface PurchaseImportDetail extends PurchaseImportSummary { rows: PurchasePreviewRow[] }
export const listPurchaseImports = async (page = 1) => (await apiClient.get<{ items: PurchaseImportSummary[]; total: number; page: number; limit: number }>('/purchases/imports', { params: { page } })).data
export const purchaseImportDetails = async (id: string) => (await apiClient.get<PurchaseImportDetail>(`/purchases/imports/${encodeURIComponent(id)}`)).data
export const retryPurchaseImport = async (id: string) => (await apiClient.post<{ id: string }>(`/purchases/imports/${encodeURIComponent(id)}/retry`)).data
export const purchasesStatus = async () => (await apiClient.get<PurchaseAccount>('/purchases/status')).data
export const listPurchases = async (filters: PurchaseFilters, page = 1) => (await apiClient.get<{ items: PurchaseRow[]; total: number; page: number; limit: number }>('/purchases', { params: { ...filters, page } })).data
export const deletePurchases = async (ids: string[]) => (await apiClient.delete<{ deleted: number }>('/purchases', { data: { ids } })).data
/** Resolver todos los IDs filtrados para descargar o eliminar la selección. */
export const allPurchaseIds = async (filters: PurchaseFilters) => (await apiClient.get<{ ids: string[] }>('/purchases/ids', { params: filters })).data.ids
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
