import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from './apiClient'
import { affectsJarvisQuota, observeJarvisQuota } from './jarvisQuotaRefresh'

vi.mock('./apiClient', async () => {
  const { default: axios } = await import('axios')
  return { apiClient: axios.create() }
})

let stop: (() => void) | undefined
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', Object.assign(new EventTarget(), { setInterval, clearInterval }))
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }))
  apiClient.defaults.adapter = async config => ({ config, data: {}, status: 200, statusText: 'OK', headers: {} })
})
afterEach(() => { stop?.(); stop = undefined; vi.useRealTimers(); vi.unstubAllGlobals() })

describe('actualizaciones de cupo', () => {
  it('usa el saldo del login sin consultar al abrir, enfocar ni transcurrir el tiempo, y refresca después de emitir', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined)
    stop = observeJarvisQuota(refresh, { refreshOnMount: false, refreshOnFocus: false, poll: false })
    window.dispatchEvent(new Event('focus'))
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(180_000)
    expect(refresh).not.toHaveBeenCalled()
    await apiClient.post('/integrations/jarvis/invoices')
    await vi.advanceTimersByTimeAsync(1000)
    expect(refresh).toHaveBeenCalledExactlyOnceWith(true)
  })
  it('actualiza el cupo al guardar la configuración inicial que habilita los documentos', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined)
    stop = observeJarvisQuota(refresh)
    await vi.advanceTimersByTimeAsync(1000)
    refresh.mockClear()
    await apiClient.post('/integrations/jarvis/credentials')
    await vi.advanceTimersByTimeAsync(1000)
    expect(refresh).toHaveBeenCalledExactlyOnceWith(true)
  })
  it('agrupa envíos cercanos y conserva la actualización forzada frente a eventos de foco', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined)
    stop = observeJarvisQuota(refresh)
    await Promise.all([
      apiClient.post('/integrations/jarvis/invoices'),
      apiClient.post('/integrations/jarvis/payroll/months/2026-12/employees/employee/send'),
      apiClient.post('/integrations/jarvis/radian/events'),
    ])
    window.dispatchEvent(new Event('focus'))
    expect(refresh).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1000)
    expect(refresh).toHaveBeenCalledExactlyOnceWith(true)
    window.dispatchEvent(new Event('focus'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(refresh).toHaveBeenLastCalledWith(true)
  })

  it('no actualiza cupo por guardar empleados, terceros, resoluciones, borradores o consultar documentos', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined)
    stop = observeJarvisQuota(refresh)
    await vi.advanceTimersByTimeAsync(1000)
    refresh.mockClear()
    await Promise.all([
      apiClient.post('/integrations/jarvis/resolutions'),
      apiClient.post('/integrations/jarvis/resolutions'),
      apiClient.post('/integrations/jarvis/resolutions/parse'),
      apiClient.post('/integrations/jarvis/terceros/lookup-nit'),
      apiClient.post('/integrations/jarvis/terceros'),
      apiClient.put('/integrations/jarvis/payroll/employees/employee'),
      apiClient.put('/electronic-documents/document/draft'),
      apiClient.post('/integrations/jarvis/invoices/document/send-email'),
      apiClient.post('/integrations/jarvis/payroll/documents/document/status'),
      apiClient.get('/integrations/jarvis/subscription/status'),
    ])
    await vi.advanceTimersByTimeAsync(2000)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('actualiza tras un fallo de envío que puede dejar cupo reservado y propaga el error original', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined)
    stop = observeJarvisQuota(refresh)
    const error = { code: 'ECONNABORTED', config: { method: 'post', url: '/integrations/jarvis/payroll/documents/document/send' } }
    apiClient.defaults.adapter = async () => { throw error }
    await expect(apiClient.post(error.config.url)).rejects.toBe(error)
    await vi.advanceTimersByTimeAsync(1000)
    expect(refresh).toHaveBeenCalledExactlyOnceWith(true)
  })

  it('cancela las actualizaciones pendientes y retira los interceptores al desmontar', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined)
    stop = observeJarvisQuota(refresh)
    await apiClient.post('/integrations/jarvis/invoices')
    stop(); stop = undefined
    window.dispatchEvent(new Event('focus'))
    await apiClient.post('/integrations/jarvis/invoices')
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(120_000)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('consulta al abrir, al volver a la pestaña y cada minuto visible para detectar recargas externas', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined)
    stop = observeJarvisQuota(refresh)
    await vi.advanceTimersByTimeAsync(1000)
    expect(refresh).toHaveBeenCalledExactlyOnceWith(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(refresh).toHaveBeenLastCalledWith(false)
    Object.assign(document, { visibilityState: 'hidden' })
    await vi.advanceTimersByTimeAsync(120_000)
    expect(refresh).toHaveBeenCalledTimes(2)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(refresh).toHaveBeenCalledTimes(2)
    Object.assign(document, { visibilityState: 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('focus'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(refresh).toHaveBeenCalledTimes(3)
    expect(refresh).toHaveBeenLastCalledWith(true)
  })

  it.each([
    '/integrations/jarvis/invoices', '/integrations/jarvis/support-documents',
    '/integrations/jarvis/support-documents/manual', '/integrations/jarvis/support-documents/issue',
    '/integrations/jarvis/radian/events', '/integrations/jarvis/documents/prepare', '/integrations/jarvis/documents/resume',
    '/integrations/jarvis/payroll/documents/document/send',
    '/integrations/jarvis/payroll/months/2026-12/employees/employee/send',
  ])('reconoce la emisión por POST en %s', url => {
    expect(affectsJarvisQuota({ method: 'POST', url: `${url}/?source=ui` })).toBe(true)
    expect(affectsJarvisQuota({ method: 'GET', url })).toBe(false)
  })
})
