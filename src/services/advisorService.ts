import { cachedQuery, invalidateQueryCache } from './queryCache'
import { apiClient } from './apiClient'
import type { AdvisorCatalog, AdvisorDashboard, CommissionReportData } from '../types/advisor'
import type { AdminCompanyListItem, CreateAdminCompanyRequest, CreateAdminCompanyResponse } from '../types/admin'

const advisorEndpoint = (advisorId?: string) => advisorId ? `/admin/advisors/${encodeURIComponent(advisorId)}` : '/advisor'

export const openAdvisorDemo = async (): Promise<{ company: import('../types/auth').AuthCompany }> =>
  (await apiClient.post('/advisor/demo/access')).data

export const fetchAdvisorCatalog = async (advisorId?: string): Promise<AdvisorCatalog> => cachedQuery('advisor:catalog:' + (advisorId ? 'admin' : 'self'), 5 * 60_000, async () => (await apiClient.get(advisorId ? '/admin/advisors/portal/catalog' : '/advisor/catalog')).data)
export const fetchAdvisorDashboard = async (advisorId?: string): Promise<AdvisorDashboard> => cachedQuery('advisor:dashboard:' + (advisorId ?? 'self'), 60_000, async () => (await apiClient.get(`${advisorEndpoint(advisorId)}/dashboard`)).data)
export const lookupAdvisorCompanyName = async (nit: string, advisorId?: string): Promise<{ name: string | null }> => (await apiClient.get(advisorId ? '/admin/advisors/portal/lookup-name' : '/advisor/companies/lookup-name', { params: { nit } })).data
export const createAdvisorCompany = async (input: CreateAdminCompanyRequest, advisorId?: string): Promise<CreateAdminCompanyResponse> => {
  const response = await apiClient.post(`${advisorEndpoint(advisorId)}/companies`, input)
  invalidateQueryCache('advisor:dashboard')
  invalidateQueryCache('admin:advisors')
  return response.data
}
export const fetchCommissionReport = async (month: string, admin: boolean, filters?: { advisorId?: string; companyId?: string }): Promise<CommissionReportData> =>
  (await apiClient.get(admin ? '/admin/advisor-sales' : '/advisor/commissions', { params: { month, ...(admin ? filters : {}) } })).data
export const registerAdvisorSalePayment = async (id: string): Promise<{ message: string }> => {
  const response = await apiClient.post(`/admin/advisor-sales/${encodeURIComponent(id)}/payment`)
  invalidateQueryCache('advisor:dashboard')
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
