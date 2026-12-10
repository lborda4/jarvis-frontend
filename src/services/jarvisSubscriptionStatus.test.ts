import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { fetchJarvisSubscriptionStatus, saveJarvisCredentials } from './jarvisService'
import type { SaveJarvisCredentialsRequest } from '../types/jarvis'
import { companyQueryKey, invalidateQueryCache, isCachedQueryFresh, peekCachedQuery, setActiveCompanyId, setCachedQuery } from './queryCache'

vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }))
const subscription = { status: 'ACTIVE', startedAt: null, documentLimit: 100, documentsUsed: 5, remaining: 95, includedDocumentTypes: [], plan: null }
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-12T00:00:00Z'))
  vi.mocked(apiClient.get).mockReset().mockResolvedValue({ data: subscription })
  vi.mocked(apiClient.post).mockReset().mockResolvedValue({ data: { success: true } })
  invalidateQueryCache(); setActiveCompanyId('company-a')
})
afterEach(() => { vi.useRealTimers() })

it('consulta solo el cupo y comparte solicitudes concurrentes incluso después de emisiones', async () => {
  await Promise.all([fetchJarvisSubscriptionStatus({ force: true }), fetchJarvisSubscriptionStatus({ force: true })])
  await fetchJarvisSubscriptionStatus()
  expect(apiClient.get).toHaveBeenCalledExactlyOnceWith('/integrations/jarvis/subscription/status')
  await fetchJarvisSubscriptionStatus({ force: true })
  expect(apiClient.get).toHaveBeenCalledTimes(2)
})

it('actualiza el cupo con las recargas de administración después de un minuto', async () => {
  vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { ...subscription, documentLimit: 50, remaining: 45 } })
  await fetchJarvisSubscriptionStatus()
  await vi.advanceTimersByTimeAsync(59_000)
  await fetchJarvisSubscriptionStatus()
  expect(apiClient.get).toHaveBeenCalledTimes(1)
  vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { ...subscription, documentLimit: 300, remaining: 295 } })
  await vi.advanceTimersByTimeAsync(1000)
  expect(await fetchJarvisSubscriptionStatus()).toMatchObject({ documentLimit: 300, remaining: 295 })
  expect(apiClient.get).toHaveBeenCalledTimes(2)
})

it('actualiza el cupo del estado guardado sin extender la vigencia de la configuración', async () => {
  const key = companyQueryKey(['jarvis', 'credentials-status'])
  setCachedQuery(key, { configured: true, business_name: 'Empresa', subscription: { documentsUsed: 0 } })
  await vi.advanceTimersByTimeAsync(24 * 60 * 60_000 - 1000)
  await fetchJarvisSubscriptionStatus()
  expect(peekCachedQuery(key)).toEqual({ configured: true, business_name: 'Empresa', subscription })
  await vi.advanceTimersByTimeAsync(1000)
  expect(isCachedQueryFresh(key, 24 * 60 * 60_000)).toBe(false)
})

it('separa empresas y descarta la actualización tardía del estado de otra empresa', async () => {
  let complete!: (value: unknown) => void
  vi.mocked(apiClient.get).mockImplementationOnce(() => new Promise(resolve => { complete = resolve }) as never)
  const old = fetchJarvisSubscriptionStatus()
  await vi.advanceTimersByTimeAsync(0)
  setActiveCompanyId('company-b')
  const key = companyQueryKey(['jarvis', 'credentials-status'])
  setCachedQuery(key, { configured: true, subscription: { documentsUsed: 42 } })
  complete({ data: subscription }); await old
  expect(peekCachedQuery(key)).toEqual({ configured: true, subscription: { documentsUsed: 42 } })
  await fetchJarvisSubscriptionStatus()
  expect(apiClient.get).toHaveBeenCalledTimes(2)
})

it('no conserva fallos como respuestas exitosas y permite reintentar sin borrar la configuración', async () => {
  vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('offline'))
  await expect(fetchJarvisSubscriptionStatus()).rejects.toThrow('offline')
  await expect(fetchJarvisSubscriptionStatus()).resolves.toEqual(subscription)
  expect(apiClient.get).toHaveBeenCalledTimes(2)
})

it.each([false, true])('al guardar la configuración invalida el cupo y el estado aunque falle la confirmación externa (%s)', async failure => {
  const credentialsKey = companyQueryKey(['jarvis', 'credentials-status'])
  const subscriptionKey = companyQueryKey(['jarvis', 'subscription-status'])
  setCachedQuery(credentialsKey, { configured: false })
  setCachedQuery(subscriptionKey, { ...subscription, documentLimit: 50, remaining: 50 })
  if (failure) vi.mocked(apiClient.post).mockRejectedValueOnce(new Error('Pendiente en NextPyme'))
  const save = saveJarvisCredentials({} as SaveJarvisCredentialsRequest)
  if (failure) await expect(save).rejects.toThrow('Pendiente en NextPyme')
  else await expect(save).resolves.toMatchObject({ success: true })
  expect(peekCachedQuery(credentialsKey)).toBeUndefined()
  expect(peekCachedQuery(subscriptionKey)).toBeUndefined()
})
