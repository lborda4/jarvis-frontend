import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { useAutoDismissMessage, useAutoDismissOnValue, AUTO_DISMISS_ERROR_MS } from './useAutoDismissMessage'

const harness = vi.hoisted(() => ({ effects: [] as Array<() => void | (() => void)>, dismiss: vi.fn() }))
vi.mock('react', async importOriginal => {
  const actual = await importOriginal<typeof import('react')>()
  return { ...actual, useState: () => ['Aviso', harness.dismiss], useEffect: (effect: () => void | (() => void)) => { harness.effects.push(effect) } }
})
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', { setTimeout, clearTimeout })
  harness.effects = []
  harness.dismiss.mockClear()
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
function Probe({ duration }: { duration?: number }) { useAutoDismissMessage(duration); return null }
it.each([undefined, AUTO_DISMISS_ERROR_MS, 15000, 60000])('oculta el mensaje a los cinco segundos como máximo, duración %s', duration => {
  renderToStaticMarkup(<Probe duration={duration} />)
  harness.effects[0]()
  vi.advanceTimersByTime(4999)
  expect(harness.dismiss).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(harness.dismiss).toHaveBeenCalledExactlyOnceWith(null)
})
it('respeta los avisos más breves y limpia el temporizador al desmontarse', () => {
  renderToStaticMarkup(<Probe duration={3000} />)
  const cleanup = harness.effects[0]()
  if (typeof cleanup === 'function') cleanup()
  vi.advanceTimersByTime(5000)
  expect(harness.dismiss).not.toHaveBeenCalled()
  harness.effects[0]()
  vi.advanceTimersByTime(3000)
  expect(harness.dismiss).toHaveBeenCalledExactlyOnceWith(null)
})
it('limita también a cinco segundos los avisos controlados externamente', () => {
  function Controlled() { useAutoDismissOnValue('Aviso', harness.dismiss, 10000); return null }
  renderToStaticMarkup(<Controlled />)
  harness.effects[0]()
  vi.advanceTimersByTime(5000)
  expect(harness.dismiss).toHaveBeenCalledOnce()
})
