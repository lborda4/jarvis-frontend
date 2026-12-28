import { beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { activateMekano, adminMekanoCompanies, mekanoStatus, importMekanoFile, mekanoImports, retryMekanoImport } from './mekanoService'
import { invalidateQueryCache, setActiveCompanyId } from './queryCache'
vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }))
beforeEach(() => { vi.clearAllMocks(); invalidateQueryCache(); setActiveCompanyId('company-a') })

it('carga el archivo directamente y consulta avances solo en los endpoints de Mekano', async () => {
  const file = new File(['excel'], 'dian.xlsx')
  vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'job-a' } })
  vi.mocked(apiClient.get).mockResolvedValue({ data: [] })
  await importMekanoFile(file)
  const [url, data] = vi.mocked(apiClient.post).mock.calls[0]
  expect(url).toBe('/mekano/import')
  expect((data as FormData).get('file')).toBe(file)
  await mekanoImports()
  expect(apiClient.get).toHaveBeenCalledWith('/mekano/imports')
  await retryMekanoImport('job-a')
  expect(apiClient.post).toHaveBeenLastCalledWith('/mekano/imports/job-a/retry')
})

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
