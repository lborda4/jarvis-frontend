import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { claimCreationTutorial } from './creationTutorialService'
import { hasSeenCreationTutorial, markCreationTutorialSeen } from '../utils/creationTutorial'

vi.mock('./apiClient', () => ({ apiClient: { post: vi.fn() } }))

beforeEach(() => {
  vi.mocked(apiClient.post).mockReset()
  const storage = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) })
})
afterEach(() => vi.unstubAllGlobals())

it('no abre un tutorial que ya está registrado en la cuenta aunque el equipo no tenga almacenamiento previo', async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { show: false } })
  expect(hasSeenCreationTutorial('other-computer-user', 'sales')).toBe(false)
  expect(await claimCreationTutorial('other-computer-user', 'sales')).toBe(false)
  expect(apiClient.post).toHaveBeenCalledExactlyOnceWith('/auth/tutorials/sales/view', { seenLocally: false })
  expect(hasSeenCreationTutorial('other-computer-user', 'sales')).toBe(true)
})

it('abre la primera visita una vez y sincroniza inmediatamente, sin esperar al cierre del modal', async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { show: true } })
  expect(await claimCreationTutorial('new-user', 'sales')).toBe(true)
  expect(hasSeenCreationTutorial('new-user', 'sales')).toBe(true)
  expect(await claimCreationTutorial('new-user', 'sales')).toBe(false)
  expect(apiClient.post).toHaveBeenCalledTimes(1)
})

it('sincroniza los vistos antiguos de ese navegador sin abrirlos otra vez', async () => {
  markCreationTutorialSeen('legacy-user', 'sales')
  vi.mocked(apiClient.post).mockResolvedValue({ data: { show: false } })
  expect(await claimCreationTutorial('legacy-user', 'sales')).toBe(false)
  expect(apiClient.post).toHaveBeenCalledExactlyOnceWith('/auth/tutorials/sales/view', { seenLocally: true })
})

it('comparte la consulta durante montajes simultáneos o StrictMode sin perder la primera apertura', async () => {
  let resolve!: (value: { data: { show: boolean } }) => void
  vi.mocked(apiClient.post).mockImplementationOnce(() => new Promise(complete => { resolve = complete }) as never)
  const first = claimCreationTutorial('strict-user', 'sales')
  const second = claimCreationTutorial('strict-user', 'sales')
  expect(first).toBe(second)
  resolve({ data: { show: true } })
  expect(await Promise.all([first, second])).toEqual([true, true])
  expect(await claimCreationTutorial('strict-user', 'sales')).toBe(false)
  expect(apiClient.post).toHaveBeenCalledTimes(1)
})

it('no reproduce automáticamente si no se puede consultar la cuenta y permite reintentar la sincronización', async () => {
  vi.mocked(apiClient.post).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: { show: false } })
  expect(await claimCreationTutorial('offline-user', 'sales')).toBe(false)
  expect(hasSeenCreationTutorial('offline-user', 'sales')).toBe(false)
  expect(await claimCreationTutorial('offline-user', 'sales')).toBe(false)
  expect(apiClient.post).toHaveBeenCalledTimes(2)
})

it('separa los tutoriales y las cuentas sin depender de la empresa activa', async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { show: true } })
  expect(await claimCreationTutorial('first-account', 'sales')).toBe(true)
  expect(await claimCreationTutorial('first-account', 'credit')).toBe(true)
  expect(await claimCreationTutorial('first-account', 'product')).toBe(true)
  expect(await claimCreationTutorial('second-account', 'sales')).toBe(true)
  expect(apiClient.post).toHaveBeenCalledTimes(4)
})
