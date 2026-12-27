import { useRef, useState, type FormEvent } from 'react'
import { refreshAdminCompanyCertificate, updateCompanyIdSoftware, updateCompanyNextPymeToken } from '../services/adminService'
import { getApiErrorMessage } from '../services/apiClient'
import type { AdminCompanyListItem } from '../types/admin'
import { trackingDueDate } from '../utils/companyTracking'
import { AdvisorClientTokenField } from './AdvisorClientEditor'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import SuccessMessage from './SuccessMessage'

export default function AdminClientCredentials({ company, onUpdated }: {
  company: AdminCompanyListItem
  onUpdated: (changes: Partial<Pick<AdminCompanyListItem, 'idSoftware' | 'nextPymeToken' | 'integrations' | 'subscriptionDueDate'>>) => void
}) {
  const [software, setSoftware] = useState(company.idSoftware ?? '')
  const [token, setToken] = useState('')
  const [tokenRevision, setTokenRevision] = useState(0)
  const [busy, setBusy] = useState<'software' | 'token' | 'certificate' | null>(null)
  const busyRef = useRef(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const certificateDueDate = trackingDueDate(company)
  const canRefreshCertificate = !company.isDemo && company.integrations?.some(item => item.active !== false && (item.provider === 'JARVIS' || item.provider === 'SIIGO'))

  async function refreshCertificate() {
    if (busyRef.current || !canRefreshCertificate) return
    busyRef.current = true; setBusy('certificate'); setError(''); setSuccess('')
    try {
      const { company: saved } = await refreshAdminCompanyCertificate(company.id)
      onUpdated({ integrations: saved.integrations, subscriptionDueDate: saved.subscriptionDueDate })
      setSuccess('Fecha de vencimiento actualizada y guardada.')
    } catch (failure) {
      setError(getApiErrorMessage(failure, 'No se pudo actualizar el vencimiento. Verifica el token de integración y que el backend tenga habilitada esta función.'))
    } finally { busyRef.current = false; setBusy(null) }
  }

  async function save(event: FormEvent, field: 'software' | 'token') {
    event.preventDefault()
    if (busyRef.current || (field === 'token' && !token.trim())) return
    busyRef.current = true; setBusy(field); setError(''); setSuccess('')
    try {
      if (field === 'token') {
        const { company: saved } = await updateCompanyNextPymeToken(company.id, { nextPymeToken: token.trim() })
        onUpdated({ nextPymeToken: saved.nextPymeToken, integrations: saved.integrations, subscriptionDueDate: saved.subscriptionDueDate })
        setToken(''); setTokenRevision(value => value + 1)
        setSuccess('Token de NextPyme actualizado.')
      } else {
        const { company: saved } = await updateCompanyIdSoftware(company.id, { idSoftware: software.trim() || null })
        onUpdated({ idSoftware: saved.idSoftware, integrations: saved.integrations, subscriptionDueDate: saved.subscriptionDueDate })
        setSoftware(saved.idSoftware ?? '')
        setSuccess('ID de software actualizado.')
      }
    } catch (failure) {
      setError(getApiErrorMessage(failure, 'No se pudo guardar la configuración.'))
    } finally { busyRef.current = false; setBusy(null) }
  }

  return <section className="admin-card" aria-labelledby="admin-client-credentials-title">
    <h2 id="admin-client-credentials-title">Configuración de NextPyme</h2>
    <p>Edita el token de NextPyme y el ID de software de {company.name}.</p>
    <p aria-live="polite">Vencimiento del certificado digital: {certificateDueDate ? new Date(`${certificateDueDate}T12:00:00-05:00`).toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric' }) : 'Sin consultar.'}</p>
    <div className="client-detail__actions"><Button variant="outline" disabled={Boolean(busy) || !canRefreshCertificate} aria-busy={busy === 'certificate'} onClick={() => void refreshCertificate()}>{busy === 'certificate' ? 'Consultando y guardando…' : 'Actualizar fecha de vencimiento'}</Button></div>
    <p>{company.isDemo ? 'Las empresas demo no consultan certificados reales.' : !canRefreshCertificate ? 'La actualización requiere una integración activa Jarvis o Siigo.' : <>Consulta el certificado del NIT {company.nit} con el token de NextPyme de JARVIS COLOMBIA. Guarda la vigencia sin reasignar el plan.</>}</p>
    <div className="admin-form__grid">
      <form className="admin-form" onSubmit={event => void save(event, 'token')}>
        <AdvisorClientTokenField key={tokenRevision} hasToken={Boolean(company.nextPymeToken)} hint={company.nextPymeToken ? `**${company.nextPymeToken.slice(-4)}` : null} value={token} onChange={setToken} disabled={Boolean(busy)} loading={false} />
        <p>Al guardar el token, también se consulta y guarda el vencimiento usando el token de Jarvis, sin exigir el ID de software.</p>
        <div className="client-detail__actions"><Button type="submit" disabled={Boolean(busy) || !token.trim()}>{busy === 'token' ? 'Guardando…' : 'Guardar token'}</Button></div>
      </form>
      <form className="admin-form" onSubmit={event => void save(event, 'software')}>
        <label className="admin-form__field" htmlFor="admin-client-software">ID de software
          <input id="admin-client-software" value={software} onChange={event => setSoftware(event.target.value)} maxLength={255} disabled={Boolean(busy)} />
        </label>
        <div className="client-detail__actions"><Button type="submit" disabled={Boolean(busy) || software.trim() === (company.idSoftware ?? '')}>{busy === 'software' ? 'Guardando…' : 'Guardar ID de software'}</Button></div>
      </form>
    </div>
    {error && <ErrorMessage inline message={error} />}
    {success && <SuccessMessage message={success} />}
  </section>
}
