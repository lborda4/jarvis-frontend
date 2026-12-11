import { API_BASE_URL } from '../constants/api'

export interface SharedInvoiceAttachment { name: string; mimeType: string; size: number; expiresAt: string }
export function sharedInvoiceAttachmentUrl(token: string): string {
  return `${API_BASE_URL}/integrations/jarvis/public/attachments/${encodeURIComponent(token)}`
}
export async function fetchSharedInvoiceAttachment(token: string, signal?: AbortSignal): Promise<SharedInvoiceAttachment> {
  const response = await fetch(`${sharedInvoiceAttachmentUrl(token)}/metadata`, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!response.ok) {
    throw new Error(response.status === 404
      ? 'Este enlace no es válido, ha vencido o el archivo ya no está disponible. Solicita un nuevo correo al emisor.'
      : 'No se pudo consultar el archivo. Inténtalo de nuevo más tarde.')
  }
  return response.json() as Promise<SharedInvoiceAttachment>
}
