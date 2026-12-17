import axios from 'axios'
import { fetchInvoiceDraft, type InvoiceDraftNumbering } from './invoiceDraftService'
import { invoiceDraftSendBlockReason } from '../utils/invoiceDraftStatus'

/** Read the server's reservation after a failed send; never retry issuance here. */
export async function inspectInvoiceSubmissionFailure(id: string, error: unknown): Promise<{ numbering?: InvoiceDraftNumbering; warning: string }> {
  let numbering: InvoiceDraftNumbering | undefined
  try { numbering = (await fetchInvoiceDraft(id)).numbering } catch { /* A lost response does not prove that issuance failed. */ }
  const warning = invoiceDraftSendBlockReason(numbering?.status)
  if (warning) return { numbering, warning }
  const status = axios.isAxiosError(error) ? error.response?.status : undefined
  const rejected = axios.isAxiosError(error) && error.response?.data?.code === 'JARVIS_DOCUMENT_REJECTED'
  if (rejected && numbering?.status === 'RESERVED') return { numbering, warning: '' }
  const uncertain = status === undefined || status >= 500 || [408, 409].includes(status)
  return {
    numbering,
    warning: uncertain ? 'No se pudo confirmar el resultado del envío. El documento puede estar emitido en la DIAN. Conservamos el borrador y su consecutivo; revisa el historial antes de volver a enviarlo.' : '',
  }
}
