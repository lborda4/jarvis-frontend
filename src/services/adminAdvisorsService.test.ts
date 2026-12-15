import { beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { convertUserToAdvisor, fetchAdvisorConversionUsers, payAdvisorCommissions } from './adminAdvisorsService'
import { fetchAdvisorDashboard, fetchCommissionReport } from './advisorService'
import { invalidateQueryCache, setCachedQuery } from './queryCache'

vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }))
beforeEach(() => { vi.clearAllMocks(); invalidateQueryCache() })

it('carga los usuarios disponibles sin crear ni convertir cuentas', async () => {
  const user = { id: 'existing', name: 'Usuario', email: 'user@example.test', canConvert: true }
  vi.mocked(apiClient.get).mockResolvedValue({ data: { items: [user] } })
  await expect(fetchAdvisorConversionUsers()).resolves.toEqual({ items: [user] })
  expect(apiClient.get).toHaveBeenCalledWith('/admin/advisors/existing-users')
  expect(apiClient.post).not.toHaveBeenCalled()
})

it('convierte el id confirmado por el administrador sin reenviar contraseña ni comisiones', async () => {
  const result = { advisor: { id: 'advisor', registered: true }, changed: true }
  vi.mocked(apiClient.post).mockResolvedValue({ data: result })
  await expect(convertUserToAdvisor('existing')).resolves.toEqual(result)
  expect(apiClient.post).toHaveBeenCalledWith('/admin/advisors/existing-users/existing/convert')
})

it('propaga los rechazos del servidor para mostrarlos sin convertir el usuario localmente', async () => {
  const error = new Error('La cuenta está inactiva')
  vi.mocked(apiClient.post).mockRejectedValue(error)
  await expect(convertUserToAdvisor('existing')).rejects.toBe(error)
})

it('actualiza el saldo del comercial después de liquidar su comisión desde admin', async () => {
  setCachedQuery('advisor:dashboard:self', { commissions: { pendingCommissionCop: 25000 } })
  setCachedQuery('advisor:commissions:' + JSON.stringify([false, '2026-12', null, null]), { pendingCommissionCop: 25000 })
  const result = { pendingCommissionCop: 0 }
  vi.mocked(apiClient.post).mockResolvedValue({ data: result })
  vi.mocked(apiClient.get).mockImplementation(async url => ({ data: url === '/advisor/dashboard' ? { commissions: result } : result }))
  await payAdvisorCommissions('advisor', { requestId: 'request', snapshot: 'snapshot' })
  await expect(fetchAdvisorDashboard()).resolves.toEqual({ commissions: result })
  await expect(fetchCommissionReport('2026-12', false)).resolves.toEqual(result)
  expect(apiClient.get).toHaveBeenCalledTimes(2)
})
