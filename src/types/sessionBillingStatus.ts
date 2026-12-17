import type { SubscriptionAccess } from '../services/subscriptionAccessStore'

export interface SessionBillingStatus {
  companyId: string
  checkedAt: string
  access: SubscriptionAccess[]
  resolutions: { kind: 'electronic_invoice' | 'support_document'; prefix: string; formNumber: string; dateFrom: string | null; dateTo: string | null }[]
  documents: { provider: 'JARVIS' | 'SIIGO'; documentLimit: number | null; documentsUsed: number; remaining: number | null }[]
}
