import { billingOrderLabel } from '../utils/billingOrder'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useIntegrationSetup } from '../context/IntegrationSetupContext'
import { cancelBillingOrder, createBillingOrder, fetchBillingOrders, fetchBillingOverview, fetchBillingPaymentInstructions } from '../services/billingService'
import { getApiErrorMessage } from '../services/apiClient'
import type { BillingPaymentInstructions, BillingItem, BillingOrder, BillingOrders, BillingOverview } from '../types/billing'
import { formatAdminPlanPrice, formatCop } from '../utils/adminPlan'
import { JARVIS_MODULE_LABELS } from '../types/companyModules'
import { shouldShowTablePagination } from '../utils/tablePagination'
import Button from '../components/Button'
import PageHeader from '../components/PageHeader'
import Modal from '../components/Modal'
import BankTransferPaymentModal from '../components/BankTransferPaymentModal'
import Banner from '../components/Banner'
import LoadingIndicator from '../components/LoadingIndicator'
import ErrorMessage from '../components/ErrorMessage'
import CompanyPlanCards from '../components/CompanyPlanCards'
import ConfigurationTabs from '../components/ConfigurationTabs'
import BillingReceiptButton from '../components/BillingReceiptButton'
import '../components/CreateCompanyForm.css'
import './BillingPage.css'

const dateLabel = (value: string | null) => value ? new Date(value).toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric' }) : 'Sin fecha registrada'
export default function BillingPage() {
  const { user } = useAuth()
  if (!user?.company?.id) return <main className="integration-page"><PageHeader title="Mi plan y pagos" /><p>Selecciona una empresa para consultar su plan.</p></main>
  return <CompanyBilling key={user.company.id} />
}
function CompanyBilling() {
  const { setupPath } = useIntegrationSetup()
  const [params, setParams] = useSearchParams()
  const tab = ['topups','renewal','history'].includes(params.get('tab') ?? '') ? params.get('tab')! : 'topups'
  const [overview, setOverview] = useState<BillingOverview | null>(null)
  const [orders, setOrders] = useState<BillingOrders | null>(null)
  const [page, setPage] = useState(1), [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false)
  const [error, setError] = useState(''), [notice, setNotice] = useState('')
  const [topUps, setTopUps] = useState<string[]>([]), [planIds, setPlanIds] = useState<Record<string,string>>({})
  const [reviewing, setReviewing] = useState(false)
  const [payment, setPayment] = useState<(BillingPaymentInstructions & { reportOnly?: boolean }) | null>(null)
  const requestId = useRef<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(timer) }, [])
  useEffect(() => {
    const controller = new AbortController()
    void Promise.all([fetchBillingOverview(controller.signal), fetchBillingOrders(page, controller.signal)])
      .then(([next, history]) => {
        if (controller.signal.aborted) return
        setOverview(next); setOrders(history)
        setTopUps(current => current.filter(code => next.topUps.some(item => item.code === code)))
        setPlanIds(current => Object.fromEntries(next.subscriptions.map(item => [item.provider, next.plans.some(plan => plan.id === current[item.provider]) ? current[item.provider] : next.plans.some(plan => plan.id === item.plan?.id) ? item.plan!.id : ''])))
      }).catch(failure => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure, 'No se pudo cargar tu plan.')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [page, revision])
  const refresh = () => { setLoading(true); setError(''); setRevision(value => value + 1) }
  const chooseTab = (value: string) => { setParams({ tab: value }); setError(''); setNotice(''); requestId.current = null }
  const selectedTopUps = overview?.topUps.filter(item => topUps.includes(item.code)) ?? []
  const selectedPlans = overview?.subscriptions.flatMap(item => {
    const plan = overview.plans.find(plan => plan.id === planIds[item.provider])
    return plan ? [plan] : []
  }) ?? []
  const items: { name: string; amountCents: number }[] = tab === 'renewal'
    ? selectedPlans.map(plan => ({ name: plan.name, amountCents: Math.round((plan.commercialTerms?.priceCop ?? plan.salePriceCop ?? 0)*100) }))
    : selectedTopUps.map(item => ({ name: item.name, amountCents: Math.round(item.priceCop*100) }))
  const total = items.reduce((sum,item) => sum + item.amountCents, 0)
  const canPrepare = overview && !overview.company.isDemo && !loading && !busy && items.length > 0 && (tab !== 'renewal' || selectedPlans.length === overview.subscriptions.length)
  const saved = async () => {
    if (!overview || !canPrepare || busy) return
    setBusy(true); setError('')
    try {
      requestId.current ??= crypto.randomUUID()
      const order = await createBillingOrder({ clientRequestId: requestId.current, kind: tab === 'renewal' ? 'RENEWAL' : 'TOP_UP', snapshot: overview.snapshot,
        ...(tab === 'renewal' ? { planIds: selectedPlans.map(plan => plan.id) } : { topUpCodes: selectedTopUps.map(item => item.code) }) })
      requestId.current = null; setReviewing(false); setTopUps([]); setPage(1); setParams({ tab: 'history' })
      setNotice(order.status === 'PAYMENT_REPORTED' ? 'Ya tienes un pago reportado para esta compra. Administración está verificando el ingreso.' : 'Compra preparada. Transfiere el valor exacto y reporta el pago para su verificación.'); refresh()
      if (order.status === 'AWAITING_PAYMENT') setPayment(await fetchBillingPaymentInstructions(order.id))
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo guardar la compra.')) }
    finally { setBusy(false) }
  }
  const orderAction = async (order: BillingOrder, pay: boolean) => {
    if (busy) return
    setBusy(true); setError(''); setNotice('')
    try {
      if (pay) {
        if (Date.parse(order.expiresAt) <= now) {
          if (overview?.bankTransfer) setPayment({ order, bankTransfer: overview.bankTransfer, reportOnly: true })
        } else setPayment(await fetchBillingPaymentInstructions(order.id))
      } else { await cancelBillingOrder(order.id); setNotice('Compra cancelada.'); setPage(1) }
      refresh()
    } catch (failure) { setError(getApiErrorMessage(failure, pay ? 'No se pudo abrir el pago.' : 'No se pudo cancelar la compra.')) }
    finally { setBusy(false) }
  }
  return <main className="integration-page billing-page">
    <PageHeader eyebrow="Configuración" title="Mi plan y pagos" description={overview?.company.name} actions={<Button variant="outline" disabled={loading || busy} onClick={refresh}>Actualizar</Button>} />
    <ConfigurationTabs setupPath={setupPath} />
    {error && !reviewing && <><ErrorMessage inline message={error} /><Button variant="outline" disabled={busy} onClick={refresh}>Reintentar</Button></>}
    {notice && <Banner variant="success" message={notice} />}
    {loading && !overview && <LoadingIndicator message="Consultando tu plan y tus compras…" />}
    {overview && <>
      {overview.company.isDemo ? <Banner variant="info" message="Estás en una empresa demo. Puedes consultar el catálogo; las compras no están habilitadas." /> :
        <Banner variant="info" message="Paga con el QR o la llave de Bancolombia. Después de reportar tu transferencia, administración verificará el ingreso antes de activar la compra." />}
      <section className="billing-plans" aria-label="Plan actual">{overview.subscriptions.map(item => <article className="integration-card billing-plan" key={item.provider}>
        <div className="billing-plan__heading"><span className="billing-provider">{item.provider === 'JARVIS' ? 'Jarvis' : 'Siigo'}</span><span className={'billing-status ' + (item.access.canWrite ? 'billing-status--success' : 'billing-status--warning')}>{item.access.canWrite ? 'Activo' : item.access.expired ? 'Vencido' : 'Inactivo'}</span></div>
        <h2>{item.plan?.name ?? 'Sin plan asignado'}</h2>
        {item.plan?.commercialTerms && <p>{item.plan.commercialTerms.modules.map(module => JARVIS_MODULE_LABELS[module]).join(' · ')}<small>{formatAdminPlanPrice(item.plan)}</small></p>}
        <dl><div><dt>Vencimiento</dt><dd>{dateLabel(item.access.expiresAt)}</dd></div><div><dt>Documentos disponibles</dt><dd>{!item.plan ? 'Sin cupo asignado' : item.documentLimit === null ? 'Sin límite' : item.documentsRemaining?.toLocaleString('es-CO') ?? 'Sin información'}</dd></div>
          {item.plan?.commercialTerms?.modules.includes('PAYROLL') && <div><dt>Cupo de empleados</dt><dd>{item.employeeLimit === null ? 'Sin límite' : item.employeeLimit}</dd></div>}</dl>
        <Button variant="outline" disabled={busy} onClick={() => chooseTab('renewal')}>Renovar plan</Button>
      </article>)}</section>
      {!overview.subscriptions.length && <section className="integration-card"><h2>Tu empresa aún no tiene un plan asignado</h2><p>Comunícate con tu asesor para conocer las opciones disponibles.</p></section>}
      <div className="billing-tabs" role="group" aria-label="Compras y pagos">{[{id:'topups',label:'Comprar recargas'},{id:'renewal',label:'Renovar plan'},{id:'history',label:'Historial'}].map(item => <Button key={item.id} variant={tab === item.id ? 'primary' : 'outline'} aria-pressed={tab === item.id} disabled={busy} onClick={() => chooseTab(item.id)}>{item.label}</Button>)}</div>
      {tab !== 'history' && <section className="integration-card billing-purchase">
        <div className="billing-section-heading"><div><h2>{tab === 'renewal' ? 'Elige tu plan de renovación' : 'Elige tus recargas'}</h2><p>{tab === 'renewal' ? 'El plan actual se conserva hasta confirmar el pago y autorizar la renovación.' : 'Las recargas corresponden al período de tu plan actual.'}</p></div></div>
        {tab === 'topups' ? overview.topUps.length ? <fieldset className="billing-products"><legend className="billing-sr-only">Recargas compatibles con tu plan</legend>{overview.topUps.map(item => <label key={item.code} className={'billing-product' + (topUps.includes(item.code) ? ' billing-product--selected' : '')}>
          <input type="checkbox" checked={topUps.includes(item.code)} disabled={busy || overview.company.isDemo} onChange={event => { requestId.current = null; setTopUps(current => event.target.checked ? [...current,item.code] : current.filter(code => code !== item.code)) }} />
          <span><strong>{item.name}</strong><small>{item.kind === 'DOCUMENTS' ? 'Documentos electrónicos' : 'Cupo adicional de nómina'}</small></span><b>{formatCop(item.priceCop)}</b>
        </label>)}</fieldset> : <p className="billing-empty">{overview.subscriptions.some(item => !item.access.canWrite) ? 'Renueva tu plan para acceder a sus recargas.' : 'No hay recargas disponibles para los planes de esta empresa.'}</p> :
          <div className="billing-renewal">{overview.subscriptions.map(item => <CompanyPlanCards compact key={item.provider} title={'Plan ' + (item.provider === 'JARVIS' ? 'Jarvis' : 'Siigo')} name={'billing-plan-' + item.provider}
            plans={overview.plans.filter(plan => plan.provider === item.provider)} value={planIds[item.provider] ?? ''} disabled={busy || overview.company.isDemo}
            onChange={plan => { requestId.current = null; setPlanIds(current => ({ ...current, [item.provider]: plan.id })) }} />)}</div>}
        {items.length > 0 && <div className="billing-purchase__footer"><p>Total de la compra <strong>{formatCop(total/100)}</strong></p><Button disabled={!canPrepare} onClick={() => { setError(''); setReviewing(true) }}>Revisar compra</Button></div>}
      </section>}
      {tab === 'history' && <section className="integration-card billing-history"><h2>Compras en la plataforma</h2>
        <div className="billing-table-wrap"><table className="integration-table"><thead><tr><th>Fecha</th><th>Compra</th><th>Valor</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
          {orders?.items.map(order => <tr key={order.id}><td>{dateLabel(order.createdAt)}<small>Ref. {order.id.slice(0,8)}</small></td><td>{order.items.map((item: BillingItem) => <span className="billing-history__item" key={item.provider+item.code}>{item.name}</span>)}</td><td className="billing-amount">{formatCop(order.amountCents/100)}</td><td><span className={'billing-status billing-status--' + (order.status === 'COMPLETED' ? 'success' : order.status === 'CANCELLED' ? 'muted' : 'warning')}>{billingOrderLabel(order, now)}</span>{order.reviewMessage && <small>{order.reviewMessage}</small>}{order.paymentReport?.reference && <small>Movimiento reportado: {order.paymentReport.reference}</small>}<BillingReceiptButton orderId={order.id} receipt={order.paymentReport?.receipt} /></td>
            <td>{order.status === 'AWAITING_PAYMENT' && <div className="billing-history__actions"><Button size="sm" disabled={busy || overview.company.isDemo} onClick={() => void orderAction(order,true)}>{Date.parse(order.expiresAt) <= now ? 'Reportar pago realizado' : 'Ver QR y reportar pago'}</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => void orderAction(order,false)}>Cancelar</Button></div>}</td></tr>)}
          {!orders?.items.length && <tr><td colSpan={5}>Aún no tienes compras registradas en la plataforma.</td></tr>}
        </tbody></table></div>
        {orders && shouldShowTablePagination(orders.total,orders.pageSize) && <div className="billing-pagination"><Button variant="outline" disabled={busy || loading || orders.page === 1} onClick={() => { setLoading(true); setPage(orders.page-1) }}>Anterior</Button><span>Página {orders.page} de {Math.ceil(orders.total/orders.pageSize)}</span><Button variant="outline" disabled={busy || loading || orders.page*orders.pageSize >= orders.total} onClick={() => { setLoading(true); setPage(orders.page+1) }}>Siguiente</Button></div>}
        {overview.previousPayments.length > 0 && <details className="billing-previous"><summary>Pagos registrados anteriormente ({overview.previousPayments.length})</summary><ul>{[...overview.previousPayments].sort((a,b) => b.createdAt.localeCompare(a.createdAt)).map(payment => <li key={payment.id}><span>{payment.name}<small>{dateLabel(payment.createdAt)}{payment.provider ? ' · '+payment.provider : ''}</small></span><strong>{payment.amountCop === null ? 'Valor no registrado' : formatCop(payment.amountCop)}</strong></li>)}</ul></details>}
      </section>}
    </>}
    {payment && <BankTransferPaymentModal key={payment.order.id} payment={payment} reportOnly={payment.reportOnly} onClose={() => setPayment(null)} onReported={() => { setPayment(null); setNotice('Pago reportado. Administración verificará el ingreso en el banco antes de activar tu compra.'); refresh() }} />}
    {reviewing && <Modal isOpen onClose={() => { if (!busy) setReviewing(false) }} busy={busy} labelledBy="billing-review-title">
      <h2 id="billing-review-title">Revisa tu compra</h2><p>{overview?.company.name}</p>
      {error && <ErrorMessage inline message={error} />}
      <ul className="billing-review">{items.map(item => <li key={item.name}><span>{item.name}</span><strong>{formatCop(item.amountCents/100)}</strong></li>)}</ul>
      <p className="billing-review__total"><span>Total · COP</span><strong>{formatCop(total/100)}</strong></p>
      <p className="billing-muted">Al continuar verás el QR, la llave y el valor a transferir. La compra se activa cuando administración verifica el ingreso en el banco.</p>
      <div className="modal-dialog__actions"><Button variant="outline" disabled={busy} onClick={() => setReviewing(false)}>Volver</Button><Button disabled={busy || !canPrepare} onClick={() => void saved()}>{busy ? 'Preparando…' : 'Continuar al pago'}</Button></div>
    </Modal>}
  </main>
}

