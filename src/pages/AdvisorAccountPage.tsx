import { lazy, Suspense } from 'react'
import AdvisorClientDetail from '../components/AdvisorClientDetail'
import PanelWelcome from '../components/PanelWelcome'
import { advisorNeedsDashboard } from '../utils/panelDataNeeds'
import { invalidateQueryCache } from '../services/queryCache'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { fetchAdminAdvisors } from '../services/adminAdvisorsService'
import type { AdminAdvisor } from '../types/admin'
import { useAuth } from '../context/AuthContext'
import { isAdminRole, isAdvisorRole } from '../constants/userRole'
import { createAdvisorCompany, fetchAdvisorCatalog, fetchAdvisorDashboard, lookupAdvisorCompanyName } from '../services/advisorService'
import { getApiErrorMessage } from '../services/apiClient'
import type { AdvisorCatalog, AdvisorDashboard } from '../types/advisor'
import AdvisorClients from '../components/AdvisorClientsPanel'
import LoadingIndicator from '../components/LoadingIndicator'
import ErrorMessage from '../components/ErrorMessage'
import Banner from '../components/Banner'
import Button from '../components/Button'
import PageHeader from '../components/PageHeader'
import CompanySelector from '../components/CompanySelector'
import SidebarBrand from '../components/SidebarBrand'
import CreateCompanyForm from '../components/CreateCompanyForm'
import AdvisorCommissionPreview from '../components/AdvisorCommissionPreview'
import CommissionReport from '../components/CommissionReport'
import { BusinessMetrics } from '../components/BusinessDashboard'
import { formatCop } from '../utils/adminPlan'
import { colombiaToday } from '../utils/companyTracking'
import { HomeIcon, AdminIcon, PackageIcon } from '../components/icons/SidebarIcons'
import './AdminPage.css'
import './AdvisorAccountPage.css'
import '../components/AdminSidebar.css'

export { default as AdvisorClients } from '../components/AdvisorClientsPanel'

export function AdvisorOverview({ data, onClients, onCreate, onCommissions }: { data: AdvisorDashboard; onClients: () => void; onCreate: () => void; onCommissions: () => void }) {
  const report = data.commissions
  const month = new Date(`${report.month}-01T12:00:00-05:00`).toLocaleDateString('es-CO', { month: 'long', year: 'numeric', timeZone: 'America/Bogota' })
  return <>
    <BusinessMetrics items={[
      { label: 'Mis clientes', value: data.clients.length, detail: 'Empresas de tu cartera', onClick: onClients },
      { label: 'Comisión pendiente de pago del cliente', value: formatCop(report.pending.reduce((sum, sale) => sum + sale.commissionCop, 0)), detail: 'Se habilita al confirmar el pago del cliente', tone: 'warning', onClick: onCommissions },
      { label: 'Comisión disponible por cobrar', value: formatCop(report.pendingCommissionCop ?? 0), detail: 'Saldo acumulado que Jarvis aún no te ha pagado', onClick: onCommissions },
      { label: 'Comisión del mes', value: formatCop(report.totalCommissionCop), detail: month, onClick: onCommissions },
    ]} />
    <section className="business-action-bar"><div><h2>Tu próxima venta empieza aquí</h2><p>Crea una empresa y selecciona su plan.</p></div><Button onClick={onCreate}>+ Crear empresa</Button></section>
    <div className="business-dashboard__columns">
      <section className="admin-card business-list"><div className="business-section-heading"><h2>Pendientes de pago</h2><Button variant="ghost" onClick={onCommissions}>Ver ventas</Button></div>
        {report.pending.slice(0, 5).map(sale => <div className="business-list__row" key={sale.id}><span><strong>{sale.companyName}</strong><small>{sale.productName}</small></span><span><strong>{formatCop(sale.priceCop)}</strong><small className="business-badge business-badge--warning">Pendiente</small></span></div>)}
        {!report.pending.length && <p className="business-empty">No tienes ventas pendientes de pago.</p>}
      </section>
      <section className="admin-card business-list"><div className="business-section-heading"><h2>Clientes recientes</h2><Button variant="ghost" onClick={onClients}>Ver clientes</Button></div>
        {[...data.clients].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map(client => <div className="business-list__row" key={client.id}><span><strong>{client.name}</strong><small>NIT {client.nit}</small></span><span className="business-badge">{client.plans.map(plan => plan.provider).join(' / ') || 'Sin plan'}</span></div>)}
        {!data.clients.length && <p className="business-empty">Crea tu primera empresa para empezar.</p>}
      </section>
    </div>
  </>
}

export function AdminAdvisorAccountPage() {
  const { advisorId } = useParams()
  return advisorId ? <AdvisorAccountPage key={advisorId} advisorId={advisorId} /> : <Navigate to="/admin?tab=advisors" replace />
}

export function AdvisorClientDetailRoute() {
  const { companyId, advisorId } = useParams()
  return companyId ? <AdvisorAccountPage key={(advisorId ?? 'self') + companyId} advisorId={advisorId} clientId={companyId} /> : <Navigate to="/asesor" replace />
}

const CommercialQuotation = lazy(() => import('../components/CommercialQuotation'))

export default function AdvisorAccountPage({ advisorId, clientId }: { advisorId?: string; clientId?: string } = {}) {
  const { user, isLoading, isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const adminView = Boolean(advisorId && isAdminRole(user?.role))
  const canView = adminView || (!advisorId && isAdvisorRole(user?.role))
  const [advisors, setAdvisors] = useState<AdminAdvisor[]>([])
  const [tab, setTab] = useState<'overview' | 'clients' | 'create' | 'commissions' | 'quotations'>(() => {
    const requested = searchParams.get('tab')
    return clientId ? 'clients' : requested === 'quotations' || requested === 'clients' || requested === 'create' || requested === 'commissions' ? requested : 'overview'
  })
  const [menuOpen, setMenuOpen] = useState(false)
  const [overviewRequested, setOverviewRequested] = useState(false)
  const needsDashboard = advisorNeedsDashboard(tab, overviewRequested)
  const [data, setData] = useState<AdvisorDashboard | null>(null), [catalog, setCatalog] = useState<AdvisorCatalog | null>(null)
  const [loading, setLoading] = useState(false), [error, setError] = useState(''), [revision, setRevision] = useState(0)
  const [catalogLoading, setCatalogLoading] = useState(() => searchParams.get('tab') === 'create'), [catalogError, setCatalogError] = useState('')
  const [catalogRevision, setCatalogRevision] = useState(0)
  const [commissionRevision, setCommissionRevision] = useState(0)
  const [notice, setNotice] = useState<{ status: 'SENT' | 'FAILED'; message: string } | null>(null)
  useEffect(() => {
    if (!adminView) return
    let cancelled = false
    void fetchAdminAdvisors().then(result => { if (!cancelled) setAdvisors(result.items) }).catch(failure => { if (!cancelled) setError(getApiErrorMessage(failure, 'No se pudo cargar el selector de comerciales.')) })
    return () => { cancelled = true }
  }, [adminView])
  useEffect(() => {
    if (clientId || !isAuthenticated || !canView || !needsDashboard) return
    const refresh = () => { invalidateQueryCache('advisor:dashboard'); setRevision(value => value + 1) }
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [clientId, isAuthenticated, canView, user?.role, needsDashboard])
  useEffect(() => {
    if (clientId || !isAuthenticated || !canView || !needsDashboard) return
    setLoading(true)
    let cancelled = false
    void fetchAdvisorDashboard(advisorId).then(dashboard => { if (!cancelled) { setData(dashboard); setError('') } }).catch(failure => { if (!cancelled) setError(getApiErrorMessage(failure, 'No se pudo cargar tu panel.')) }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [clientId, isAuthenticated, canView, advisorId, user?.id, user?.role, revision, needsDashboard])
  useEffect(() => {
    if (!isAuthenticated || !canView || tab !== 'create') return
    let cancelled = false
    void fetchAdvisorCatalog(advisorId).then(available => { if (!cancelled) setCatalog(available) })
      .catch(failure => { if (!cancelled) setCatalogError(getApiErrorMessage(failure, 'No se pudo cargar el catálogo para crear empresas.')) })
      .finally(() => { if (!cancelled) setCatalogLoading(false) })
    return () => { cancelled = true }
  }, [isAuthenticated, canView, advisorId, tab, catalogRevision])
  const showSection = (section: 'overview' | 'clients' | 'create' | 'commissions' | 'quotations') => {
    if (clientId) navigate((advisorId ? '/admin/asesores/' + encodeURIComponent(advisorId) : '/asesor') + '?tab=' + section)
    else {
      if (section === 'create' && tab !== 'create') { setCatalogLoading(true); setCatalogError('') }
      setTab(section)
    }
    setMenuOpen(false); setNotice(null)
  }
  if (isLoading) return <LoadingIndicator message="Validando acceso…" />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (!canView) return <Navigate to="/inicio" replace />
  const sections = [{ id: 'quotations', label: 'Cotizador', Icon: PackageIcon }, { id: 'overview', label: 'Resumen', Icon: HomeIcon }, { id: 'clients', label: 'Mis clientes', Icon: AdminIcon }, { id: 'create', label: 'Crear empresa', Icon: PackageIcon }, { id: 'commissions', label: 'Mis comisiones', Icon: AdminIcon }] as const
  return <div className="admin-shell advisor-shell"><aside className="admin-sidebar" aria-label="Panel de asesor"><SidebarBrand>{!adminView ? <CompanySelector location="panel" /> : <span className="app-sidebar__brand-title">Panel de asesor</span>}<button type="button" className="admin-sidebar__toggle" aria-expanded={menuOpen} aria-controls="advisor-menu" onClick={() => setMenuOpen(value => !value)}>{menuOpen ? 'Cerrar menú' : 'Abrir menú'}</button></SidebarBrand>
    <div id="advisor-menu" className={`admin-sidebar__menu${menuOpen ? ' admin-sidebar__menu--open' : ''}`}><span className="admin-sidebar__caption">MI NEGOCIO</span><nav className="admin-sidebar__sections" aria-label="Secciones de asesor">{sections.map(({ id, label, Icon }) => <button type="button" key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => showSection(id)}><Icon /><span>{label}</span></button>)}</nav><div className="admin-sidebar__footer">{adminView ? <Link to="/admin?tab=advisors">← Volver a administración</Link> : <Link to="/asesor/demo">← Ir a la aplicación demo</Link>}<button type="button" onClick={logout}>Cerrar sesión</button></div></div></aside>
    <main className="admin-page advisor-panel">{adminView && <section className="admin-card advisor-admin-switcher" aria-label="Vista de comercial"><label className="admin-form__field">Comercial<select value={advisorId} onChange={event => navigate('/admin/asesores/' + encodeURIComponent(event.target.value))}>{!advisors.some(item => item.id === advisorId) && <option value={advisorId}>{data?.advisor.name ?? 'Cargando comercial…'}</option>}{advisors.map(item => <option key={item.id} value={item.id}>{item.name} · {item.email}</option>)}</select></label><Link className="btn btn--outline btn--md" to="/admin?tab=advisors">Volver a administración</Link></section>}{clientId ? <AdvisorClientDetail key={clientId} companyId={clientId} advisorId={advisorId} /> : <><PageHeader eyebrow="Panel de asesor" title={tab === 'overview' ? `Hola, ${data?.advisor.name ?? (adminView ? advisors.find(item => item.id === advisorId)?.name ?? 'comercial' : user?.name ?? 'asesor')}` : sections.find(item => item.id === tab)?.label} actions={<Button variant="outline" disabled={tab === 'create' ? catalogLoading : (tab === 'overview' || tab === 'clients') && loading} onClick={() => { if (tab === 'create') { setCatalogLoading(true); setCatalogError(''); invalidateQueryCache('advisor:catalog'); setCatalogRevision(value => value + 1) } else if (tab === 'commissions') { invalidateQueryCache('advisor:commissions'); setCommissionRevision(value => value + 1) } else { setOverviewRequested(true); invalidateQueryCache('advisor:dashboard'); setLoading(true); setError(''); setRevision(value => value + 1) } }}>Actualizar</Button>} />
    {error && (tab === 'overview' || tab === 'clients') && <ErrorMessage inline message={error} />}{notice && <Banner variant={notice.status === 'SENT' ? 'success' : 'warning'} message={notice.message} />}
    {loading && (tab === 'overview' || tab === 'clients') ? <LoadingIndicator message="Cargando tu panel…" /> : <div key={tab}>
      {tab === 'overview' && !data && !overviewRequested && <PanelWelcome onSummary={() => setOverviewRequested(true)} onClients={() => showSection('clients')} onCreate={() => showSection('create')} />}
      {tab === 'overview' && data && <AdvisorOverview data={data} onClients={() => setTab('clients')} onCreate={() => showSection('create')} onCommissions={() => setTab('commissions')} />}
      {tab === 'clients' && data && <AdvisorClients clients={data.clients} advisorId={advisorId} pendingSales={data.commissions.pending} pendingRenewals={data.commissions.pending.filter(sale => sale.commissionStage === 'RENEWAL').map(sale => sale.companyId)} onRefresh={() => { invalidateQueryCache('advisor:dashboard'); setRevision(value => value + 1) }} onCreate={() => showSection('create')} />}
      {tab === 'create' && catalogLoading && <LoadingIndicator message="Cargando planes y ciudades…" />}
      {tab === 'create' && catalogError && <><ErrorMessage inline message={catalogError} /><Button variant="outline" onClick={() => { setCatalogLoading(true); setCatalogError(''); setCatalogRevision(value => value + 1) }}>Reintentar catálogo</Button></>}
      {tab === 'create' && !catalogLoading && !catalogError && catalog?.warnings?.map(warning => <Banner key={warning} variant="warning" message={warning} />)}
      {tab === 'create' && !catalogLoading && !catalogError && catalog && <CreateCompanyForm advisor plans={catalog.plans} cities={catalog.cities} topUpCatalog={catalog.topUps} onCancel={() => setTab('clients')} createCompany={input => createAdvisorCompany(input, advisorId)} lookupName={nit => lookupAdvisorCompanyName(nit, advisorId)}
        selectionSummary={(plans, topUps) => <AdvisorCommissionPreview plans={plans} topUps={topUps} rates={catalog.commissionRates} topUpCommissionBasis={catalog.topUpCommissionBasis} />}
        onCreated={response => { setNotice(response.welcome ?? { status: 'SENT', message: `Empresa ${response.company.name} creada.` }); setTab('clients'); setRevision(value => value + 1) }} />}
      {tab === 'quotations' && <Suspense fallback={<LoadingIndicator message="Cargando cotizador..." />}><CommercialQuotation advisorName={adminView ? advisors.find(item => item.id === advisorId)?.name : user?.name} /></Suspense>}
      {tab === 'commissions' && <CommissionReport key={advisorId + '-' + commissionRevision} admin={adminView} advisorId={advisorId} onPaid={() => setRevision(value => value + 1)} />}
    </div>}
    </>}
    <footer className="advisor-panel__footer">{colombiaToday()} · Jarvis Comercial</footer>
  </main></div>
}
