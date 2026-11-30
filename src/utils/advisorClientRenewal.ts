import type { AdminCompanyListItem } from '../types/admin'
import { colombiaToday, companyTrackingStatus } from './companyTracking'

export function canRenewAdvisorClient(company: AdminCompanyListItem, today = colombiaToday()) {
  return ['OVERDUE', 'DUE_TODAY', 'DUE_SOON'].includes(companyTrackingStatus(company, today))
}
