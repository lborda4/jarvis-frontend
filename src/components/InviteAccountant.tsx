import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { fetchAccountantInvitations, inviteAccountant, type AccountantInvitations } from '../services/authService'
import { getApiErrorMessage } from '../services/apiClient'
import ErrorMessage from './ErrorMessage'
import SuccessMessage from './SuccessMessage'
import './InviteAccountant.css'

export default function InviteAccountant() {
  const { user } = useAuth()
  return user?.company?.id ? <InvitationForm key={user.company.id} companyName={user.company.name} /> : null
}

function InvitationForm({ companyName }: { companyName: string }) {
  const id = useId()
  const sending = useRef(false)
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [invitations, setInvitations] = useState<AccountantInvitations | null>(null)
  const [loading, setLoading] = useState(true)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    void fetchAccountantInvitations(controller.signal).then(value => { if (!controller.signal.aborted) setInvitations(value) })
      .catch(failure => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure, 'No se pudieron consultar las invitaciones.')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [revision])
  const knownEmail = invitations?.emails.includes(email.trim().toLowerCase()) ?? false
  const canInvite = Boolean(invitations && (invitations.remaining > 0 || knownEmail))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending.current || loading || !email.trim() || !canInvite) return
    sending.current = true
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const result = await inviteAccountant(email.trim())
      if (result.status === 'SENT') {
        setSuccess(`Enviamos la bienvenida a ${email.trim()}. El enlace vence en 72 horas. Cuando complete el registro, tendrá acceso a ${companyName}.`)
        setEmail('')
        setOpen(false)
      } else {
        setError('No pudimos enviar la invitación. Intenta de nuevo; si el problema continúa, contacta a soporte.')
      }
    } catch (error) {
      setError(getApiErrorMessage(error, 'No pudimos enviar la invitación. Intenta de nuevo.'))
    } finally {
      try { setInvitations(await fetchAccountantInvitations()) }
      catch { setInvitations(null); setError(previous => previous || 'No se pudo actualizar el cupo de invitaciones. Consulta el estado antes de volver a enviar.') }
      sending.current = false
      setBusy(false)
    }
  }

  return <section className="invite-accountant" aria-labelledby={`${id}-title`}>
    <div className="invite-accountant__header">
      <div>
        <h2 id={`${id}-title`}>Trabaja con tu contador</h2>
        <p>Invítalo a {companyName} con su propio usuario. Tendrá acceso a la empresa y la persona a cargo conservará el suyo.</p>
      </div>
      <button type="button" className="import-siigo-button" aria-expanded={open} aria-controls={`${id}-form`} disabled={busy || loading || !invitations || invitations.remaining === 0} onClick={() => { setOpen(value => !value); setError(''); setSuccess('') }}>Invitar al contador</button>
    </div>
    <p className="invite-accountant__limit">{loading ? 'Consultando invitaciones…' : invitations ? `${invitations.emails.length} de ${invitations.limit} correos invitados. Puedes reenviar el enlace a los mismos correos.` : 'No se pudo consultar el cupo de invitaciones.'}</p>
    {!loading && !invitations && <button type="button" className="invite-accountant__cancel" disabled={busy} onClick={() => { setLoading(true); setError(''); setRevision(value => value + 1) }}>Reintentar consulta</button>}
    {invitations?.emails.length ? <ul className="invite-accountant__recipients">{invitations.emails.map(recipient => <li key={recipient}><span>{recipient}</span><button type="button" className="invite-accountant__cancel" disabled={busy || loading} onClick={() => { setEmail(recipient); setOpen(true); setError(''); setSuccess('') }}>Reenviar enlace</button></li>)}</ul> : null}
    {open && <form id={`${id}-form`} className="invite-accountant__form settings-form" onSubmit={event => void submit(event)}>
      <div className="settings-form__field">
        <label htmlFor={`${id}-email`}>Correo del contador</label>
        <input id={`${id}-email`} type="email" autoComplete="email" placeholder="contador@correo.com" value={email} onChange={event => setEmail(event.target.value)} required maxLength={254} disabled={busy} aria-describedby={`${id}-hint`} />
        <small id={`${id}-hint`}>Recibirá un correo de bienvenida con su correo fijado para crear su contraseña y aceptar la política. Si ya tiene cuenta, usará su contraseña actual. Reenviar reemplaza únicamente el enlace pendiente de ese correo.</small>
      </div>
      <div className="invite-accountant__actions">
        {invitations && !canInvite && email.trim() && <small role="alert">Ya invitaste a dos correos distintos. Solo puedes reenviar el enlace a los correos de la lista.</small>}
        <button type="submit" className="import-siigo-button" disabled={busy || loading || !email.trim() || !canInvite} aria-busy={busy}>{busy ? 'Enviando invitación…' : knownEmail ? 'Reenviar invitación' : 'Enviar invitación'}</button>
        <button type="button" className="invite-accountant__cancel" disabled={busy} onClick={() => { setOpen(false); setError('') }}>Cancelar</button>
      </div>
    </form>}
    {error && <ErrorMessage message={error} />}
    {success && <SuccessMessage message={success} />}
  </section>
}
