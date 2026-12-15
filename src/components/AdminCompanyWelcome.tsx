import { useId, useRef, useState } from 'react'
import { sendCompanyWelcome, type CompanyWelcomeResponse } from '../services/adminService'
import { getApiErrorMessage } from '../services/apiClient'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import SuccessMessage from './SuccessMessage'

interface Props {
  companyId: string
  email: string
  onEmailChange: (email: string) => void
  onSent?: (email: string) => void
  onBusyChange?: (busy: boolean) => void
  sendWelcome?: (companyId: string, email: string) => Promise<CompanyWelcomeResponse>
  disabled?: boolean
}

export default function AdminCompanyWelcome({ companyId, email, onEmailChange, onSent, onBusyChange, sendWelcome = sendCompanyWelcome, disabled = false }: Props) {
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const working = useRef(false)
  const validEmail = email.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  async function resend() {
    if (working.current || disabled || !validEmail) return
    working.current = true; setBusy(true); onBusyChange?.(true); setMessage(''); setError(false)
    const recipient = email.trim().toLowerCase()
    try {
      const result = await sendWelcome(companyId, recipient)
      setMessage(result.message); setError(result.status !== 'SENT')
      if (result.status === 'SENT') { onEmailChange(recipient); onSent?.(recipient) }
    } catch (failure) { setError(true); setMessage(getApiErrorMessage(failure, 'No se pudo reenviar el correo de bienvenida.')) }
    finally { working.current = false; setBusy(false); onBusyChange?.(false) }
  }
  return <div className="admin-form__field admin-form__field--wide">
    <label htmlFor={id}>Correo de bienvenida</label>
    <input id={id} type="email" value={email} onChange={event => { onEmailChange(event.target.value); setMessage('') }} disabled={disabled || busy} maxLength={254} required />
    <small>Guardar actualiza este correo. Reenviar envía la bienvenida al correo indicado.</small>
    <div className="client-detail__actions"><Button variant="outline" disabled={disabled || busy || !validEmail} onClick={() => void resend()}>{busy ? 'Enviando…' : 'Reenviar correo'}</Button></div>
    {message && (error ? <ErrorMessage inline message={message} /> : <SuccessMessage message={message} />)}
  </div>
}
