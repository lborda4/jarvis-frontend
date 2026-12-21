import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { confirmBillingBankPayment, fetchAdminBillingOrders, rejectBillingPaymentReport, retryBillingActivation } from '../services/billingService'
import { getApiErrorMessage } from '../services/apiClient'
import type { AdminBillingOrder, BillingOrders } from '../types/billing'
import { formatCop } from '../utils/adminPlan'
import { shouldShowTablePagination } from '../utils/tablePagination'
import Button from './Button'
import Modal from './Modal'
import ErrorMessage from './ErrorMessage'
import SuccessMessage from './SuccessMessage'
import LoadingIndicator from './LoadingIndicator'
import BillingReceiptButton from './BillingReceiptButton'
import AdminServiceInvoiceButton from './AdminServiceInvoiceButton'
import './AdminBankPayments.css'

const labels = { PAYMENT_REPORTED: 'Verificar ingreso en el banco', PAID_PENDING_APPROVAL: 'Ingreso confirmado', ACTIVATING: 'Activando compra', FAILED: 'Activación por revisar', AWAITING_PAYMENT: 'Reporte devuelto', CANCELLED: 'Cancelada', COMPLETED: 'Activada' }
const date = (value?: string | null) => value ? new Date(value).toLocaleDateString('es-CO', { timeZone: 'America/Bogota' }) : '—'
export function PaymentReportDetails({ order }: { order: AdminBillingOrder }) {
  return <>{order.paymentReport?.reference || (order.paymentReport?.receipt ? 'Comprobante adjunto' : 'Sin comprobante')}<small>Transferido: {order.paymentReport?.paidOn ?? '—'} · Soporte reportado: {order.reportedAt ? new Date(order.reportedAt).toLocaleString('es-CO', { timeZone: 'America/Bogota' }) : 'Sin reporte'}</small>{order.paymentReport?.notes && <small>{order.paymentReport.notes}</small>}<BillingReceiptButton admin orderId={order.id} receipt={order.paymentReport?.receipt} /></>
}
export default function AdminBankPayments({ companyId: scopedCompanyId, onUpdated, onBusyChange }: { companyId?: string; onUpdated?: () => void; onBusyChange?: (busy: boolean) => void } = {}) {
  const [params] = useSearchParams(), companyId = scopedCompanyId ?? params.get('companyId') ?? undefined
  const [data, setData] = useState<(Omit<BillingOrders, 'items'> & { items: AdminBillingOrder[] }) | null>(null)
  const [page, setPage] = useState(1), [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false)
  const [error, setError] = useState(''), [notice, setNotice] = useState('')
  const [selected, setSelected] = useState<{ order: AdminBillingOrder; action: 'confirm' | 'reject' | 'activate' } | null>(null)
  const [reference, setReference] = useState(''), [amount, setAmount] = useState(''), [reason, setReason] = useState(''), [checked, setChecked] = useState(false)
  const busyRef = useRef(false)
  useEffect(() => {
    const controller = new AbortController()
    void fetchAdminBillingOrders(page, companyId, controller.signal).then(value => { if (!controller.signal.aborted) setData(value) })
      .catch(failure => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure, 'No se pudieron consultar las transferencias.')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [page, companyId, revision])
  const refresh = () => { setLoading(true); setError(''); setRevision(value => value + 1) }
  const open = (order: AdminBillingOrder, action: 'confirm' | 'reject' | 'activate') => {
    setSelected({ order, action }); setReference(''); setAmount(''); setReason(''); setChecked(false); setError('')
  }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selected || busyRef.current) return
    const cents = Math.round(Number(amount) * 100)
    if (selected.action === 'confirm' && (!checked || cents !== selected.order.amountCents)) { setError('Verifica el movimiento en el banco e ingresa el valor exacto recibido.'); return }
    busyRef.current = true; setBusy(true); onBusyChange?.(true); setError(''); setNotice('')
    try {
      const result = selected.action === 'confirm' ? await confirmBillingBankPayment(selected.order.id, { reference: reference.trim(), amountCents: cents })
        : selected.action === 'reject' ? await rejectBillingPaymentReport(selected.order.id, reason.trim()) : await retryBillingActivation(selected.order.id)
      setSelected(null)
      if (result.status === 'FAILED') setError(result.reviewMessage || 'El ingreso está confirmado, pero la activación requiere revisión.')
      else setNotice(result.status === 'COMPLETED' ? 'Ingreso confirmado y compra activada.' : selected.action === 'reject' ? 'Reporte devuelto al cliente con el motivo de revisión.' : 'La activación está en proceso.')
      refresh()
      if (result.status === 'FAILED') setError(result.reviewMessage || 'La activación requiere revisión.')
      onUpdated?.()
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo completar la operación.')) }
    finally { busyRef.current = false; setBusy(false); onBusyChange?.(false) }
  }
  return <section className="admin-card bank-payments" aria-label="Transferencias de clientes">
    <div className="bank-payments__heading"><div><h2>Pagos por QR y llave</h2><p>Verifica el ingreso en Bancolombia antes de confirmar. El reporte del cliente no activa saldo.</p></div><Button variant="outline" disabled={busy || loading} onClick={refresh}>Actualizar pagos</Button></div>
    {companyId && <Link to="/admin?tab=bank-payments">Ver transferencias de todos los clientes</Link>}
    {error && !selected && <ErrorMessage inline message={error} />}{notice && <SuccessMessage message={notice} />}
    {loading ? <LoadingIndicator message="Consultando pagos reportados…" /> : <div className="bank-payments__table"><table className="integration-table"><thead><tr><th>Cliente</th><th>Compra</th><th>Valor</th><th>Pago reportado</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
      {data?.items.map(order => <tr key={order.id}><td><Link to={`/admin/clientes/${order.company.id}`}>{order.company.name}</Link><small>NIT {order.company.nit}</small></td>
        <td>{order.items.map(item => <span key={item.provider + item.code}>{item.name}</span>)}<small>Compra {order.id}</small></td><td>{formatCop(order.amountCents / 100)}</td>
        <td><PaymentReportDetails order={order} /></td>
        <td>{labels[order.status]}{order.paidAt && <small>Ingreso confirmado: {date(order.paidAt)}</small>}{order.reviewMessage && <small>{order.reviewMessage}</small>}</td>
        <td><div className="bank-payments__actions">{order.status === 'PAYMENT_REPORTED' ? <><Button size="sm" disabled={busy} onClick={() => open(order, 'confirm')}>Ya pagó</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => open(order, 'reject')}>Devolver reporte</Button></> : order.paidAt && order.status !== 'COMPLETED' && <Button size="sm" variant="outline" disabled={busy} onClick={() => open(order, 'activate')}>Revisar activación</Button>}{order.status === 'COMPLETED' && order.paidAt && <AdminServiceInvoiceButton companyId={order.company.id} source="order" paymentId={order.id} disabled={busy} />}</div></td></tr>)}
      {!data?.items.length && <tr><td colSpan={6}>No hay transferencias pendientes de revisión.</td></tr>}
    </tbody></table></div>}
    {data && shouldShowTablePagination(data.total, data.pageSize) && <div className="bank-payments__pagination"><Button variant="outline" disabled={busy || loading || data.page === 1} onClick={() => { setLoading(true); setPage(data.page - 1) }}>Anterior</Button><span>Página {data.page} de {Math.ceil(data.total / data.pageSize)}</span><Button variant="outline" disabled={busy || loading || data.page * data.pageSize >= data.total} onClick={() => { setLoading(true); setPage(data.page + 1) }}>Siguiente</Button></div>}
    {selected && <Modal isOpen busy={busy} labelledBy="bank-payment-confirm-title" onClose={() => { if (!busy) setSelected(null) }}>
      <div className="bank-payments"><h2 id="bank-payment-confirm-title">{selected.action === 'confirm' ? 'Confirmar ingreso bancario' : selected.action === 'reject' ? 'Devolver reporte de pago' : 'Revisar activación de la compra'}</h2>
        <p>{selected.order.company.name} · {formatCop(selected.order.amountCents / 100)}</p>
        {selected.order.paymentReport?.reference && <p>Referencia reportada por el cliente: <strong>{selected.order.paymentReport.reference}</strong></p>}
        <BillingReceiptButton admin orderId={selected.order.id} receipt={selected.order.paymentReport?.receipt} />
        <form className="bank-payments__form" onSubmit={event => void submit(event)}>
          {selected.action === 'confirm' && <><label>Referencia verificada en el banco<input required minLength={4} maxLength={120} disabled={busy} value={reference} onChange={event => setReference(event.target.value)} /></label>
            <label>Valor recibido en COP<input required type="number" min="0.01" step="0.01" disabled={busy} value={amount} onChange={event => setAmount(event.target.value)} /></label>
            <label className="bank-payments__check"><input type="checkbox" required checked={checked} disabled={busy} onChange={event => setChecked(event.target.checked)} />Verifiqué en el banco que el dinero ingresó y corresponde a esta compra.</label><p>Al confirmar se registrará el ingreso y se intentará activar la compra una sola vez.</p></>}
          {selected.action === 'reject' && <label>Motivo para el cliente<textarea required minLength={5} maxLength={500} rows={3} disabled={busy} value={reason} onChange={event => setReason(event.target.value)} /></label>}
          {selected.action === 'activate' && <p>El ingreso ya fue confirmado. Se consultará o retomará la misma operación, sin registrar otro pago. Si NextPyme dejó el envío por confirmar, revisa su saldo antes de cualquier asignación manual.</p>}
          {error && <ErrorMessage inline message={error} />}
          <div className="modal-dialog__actions"><Button variant="outline" disabled={busy} onClick={() => setSelected(null)}>Cancelar</Button><Button type="submit" disabled={busy}>{busy ? 'Procesando…' : selected.action === 'confirm' ? 'Confirmar y activar' : selected.action === 'reject' ? 'Devolver reporte' : 'Consultar activación'}</Button></div>
        </form>
      </div>
    </Modal>}
  </section>
}
