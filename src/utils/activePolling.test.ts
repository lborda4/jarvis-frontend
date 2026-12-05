import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { startActivePolling } from './activePolling'

let browser: EventTarget
let page: EventTarget & { hidden: boolean }
let stop: (() => void) | undefined
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(0)
  browser = new EventTarget()
  page = Object.assign(new EventTarget(), { hidden: false })
  vi.stubGlobal('window', {
    setInterval: globalThis.setInterval, clearInterval: globalThis.clearInterval,
    addEventListener: browser.addEventListener.bind(browser),
    removeEventListener: browser.removeEventListener.bind(browser),
  })
  vi.stubGlobal('document', page)
})
afterEach(() => { stop?.(); stop = undefined; vi.unstubAllGlobals(); vi.useRealTimers() })

it('pausa consultas por inactividad y retoma con la primera interacción', () => {
  const refresh = vi.fn()
  stop = startActivePolling(refresh, 30_000)
  vi.advanceTimersByTime(120_000)
  expect(refresh).toHaveBeenCalledTimes(3)
  vi.advanceTimersByTime(30 * 60_000)
  expect(refresh).toHaveBeenCalledTimes(3)
  browser.dispatchEvent(new Event('pointerdown'))
  expect(refresh).toHaveBeenCalledTimes(4)
  vi.advanceTimersByTime(30_000)
  expect(refresh).toHaveBeenCalledTimes(5)
})

it('actualiza durante el trabajo y pausa al ocultarse', () => {
  const refresh = vi.fn()
  stop = startActivePolling(refresh, 30_000)
  for (let index = 0; index < 10; index++) {
    browser.dispatchEvent(new Event('keydown'))
    vi.advanceTimersByTime(30_000)
  }
  expect(refresh).toHaveBeenCalledTimes(10)
  page.hidden = true
  vi.advanceTimersByTime(10 * 60_000)
  expect(refresh).toHaveBeenCalledTimes(10)
  page.hidden = false
  page.dispatchEvent(new Event('visibilitychange'))
  expect(refresh).toHaveBeenCalledTimes(11)
})

it('elimina temporizadores y listeners al salir', () => {
  const refresh = vi.fn()
  stop = startActivePolling(refresh, 30_000)
  stop()
  stop = undefined
  vi.advanceTimersByTime(10 * 60_000)
  browser.dispatchEvent(new Event('focus'))
  browser.dispatchEvent(new Event('scroll'))
  page.dispatchEvent(new Event('visibilitychange'))
  expect(refresh).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
})
