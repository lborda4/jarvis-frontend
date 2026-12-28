import { apiClient } from './apiClient'
import axios from 'axios'
import { cachedQuery, companyQueryKey, invalidateQueryCache } from './queryCache'

export type MekanoClassification = 'MERCHANDISE' | 'EXPENSE'
export type MekanoOperation =
  | 'purchase'
  | 'expense'
  | 'sale'
  | 'purchaseCredit'
  | 'saleCredit'
  | 'purchaseDebit'
  | 'saleDebit'
  | 'support'
export interface MekanoProduct {
  code: string
  name: string
  priceCop: number
  billingMode: 'ANNUAL'
  active: boolean
}
export interface MekanoStatus {
  standalone?: boolean
  product: MekanoProduct
  enabled: boolean
  canRead: boolean
  expiresAt: string | null
}
export interface MekanoSettings {
  configured: boolean
  prefix: string
  warehouse: string
  costCenter: string
  bankCode: string
  seller: string
  userCode: string
  scenario: string
  blocked: boolean
  valuesIncludeTax: boolean
  withholdingsInMekano: boolean
  documentTypes: Record<MekanoOperation, string>
  taxReferences: Record<string, string>
  salesTaxReferences: Record<string, string>
}
export interface MekanoAccount {
  code: string
  name: string
  reference: string
  active: boolean
}
export interface MekanoParty {
  party_nit: string
  party_name: string
  classification: MekanoClassification
  account_code: string | null
}
export interface MekanoConfiguration {
  settings: MekanoSettings
  nextNumber: number
  accounts: MekanoAccount[]
  rules: MekanoParty[]
}
export interface MekanoDocument {
  id: string
  invoiceNumber: string | null
  cufe: string
  issueDate: string | null
  dueDate: string | null
  total: number
  partyNit: string
  partyName: string
  direction: 'RECEIVED' | 'ISSUED' | null
  classification: MekanoClassification | null
  accountCode: string | null
  overridden: boolean
  documentKind: string | null
  documentType: string
  taxSignatures: string[]
  issues: string[]
  rows: {
    reference: string
    taxSignature: string
    base: number
    tax: number
    value: number
    quantityIn: number
    quantityOut: number
  }[]
  exported?: { document_type: string; prefix: string; number: string } | null
}
export interface MekanoFilters {
  search: string
  from: string
  to: string
}
export interface MekanoDocuments {
  items: MekanoDocument[]
  total: number
  page: number
  limit: number
}
export interface MekanoPreview {
  items: MekanoDocument[]
  ready: boolean
  documentCount: number
  rowCount: number
}
export interface MekanoCompany {
  id: string
  name: string
  nit: string
  active: boolean
  expires_at: string | null
  price_cop: number | null
}
export interface MekanoHistory {
  id: string
  document_count: number
  row_count: number
  created_at: string
}

export const mekanoStatus = async (options?: { force?: boolean }) =>
  cachedQuery(companyQueryKey(['mekano', 'status']), 60_000,
    async () => (await apiClient.get<MekanoStatus>('/mekano/status')).data, options)
export const mekanoCatalog = async () => cachedQuery('mekano:catalog', 60_000,
  async () => (await apiClient.get<MekanoProduct>('/mekano/catalog')).data)
export const adminCompanyMekanoStatus = async (id: string) =>
  cachedQuery(`admin:mekano:status:${id}`, 60_000, async () =>
    (await apiClient.get<MekanoStatus>(`/admin/mekano/companies/${encodeURIComponent(id)}/status`)).data)
export const mekanoConfiguration = async () =>
  (await apiClient.get<MekanoConfiguration>('/mekano/configuration')).data
export const mekanoDocuments = async (filters: MekanoFilters, page: number) =>
  (
    await apiClient.get<MekanoDocuments>('/mekano/documents', {
      params: { ...filters, page },
    })
  ).data
export const saveMekanoSettings = async (
  settings: MekanoSettings,
  nextNumber: number,
) => (await apiClient.put('/mekano/settings', { settings, nextNumber })).data
export const saveMekanoAccount = async (account: MekanoAccount) =>
  (await apiClient.put('/mekano/accounts', account)).data
export const saveMekanoParty = async (input: {
  partyNit: string
  partyName: string
  classification: MekanoClassification
  accountCode: string | null
}) => (await apiClient.put('/mekano/parties', input)).data
export const saveMekanoOverride = async (
  id: string,
  input: {
    classification?: MekanoClassification
    accountCode?: string | null
    documentKind?: string | null
    reset?: boolean
  },
) =>
  (
    await apiClient.put(
      `/mekano/documents/${encodeURIComponent(id)}/classification`,
      input,
    )
  ).data
export const previewMekano = async (ids: string[]) =>
  (await apiClient.post<MekanoPreview>('/mekano/preview', { ids })).data
export const exportMekano = async (ids: string[]) => {
  try {
    return (
      await apiClient.post<Blob>(
        '/mekano/export',
        { ids },
        { responseType: 'blob' },
      )
    ).data
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
      try {
        error.response.data = JSON.parse(await error.response.data.text())
      } catch {
        /* Keep the original failure. */
      }
    }
    throw error
  }
}
export const mekanoHistory = async () =>
  (await apiClient.get<{ items: MekanoHistory[] }>('/mekano/history')).data
    .items

export interface MekanoImportJob {
  id: string
  fileName: string
  status: 'PENDING' | 'RUNNING' | 'DONE'
  rows: { cufe: string; rowIndex: number; status?: 'IMPORTED' | 'REUSED' | 'ERROR'; error?: string }[]
}
export const importMekanoFile = async (file: File) => {
  const data = new FormData()
  data.append('file', file)
  return (await apiClient.post<{ id: string }>('/mekano/import', data)).data
}
export const mekanoImports = async () => (await apiClient.get<MekanoImportJob[]>('/mekano/imports')).data
export const retryMekanoImport = async (id: string) => (await apiClient.post(`/mekano/imports/${encodeURIComponent(id)}/retry`)).data
export const adminMekanoCompanies = async (options?: { force?: boolean }) =>
  cachedQuery('admin:mekano', 60_000, async () => (
    await apiClient.get<{ product: MekanoProduct; items: MekanoCompany[] }>(
      '/admin/mekano/companies',
    )
  ).data, options)
export const activateMekano = async (
  id: string,
  active: boolean,
  renew = false,
  requestId: string = crypto.randomUUID(),
) => {
  const result = (
    await apiClient.put(
      `/admin/mekano/companies/${encodeURIComponent(id)}/access`,
      { active, renew, requestId },
    )
  ).data
  invalidateQueryCache('admin:mekano')
  invalidateQueryCache(`company:${id}:mekano`)
  return result
}
