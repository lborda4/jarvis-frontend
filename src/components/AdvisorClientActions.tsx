import { useEffect, useState } from 'react'
import type { AdvisorCatalog } from '../types/advisor'
import type { AdminCompanyListItem } from '../types/admin'
import { fetchAdvisorCatalog, reportAdvisorRenewal } from '../services/advisorService'
import { getApiErrorMessage } from '../services/apiClient'
import { formatAdminPlanPrice, formatCop, isJarvisPortfolioPlan } from '../utils/adminPlan'
import Modal from './Modal'
import Button from './Button'
import Banner from './Banner'
import ErrorMessage from './ErrorMessage'
import LoadingIndicator from './LoadingIndicator'
import AdvisorClientEditor from './AdvisorClientEditor'
import { canRenewAdvisorClient } from '../utils/advisorClientRenewal'
import './CreateCompanyForm.css'
import './CommissionReport.css'

export default function AdvisorClientActions({ company, advisorId, pending, onClose, onSaved, initialRenew = false }: {
  company: AdminCompanyListItem; advisorId?: string; pending: boolean; initialRenew?: boolean;
  onClose: () => void; onSaved: (message: string) => void
}) {
  const editing = company
  const [renewing, setRenewing] = useState(initialRenew)
  const [reportedPaid, setReportedPaid] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [catalog, setCatalog] = useState<AdvisorCatalog | null>(null)
  const [catalogLoading, setCatalogLoading] = useState(initialRenew)
  const [catalogError, setCatalogError] = useState('')
  const [revision, setRevision] = useState(0)
  const [selection, setSelection] = useState<Record<string, string>>(() => Object.fromEntries(company.integrations.filter(item => item.active && item.plan).map(item => [item.provider, item.plan!.id])))
  const integrations = editing?.integrations.filter(item => item.active && item.plan && ['JARVIS', 'SIIGO'].includes(item.provider)) ?? []
  const renewalPlans = catalog?.plans.filter(plan => plan.provider !== 'JARVIS' || isJarvisPortfolioPlan(plan)) ?? []
  const selectedPlans = integrations.flatMap(item => {
    const plan = renewalPlans.find(plan => plan.id === selection[item.provider] && plan.provider === item.provider)
    return plan ? [plan] : []
  })
  useEffect(() => {
    if (!editing || !renewing || pending) return
    let active = true
    void fetchAdvisorCatalog(advisorId).then(value => { if (active) setCatalog(value) })
      .catch(failure => { if (active) setCatalogError(getApiErrorMessage(failure, 'No se pudieron cargar los planes.')) })
      .finally(() => { if (active) setCatalogLoading(false) })
    return () => { active = false }
  }, [editing, renewing, pending, advisorId, revision])
  const submit = async () => {
    if (!editing || !canRenewAdvisorClient(editing) || !reportedPaid || busy || pending || !integrations.length || selectedPlans.length !== integrations.length) return
    setBusy(true); setError('')
    try {
      const response = await reportAdvisorRenewal(editing, advisorId, selectedPlans.map(plan => plan.id))
      onSaved(response.message)
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo reportar la renovación.')) }
    finally { setBusy(false) }
  }
  return <>
    {editing && <AdvisorClientEditor key={editing.id} company={editing} advisorId={advisorId} hidden={renewing} pending={pending}
      onClose={onClose} onSaved={onSaved}
      onRenew={() => { setRenewing(true); setCatalogLoading(true); setCatalogError(''); setCatalog(null) }} />}
    {editing && <Modal isOpen={renewing} onClose={() => setRenewing(false)} busy={busy} labelledBy="advisor-renewal-title">
      <h2 id="advisor-renewal-title">Reportar renovación</h2><p>{editing.name}</p>
      {error && <ErrorMessage inline message={error} />}
      {pending ? <>
        <Banner variant="info" message="Esta renovación ya está reportada y espera autorización de administración." />
      </> : <>
        {catalogLoading && <LoadingIndicator message="Cargando planes de renovación…" />}
        {catalogError && <><ErrorMessage inline message={catalogError} /><Button variant="outline" onClick={() => { setCatalogLoading(true); setCatalogError(''); setRevision(value => value + 1) }}>Reintentar planes</Button></>}
        {catalog && <div className="admin-form">
          {integrations.map(item => <label className="admin-form__field" key={item.provider} htmlFor={'renewal-plan-' + item.provider}>Plan de renovación {item.provider === 'JARVIS' ? 'Jarvis' : 'Siigo'}
            <select id={'renewal-plan-' + item.provider} value={selection[item.provider] ?? ''} disabled={busy} onChange={event => setSelection(value => ({ ...value, [item.provider]: event.target.value }))}>
              <option value="">Selecciona un plan</option>
              {renewalPlans.filter(plan => plan.provider === item.provider).map(plan => <option key={plan.id} value={plan.id}>{plan.name}{plan.commercialTerms ? ' · ' + formatAdminPlanPrice(plan) : plan.salePriceCop != null ? ' · ' + formatCop(plan.salePriceCop) : ''}</option>)}
            </select>
          </label>)}
        </div>}
        <label className="admin-form__field">¿El cliente pagó la renovación?
          <select value={reportedPaid ? 'paid' : 'unpaid'} disabled={busy} onChange={event => setReportedPaid(event.target.value === 'paid')}>
            <option value="unpaid">No, aún no ha pagado</option><option value="paid">Sí, reportar el pago de la renovación</option>
          </select>
        </label>
        <p>El plan y la comisión de renovación se activan cuando administración confirma «Ya pagó».</p>
      </>}
      <div className="modal-dialog__actions"><Button variant="outline" disabled={busy} onClick={() => setRenewing(false)}>Volver</Button>
        {!pending && <Button disabled={busy || !reportedPaid || catalogLoading || !integrations.length || selectedPlans.length !== integrations.length} onClick={() => void submit()}>{busy ? 'Reportando…' : 'Reportar renovación'}</Button>}
      </div>
    </Modal>}
  </>
}
