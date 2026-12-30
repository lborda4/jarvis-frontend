import { useId, useState } from 'react'
import Button from './Button'
import Modal from './Modal'
import ErrorMessage from './ErrorMessage'
import { confirmSupportDocumentNotSent } from '../services/invoiceDraftService'
import { getApiErrorMessage } from '../services/apiClient'

export default function SupportDocumentRetryButton({ draftId, onReopened }: { draftId: string; onReopened: () => void }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const retry = async () => {
    if (!confirmed || busy) return
    setBusy(true)
    setError('')
    try {
      await confirmSupportDocumentNotSent(draftId)
      setOpen(false)
      onReopened()
    } catch (failure) {
      setError(getApiErrorMessage(failure, 'No se pudo habilitar el reenvío. Actualiza el listado y revisa el estado del documento.'))
    } finally { setBusy(false) }
  }
  return <>
    <Button variant="outline" size="sm" writeAction onClick={() => { setConfirmed(false); setError(''); setOpen(true) }}>Reintentar</Button>
    <Modal isOpen={open} busy={busy} size="sm" labelledBy={`${id}-title`} onClose={() => { if (!busy) setOpen(false) }}>
      <h2 id={`${id}-title`} className="modal-dialog__title">Habilitar reenvío del documento soporte</h2>
      <p>Confirma solo después de verificar que el documento no quedó emitido ni aceptado en NextPyme o la DIAN. Se conservará el mismo consecutivo.</p>
      <label htmlFor={`${id}-confirmed`}>
        <input id={`${id}-confirmed`} type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)} />
        He verificado que este documento no fue emitido ni aceptado por la DIAN.
      </label>
      <p>Después podrás revisar y corregir los datos antes de enviarlo de nuevo.</p>
      {error && <ErrorMessage message={error} inline />}
      <Button writeAction disabled={!confirmed || busy} aria-busy={busy} onClick={() => void retry()}>{busy ? 'Habilitando…' : 'Confirmar y editar'}</Button>
    </Modal>
  </>
}
