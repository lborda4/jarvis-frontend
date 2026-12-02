import { apiClient } from './apiClient'

export interface DianAnnouncement {
  active: boolean
  severity: 'warning' | 'error'
  title: string
  message: string
  version: number
  updatedAt: string
}

export const DIAN_NOTICE_PRESETS = {
  warning: {
    title: 'Intermitencia en servicios DIAN',
    message: 'Informamos que la DIAN presenta intermitencias en sus servicios, lo que puede generar demoras en la emisión y validación de documentos electrónicos.\n\nTe informaremos por este medio cuando se restablezca el servicio.',
  },
  error: {
    title: 'Servicios DIAN no disponibles',
    message: 'Informamos que los servicios de la DIAN no se encuentran disponibles en este momento. La emisión y validación de documentos electrónicos puede verse afectada.\n\nSi un documento queda pendiente, revisa su estado antes de volver a enviarlo. Te informaremos por este medio cuando se restablezca el servicio.',
  },
} as const

export async function fetchDianAnnouncement(signal?: AbortSignal) {
  return (await apiClient.get<{ announcement: DianAnnouncement | null }>('/service-announcements/dian', { signal })).data.announcement
}

export async function fetchAdminDianAnnouncement(signal?: AbortSignal) {
  return (await apiClient.get<DianAnnouncement>('/admin/service-announcements/dian', { signal })).data
}

export async function saveDianAnnouncement(request: Pick<DianAnnouncement, 'active' | 'severity' | 'title' | 'message'> & { expectedVersion: number }) {
  return (await apiClient.put<DianAnnouncement>('/admin/service-announcements/dian', request)).data
}
