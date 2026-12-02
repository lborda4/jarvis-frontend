import { afterEach, expect, it, vi } from 'vitest'
import { hasSeenCreationTutorial, markCreationTutorialSeen } from './creationTutorial'

afterEach(() => vi.unstubAllGlobals())

it('tracks the product tutorial independently from invoice and credit note tutorials', () => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) })
  markCreationTutorialSeen('product-account', 'sales')
  markCreationTutorialSeen('product-account', 'credit')
  expect(hasSeenCreationTutorial('product-account', 'product')).toBe(false)
  markCreationTutorialSeen('product-account', 'product')
  expect(hasSeenCreationTutorial('product-account', 'product')).toBe(true)
  expect(hasSeenCreationTutorial('other-product-account', 'product')).toBe(false)
  expect(values.get('jarvis:tutorial:product:v1:product-account')).toBe('seen')
})

it('remembers credit note and sales invoice tutorials independently for each account', () => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) })
  markCreationTutorialSeen('both-tutorials', 'sales')
  expect(hasSeenCreationTutorial('both-tutorials', 'credit')).toBe(false)
  markCreationTutorialSeen('both-tutorials', 'credit')
  expect(hasSeenCreationTutorial('both-tutorials', 'credit')).toBe(true)
  expect(hasSeenCreationTutorial('both-tutorials', 'sales')).toBe(true)
  expect(hasSeenCreationTutorial('other-credit-user', 'credit')).toBe(false)
  expect(values.get('jarvis:tutorial:credit-note:v1:both-tutorials')).toBe('seen')
})

it('remembers dismissal for that user across visits without marking other accounts', () => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) })
  expect(hasSeenCreationTutorial('first-user')).toBe(false)
  markCreationTutorialSeen('first-user')
  expect(hasSeenCreationTutorial('first-user')).toBe(true)
  expect(hasSeenCreationTutorial('second-user')).toBe(false)
  expect(values.get('jarvis:tutorial:sales-invoice:v1:first-user')).toBe('seen')
  values.set('jarvis:tutorial:sales-invoice:v1:previous-user', 'seen')
  expect(hasSeenCreationTutorial('previous-user')).toBe(true)
})

it('still allows closing the tutorial when browser storage is unavailable', () => {
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('Unavailable') }, setItem: () => { throw new Error('Unavailable') } })
  expect(hasSeenCreationTutorial('private-mode-user')).toBe(false)
  expect(() => markCreationTutorialSeen('private-mode-user')).not.toThrow()
  expect(hasSeenCreationTutorial('private-mode-user')).toBe(true)
})
