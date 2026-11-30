import type { BillingOrder, BillingOrderStatus } from '../types/billing'

const labels: Record<BillingOrderStatus, string> = { AWAITING_PAYMENT: 'Pendiente de pago', PAYMENT_REPORTED: 'Pago reportado · en verificación', PAID_PENDING_APPROVAL: 'Ingreso confirmado · pendiente de activación', ACTIVATING: 'Activación en proceso', COMPLETED: 'Activada', FAILED: 'Requiere revisión', CANCELLED: 'Cancelada' }
export function billingOrderLabel(order: BillingOrder, now: number) {
  return order.status === 'AWAITING_PAYMENT' && Date.parse(order.expiresAt) <= now ? 'Plazo de pago vencido' : labels[order.status]
}
