import type { MekanoStatus } from '../services/mekanoService'

export function isMekanoPlanEnabled(status: MekanoStatus | null, now = Date.now()): boolean {
  return Boolean(status?.enabled && status.product.active && status.expiresAt && Date.parse(status.expiresAt) > now)
}
