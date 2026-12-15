import { useEffect, useRef, useState, type FormEvent } from 'react'
import Modal from './Modal'
import type { InvoiceAttachment } from '../services/invoiceAttachmentService'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import LoadingIndicator from './LoadingIndicator'
import { fetchJarvisInvoicePdfData, sendJarvisDocumentEmail } from '../services/jarvisService'
import type { DocumentEmailDelivery } from '../types/electronicDocument'
import './DocumentEmailModal.css'

export function MailIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7" strokeLinejoin="round"/></svg>
}

export default function DocumentEmailModal({ id, number, documentLabel, partyLabel, onClose, onSent }: {
  id: string; number: string; documentLabel: string; partyLabel: string; onClose: () => void; onSent?: (delivery: DocumentEmailDelivery) => void
}) {
  const [attachment, setAttachment] = useState<InvoiceAttachment | null>(null)
  const [email, setEmail] = useState('')
  const [copyEmails, setCopyEmails] = useState('')
  const [hasSavedCopies, setHasSavedCopies] = useState(false)
  const [additional, setAdditional] = useState('')
  const [message, setMessage] = useState(`Hola,\nAdjuntamos ${documentLabel} ${number}.\nQuedamos atentos a cualquier inquietud.`)
  const [loaded, setLoaded] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose }, [onClose])
  useEffect(() => {
    if (!success) return
    const timer = window.setTimeout(() => onCloseRef.current(), 3000)
    return () => window.clearTimeout(timer)
  }, [success])
  useEffect(() => {
    let active = true
    fetchJarvisInvoicePdfData(id).then(data => {
      if (active) { setLoaded(true); setAttachment(data.attachment ?? null); setEmail(data.buyer.email?.trim() ?? ''); setCopyEmails((data.recipientCopyEmails ?? []).join(', ')); setHasSavedCopies(Boolean(data.recipientCopyEmails?.length)); setError(null) }
    }).catch(() => {
      if (active) setError('No se pudo consultar el correo registrado. Inténtalo más tarde o comunícate con soporte.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id, attempt])

  async function send(event?: FormEvent) {
    event?.preventDefault()
    if (saving || loading || !loaded) return
    const additionalEmails = [...new Set(additional.split(',').map(value => value.trim().toLowerCase()).filter(Boolean))]
    const recipientCopyEmails = [...new Set(copyEmails.split(',').map(value => value.trim().toLowerCase()).filter(Boolean))]
    const recipientEmail = email.trim().toLowerCase()
    if (recipientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      setError('Revisa el correo del destinatario.'); return
    }
    if (additionalEmails.some(value => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
      setError('Revisa los correos adicionales y sepáralos con coma.'); return
    }
    if (recipientCopyEmails.some(value => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
      setError('Revisa las copias del tercero y sepáralas con coma.'); return
    }
    if (!recipientEmail && !additionalEmails.length && !recipientCopyEmails.length) { setError('Agrega al menos un correo para enviar el documento.'); return }
    setSaving(true); setError(null)
    try {
      const result = await sendJarvisDocumentEmail(id, { recipientEmail, recipientCopyEmails, additionalEmails, message: message.trim(), includeAttachment: Boolean(attachment) })
      if (!result.success) throw new Error('El envío no fue confirmado.')
      setSuccess(true)
      if (result.delivery) onSent?.(result.delivery)
    } catch { setError('Ha ocurrido un error en el envío del correo. Inténtalo más tarde o comunícate con soporte.') }
    finally { setSaving(false) }
  }

  return <Modal isOpen onClose={onClose} busy={saving} labelledBy={success ? 'document-email-success' : 'document-email-title'} className={`document-email${success ? ' document-email--success' : ''}`}>
    {!success && <header className="document-email__header"><span className="document-email__icon"><MailIcon /></span><div><h2 id="document-email-title">Enviar correo</h2><p>Se enviará un ZIP con el PDF y XML de {documentLabel} al correo del {partyLabel.toLowerCase()} y a los correos adicionales que indiques.</p>{attachment && <p>El correo incluirá un botón «Ver archivos adjuntos» para consultar <strong className="document-email__filename">{attachment.name}</strong>.</p>}</div></header>}
    {success ? <div role="status" className="document-email__success">
      <span className="document-email__success-icon" aria-hidden="true"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg></span>
      <h2 id="document-email-success">Correo enviado exitosamente</h2>
      <span className="document-email__success-progress" aria-hidden="true" />
    </div>
      : loading ? <LoadingIndicator message="Consultando correo registrado..." />
      : <form onSubmit={event => void send(event)}>
        <label className="document-email__field">Correo del {partyLabel.toLowerCase()}<input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="Ingresa el correo del destinatario" disabled={saving} /><small>Puedes cambiar el destinatario para este envío sin modificar el tercero.</small></label>
        {hasSavedCopies && <label className="document-email__field">Copias guardadas del tercero (CC)<input value={copyEmails} onChange={event => setCopyEmails(event.target.value)} disabled={saving} placeholder="ejemplo@correo.com, otro@correo.com" /><small>Puedes editar o quitar estas copias para este envío sin modificar el tercero. Separa los correos con coma (,).</small></label>}
        <label className="document-email__field">Correos adicionales (opcional)<input value={additional} onChange={event => setAdditional(event.target.value)} placeholder="ejemplo@correo.com, otro@correo.com" disabled={saving} /><small>Separa los correos con coma (,)</small></label>
        <label className="document-email__field">Mensaje (opcional)<textarea value={message} maxLength={500} rows={4} onChange={event => setMessage(event.target.value)} disabled={saving} /><small className="document-email__counter">{message.length}/500</small></label>
        {error && <ErrorMessage inline message={error} />}
        {error && !email && <Button type="button" variant="ghost" disabled={saving} onClick={() => { setLoading(true); setAttempt(value => value + 1) }}>Consultar correo nuevamente</Button>}
        <footer className="document-email__footer"><Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button><Button type="submit" disabled={saving || !loaded}><MailIcon /> {saving ? 'Enviando...' : 'Enviar correo'}</Button></footer>
      </form>}
  </Modal>
}
