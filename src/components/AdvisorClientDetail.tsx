import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { fetchAdvisorClientDetails, sendAdvisorCompanyWelcome, type AdvisorClientDetails } from '../services/advisorService'
import { getApiErrorMessage } from '../services/apiClient'
import { ClientSummary, PaymentHistory, RechargeHistory } from '../pages/AdminClientDetailPage'
import { ClientPaymentSummary } from './ClientPaymentCard'
import { canRenewAdvisorClient } from '../utils/advisorClientRenewal'
import AdvisorClientActions from './AdvisorClientActions'
import AdvisorClientEditor from './AdvisorClientEditor'
import PageHeader from './PageHeader'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import SuccessMessage from './SuccessMessage'
import LoadingIndicator from './LoadingIndicator'
import AdminCompanyWelcome from './AdminCompanyWelcome'

export default function AdvisorClientDetail({ companyId, advisorId }: { companyId: string; advisorId?: string }) {
  const [params] = useSearchParams()
  const editorRef = useRef<HTMLDivElement>(null)
  const [details, setDetails] = useState<AdvisorClientDetails | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'topUps' | 'payments' | null>(null)
  const [action, setAction] = useState<'edit' | 'renew' | null>(() => params.get('edit') === 'credentials' ? 'edit' : null)
  const editorReady = action === 'edit' && Boolean(details)
  useEffect(() => {
    if (editorReady) editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [editorReady])
  useEffect(() => {
    let active = true
    void fetchAdvisorClientDetails(companyId, advisorId).then(value => { if (active) { setDetails(value); setError('') } })
      .catch(failure => { if (active) setError(getApiErrorMessage(failure, 'No se pudo cargar el cliente.')) })
      .finally(() => { if (active) setLoading(false) })
    const refresh = () => setRevision(value => value + 1)
    window.addEventListener('focus', refresh)
    return () => { active = false; window.removeEventListener('focus', refresh) }
  }, [companyId, advisorId, revision])
  const company = details?.company
  const pending = details?.payments.pending.some(sale => sale.commissionStage === 'RENEWAL') ?? false
  const backTo = advisorId ? '/admin/asesores/' + encodeURIComponent(advisorId) + '?tab=clients' : '/asesor?tab=clients'
  return <div className="client-detail">
    <nav className="client-detail__breadcrumb" aria-label="Ubicación"><Link to={backTo}>← Volver a clientes</Link></nav>
    {error && <ErrorMessage inline message={error} />}{success && <SuccessMessage message={success} />}
    {!company ? loading ? <LoadingIndicator message="Cargando cliente…" /> : <Button variant="outline" onClick={() => { setLoading(true); setRevision(value => value + 1) }}>Reintentar</Button> : <>
      <PageHeader title={company.name} description={`NIT ${company.nit}${company.responsible?.name ? ' · Contacto: ' + company.responsible.name : ''}`} actions={<>
        <AdminCompanyWelcome company={company} showEmail={false}
          sendWelcome={(companyId, email) => sendAdvisorCompanyWelcome(companyId, email, advisorId)}
          onSent={email => setDetails(current => current ? { ...current, company: { ...current.company, registrationEmail: email } } : current)} />
        <Button variant="outline" disabled={loading} onClick={() => { setLoading(true); setRevision(value => value + 1) }}>Actualizar</Button>
        <Button variant="outline" onClick={() => setAction('edit')}>Editar cliente</Button>
      </>} />
      <ClientSummary company={company} onRenew={canRenewAdvisorClient(company) && !pending ? () => setAction('renew') : undefined}
        paymentCard={<section className="admin-card" aria-label="Pagos del cliente"><ClientPaymentSummary activity={details.activity} pending={details.payments.pending} paid={details.payments.paid} readOnly /></section>} />
      {action === 'edit' && <div id="editar-cliente" ref={editorRef}><AdvisorClientEditor key={company.id} company={company} advisorId={advisorId}
        onCancel={() => setAction(null)} onSaved={message => { setAction(null); setSuccess(message); setRevision(value => value + 1) }} /></div>}
      <div className="client-detail__tabs" role="tablist" aria-label="Detalle del cliente">{([{ id: 'topUps', label: 'Ver recargas' }, { id: 'payments', label: 'Pagos registrados' }] as const).map(item => <button key={item.id} id={'advisor-client-tab-' + item.id} aria-controls={'advisor-client-panel-' + item.id} role="tab" aria-selected={tab === item.id} onClick={() => setTab(value => value === item.id ? null : item.id)}>{item.label}</button>)}</div>
      {tab && <div id={'advisor-client-panel-' + tab} role="tabpanel" aria-labelledby={'advisor-client-tab-' + tab}>
        {tab === 'topUps' ? <RechargeHistory company={company} /> : <section className="admin-card"><h2>Pagos registrados</h2><PaymentHistory activity={details.activity} lastPaidAt={company.trackingLastPaidAt} /></section>}
      </div>}
      {action === 'renew' && <AdvisorClientActions key={company.id} company={company} advisorId={advisorId} pending={pending}
        onClose={() => setAction(null)} onSaved={message => { setAction(null); setSuccess(message); setRevision(value => value + 1) }} />}
    </>}
  </div>
}
