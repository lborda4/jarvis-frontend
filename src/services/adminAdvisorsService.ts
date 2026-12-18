import { cachedQuery, invalidateQueryCache } from './queryCache'
import { apiClient } from './apiClient'
import type { AdminAdvisor, AdminAdvisorInput, AdvisorAccessDelivery, AdvisorConversionUser } from '../types/admin'
import type { AdvisorCommissionBalance } from '../types/advisor'
const endpoint = '/admin/advisors'
export async function fetchAdvisorCommissionBalance(id: string): Promise<AdvisorCommissionBalance> { return (await apiClient.get(`${endpoint}/${encodeURIComponent(id)}/commissions`)).data }
export async function payAdvisorCommissions(id: string, input: { requestId: string; snapshot: string }): Promise<AdvisorCommissionBalance> {
  const response = await apiClient.post(`${endpoint}/${encodeURIComponent(id)}/commissions/pay`, input)
  invalidateQueryCache('advisor:dashboard')
  invalidateQueryCache('advisor:commissions')
  return response.data
}
export async function fetchAdminAdvisors(): Promise<{ items: AdminAdvisor[] }> { return cachedQuery('admin:advisors', 60_000, async () => (await apiClient.get(endpoint)).data) }
export async function createAdminAdvisor(input: AdminAdvisorInput): Promise<{ advisor: AdminAdvisor; delivery: AdvisorAccessDelivery }> { return (await apiClient.post(endpoint, input)).data }
export async function fetchAdvisorConversionUsers(): Promise<{ items: AdvisorConversionUser[] }> { return (await apiClient.get(`${endpoint}/existing-users`)).data }
export async function convertUserToAdvisor(userId: string): Promise<{ advisor: AdminAdvisor; changed: boolean }> { return (await apiClient.post(`${endpoint}/existing-users/${encodeURIComponent(userId)}/convert`)).data }
export async function updateAdminAdvisor(id: string, input: AdminAdvisorInput): Promise<{ advisor: AdminAdvisor }> { return (await apiClient.patch(`${endpoint}/${encodeURIComponent(id)}`, input)).data }
export async function sendAdvisorAccess(id: string): Promise<AdvisorAccessDelivery> { return (await apiClient.post(`${endpoint}/${encodeURIComponent(id)}/access`)).data }
export async function assignAdvisorClient(id: string, companyId: string, remove = false, expectedAdvisorId?: string | null): Promise<{ advisor: AdminAdvisor }> {
  const path = `${endpoint}/${encodeURIComponent(id)}/clients/${encodeURIComponent(companyId)}`
  const response = remove ? await apiClient.delete(path) : await apiClient.post(path, { expectedAdvisorId })
  for (const prefix of ['admin:advisors', 'admin:companies', 'admin:company-details', 'advisor:dashboard', 'advisor:commissions']) invalidateQueryCache(prefix)
  return response.data
}
