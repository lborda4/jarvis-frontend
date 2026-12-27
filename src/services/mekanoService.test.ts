import { beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { activateMekano, adminMekanoCompanies, mekanoStatus } from './mekanoService'
import { invalidateQueryCache, setActiveCompanyId } from './queryCache'
vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn(), put: vi.fn() } }))
beforeEach(() => { vi.clearAllMocks(); invalidateQueryCache(); setActiveCompanyId('company-a') })

it('comparte el estado entre menú y página y lo separa al cambiar de empresa', async () => {
  vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { enabled: true } }).mockResolvedValueOnce({ data: { enabled: false } })
  const [menu, page] = await Promise.all([mekanoStatus(), mekanoStatus()])
  expect(menu.enabled).toBe(true)
  expect(page).toBe(menu)
  expect(apiClient.get).toHaveBeenCalledTimes(1)
  setActiveCompanyId('company-b')
  expect((await mekanoStatus()).enabled).toBe(false)
  expect(apiClient.get).toHaveBeenCalledTimes(2)
})

it('reconsulta la activación y el catálogo después de elegir o quitar el plan de una empresa', async () => {
  vi.mocked(apiClient.get).mockImplementation(async url => ({ data: url === '/mekano/status' ? { enabled: false } : { product: {}, items: [] } }))
  vi.mocked(apiClient.put).mockResolvedValue({ data: { active: true } })
  await mekanoStatus(); await adminMekanoCompanies()
  expect(apiClient.get).toHaveBeenCalledTimes(2)
  await activateMekano('company-a', true)
  expect(apiClient.put).toHaveBeenCalledWith('/admin/mekano/companies/company-a/access', { active: true, renew: false, requestId: expect.any(String) })
  await mekanoStatus(); await adminMekanoCompanies()
  expect(apiClient.get).toHaveBeenCalledTimes(4)
})
it('añade solo Mekano con una clave estable al reintentar, sin actualizar suscripciones principales', async () => {
  vi.mocked(apiClient.put).mockResolvedValue({ data: { active: true } })
  await activateMekano('company-a', true, false, 'same-request')
  await activateMekano('company-a', true, false, 'same-request')
  expect(apiClient.put).toHaveBeenCalledTimes(2)
  for (const [url, payload] of vi.mocked(apiClient.put).mock.calls) {
    expect(url).toBe('/admin/mekano/companies/company-a/access')
    expect(payload).toEqual({ active: true, renew: false, requestId: 'same-request' })
  }
})
