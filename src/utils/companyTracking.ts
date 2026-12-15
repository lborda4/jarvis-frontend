import type { AdminCompanyListItem, AdminIntegrationItem } from '../types/admin'

export function trackingBillingMonths(company: Pick<AdminCompanyListItem, 'billingMonths' | 'billingCycle'>): number | null {
  return company.billingMonths ?? (company.billingCycle === 'ANNUAL' ? 12 : company.billingCycle === 'MONTHLY' ? 1 : null)
}

export function trackingPeriodLabel(company: Pick<AdminCompanyListItem, 'billingMonths' | 'billingCycle'>): string {
  const months = trackingBillingMonths(company)
  return months === null ? 'Sin definir' : `${months} ${months === 1 ? 'mes' : 'meses'}`
}

export function trackingDocumentBalance(integration: AdminIntegrationItem): string {
  const quota = integration.documentQuota
  if (!quota) return '—'
  if (quota.remaining === null) return 'Sin límite'
  return Math.max(0, quota.remaining).toLocaleString('es-CO')
}

export type TrackingStatus = 'CURRENT' | 'DUE_SOON' | 'DUE_TODAY' | 'OVERDUE' | 'UNCONFIGURED'
export const TRACKING_STATUS_LABELS: Record<TrackingStatus, string> = {
  CURRENT: 'Activo', DUE_SOON: 'Por vencer', DUE_TODAY: 'Vence hoy', OVERDUE: 'Vencido', UNCONFIGURED: 'Sin configurar',
}
export function trackingDueDate(company: Pick<AdminCompanyListItem, 'subscriptionDueDate'> & Partial<Pick<AdminCompanyListItem, 'integrations'>>): string | null {
  // Summaries without integrations already carry the server's certificate date.
  if (!company.integrations) return company.subscriptionDueDate ?? null
  for (const integration of company.integrations) {
    if (integration.active === false) continue
    const endsAt = integration.jarvisCertificateTerm?.endsAt
    if (endsAt && Number.isFinite(Date.parse(endsAt))) return colombiaToday(new Date(endsAt))
  }
  return null
}
export function colombiaToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const part = (type: string) => parts.find(value => value.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}
export function companyTrackingStatus(company: Pick<AdminCompanyListItem, 'subscriptionDueDate'> & Partial<Pick<AdminCompanyListItem, 'integrations'>>, today: string): TrackingStatus {
  const dueDate = trackingDueDate(company)
  if (!dueDate) return 'UNCONFIGURED'
  const days = Math.round((Date.parse(dueDate) - Date.parse(today)) / 86400000)
  if (!Number.isFinite(days)) return 'UNCONFIGURED'
  return days < 0 ? 'OVERDUE' : days === 0 ? 'DUE_TODAY' : days <= 7 ? 'DUE_SOON' : 'CURRENT'
}

/** Upcoming renewals first; all remaining clients follow newest creation first. */
export function compareTrackingCompanies(a: AdminCompanyListItem, b: AdminCompanyListItem, today: string): number {
  const upcoming = (company: AdminCompanyListItem) => ['DUE_TODAY', 'DUE_SOON'].includes(companyTrackingStatus(company, today))
  const aUpcoming = upcoming(a), bUpcoming = upcoming(b)
  if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1
  if (aUpcoming && bUpcoming) {
    const dueOrder = trackingDueDate(a)!.localeCompare(trackingDueDate(b)!)
    if (dueOrder) return dueOrder
  }
  const createdAt = (company: AdminCompanyListItem) => Date.parse(company.createdAt) || 0
  return createdAt(b) - createdAt(a) || a.id.localeCompare(b.id)
}
export function trackingCsvCell(value: string): string {
  const safe = /^[\s]*[=+@-]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}
