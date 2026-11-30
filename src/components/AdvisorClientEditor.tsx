import { useEffect, useState, type FormEvent } from 'react'
import { fetchAdvisorClientCredentials, saveAdvisorClientCredentials } from '../services/advisorService'
import { getApiErrorMessage } from '../services/apiClient'
import type { AdminCompanyListItem } from '../types/admin'
import { canRenewAdvisorClient } from '../utils/advisorClientRenewal'
import Button from './Button'
import Modal from './Modal'
import ErrorMessage from './ErrorMessage'

export default function AdvisorClientEditor({ company, advisorId, hidden, pending, onClose, onSaved, onRenew }: {
  company: AdminCompanyListItem; advisorId?: string; hidden?: boolean; pending: boolean;
  onClose: () => void; onSaved: (message: string) => void; onRenew: () => void
}) {
  const [token, setToken] = useState('')
  const [software, setSoftware] = useState('')
  const [originalSoftware, setOriginalSoftware] = useState('')
  const [hasToken, setHasToken] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    let active = true
    void fetchAdvisorClientCredentials(company.id, advisorId).then(value => {
      if (!active) return
      setSoftware(value.idSoftware ?? ''); setOriginalSoftware(value.idSoftware ?? '')
      setHasToken(value.hasNextPymeToken); setLoaded(true); setError('')
    }).catch(failure => { if (active) setError(getApiErrorMessage(failure, 'No se pudo cargar la configuración.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [company.id, advisorId, revision])
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || loading || !loaded) return
    setBusy(true); setError('')
    try {
      const result = await saveAdvisorClientCredentials(company.id, { idSoftware: software.trim() || null, ...(token.trim() ? { nextPymeToken: token.trim() } : {}) }, advisorId)
      onSaved(result.message)
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo guardar la configuración.')) }
    finally { setBusy(false) }
  }
  return <Modal isOpen={!hidden} onClose={onClose} busy={busy} labelledBy="advisor-client-edit-title">
    <h2 id="advisor-client-edit-title">Editar cliente</h2>
    <p>{company.name}</p>
    {error && <ErrorMessage inline message={error} />}
    {!loaded && !loading && <Button variant="outline" onClick={() => { setLoading(true); setRevision(value => value + 1) }}>Reintentar</Button>}
    <form className="admin-form" onSubmit={submit}>
      <label className="admin-form__field" htmlFor="advisor-client-token">Token de NextPyme
        <input id="advisor-client-token" type="password" autoComplete="new-password" maxLength={8192} value={token} disabled={busy || loading || !loaded}
          placeholder={loading ? 'Cargando…' : hasToken ? 'Configurado · escribe uno nuevo para cambiarlo' : 'Ingresar token'} onChange={event => setToken(event.target.value)} />
      </label>
      <label className="admin-form__field" htmlFor="advisor-client-software">ID de software
        <input id="advisor-client-software" maxLength={255} value={software} disabled={busy || loading || !loaded} onChange={event => setSoftware(event.target.value)} />
      </label>
      <div className="modal-dialog__actions">
        {canRenewAdvisorClient(company) && <Button variant="outline" disabled={busy || pending} onClick={onRenew}>{pending ? 'Renovación pendiente' : 'Renovar'}</Button>}
        <Button variant="secondary" disabled={busy} onClick={onClose}>Cancelar</Button>
        <Button type="submit" disabled={busy || loading || !loaded || (!token.trim() && software.trim() === originalSoftware.trim())}>{busy ? 'Guardando…' : 'Guardar'}</Button>
      </div>
    </form>
  </Modal>
}
