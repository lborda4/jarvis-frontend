import type { SubscriptionAccess } from '../services/subscriptionAccessStore'

export function subscriptionNotice(access: SubscriptionAccess, now = new Date()) {
  if (!access.expiresAt) return null
  const end = new Date(access.expiresAt)
  if (!Number.isFinite(end.getTime())) return null
  const jarvis = access.provider === 'JARVIS'
  if (access.expired || now >= end) return { variant: 'error' as const, title: jarvis ? 'Tu certificado digital está vencido' : 'Tu plan SIIGO está vencido',
    message: jarvis ? 'El certificado digital está vencido. Puedes consultar tus documentos, pero no enviarlos. Comunícate con tu asesor para renovar.' : 'Tu plan SIIGO está vencido. Solo puedes consultar documentos. No puedes importar ni realizar cambios hasta renovar.' }
  const day = (date: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
  const days = Math.round((Date.parse(day(end)) - Date.parse(day(now))) / 86400000)
  if (days < 0 || days > 10) return null
  return { variant: 'warning' as const, title: jarvis ? 'Tu certificado digital está próximo a vencerse' : 'Tu plan SIIGO está próximo a vencerse',
    message: `${jarvis ? 'El certificado digital' : 'Tu plan SIIGO'} ${days === 0 ? 'vence hoy' : `vence en ${days} ${days === 1 ? 'día' : 'días'}`}. Comunícate con tu asesor para renovar.` }
}
