import { describe, expect, it } from 'vitest'
import { subscriptionNotice } from './subscriptionNotice'
import type { SubscriptionAccess } from '../services/subscriptionAccessStore'

const access: SubscriptionAccess = { provider: 'JARVIS', startsAt: null, expiresAt: '2026-12-01T15:00:00Z', expired: false, notStarted: false, canWrite: true, daysRemaining: null, status: 'ACTIVE' }
describe('avisos de vencimiento', () => {
  it('avisa desde diez días calendario en Colombia', () => {
    expect(subscriptionNotice(access, new Date('2026-11-20T15:00:00Z'))).toBeNull()
    expect(subscriptionNotice(access, new Date('2026-11-21T05:00:00Z'))).toMatchObject({ variant: 'warning', message: expect.stringContaining('10 días') })
    expect(subscriptionNotice(access, new Date('2026-11-30T15:00:00Z'))).toMatchObject({ variant: 'warning', message: expect.stringContaining('1 día.') })
  })
  it('usa la hora exacta del certificado y permite consultar al vencer', () => {
    expect(subscriptionNotice(access, new Date('2026-12-01T14:59:59Z'))).toMatchObject({ variant: 'warning', message: expect.stringContaining('vence hoy') })
    expect(subscriptionNotice(access, new Date('2026-12-01T15:00:00Z'))).toMatchObject({ variant: 'error', title: 'Tu certificado digital está vencido', message: expect.stringContaining('consultar tus documentos, pero no enviarlos') })
  })
  it('explica la restricción de SIIGO y omite fechas ausentes', () => {
    expect(subscriptionNotice({ ...access, provider: 'SIIGO' }, new Date('2027-01-01T15:00:00Z'))).toMatchObject({ variant: 'error', message: expect.stringContaining('No puedes importar') })
    expect(subscriptionNotice({ ...access, expiresAt: null })).toBeNull()
  })

  it.each(['JARVIS', 'SIIGO'] as const)('uses the correct subject throughout the warning window for %s', provider => {
    const expected = provider === 'JARVIS' ? 'certificado digital' : 'plan SIIGO'
    for (const days of [10, 9, 5, 1, 0]) {
      const now = new Date(Date.parse(access.expiresAt!) - days * 86_400_000 - (days === 0 ? 1 : 0))
      const notice = subscriptionNotice({ ...access, provider }, now)
      expect(notice?.variant).toBe('warning')
      expect(notice?.title).toContain(expected)
      expect(notice?.message).toContain(days === 0 ? 'vence hoy' : `vence en ${days}`)
    }
    expect(subscriptionNotice({ ...access, provider }, new Date('2026-12-02T15:00:00Z'))?.title).toContain('está vencido')
    expect(subscriptionNotice({ ...access, provider }, new Date('2026-11-20T15:00:00Z'))).toBeNull()
  })

  it('does not invent an expiry when the certificate date is absent or invalid', () => {
    expect(subscriptionNotice({ ...access, expiresAt: null })).toBeNull()
    expect(subscriptionNotice({ ...access, expiresAt: 'invalid-date' })).toBeNull()
    expect(subscriptionNotice({ ...access, expired: true }, new Date('2026-11-30T15:00:00Z'))?.variant).toBe('error')
  })
})
