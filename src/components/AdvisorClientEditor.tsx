import { useEffect, useRef, useState, type FormEvent } from 'react'
import { fetchAdvisorClientCredentials, saveAdvisorClientCredentials, sendAdvisorCompanyWelcome } from '../services/advisorService'
import { getApiErrorMessage } from '../services/apiClient'
import type { AdminCompanyListItem } from '../types/admin'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import LoadingIndicator from './LoadingIndicator'
import AdminCompanyWelcome from './AdminCompanyWelcome'

export function AdvisorClientTokenField({ hasToken, hint, value, onChange, disabled, loading }: {
  hasToken: boolean; hint: string | null; value: string; onChange: (value: string) => void; disabled: boolean; loading: boolean
}) {
  const [replacing, setReplacing] = useState(false)
  const showSaved = hasToken && !replacing
  return <div className="admin-form__field">
    <label htmlFor="advisor-client-token">Token de NextPyme</label>
    <input id="advisor-client-token" type={showSaved ? 'text' : 'password'} autoComplete="new-password" maxLength={8192}
      readOnly={showSaved} value={showSaved ? hint || '**' : value} disabled={disabled}
      placeholder={loading ? 'Cargando…' : 'Ingresar token'}
      onChange={event => { if (!showSaved) onChange(event.target.value) }}
      aria-describedby="advisor-client-token-hint" />
    <small id="advisor-client-token-hint">{showSaved ? 'Token configurado. Se muestran únicamente sus últimos cuatro caracteres.' : hasToken ? 'Deja el campo vacío para conservar el token guardado.' : 'Ingresa el token de NextPyme para configurar este cliente.'}</small>
    {hasToken && <div className="client-detail__actions"><Button variant="ghost" disabled={disabled} onClick={() => { onChange(''); setReplacing(current => !current) }}>{showSaved ? 'Cambiar token' : 'Conservar token actual'}</Button></div>}
  </div>
}

export default function AdvisorClientEditor({ company, advisorId, onCancel, onSaved, onWelcomeSent }: {
  company: AdminCompanyListItem; advisorId?: string;
  onCancel?: () => void; onSaved: (message: string) => void; onWelcomeSent?: (email: string) => void
}) {
  const [token, setToken] = useState('')
  const [welcomeEmail, setWelcomeEmail] = useState(company.registrationEmail || company.responsible?.email || company.email || '')
  const [originalWelcomeEmail, setOriginalWelcomeEmail] = useState(welcomeEmail)
  const [welcomeBusy, setWelcomeBusy] = useState(false)
  const [software, setSoftware] = useState('')
  const [originalSoftware, setOriginalSoftware] = useState('')
  const [hasToken, setHasToken] = useState(false)
  const [tokenHint, setTokenHint] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const busyRef = useRef(false)
  useEffect(() => {
    let active = true
    void fetchAdvisorClientCredentials(company.id, advisorId).then(value => {
      if (!active) return
      setSoftware(value.idSoftware ?? ''); setOriginalSoftware(value.idSoftware ?? '')
      setHasToken(value.hasNextPymeToken); setTokenHint(value.nextPymeTokenHint ?? null); setLoaded(true); setError('')
    }).catch(failure => { if (active) setError(getApiErrorMessage(failure, 'No se pudo cargar la configuración.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [company.id, advisorId, revision])
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busyRef.current || welcomeBusy || loading || !loaded) return
    busyRef.current = true; setBusy(true); setError('')
    try {
      const result = await saveAdvisorClientCredentials(company.id, { idSoftware: software.trim() || null, registrationEmail: welcomeEmail.trim(), ...(token.trim() ? { nextPymeToken: token.trim() } : {}) }, advisorId)
      setToken('')
      onSaved(result.message)
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo guardar la configuración.')) }
    finally { busyRef.current = false; setBusy(false) }
  }
  return <section className="admin-card" aria-labelledby="advisor-client-edit-title">
    <h2 id="advisor-client-edit-title">Editar cliente</h2>
    <p>Edita el correo de bienvenida y la configuración de {company.name}.</p>
    {loading && <LoadingIndicator message="Consultando configuración…" />}
    {error && <ErrorMessage inline message={error} />}
    {!loaded && !loading && <Button variant="outline" onClick={() => { setLoading(true); setRevision(value => value + 1) }}>Reintentar</Button>}
    <form className="admin-form" onSubmit={submit}><fieldset disabled={busy || welcomeBusy || loading || !loaded} className="client-detail__profile-fields">
      <AdminCompanyWelcome companyId={company.id} email={welcomeEmail} onEmailChange={setWelcomeEmail} onBusyChange={setWelcomeBusy} disabled={busy || loading || !loaded}
        sendWelcome={(id, email) => sendAdvisorCompanyWelcome(id, email, advisorId)} onSent={email => { setOriginalWelcomeEmail(email); onWelcomeSent?.(email) }} />
      <AdvisorClientTokenField hasToken={hasToken} hint={tokenHint} value={token} onChange={setToken} disabled={busy || loading || !loaded} loading={loading} />
      <label className="admin-form__field" htmlFor="advisor-client-software">ID de software
        <input id="advisor-client-software" maxLength={255} value={software} disabled={busy || loading || !loaded} onChange={event => setSoftware(event.target.value)} />
      </label>
      <div className="client-detail__actions">
        {onCancel && <Button variant="secondary" disabled={busy} onClick={onCancel}>Cancelar</Button>}
        <Button type="submit" disabled={busy || loading || !loaded || (!token.trim() && software.trim() === originalSoftware.trim() && welcomeEmail.trim() === originalWelcomeEmail.trim())}>{busy ? 'Guardando…' : 'Guardar'}</Button>
      </div>
    </fieldset></form>
  </section>
}
