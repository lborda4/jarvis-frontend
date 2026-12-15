import { beforeEach, expect, it, vi } from 'vitest'
import { createAdvisorCompany, fetchAdvisorCatalog, fetchAdvisorDashboard, lookupAdvisorCompanyName, fetchCommissionReport, registerAdvisorSalePayment, reportAdvisorRenewal, sendAdvisorCompanyWelcome } from './advisorService'
import { apiClient } from './apiClient'
import { invalidateQueryCache, setCachedQuery } from './queryCache'
import { fetchAdvisorClientCredentials, fetchAdvisorClientDetails, saveAdvisorClientCredentials } from './advisorService'
vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }))
beforeEach(() => { invalidateQueryCache(); vi.clearAllMocks(); vi.mocked(apiClient.get).mockResolvedValue({ data: {} }); vi.mocked(apiClient.post).mockResolvedValue({ data: {} }) })
it.each([undefined, 'advisor/1'])('consulta y guarda las credenciales de la ficha en el ámbito de %s', async advisorId => {
  const base = advisorId ? '/admin/advisors/advisor%2F1' : '/advisor'
  await fetchAdvisorClientDetails('client/1', advisorId)
  expect(apiClient.get).toHaveBeenLastCalledWith(`${base}/companies/client%2F1`)
  await fetchAdvisorClientCredentials('client/1', advisorId)
  expect(apiClient.get).toHaveBeenLastCalledWith(`${base}/companies/client%2F1/credentials`)
  await saveAdvisorClientCredentials('client/1', { idSoftware: 'software', nextPymeToken: 'new-token', registrationEmail: 'nuevo@example.com' }, advisorId)
  expect(apiClient.post).toHaveBeenLastCalledWith(`${base}/companies/client%2F1/credentials`, { idSoftware: 'software', nextPymeToken: 'new-token', registrationEmail: 'nuevo@example.com' })
})
it('uses the advisor company endpoint and lets the server assign ownership', async () => {
  const input = { name: 'Cliente', nit: '900', personType: 'LEGAL_ENTITY' as const, integrations: ['SIIGO' as const], siigoPlanId: 'plan' }
  await createAdvisorCompany(input)
  expect(apiClient.post).toHaveBeenCalledWith('/advisor/companies', input)
})
it.each([undefined, 'advisor-b'])('refreshes the client list immediately after creating a company for %s', async advisorId => {
  setCachedQuery('advisor:dashboard:' + (advisorId ?? 'self'), { clients: [] })
  const dashboard = { clients: [{ id: 'created-company' }] }
  vi.mocked(apiClient.get).mockResolvedValue({ data: dashboard })
  await createAdvisorCompany({ name: 'Cliente' } as never, advisorId)
  await expect(fetchAdvisorDashboard(advisorId)).resolves.toEqual(dashboard)
  expect(apiClient.get).toHaveBeenCalledTimes(1)
})
it.each([
  [undefined, '/advisor/companies/client%2F1/welcome'],
  ['advisor/1', '/admin/advisors/advisor%2F1/companies/client%2F1/welcome'],
])('sends the welcome email through the matching advisor scope', async (advisorId, endpoint) => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { status: 'SENT', message: 'Correo enviado' } })
  await expect(sendAdvisorCompanyWelcome('client/1', 'cliente@empresa.com', advisorId)).resolves.toEqual({
    status: 'SENT',
    message: 'Correo enviado',
  })
  expect(apiClient.post).toHaveBeenLastCalledWith(endpoint, { email: 'cliente@empresa.com' })
})
it('keeps the form error and existing client cache when company creation fails', async () => {
  const dashboard = { clients: [{ id: 'existing' }] }
  setCachedQuery('advisor:dashboard:self', dashboard)
  const failure = new Error('NIT duplicado')
  vi.mocked(apiClient.post).mockRejectedValueOnce(failure)
  await expect(createAdvisorCompany({ name: 'Cliente' } as never)).rejects.toBe(failure)
  await expect(fetchAdvisorDashboard()).resolves.toEqual(dashboard)
  expect(apiClient.get).not.toHaveBeenCalled()
})
it('cannot select another advisor when retrieving an advisor report', async () => {
  await fetchCommissionReport('2026-11', false, { advisorId: 'other', companyId: 'other' })
  expect(apiClient.get).toHaveBeenCalledWith('/advisor/commissions', { params: { month: '2026-11' } })
  await fetchCommissionReport('2026-11', true, { companyId: 'client' })
  expect(apiClient.get).toHaveBeenLastCalledWith('/admin/advisor-sales', { params: { month: '2026-11', companyId: 'client' } })
})
it('registers a catalog sale payment without accepting a client-supplied commission or date', async () => {
  await registerAdvisorSalePayment('sale')
  expect(apiClient.post).toHaveBeenCalledWith('/admin/advisor-sales/sale/payment')
})
it('refreshes dashboard balances after payment approval instead of reusing unpaid totals', async () => {
  setCachedQuery('advisor:dashboard:self', { commissions: { pending: [{ id: 'sale', priceCop: 139900 }] } })
  const updated = { commissions: { pending: [], totalSalesCop: 139900, totalCommissionCop: 13990 } }
  vi.mocked(apiClient.get).mockResolvedValue({ data: updated })
  await registerAdvisorSalePayment('sale')
  await expect(fetchAdvisorDashboard()).resolves.toEqual(updated)
  expect(apiClient.get).toHaveBeenCalledWith('/advisor/dashboard')
})
it('submits selected renewal plans and lets the server quote the commission', async () => {
  await reportAdvisorRenewal({ id: 'client', subscriptionDueDate: '2026-12-01', integrations: [] } as never, undefined, ['payroll-plan'])
  expect(apiClient.post).toHaveBeenCalledWith('/advisor/companies/client/renewal', {
    expectedDueDate: '2026-12-01', expectedJarvisCycleId: null, planIds: ['payroll-plan'],
  })
})

it('scopes admin portal requests to the selected advisor without switching authentication', async () => {
  await fetchAdvisorDashboard('advisor-a')
  expect(apiClient.get).toHaveBeenLastCalledWith('/admin/advisors/advisor-a/dashboard')
  await fetchAdvisorDashboard('advisor-b')
  expect(apiClient.get).toHaveBeenLastCalledWith('/admin/advisors/advisor-b/dashboard')
  await fetchAdvisorCatalog('advisor-b')
  expect(apiClient.get).toHaveBeenLastCalledWith('/admin/advisors/portal/catalog')
  await lookupAdvisorCompanyName('900', 'advisor-b')
  expect(apiClient.get).toHaveBeenLastCalledWith('/admin/advisors/portal/lookup-name', { params: { nit: '900' } })
  const input = { name: 'Cliente', nit: '900', personType: 'LEGAL_ENTITY' as const, integrations: ['SIIGO' as const], siigoPlanId: 'plan' }
  await createAdvisorCompany(input, 'advisor-b')
  expect(apiClient.post).toHaveBeenCalledWith('/admin/advisors/advisor-b/companies', input)
  await fetchCommissionReport('2026-11', true, { advisorId: 'advisor-b' })
  expect(apiClient.get).toHaveBeenLastCalledWith('/admin/advisor-sales', { params: { month: '2026-11', advisorId: 'advisor-b' } })
})
