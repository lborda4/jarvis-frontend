import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import AdminSidebar from '../components/AdminSidebar'
import AdminDocumentPackages from '../components/AdminDocumentPackages'
import AdminClientCredentials from '../components/AdminClientCredentials'
import AdminCompanyDelete from '../components/AdminCompanyDelete'
import AdminCompanyWelcome from '../components/AdminCompanyWelcome'
import CompanySiigoPlanEditor from '../components/CompanySiigoPlanEditor'
import PageHeader from '../components/PageHeader'
import Button from '../components/Button'
import LoadingIndicator from '../components/LoadingIndicator'
import ErrorMessage from '../components/ErrorMessage'
import SuccessMessage from '../components/SuccessMessage'
import CompanyJarvisCommercialEditor from '../components/CompanyJarvisCommercialEditor'
import CompanyMekanoPlanEditor from '../components/CompanyMekanoPlanEditor'
import { adminCompanyMekanoStatus, type MekanoStatus } from '../services/mekanoService'
import { isMekanoPlanEnabled } from '../utils/mekanoAccess'
import { TrackingEditor } from '../components/AdminTracking'
import ClientPaymentCard from '../components/ClientPaymentCard'
import AdminServiceInvoiceButton from '../components/AdminServiceInvoiceButton'
import { useAuth } from '../context/AuthContext'
import { addAdminCompanyComment, fetchAdminCompanyDetails, fetchAdminJarvisTopUps, fetchAdminPlans, updateAdminCompanyProfile } from '../services/adminService'
import { getApiErrorMessage } from '../services/apiClient'
import { fetchAdminAdvisors } from '../services/adminAdvisorsService'
import type { AdminAdvisor } from '../types/admin'
import type { AdminCommercialActivity, AdminCompanyDetails, AdminCompanyListItem, AdminJarvisTopUp, AdminPlan } from '../types/admin'
import { formatCop } from '../utils/adminPlan'
import { colombiaToday, trackingDocumentBalance, trackingDueDate } from '../utils/companyTracking'
import { shouldShowTablePagination } from '../utils/tablePagination'
import { pendingInitialTopUps } from '../utils/pendingInitialTopUps'
import { CLIENT_STATUS_LABELS } from '../utils/clientLifecycle'
import './AdminPage.css'
import './AdminClientDetailPage.css'

const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: 'short', year: 'numeric' }) : 'Sin registrar'
const yearOf = (value: string) => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', year: 'numeric' }).format(new Date(value)))
const operationLabels = { APPLIED: 'Aplicada', PROCESSING: 'Procesando', UNCERTAIN: 'Por confirmar', FAILED: 'No aplicada', ORDERED: 'Incluida en el pedido inicial' }

export function ClientSummary({ company, paymentCard, onRecharge, onPlan, onRenew, mekanoPlan }: { company: AdminCompanyListItem; paymentCard?: ReactNode; onRecharge?: () => void; onPlan?: () => void; onRenew?: () => void; mekanoPlan?: MekanoStatus | null }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60000); return () => window.clearInterval(timer) }, [])
  const jarvis = company.integrations.find(item => item.provider === 'JARVIS')
  const terms = jarvis?.jarvisCertificateTerm
  const dueDate = trackingDueDate(company)
  const expired = terms ? now >= Date.parse(terms.endsAt) : Boolean(dueDate && dueDate <= colombiaToday(new Date(now)))
  const active = company.integrations.some(item => item.active && item.subscriptionStatus === 'ACTIVE') || isMekanoPlanEnabled(mekanoPlan ?? null, now)
  return <div className="client-detail__overview">
    <section className="admin-card client-detail__general"><h2>Información general del cliente</h2>
      <dl className="client-detail__facts">{[['NIT', company.nit], ['Tipo de persona', company.personType === 'LEGAL_ENTITY' ? 'Jurídica' : company.personType === 'NATURAL_PERSON' ? 'Natural' : null], ['Ciudad', company.cityName], ['Correo de bienvenida', company.registrationEmail ?? company.email], ['Descripción de la empresa', company.description]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Sin registrar'}</dd></div>)}</dl>
      <div className="client-detail__group"><h3>Comercial asignado</h3><strong>{company.commercial || 'Sin asignar'}</strong><small>Creada el {dateLabel(company.createdAt)}</small></div>
      <div className="client-detail__group"><h3>Información de contacto</h3><dl className="client-detail__facts"><div><dt>Nombre</dt><dd>{company.responsible?.name || 'Sin registrar'}</dd></div><div><dt>Teléfono</dt><dd>{company.responsible?.phone || 'Sin registrar'}</dd></div></dl></div>
    </section>
    <section className="admin-card client-detail__plans"><div className="client-detail__section-heading"><h2>Planes y suscripción</h2><span className={`client-detail__status${company.clientStatus && company.clientStatus !== 'ACTIVE' ? ' client-detail__status--pending' : expired ? ' client-detail__status--expired' : !active ? ' client-detail__status--inactive' : ''}`}>{expired && company.clientStatus === 'ACTIVE' ? 'Vencido' : company.clientStatus ? CLIENT_STATUS_LABELS[company.clientStatus] : expired ? 'Vencido' : active ? 'Activo' : 'Inactivo'}</span></div>
      {company.integrations.filter(item => item.plan).map(item => <article className="client-detail__plan" key={item.id}>
        <h3>{item.plan!.name}</h3><strong>{item.plan!.commercialTerms ? `${formatCop(item.plan!.commercialTerms.priceCop)} / ${item.provider === 'JARVIS' || item.plan!.commercialTerms.billingMonths === 12 ? 'año' : item.plan!.commercialTerms.billingMonths === 1 ? 'mes' : `${item.plan!.commercialTerms.billingMonths} meses`}` : item.plan!.salePriceCop != null ? `${formatCop(item.plan!.salePriceCop)}${item.provider === 'SIIGO' ? ' / mes' : ''}` : 'Valor sin registrar'}</strong>
        {item.provider === 'JARVIS' && !terms ? <p>Certificado sin consultar</p> : <dl className="client-detail__facts"><div><dt>Inicio</dt><dd>{dateLabel(item.provider === 'JARVIS' ? terms?.startsAt : company.trackingPeriodStart ? company.trackingPeriodStart + 'T12:00:00-05:00' : company.createdAt)}</dd></div><div><dt>Vence</dt><dd>{dateLabel(item.provider === 'JARVIS' ? terms?.endsAt : company.subscriptionDueDate ? company.subscriptionDueDate + 'T00:00:00-05:00' : null)}</dd></div></dl>}
      </article>)}
      {mekanoPlan?.canRead && <article className="client-detail__plan"><h3>{mekanoPlan.product.name}</h3><strong>{formatCop(mekanoPlan.product.priceCop)} / año</strong><p>Plan independiente · {isMekanoPlanEnabled(mekanoPlan, now) ? 'Activo' : 'Inactivo o vencido'}</p><p>Vence: {dateLabel(mekanoPlan.expiresAt)}</p></article>}
      {!company.integrations.some(item => item.plan) && !mekanoPlan?.canRead && <p>Sin plan asignado.</p>}
      <div className="client-detail__group"><h3>Integraciones habilitadas</h3><div className="client-detail__integrations">{company.integrations.map(item => <span key={item.id}>{item.provider} · {item.active ? 'Habilitada' : 'Inactiva'}</span>)}</div></div>
      <div className="client-detail__actions">{onPlan && <Button variant="outline" onClick={onPlan}>Asignar plan</Button>}{onRenew && <Button variant="outline" onClick={onRenew}>Renovar plan</Button>}</div>
    </section>
    <div className="client-detail__aside"><section className="admin-card"><div className="client-detail__section-heading"><h2>Recargas y documentos</h2>{jarvis?.plan && onRecharge && <Button variant="ghost" onClick={onRecharge}>Agregar recarga</Button>}</div>
      {company.integrations.filter(item => item.provider !== 'BOLD').map(item => { const quota = item.documentQuota; return <div className="client-detail__quota" key={item.id}><span>{item.provider} · Documentos disponibles</span><strong>{trackingDocumentBalance(item)}</strong>{quota && quota.documentLimit !== null && quota.documentLimit > 0 && <progress aria-label={`Documentos disponibles en ${item.provider}`} value={quota.remaining ?? 0} max={quota.documentLimit} />}<small>Consumidos: {quota?.documentsUsed ?? 'Sin consultar'}</small></div> })}
      {pendingInitialTopUps(company).map(operation => <div className="client-detail__group" key={operation.id}><h3>Recargas del pedido inicial</h3>{operation.topUps.map((item, index) => <p key={`${item.code}-${index}`}>{item.name} · {item.units} documentos · {formatCop(item.priceCop)}</p>)}<small>Incluidas en el pedido registrado por el comercial.</small></div>)}
    </section>{paymentCard}</div>
  </div>
}

export function RechargeHistory({ company, onRecharge }: { company: AdminCompanyListItem; onRecharge?: () => void }) {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [page, setPage] = useState(1)
  const jarvis = company.integrations.find(item => item.provider === 'JARVIS')
  const rows = [...company.integrations.flatMap(integration => (integration.topUpOperations ?? []).filter(operation => operation.topUps.length > 0).map(operation => ({ ...operation, provider: integration.provider }))), ...pendingInitialTopUps(company)].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const baseDate = jarvis?.jarvisDocumentCycle?.startedAt ?? jarvis?.subscriptionStartedAt ?? company.createdAt
  const years = [...new Set([yearOf(baseDate), ...rows.map(item => yearOf(item.createdAt))])].sort((a, b) => b - a)
  const year = years.includes(selectedYear) ? selectedYear : years[0]
  const filtered = rows.filter(item => yearOf(item.createdAt) === year)
  const showBase = Boolean(jarvis?.plan && yearOf(baseDate) === year)
  const total = filtered.length + Number(showBase)
  const pages = Math.max(1, Math.ceil(total / 10))
  const currentPage = Math.min(page, pages)
  const allRows = [
    ...(showBase ? [{ id: 'base', createdAt: baseDate, label: `Plan: ${jarvis!.plan!.name}`, documents: jarvis!.plan!.documentLimit, value: jarvis!.plan!.commercialTerms?.priceCop ?? null, status: 'Plan asignado', payment: 'Ver pagos registrados' }] : []),
    ...filtered.map(item => ({ id: item.id, createdAt: item.createdAt, label: item.topUps.map(topUp => topUp.name).join(' · '), documents: item.topUps.filter(topUp => topUp.kind === 'DOCUMENTS').reduce((sum, topUp) => sum + topUp.units, 0), value: item.topUps.reduce((sum, topUp) => sum + topUp.priceCop, 0), status: operationLabels[item.status], payment: item.status === 'ORDERED' ? 'Consultar pagos registrados' : 'No registrado' })),
  ]
  return <section className="admin-card client-detail__card">
    <div className="client-detail__section-heading"><h2>Recargas del cliente</h2><div><label className="client-detail__year">Año <select value={year} onChange={event => { setSelectedYear(Number(event.target.value)); setPage(1) }}>{years.map(value => <option key={value}>{value}</option>)}</select></label>{onRecharge && <Button disabled={!jarvis?.plan} onClick={onRecharge}>+ Agregar recarga</Button>}</div></div>
    <div className="client-detail__table"><table><thead><tr><th>Fecha</th><th>Movimiento</th><th>Documentos</th><th>Valor</th><th>Pago</th><th>Activación</th></tr></thead><tbody>
      {allRows.slice((currentPage - 1) * 10, currentPage * 10).map(item => <tr key={item.id}><td>{dateLabel(item.createdAt)}</td><td>{item.label}</td><td>{item.documents === null ? 'Sin límite' : item.documents}</td><td>{item.value === null ? 'Sin registrar' : formatCop(item.value)}</td><td>{item.payment}</td><td>{item.status}</td></tr>)}
      {!allRows.length && <tr><td colSpan={6}>No hay recargas registradas en este año.</td></tr>}
    </tbody></table></div>
    <div className="client-detail__balance">{company.integrations.filter(item => item.documentQuota).map(item => <span key={item.id}><b>{item.provider}</b> · Asignados: {item.documentQuota!.documentLimit ?? 'Sin límite'} · Consumidos: {item.documentQuota!.documentsUsed} · <strong>Disponibles: {trackingDocumentBalance(item)}</strong></span>)}</div>
    {shouldShowTablePagination(total) && <div className="client-detail__pagination"><Button variant="outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Anterior</Button><span>{currentPage} / {pages}</span><Button variant="outline" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Siguiente</Button></div>}
  </section>
}

export function PaymentHistory({ activity, lastPaidAt, companyId }: { activity: AdminCommercialActivity[]; lastPaidAt?: string | null; companyId?: string }) {
  const [page, setPage] = useState(1)
  const rows = activity.filter(item => item.kind === 'PAYMENT').slice().reverse()
  const pages = Math.max(1, Math.ceil(rows.length / 10))
  const currentPage = Math.min(page, pages)
  return <>
    <div className="client-detail__table"><table><thead><tr><th>Fecha</th><th>Plan</th><th>Valor</th><th>Estado</th></tr></thead><tbody>
      {rows.slice((currentPage - 1) * 10, currentPage * 10).map(item => <tr key={item.id}><td>{dateLabel(item.createdAt)}</td><td>{item.planName ?? item.provider ?? 'Renovación'}</td><td>{item.amountCop == null ? 'No informado' : formatCop(item.amountCop)}</td><td>Pago registrado {companyId && <AdminServiceInvoiceButton companyId={companyId} source="activity" paymentId={item.id} />}</td></tr>)}
      {!rows.length && <tr><td colSpan={4}>No hay pagos registrados.{lastPaidAt ? ` Último pago informado: ${dateLabel(lastPaidAt)}.` : ''}</td></tr>}
    </tbody></table></div>
    {shouldShowTablePagination(rows.length) && <div className="client-detail__pagination"><Button variant="outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Anterior</Button><span>{currentPage} / {pages}</span><Button variant="outline" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Siguiente</Button></div>}
  </>
}

export function ProfileEditor({ company, onSaved, onCancel, onWelcomeSent }: { company: AdminCompanyListItem; onSaved: (details: AdminCompanyDetails) => void; onCancel?: () => void; onWelcomeSent?: (email: string) => void }) {
  const [name, setName] = useState(company.name)
  const [contact, setContact] = useState(company.responsible?.name ?? '')
  const [phone, setPhone] = useState(company.responsible?.phone ?? '')
  const [advisorId, setAdvisorId] = useState(company.advisorId ?? '')
  const [welcomeEmail, setWelcomeEmail] = useState(company.registrationEmail || company.responsible?.email || company.email || '')
  const [welcomeBusy, setWelcomeBusy] = useState(false)
  const [advisors, setAdvisors] = useState<AdminAdvisor[]>([])
  const [advisorsLoading, setAdvisorsLoading] = useState(!company.isDemo)
  const [advisorsError, setAdvisorsError] = useState('')
  const [advisorsRevision, setAdvisorsRevision] = useState(0)
  useEffect(() => {
    if (company.isDemo) return
    let active = true
    void fetchAdminAdvisors().then(result => { if (active) setAdvisors(result.items) })
      .catch(failure => { if (active) setAdvisorsError(getApiErrorMessage(failure, 'No se pudieron cargar los comerciales.')) })
      .finally(() => { if (active) setAdvisorsLoading(false) })
    return () => { active = false }
  }, [company.isDemo, advisorsRevision])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (busy || welcomeBusy || advisorsLoading || advisorsError) return
    setBusy(true); setError('')
    try { onSaved(await updateAdminCompanyProfile(company.id, { name, responsible: contact.trim() || phone.trim() ? { name: contact, phone, email: company.responsible?.email ?? '' } : null, ...(!company.isDemo ? { registrationEmail: welcomeEmail.trim(), advisorId: advisorId || null, expectedAdvisorId: company.advisorId ?? null } : {}) })) }
    catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo guardar el cliente.')) }
    finally { setBusy(false) }
  }
  return <section className="admin-card"><h2>Editar cliente</h2><form className="admin-form" onSubmit={event => void submit(event)}><fieldset disabled={busy || welcomeBusy} className="client-detail__profile-fields"><div className="admin-form__grid">
    <label className="admin-form__field">Razón social<input value={name} onChange={event => setName(event.target.value)} required maxLength={200} disabled={busy} /></label>
    <label className="admin-form__field">Contacto<input value={contact} onChange={event => setContact(event.target.value)} maxLength={200} disabled={busy} /></label>
    <label className="admin-form__field">Teléfono<input value={phone} onChange={event => setPhone(event.target.value)} maxLength={50} disabled={busy} /></label>
    {!company.isDemo && <label className="admin-form__field">Comercial vinculado<select value={advisorId} onChange={event => setAdvisorId(event.target.value)} disabled={busy || advisorsLoading || Boolean(advisorsError)}><option value="">Sin comercial asignado</option>{advisorId && !advisors.some(item => item.id === advisorId) && <option value={advisorId}>{company.commercial || 'Comercial actual'}</option>}{advisors.map(item => <option key={item.id} value={item.id}>{item.name} · {item.email}{!item.active ? ' · Cuenta pendiente o inactiva' : ''}</option>)}</select>{advisorsLoading && <small role="status">Cargando comerciales…</small>}</label>}
    {!company.isDemo && <AdminCompanyWelcome companyId={company.id} email={welcomeEmail} onEmailChange={setWelcomeEmail} onBusyChange={setWelcomeBusy} disabled={busy} onSent={onWelcomeSent} />}
  </div>{advisorsError && <><ErrorMessage inline message={advisorsError} /><Button variant="outline" disabled={busy} onClick={() => { setAdvisorsLoading(true); setAdvisorsError(''); setAdvisorsRevision(value => value + 1) }}>Reintentar comerciales</Button></>}{error && <ErrorMessage inline message={error} />}<div className="client-detail__actions"><Button type="submit" disabled={busy || advisorsLoading || Boolean(advisorsError)}>{busy ? 'Guardando…' : 'Guardar'}</Button>{onCancel && <Button variant="outline" disabled={busy} onClick={onCancel}>Cancelar</Button>}</div></fieldset></form></section>
}

function ClientDetailContent({ companyId }: { companyId?: string }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const profileRef = useRef<HTMLDivElement>(null)
  const { logout, refreshUser, user } = useAuth()
  const [details, setDetails] = useState<AdminCompanyDetails | null>(null)
  const [mekanoPlan, setMekanoPlan] = useState<MekanoStatus | null>(null)
  const [plans, setPlans] = useState<AdminPlan[]>([])
  const [catalog, setCatalog] = useState<AdminJarvisTopUp[]>([])
  const [catalogLoading, setCatalogLoading] = useState(false)
  const [tab, setTab] = useState<'profile' | 'topUps' | 'payments' | 'comments' | 'nextpyme'>('profile')
  const [editor, setEditor] = useState<'plan' | 'topUps' | 'renew' | 'payment' | null>(null)
  const [assignment, setAssignment] = useState<'mekano' | 'primary'>('mekano')
  const [assigning, setAssigning] = useState(false)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const profileReady = tab === 'profile' && Boolean(details) && params.get('edit') === 'profile'
  useEffect(() => {
    if (!profileReady) return
    profileRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    profileRef.current?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true })
  }, [profileReady])
  useEffect(() => {
    if (!companyId) return
    let cancelled = false
    void adminCompanyMekanoStatus(companyId).then(value => { if (!cancelled) setMekanoPlan(value) }).catch(() => {})
    fetchAdminCompanyDetails(companyId).then(data => {
      if (!cancelled) setDetails(data)
    }).catch(failure => { if (!cancelled) setError(getApiErrorMessage(failure, 'No se pudo cargar el cliente.')) })
    const refresh = () => {
      void fetchAdminCompanyDetails(companyId).then(data => { if (!cancelled) setDetails(data) })
        .catch(failure => { if (!cancelled) setError(getApiErrorMessage(failure, 'No se pudo actualizar el cliente.')) })
    }
    window.addEventListener('focus', refresh)
    return () => { cancelled = true; window.removeEventListener('focus', refresh) }
  }, [companyId])
  useEffect(() => {
    if (editor !== 'topUps' && !(editor === 'plan' && assignment === 'primary')) return
    let cancelled = false
    void Promise.all([fetchAdminPlans(), fetchAdminJarvisTopUps()]).then(([availablePlans, topUps]) => {
      if (!cancelled) { setPlans(availablePlans.items); setCatalog(topUps.items) }
    }).catch(failure => { if (!cancelled) { setError(getApiErrorMessage(failure, 'No se pudo cargar el catálogo.')); setEditor(null) } })
      .finally(() => { if (!cancelled) setCatalogLoading(false) })
    return () => { cancelled = true }
  }, [editor, assignment, companyId])
  const openCatalogEditor = (value: 'plan' | 'topUps') => {
    if (editor === value || assigning) return
    setAssignment('mekano'); setCatalogLoading(value === 'topUps'); setEditor(value)
  }
  const saved = (company: AdminCompanyListItem, message = 'Cambios guardados.') => {
    setDetails(current => current ? { ...current, company } : current); setEditor(null); setSuccess(message)
    void fetchAdminCompanyDetails(company.id).then(setDetails).catch(failure => setError(getApiErrorMessage(failure, 'Actualiza la página para consultar el detalle guardado.')))
    void adminCompanyMekanoStatus(company.id).then(setMekanoPlan).catch(() => {})
  }
  const saveComment = async (event: FormEvent) => {
    event.preventDefault(); if (!details || busy) return
    setBusy(true); setError('')
    try { setDetails(await addAdminCompanyComment(details.company.id, comment)); setComment(''); setSuccess('Comentario guardado.') }
    catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo guardar el comentario.')) }
    finally { setBusy(false) }
  }
  const company = details?.company
  const jarvis = company?.integrations.find(item => item.provider === 'JARVIS')
  return <div className="admin-shell"><AdminSidebar active="tracking" onChange={section => navigate(`/admin?tab=${section}`)} onLogout={() => { logout(); navigate('/login') }} /><main className="admin-page client-detail">
    <nav className="client-detail__breadcrumb" aria-label="Ubicación"><Link to="/admin?tab=tracking">← Volver a clientes</Link></nav>
    {error && <ErrorMessage message={error} />}{success && <SuccessMessage message={success} />}
    {!company ? !error && <LoadingIndicator message="Cargando cliente…" /> : <>
      <PageHeader title={company.name} description={`NIT ${company.nit}${company.responsible?.name ? ` · Contacto: ${company.responsible.name}` : ''}`} actions={<><Button onClick={() => { setTab('payments'); setEditor(null) }}>Registrar pago / recarga</Button></>} />
      <ClientSummary company={company} mekanoPlan={mekanoPlan} onRecharge={() => openCatalogEditor('topUps')} onPlan={() => openCatalogEditor('plan')} onRenew={() => setEditor('renew')}
        paymentCard={<ClientPaymentCard company={company} activity={details.activity} onPaid={message => saved(company, message)} onRegisterPayment={() => setEditor('payment')} />} />
      {(editor === 'renew' || editor === 'payment') && <TrackingEditor key={editor} inline={editor === 'renew'} initialPaymentReceived={editor === 'payment'} company={company} onClose={() => setEditor(null)} onSaved={saved} />}
      {(editor === 'plan' || editor === 'topUps') && <section className="admin-card"><div className="client-detail__section-heading"><h2>{editor === 'plan' ? 'Asignar plan' : 'Agregar recarga'}</h2><Button variant="outline" disabled={assigning} onClick={() => setEditor(null)}>Cerrar</Button></div>
        {editor === 'plan' && <><label className="admin-form__field">Plan a asignar<select value={assignment} disabled={assigning} onChange={event => { setCatalogLoading(event.target.value === 'primary'); setAssignment(event.target.value as 'mekano' | 'primary') }}><option value="mekano">Plantilla Mekano · Plan adicional</option>{jarvis && <option value="primary">Cambiar plan principal Jarvis</option>}</select></label>
          {assignment === 'mekano' && <CompanyMekanoPlanEditor key={company.id} companyId={company.id} onBusyChange={setAssigning} onSaved={message => saved(company, message)} />}</>}
        {(editor === 'topUps' || assignment === 'primary') && jarvis && (catalogLoading ? <LoadingIndicator message="Cargando planes y recargas…" /> : <CompanyJarvisCommercialEditor key={`${editor}:${jarvis.jarvisDocumentCycle?.id ?? jarvis.id}`} initialMode={editor} company={company} integration={jarvis} plans={plans.filter(item => item.provider === 'JARVIS')} catalog={catalog} onSaved={saved} />)}
      </section>}
      <div className="client-detail__tabs" role="tablist" aria-label="Detalle del cliente">{([{ id: 'profile', label: 'Editar cliente' }, { id: 'topUps', label: 'Ver recargas' }, { id: 'payments', label: 'Pagos y recargas' }, { id: 'comments', label: 'Comentarios' }, { id: 'nextpyme', label: 'NextPyme' }] as const).map(item => <button id={`client-tab-${item.id}`} aria-controls={`client-panel-${item.id}`} role="tab" aria-selected={tab === item.id} key={item.id} onClick={() => setTab(item.id)}>{item.label}</button>)}</div>
      <div id={`client-panel-${tab}`} className={tab === 'nextpyme' ? 'client-detail__nextpyme' : undefined} role="tabpanel" aria-labelledby={`client-tab-${tab}`}>
        {tab === 'profile' && <div id="editar-cliente" ref={profileRef}><ProfileEditor key={company.id} company={company} onWelcomeSent={email => setDetails(current => current ? { ...current, company: { ...current.company, registrationEmail: email } } : current)} onSaved={data => { setDetails(data); setSuccess('Cliente actualizado.') }} /></div>}
        {tab === 'topUps' && <RechargeHistory company={company} onRecharge={() => openCatalogEditor('topUps')} />}
        {tab === 'payments' && <><div className="client-detail__actions">{jarvis?.plan && <Button onClick={() => openCatalogEditor('topUps')}>Agregar recarga</Button>}</div><section className="admin-card"><div className="client-detail__section-heading"><h2>Pagos registrados</h2><Button onClick={() => setEditor('renew')}>Renovar plan</Button></div><PaymentHistory activity={details.activity} companyId={company.id} lastPaidAt={company.trackingLastPaidAt} /></section></>}
        {tab === 'comments' && <section className="admin-card"><h2>Comentarios</h2><form className="admin-form" onSubmit={event => void saveComment(event)}><label className="admin-form__field">Nuevo comentario<textarea value={comment} onChange={event => setComment(event.target.value)} required maxLength={2000} rows={3} disabled={busy} /></label><Button type="submit" disabled={busy || !comment.trim()}>{busy ? 'Guardando…' : 'Guardar comentario'}</Button></form><div className="client-detail__comments">{details.activity.filter(item => item.kind === 'COMMENT').slice().reverse().map(item => <article key={item.id}><small>{dateLabel(item.createdAt)}</small><p>{item.text}</p></article>)}{!details.activity.some(item => item.kind === 'COMMENT') && <p>Sin comentarios.</p>}</div></section>}
        {tab === 'nextpyme' && <><AdminClientCredentials key={`credentials:${company.id}`} company={company} onUpdated={changes => setDetails(current => current ? { ...current, company: { ...current.company, ...changes } } : current)} /><AdminDocumentPackages key={company.id} company={company} /></>}
      </div>
      <CompanySiigoPlanEditor key={`siigo-${company.id}`} company={company} onSaved={() => { void fetchAdminCompanyDetails(company.id).then(setDetails).catch(failure => setError(getApiErrorMessage(failure, 'Actualiza la página para consultar los cambios.'))) }} />
      {tab === 'profile' && <AdminCompanyDelete company={company} onDeleted={() => {
        if (user?.company?.id === company.id) { logout(); navigate('/login', { replace: true }); return }
        void refreshUser().catch(() => {})
        navigate('/admin?tab=tracking', { replace: true })
      }} />}
    </>}
  </main></div>
}

export default function AdminClientDetailPage() {
  const { companyId } = useParams()
  return <ClientDetailContent key={companyId} companyId={companyId} />
}
