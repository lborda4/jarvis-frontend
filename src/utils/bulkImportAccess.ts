import type { SubscriptionAccess } from '../services/subscriptionAccessStore'

export function jarvisBulkImportExpired(items: SubscriptionAccess[], now = Date.now()) {
  const access = items.find(item => item.provider === 'JARVIS')
  return Boolean(access && (access.expired || (access.expiresAt && now >= Date.parse(access.expiresAt))))
}

export const EXPIRED_BULK_IMPORT_NOTICE_MS = 40_000
export const EXPIRED_BULK_IMPORT_MESSAGE = 'La empresa está vencida. El cargue masivo de facturas de venta y documentos soporte no está disponible hasta que renueves el plan.'
