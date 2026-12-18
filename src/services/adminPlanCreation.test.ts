import { expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { createAdminPlan } from './adminService'
vi.mock('./apiClient', () => ({ apiClient: { post: vi.fn() } }))
it('guarda el plan mediante el endpoint de admin y devuelve el plan persistido', async () => {
  const request = { product: 'PURCHASE_DOWNLOADS' as const, name: 'Tu token 500', documentLimit: 500, salePriceCop: 100000, commissionClass: 'BASIC' as const }
  const plan = { id: 'new-plan', code: 'PURCHASE_DOWNLOADS_CUSTOM_123', ...request }
  vi.mocked(apiClient.post).mockResolvedValue({ data: { plan } })
  expect(await createAdminPlan(request)).toEqual(plan)
  expect(apiClient.post).toHaveBeenCalledExactlyOnceWith('/admin/plans', request)
})
