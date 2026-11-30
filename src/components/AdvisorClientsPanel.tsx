import { useEffect, useState } from 'react'
import type { AdvisorCatalog, AdvisorClient, AdvisorSale } from '../types/advisor'
import type { AdminCompanyListItem } from '../types/admin'
import { fetchAdvisorCatalog, reportAdvisorRenewal } from '../services/advisorService'
import { getApiErrorMessage } from '../services/apiClient'
import { trackingDueDate } from '../utils/companyTracking'
import { isJarvisPortfolioPlan } from '../utils/adminPlan'
import AdminTracking from './AdminTracking'
import Modal from './Modal'
import Button from './Button'
import Banner from './Banner'
import ErrorMessage from './ErrorMessage'
import LoadingIndicator from './LoadingIndicator'
import CompanyPlanCards from './CompanyPlanCards'
import AdvisorCommissionPreview from './AdvisorCommissionPreview'
import './CreateCompanyForm.css'
import './CommissionReport.css'

export default function AdvisorClientsPanel({ clients, onCreate = () => {}, onRefresh = () => {}, advisorId, pendingRenewals = [], pendingSales = [] }: {
  clients: AdvisorClient[]; onCreate?: () => void; onRefresh?: () => void; advisorId?: string; pendingRenewals?: string[]; pendingSales?: AdvisorSale[]
}) {
  const [editing, setEditing] = useState<AdminCompanyListItem | null>(null)
  const [reportedPaid, setReportedPaid] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [catalog, setCatalog] = useState<AdvisorCatalog | null>(null)
  const [catalogLoading, setCatalogLoading] = useState(false)
  const [catalogError, setCatalogError] = useState('')
  const [revision, setRevision] = useState(0)
  const [selection, setSelection] = useState<Record<string, string>>({})
  const [module, setModule] = useState('')
  const companies = clients.flatMap(client => client.tracking ? [client.tracking] : [])
  const pending = Boolean(editing && pendingRenewals.includes(editing.id))
  const integrations = editing?.integrations.filter(item => item.active && item.plan && ['JARVIS', 'SIIGO'].includes(item.provider)) ?? []
  const selectedPlans = integrations.flatMap(item => {
    const plan = catalog?.plans.find(plan => plan.id === selection[item.provider])
    return plan ? [plan] : []
  })
  useEffect(() => {
    if (!editing || pending) return
    let active = true
    setCatalogLoading(true); setCatalogError(''); setCatalog(null)
    void fetchAdvisorCatalog(advisorId).then(value => { if (active) setCatalog(value) })
      .catch(failure => { if (active) setCatalogError(getApiErrorMessage(failure, 'No se pudieron cargar los planes.')) })
      .finally(() => { if (active) setCatalogLoading(false) })
    return () => { active = false }
  }, [editing?.id, pending, advisorId, revision])
  const submit = async () => {
    if (!editing || !reportedPaid || busy || pending || !integrations.length || selectedPlans.length !== integrations.length) return
    setBusy(true); setError('')
    try {
      const response = await reportAdvisorRenewal(editing, advisorId, selectedPlans.map(plan => plan.id))
      setNotice(response.message); setEditing(null); onRefresh()
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo reportar la renovación.')) }
    finally { setBusy(false) }
  }
  return <>
    {notice && <Banner variant="success" message={notice} />}
    <AdminTracking companies={companies} loading={false} advisor onUpdated={() => onRefresh()} onCreate={onCreate}
      onEdit={company => {
        setEditing(company); setReportedPaid(false); setError(''); setModule('')
        setSelection(Object.fromEntries(company.integrations.filter(item => item.active && item.plan).map(item => [item.provider, item.plan!.id])))
      }} />
    {editing && <Modal isOpen size="lg" onClose={() => setEditing(null)} busy={busy} labelledBy="advisor-renewal-title">
      <h2 id="advisor-renewal-title">Reportar renovación</h2><p>{editing.name}</p>
      <p>Vencimiento actual: {trackingDueDate(editing) ?? 'Sin configurar'}</p>
      {error && <ErrorMessage inline message={error} />}
      {pending ? <>
        <Banner variant="info" message="Esta renovación ya está reportada y espera autorización de administración." />
        {pendingSales.filter(sale => sale.companyId === editing.id && sale.commissionStage === 'RENEWAL').map(sale => <p key={sale.id}>{sale.provider} · {sale.productName}</p>)}
      </> : <>
        {catalogLoading && <LoadingIndicator message="Cargando planes de renovación…" />}
        {catalogError && <><ErrorMessage inline message={catalogError} /><Button variant="outline" onClick={() => setRevision(value => value + 1)}>Reintentar planes</Button></>}
        {catalog && <div className="admin-form">
          {integrations.some(item => item.provider === 'JARVIS') && <label className="admin-form__field">Módulos de la renovación
            <select value={module} disabled={busy} onChange={event => { setModule(event.target.value); setSelection(value => ({ ...value, JARVIS: '' })) }}>
              <option value="">Todos los módulos</option><option value="BILLING">Facturación</option><option value="PAYROLL">Nómina</option><option value="BOTH">Facturación y nómina</option>
            </select>
          </label>}
          {integrations.map(item => <CompanyPlanCards compact key={item.provider} title={item.provider === 'JARVIS' ? 'Plan Jarvis de la renovación' : 'Plan Siigo de la renovación'} name={'renewal-plan-' + item.provider}
            plans={catalog.plans.filter(plan => plan.provider === item.provider && (item.provider !== 'JARVIS' || (isJarvisPortfolioPlan(plan) && (!module ||
              (module === 'BOTH' ? plan.commercialTerms!.modules.includes('BILLING') && plan.commercialTerms!.modules.includes('PAYROLL') :
                plan.commercialTerms!.modules.length === 1 && plan.commercialTerms!.modules.includes(module as 'BILLING' | 'PAYROLL'))))))}
            value={selection[item.provider] ?? ''} disabled={busy} onChange={plan => setSelection(value => ({ ...value, [item.provider]: plan.id }))} />)}
          <AdvisorCommissionPreview plans={selectedPlans} topUps={[]} rates={catalog.renewalCommissionRates ?? { BASIC: 5, PLUS: 7.5, PRO: 10 }} />
        </div>}
        <label className="admin-form__field">¿El cliente pagó la renovación?
          <select value={reportedPaid ? 'paid' : 'unpaid'} disabled={busy} onChange={event => setReportedPaid(event.target.value === 'paid')}>
            <option value="unpaid">No, aún no ha pagado</option><option value="paid">Sí, reportar el pago de la renovación</option>
          </select>
        </label>
        <p>El plan y la comisión de renovación se activan cuando administración confirma «Ya pagó».</p>
      </>}
      <div className="modal-dialog__actions"><Button variant="outline" disabled={busy} onClick={() => setEditing(null)}>Cerrar</Button>
        {!pending && <Button disabled={busy || !reportedPaid || catalogLoading || !integrations.length || selectedPlans.length !== integrations.length} onClick={() => void submit()}>{busy ? 'Reportando…' : 'Reportar renovación'}</Button>}
      </div>
    </Modal>}
  </>
}
