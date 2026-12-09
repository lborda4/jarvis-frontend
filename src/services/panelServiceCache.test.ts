import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { fetchAvailableCompanies, fetchCurrentUser, refreshSession } from './authService'
import { fetchCommissionReport, registerAdvisorSalePayment } from './advisorService'
import { createAdminCompany } from './adminService'
import { createAdvisorCompany } from './advisorService'
import { invalidateQueryCache } from './queryCache'

vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }))
let account = 'user-a'
let pathname = '/admin'
beforeEach(() => {
  account = 'user-a'; pathname = '/admin'
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === 'auth.sessionSnapshot' ? JSON.stringify({ user: { id: account, role: 'admin' } }) : null, setItem: vi.fn() })
  vi.stubGlobal('window', { get location() { return { pathname } } })
  invalidateQueryCache()
  vi.clearAllMocks()
})
afterEach(() => { invalidateQueryCache(); vi.unstubAllGlobals(); vi.useRealTimers() })

it('restaura el panel sin pedir empresas ni cuotas y conserva el contexto operativo fuera del panel', async () => {
  vi.mocked(apiClient.get).mockResolvedValue({ data: { user: { id: 'u', name: 'User', email: 'u@example.test', role: 'admin', company: null }, companies: [] } })
  await fetchCurrentUser()
  expect(apiClient.get).toHaveBeenCalledWith('/auth/me?context=panel')
  pathname = '/documento-soporte'
  await fetchCurrentUser()
  expect(apiClient.get).toHaveBeenLastCalledWith('/auth/me')
  expect(apiClient.get).toHaveBeenCalledTimes(2)
})

it('renueva las sesiones del panel sin buscar la empresa anterior', async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { accessToken: 'access', refreshToken: 'refresh' } })
  await refreshSession('refresh')
  expect(apiClient.post).toHaveBeenCalledWith('/auth/refresh', { refreshToken: 'refresh', context: 'panel' })
})

it('comparte las lecturas del selector, vence la caché y la separa por usuario', async () => {
  vi.useFakeTimers()
  vi.mocked(apiClient.get).mockResolvedValue({ data: { companies: [{ id: 'company-a' }] } })
  await Promise.all([fetchAvailableCompanies(), fetchAvailableCompanies()])
  await fetchAvailableCompanies()
  expect(apiClient.get).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(60_000)
  await fetchAvailableCompanies()
  expect(apiClient.get).toHaveBeenCalledTimes(2)
  account = 'user-b'
  vi.mocked(apiClient.get).mockResolvedValue({ data: { companies: [{ id: 'company-b' }] } })
  expect(await fetchAvailableCompanies()).toEqual([{ id: 'company-b' }])
  expect(apiClient.get).toHaveBeenCalledTimes(3)
})

it('al abrir el selector consulta las empresas nuevas y comparte los eventos simultáneos', async () => {
  vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { companies: [{ id: 'old' }] } })
  await fetchAvailableCompanies()
  vi.mocked(apiClient.get).mockResolvedValue({ data: { companies: [{ id: 'old' }, { id: 'new' }] } })
  const [first, second] = await Promise.all([fetchAvailableCompanies({ force: true }), fetchAvailableCompanies({ force: true })])
  expect(first).toEqual([{ id: 'old' }, { id: 'new' }])
  expect(second).toEqual(first)
  expect(apiClient.get).toHaveBeenCalledTimes(2)
})

it.each(['admin', 'advisor'] as const)('descarta la lista anterior tras crear una empresa desde %s', async role => {
  vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { companies: [{ id: 'old' }] } })
  await fetchAvailableCompanies()
  vi.mocked(apiClient.post).mockResolvedValue({ data: { company: { id: 'new' } } })
  if (role === 'admin') await createAdminCompany({ name: 'Nueva' } as never)
  else await createAdvisorCompany({ name: 'Nueva' } as never)
  vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { companies: [{ id: 'old' }, { id: 'new' }] } })
  expect(await fetchAvailableCompanies()).toHaveLength(2)
  expect(apiClient.get).toHaveBeenCalledTimes(2)
})

it('separa comisiones por filtros y descarta el reporte al registrar un pago', async () => {
  vi.mocked(apiClient.get).mockResolvedValue({ data: { pending: [], paid: [] } })
  vi.mocked(apiClient.post).mockResolvedValue({ data: { message: 'Saved' } })
  await fetchCommissionReport('2026-12', true)
  await fetchCommissionReport('2026-12', true)
  expect(apiClient.get).toHaveBeenCalledTimes(1)
  await fetchCommissionReport('2026-12', true, { advisorId: 'advisor' })
  expect(apiClient.get).toHaveBeenCalledTimes(2)
  await registerAdvisorSalePayment('sale')
  await fetchCommissionReport('2026-12', true)
  expect(apiClient.get).toHaveBeenCalledTimes(3)
})
