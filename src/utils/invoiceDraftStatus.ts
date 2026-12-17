import type { InvoiceDraftNumbering } from '../services/invoiceDraftService'

export function invoiceDraftStatusLabel(status?: InvoiceDraftNumbering['status']): string {
  switch (status) {
    case 'SENDING': return 'Envío en curso'
    case 'UNCERTAIN': return 'Envío por confirmar'
    case 'SENT': return 'Emitida · historial pendiente'
    default: return 'Borrador'
  }
}

export function invoiceDraftSendBlockReason(status?: InvoiceDraftNumbering['status']): string {
  switch (status) {
    case 'SENT': return 'Este documento ya fue aceptado. Su historial puede estar pendiente. Puedes consultar sus datos, pero no debes volver a enviarlo.'
    case 'SENDING': return 'Este documento tiene un envío en curso. Puedes consultar sus datos, pero debes revisar el historial antes de editarlo o enviarlo de nuevo.'
    case 'UNCERTAIN': return 'No se pudo confirmar el resultado del envío. El documento puede estar emitido en la DIAN. Puedes consultar sus datos, pero debes revisar el historial antes de editarlo o enviarlo de nuevo.'
    default: return ''
  }
}
