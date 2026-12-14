import { useState } from 'react'
import type { AdminCompanyListItem } from '../types/admin'
import { sendCompanyWelcome, type CompanyWelcomeResponse } from '../services/adminService'
import { getApiErrorMessage } from '../services/apiClient'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import SuccessMessage from './SuccessMessage'
import Modal from './Modal'

interface Props {
  company: AdminCompanyListItem
  onSent: (email: string) => void
  sendWelcome?: (companyId: string, email: string) => Promise<CompanyWelcomeResponse>
  showEmail?: boolean
}

export default function AdminCompanyWelcome({ company, onSent, sendWelcome = sendCompanyWelcome, showEmail = true }: Props) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState(company.registrationEmail || company.responsible?.email || company.email || '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const savedEmail = company.registrationEmail || company.responsible?.email || company.email || ''
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const openDialog = () => {
    setEmail(savedEmail)
    setMessage('')
    setError(false)
    setOpen(true)
  }
  return <>
    <div className="admin-nextpyme-token">
      {showEmail && <span className="admin-nextpyme-token__value">{savedEmail || 'Sin correo de bienvenida'}</span>}
      <Button variant="outline" size="sm" onClick={openDialog}>{savedEmail ? 'Reenviar correo' : 'Enviar correo'}</Button>
    </div>
    <Modal isOpen={open} onClose={() => setOpen(false)} busy={busy} labelledBy={`welcome-email-title-${company.id}`}>
      <form className="admin-form" onSubmit={async event => {
        event.preventDefault()
        if (busy) return
        setBusy(true); setMessage(''); setError(false)
        try {
          const result = await sendWelcome(company.id, email.trim())
          setMessage(result.message); setError(result.status !== 'SENT')
          if (result.status === 'SENT') onSent(email.trim().toLowerCase())
        } catch (error) { setError(true); setMessage(getApiErrorMessage(error, 'No se pudo enviar la bienvenida.')) }
        finally { setBusy(false) }
      }}>
        <h2 id={`welcome-email-title-${company.id}`}>Enviar correo de bienvenida</h2>
        <p>{company.name}</p>
        <label className="admin-form__field" htmlFor={`welcome-email-${company.id}`}>Correo del usuario
          <input id={`welcome-email-${company.id}`} type="email" value={email} onChange={event => setEmail(event.target.value)} disabled={busy} maxLength={254} required autoFocus />
          <small>Puedes conservar el correo guardado o ingresar uno diferente.</small>
        </label>
        <p>El backend validará si el usuario ya existe. Si todavía no tiene acceso, enviará o renovará el enlace de bienvenida.</p>
        {message && (error ? <ErrorMessage inline message={message} /> : <SuccessMessage message={message} />)}
        <div className="modal-dialog__actions">
          <Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>Cerrar</Button>
          <Button type="submit" writeAction disabled={busy || !validEmail}>{busy ? 'Enviando…' : savedEmail ? 'Reenviar correo' : 'Enviar correo'}</Button>
        </div>
      </form>
    </Modal>
  </>
}
