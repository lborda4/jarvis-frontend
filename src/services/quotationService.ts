import { apiClient } from './apiClient'

export interface QuotationEmailRequest {
  requestId: string; recipient: string; clientName: string; quotationNumber: string;
  advisorName: string; total: number; message: string; pdfBase64: string;
}
export async function sendQuotationEmail(request: QuotationEmailRequest): Promise<void> {
  await apiClient.post('/advisor/quotations/email', request, { timeout: 45_000 })
}

export function quotationPdfBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
  return btoa(binary)
}
export function quotationFilename(number: string, client: string): string {
  return `${number}_${client}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 130) + '.pdf'
}
