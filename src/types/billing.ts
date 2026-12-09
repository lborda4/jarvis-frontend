import type { AdminPlan, AdminJarvisTopUp } from './admin'
export const BILLING_PATH = '/configuracion/mi-plan-y-pagos'
export interface BillingSnapshot { dueDate: string | null; integrations: { provider: string; planId: string | null; cycleId: string | null }[] }
export interface BillingItem { provider: string; kind: 'PLAN' | 'TOP_UP'; code: string; name: string; amountCents: number; planId: string; modules?: string[]; units?: number; topUpKind?: string }
export type BillingOrderStatus = 'AWAITING_PAYMENT' | 'PAYMENT_REPORTED' | 'PAID_PENDING_APPROVAL' | 'ACTIVATING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
export interface BillingReceipt { name: string; mimeType: string; size: number }
export interface BillingPaymentReport { reference?: string; paidOn: string; notes: string; receipt?: BillingReceipt }
export interface BillingBankTransfer { bank: string; holder: string; key: string; qrImageUrl: string; qrDocumentUrl: string }
export interface BillingOrder { id: string; kind: 'RENEWAL' | 'TOP_UP'; status: BillingOrderStatus; currency: 'COP'; amountCents: number; items: BillingItem[]; expiresAt: string; createdAt: string; paidAt: string | null; reportedAt?: string | null; paymentReport?: BillingPaymentReport | null; reviewMessage?: string | null }
export interface AdminBillingOrder extends BillingOrder { company: { id: string; name: string; nit: string } }
export interface BillingPaymentInstructions { order: BillingOrder; bankTransfer: BillingBankTransfer }
export interface BillingOrders { items: BillingOrder[]; total: number; page: number; pageSize: number }
export interface BillingInitialPurchase {
  id: string; provider: string; createdAt: string; paymentStatus: 'PAID' | 'PARTIALLY_PAID' | 'UNPAID'; amountCents: number;
  items: { id: string; kind: 'PLAN' | 'TOP_UP'; code: string; name: string; amountCents: number }[];
}
export interface BillingOverview {
  company: { id: string; name: string; isDemo: boolean }; snapshot: BillingSnapshot; checkoutAvailable: boolean; bankTransfer: BillingBankTransfer;
  subscriptions: { provider: string; plan: AdminPlan | null; access: { canWrite: boolean; expired: boolean; expiresAt: string | null; startsAt: string | null; daysRemaining: number | null; status: string | null; notStarted: boolean }; documentLimit: number | null; documentsUsed: number; documentsRemaining: number | null; employeeLimit: number | null }[];
  plans: AdminPlan[]; topUps: AdminJarvisTopUp[];
  initialPurchases?: BillingInitialPurchase[];
  previousPayments: { id: string; createdAt: string; name: string; amountCop: number | null; provider: string | null }[];
}
export interface CreateBillingOrder { clientRequestId: string; kind: 'RENEWAL' | 'TOP_UP'; planIds?: string[]; topUpCodes?: string[]; snapshot: BillingSnapshot }
export interface BillingWidgetCheckout { provider: 'WOMPI'; publicKey: string; reference: string; amountInCents: number; currency: 'COP'; integritySignature: string; redirectUrl: string; expirationTime: string }
export type BillingCheckoutLauncher = (checkout: BillingWidgetCheckout) => Promise<void>

