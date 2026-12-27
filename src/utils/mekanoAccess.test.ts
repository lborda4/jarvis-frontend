import { expect, it } from 'vitest'
import { isMekanoPlanEnabled } from './mekanoAccess'
import type { MekanoStatus } from '../services/mekanoService'

const now = Date.parse('2026-12-27T12:00:00Z')
const status: MekanoStatus = { product: { code: 'MEKANO_TEMPLATE', name: 'Plantilla Mekano', priceCop: 105000, billingMode: 'ANNUAL', active: true }, enabled: true, canRead: true, expiresAt: '2027-12-27T12:00:00Z' }
it('requiere un plan activo y vigente; el acceso histórico de lectura no habilita la pestaña', () => {
  expect(isMekanoPlanEnabled(status, now)).toBe(true)
  for (const inactive of [null, { ...status, enabled: false }, { ...status, expiresAt: null }, { ...status, expiresAt: 'invalid' },
    { ...status, expiresAt: '2026-12-27T12:00:00Z' }, { ...status, product: { ...status.product, active: false } }]) {
    expect(isMekanoPlanEnabled(inactive, now)).toBe(false)
  }
})
