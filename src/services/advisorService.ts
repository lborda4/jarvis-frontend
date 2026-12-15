import { cachedQuery, invalidateQueryCache } from './queryCache'
import { apiClient } from './apiClient'
import type { AdvisorCatalog, AdvisorDashboard, CommissionReportData } from '../types/advisor'
import type { AdminCompanyDetails, AdminCompanyListItem, CreateAdminCompanyRequest, CreateAdminCompanyResponse } from '../types/admin'
import type { CompanyWelcomeResponse } from './adminService'

const advisorEndpoint = (advisorId?: string) => advisorId ? `/admin/advisors/${encodeURIComponent(advisorId)}` : '/advisor'

export interface AdvisorClientDetails extends AdminCompanyDetails { payments: Pick<CommissionReportData, 'pending' | 'paid'> }
export const fetchAdvisorClientDetails = async (companyId: string, advisorId?: string): Promise<AdvisorClientDetails> =>
  (await apiClient.get(`${advisorEndpoint(advisorId)}/companies/${encodeURIComponent(companyId)}`)).data

export interface AdvisorClientCredentials { hasNextPymeToken: boolean; nextPymeTokenHint?: string | null; idSoftware: string | null }
export const fetchAdvisorClientCredentials = async (companyId: string, advisorId?: string): Promise<AdvisorClientCredentials> =>
  (await apiClient.get(`${advisorEndpoint(advisorId)}/companies/${encodeURIComponent(companyId)}/credentials`)).data
export const saveAdvisorClientCredentials = async (companyId: string, input: { nextPymeToken?: string; idSoftware: string | null; registrationEmail?: string }, advisorId?: string): Promise<{ message: string }> => {
  const response = await apiClient.post(`${advisorEndpoint(advisorId)}/companies/${encodeURIComponent(companyId)}/credentials`, input)
  invalidateQueryCache('advisor:dashboard')
  invalidateQueryCache('admin:companies')
  invalidateQueryCache('admin:company-details')
  return response.data
}

export const openAdvisorDemo = async (): Promise<{ company: import('../types/auth').AuthCompany }> =>
  (await apiClient.post('/advisor/demo/access')).data

export const fetchAdvisorCatalog = async (advisorId?: string): Promise<AdvisorCatalog> => cachedQuery('advisor:catalog:' + (advisorId ? 'admin' : 'self'), 5 * 60_000, async () => (await apiClient.get(advisorId ? '/admin/advisors/portal/catalog' : '/advisor/catalog')).data)
export const fetchAdvisorDashboard = async (advisorId?: string): Promise<AdvisorDashboard> => cachedQuery('advisor:dashboard:' + (advisorId ?? 'self'), 60_000, async () => (await apiClient.get(`${advisorEndpoint(advisorId)}/dashboard`)).data)
export const lookupAdvisorCompanyName = async (nit: string, advisorId?: string): Promise<{ name: string | null }> => (await apiClient.get(advisorId ? '/admin/advisors/portal/lookup-name' : '/advisor/companies/lookup-name', { params: { nit } })).data
export const createAdvisorCompany = async (input: CreateAdminCompanyRequest, advisorId?: string): Promise<CreateAdminCompanyResponse> => {
  const response = await apiClient.post(`${advisorEndpoint(advisorId)}/companies`, input)
  invalidateQueryCache('advisor:dashboard')
  invalidateQueryCache('admin:advisors')
  invalidateQueryCache('auth:companies')
  invalidateQueryCache('admin:companies')
  return response.data
}
export const sendAdvisorCompanyWelcome = async (companyId: string, email: string, advisorId?: string): Promise<CompanyWelcomeResponse> => {
  const response = await apiClient.post<CompanyWelcomeResponse>(
    `${advisorEndpoint(advisorId)}/companies/${encodeURIComponent(companyId)}/welcome`,
    { email },
  )
  invalidateQueryCache('advisor:dashboard')
  invalidateQueryCache('admin:companies')
  invalidateQueryCache('admin:company-details')
  return response.data
}
export const fetchCommissionReport = async (month: string, admin: boolean, filters?: { advisorId?: string; companyId?: string }): Promise<CommissionReportData> =>
  cachedQuery('advisor:commissions:' + JSON.stringify([admin, month, admin ? filters?.advisorId : null, admin ? filters?.companyId : null]), 60_000,
    async () => (await apiClient.get(admin ? '/admin/advisor-sales' : '/advisor/commissions', { params: { month, ...(admin ? filters : {}) } })).data)
export const registerAdvisorSalePayment = async (id: string): Promise<{ message: string }> => {
  const response = await apiClient.post(`/admin/advisor-sales/${encodeURIComponent(id)}/payment`)
  invalidateQueryCache('advisor:dashboard')
  invalidateQueryCache('advisor:commissions')
  invalidateQueryCache('admin:company-details')
  invalidateQueryCache('admin:companies')
  return response.data
}
export const reportAdvisorRenewal = async (company: AdminCompanyListItem, advisorId?: string, planIds?: string[]): Promise<{ message: string }> => {
  const response = await apiClient.post(`${advisorEndpoint(advisorId)}/companies/${encodeURIComponent(company.id)}/renewal`, {
    expectedDueDate: company.subscriptionDueDate ?? null,
    expectedJarvisCycleId: company.integrations.find(item => item.provider === 'JARVIS')?.jarvisDocumentCycle?.id ?? null,
    ...(planIds ? { planIds } : {}),
  })
  invalidateQueryCache('advisor:dashboard')
  return response.data
}
