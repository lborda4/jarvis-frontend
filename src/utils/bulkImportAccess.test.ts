import { expect, it } from 'vitest'
import { jarvisBulkImportExpired, EXPIRED_BULK_IMPORT_NOTICE_MS } from './bulkImportAccess'
import type { SubscriptionAccess } from '../services/subscriptionAccessStore'

const active: SubscriptionAccess = { provider: 'JARVIS', startsAt: null, expiresAt: null, expired: false, notStarted: false, canWrite: true, daysRemaining: null, status: 'ACTIVE' }

it('blocks an expired Jarvis company, including an expiry reached while the screen is open', () => {
  expect(jarvisBulkImportExpired([{ ...active, expired: true }])).toBe(true)
  const expiresAt = '2026-12-01T05:00:00Z'
  expect(jarvisBulkImportExpired([{ ...active, expiresAt }], Date.parse(expiresAt) - 1)).toBe(false)
  expect(jarvisBulkImportExpired([{ ...active, expiresAt }], Date.parse(expiresAt))).toBe(true)
})

it('allows active companies and companies with no registered expiry, and checks the Jarvis integration', () => {
  expect(jarvisBulkImportExpired([active])).toBe(false)
  expect(jarvisBulkImportExpired([])).toBe(false)
  expect(jarvisBulkImportExpired([{ ...active, provider: 'SIIGO', expired: true }, active])).toBe(false)
  expect(EXPIRED_BULK_IMPORT_NOTICE_MS).toBe(40_000)
})
