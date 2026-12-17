import type { SessionBillingStatus } from '../types/sessionBillingStatus'
import { colombiaToday } from './companyTracking'
import { subscriptionNotice } from './subscriptionNotice'

/** Keep a company's login snapshot scoped to that company, including when switching accounts. */
export function extractSessionBillingStatus(value: unknown, companyId?: string): SessionBillingStatus | undefined {
  if (!value || typeof value !== 'object') return undefined
  const item = value as SessionBillingStatus
  if (!companyId || item.companyId !== companyId || !Array.isArray(item.access) || !Array.isArray(item.resolutions) || !Array.isArray(item.documents)) return undefined
  const textOrNull = (field: unknown) => typeof field === 'string' ? field : null
  return {
    companyId, checkedAt: typeof item.checkedAt === 'string' ? item.checkedAt : '',
    access: item.access.filter(access => access && ['JARVIS', 'SIIGO'].includes(access.provider) && typeof access.canWrite === 'boolean')
      .map(access => ({ provider: access.provider, startsAt: textOrNull(access.startsAt), expiresAt: textOrNull(access.expiresAt), expired: access.expired === true, notStarted: access.notStarted === true, canWrite: access.canWrite, daysRemaining: Number.isFinite(access.daysRemaining) ? access.daysRemaining : null, status: textOrNull(access.status) })),
    resolutions: item.resolutions.filter(resolution => resolution && ['electronic_invoice', 'support_document'].includes(resolution.kind) && typeof resolution.prefix === 'string' && typeof resolution.formNumber === 'string')
      .map(resolution => ({ kind: resolution.kind, prefix: resolution.prefix, formNumber: resolution.formNumber, dateFrom: typeof resolution.dateFrom === 'string' ? resolution.dateFrom : null, dateTo: typeof resolution.dateTo === 'string' ? resolution.dateTo : null })),
    documents: item.documents.filter(quota => quota && ['JARVIS', 'SIIGO'].includes(quota.provider) && (quota.documentLimit === null || Number.isFinite(quota.documentLimit)) && Number.isFinite(quota.documentsUsed) && (quota.remaining === null || Number.isFinite(quota.remaining)))
      .map(quota => ({ provider: quota.provider, documentLimit: quota.documentLimit, documentsUsed: quota.documentsUsed, remaining: quota.remaining })),
  }
}

export interface SessionBillingNotice {
  id: string
  variant: 'warning' | 'error'
  title: string
  message: string
  href: string
  action: string
}

export function sessionBillingNotices(status: SessionBillingStatus | null, now = new Date()): SessionBillingNotice[] {
  if (!status) return []
  const result: SessionBillingNotice[] = []
  const dateLabel = (value: string) => new Date(value).toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric' })
  for (const access of status.access) {
    const notice = subscriptionNotice(access, now)
    if (!notice) continue
    result.push({ ...notice, id: `certificate:${access.provider}:${access.expiresAt}:${notice.variant}`,
      message: `${notice.message} Fecha de vencimiento: ${dateLabel(access.expiresAt!)}.${access.provider === 'JARVIS' ? ' El plan vence junto con el certificado digital.' : ''}`,
      href: '/configuracion/mi-plan-y-pagos?tab=renewal', action: 'Renovar plan' })
  }
  const today = colombiaToday(now)
  for (const resolution of status.resolutions) {
    const end = resolution.dateTo?.slice(0, 10)
    if (!end || !/^\d{4}-\d{2}-\d{2}$/.test(end)) continue
    const parsed = new Date(`${end}T00:00:00Z`)
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== end) continue
    const days = Math.round((Date.parse(end) - Date.parse(today)) / 86_400_000)
    if (days > 10) continue
    const label = resolution.kind === 'electronic_invoice' ? 'factura electrónica' : 'documento soporte'
    const when = days < 0 ? 'está vencida' : days === 0 ? 'vence hoy' : `vence en ${days} ${days === 1 ? 'día' : 'días'}`
    result.push({ id: `resolution:${resolution.kind}:${resolution.prefix}:${resolution.formNumber}:${end}:${days < 0 ? 'expired' : 'soon'}`,
      variant: days < 0 ? 'error' : 'warning', title: days < 0 ? 'Tu resolución está vencida' : 'Tu resolución está próxima a vencer',
      message: `La resolución ${resolution.formNumber} de ${label}, prefijo ${resolution.prefix}, ${when}. Vigente hasta el ${dateLabel(`${end}T12:00:00-05:00`)}. ${days < 0 ? 'Configura una resolución vigente antes de emitir.' : 'Gestiona una nueva resolución antes de que venza.'}`,
      href: '/configuracion/integracion-jarvis', action: 'Revisar resolución' })
  }
  for (const quota of status.documents) {
    const access = status.access.find(value => value.provider === quota.provider)
    if (!access?.canWrite || access.expired || access.notStarted || (access.expiresAt && now >= new Date(access.expiresAt)) || quota.documentLimit === null || quota.remaining === null) continue
    const remaining = Math.max(0, quota.remaining)
    if (remaining > 0 && (quota.documentLimit <= 0 || remaining / quota.documentLimit > 0.1)) continue
    const exhausted = remaining === 0
    result.push({ id: `documents:${quota.provider}:${exhausted ? 'exhausted' : 'low'}`, variant: exhausted ? 'error' : 'warning',
      title: exhausted ? 'Te has quedado sin documentos disponibles' : 'Te quedan pocos documentos disponibles',
      message: `${quota.provider === 'JARVIS' ? 'Jarvis' : 'SIIGO'}: ${remaining.toLocaleString('es-CO')} ${remaining === 1 ? 'documento disponible' : 'documentos disponibles'} de ${quota.documentLimit.toLocaleString('es-CO')}. Recarga tu paquete para continuar.`,
      href: '/configuracion/mi-plan-y-pagos?tab=topups', action: 'Recargar documentos' })
  }
  return result.sort((left, right) => Number(right.variant === 'error') - Number(left.variant === 'error'))
}
