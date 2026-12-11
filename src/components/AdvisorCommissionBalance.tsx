import { useEffect, useRef, useState } from 'react'
import type { AdvisorCommissionBalance as Balance } from '../types/advisor'
import { fetchAdvisorCommissionBalance, payAdvisorCommissions } from '../services/adminAdvisorsService'
import { getApiErrorMessage } from '../services/apiClient'
import { formatCop } from '../utils/adminPlan'
import { shouldShowTablePagination } from '../utils/tablePagination'
import { BusinessMetrics } from './BusinessDashboard'
import Button from './Button'
import Modal from './Modal'
import ErrorMessage from './ErrorMessage'
import LoadingIndicator from './LoadingIndicator'
import Banner from './Banner'

export function CommissionBalanceDetails({ data }: { data: Balance }) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(data.history.length / 10)), current = Math.min(page, pages)
  return <>
    <BusinessMetrics items={[
      { label: 'Comisión total', value: formatCop(data.totalCommissionCop), detail: 'Acumulado de ventas pagadas por el cliente' },
      { label: 'Comisión del mes', value: formatCop(data.monthCommissionCop), detail: data.month },
      { label: 'Comisión pagada', value: formatCop(data.paidCommissionCop), detail: 'Pagos registrados al comercial' },
      { label: 'Comisión por pagar', value: formatCop(data.pendingCommissionCop), detail: 'Saldo pendiente de liquidación', tone: 'warning' },
    ]} />
    <h3>Historial de pagos al comercial</h3>
    <div className="advisors__table-wrap"><table className="advisors__table"><thead><tr><th>Fecha</th><th>Valor pagado</th><th>Ventas</th><th>Registrado por</th></tr></thead><tbody>
      {data.history.slice((current - 1) * 10, current * 10).map(item => <tr key={item.id}>
        <td data-label="Fecha">{new Date(item.paidAt).toLocaleString('es-CO', { timeZone: 'America/Bogota' })}</td>
        <td data-label="Valor pagado">{formatCop(item.amountCop)}</td><td data-label="Ventas">{item.salesCount}</td><td data-label="Registrado por">{item.paidByName}</td>
      </tr>)}
      {!data.history.length && <tr><td colSpan={4}>Aún no hay pagos registrados al comercial.</td></tr>}
    </tbody></table></div>
    {shouldShowTablePagination(data.history.length) && <div className="advisors__pagination"><Button variant="outline" disabled={current === 1} onClick={() => setPage(current - 1)}>Anterior</Button><span>{current} / {pages}</span><Button variant="outline" disabled={current === pages} onClick={() => setPage(current + 1)}>Siguiente</Button></div>}
  </>
}

export default function AdvisorCommissionBalance({ advisor, onClose }: { advisor: { id: string; name: string }; onClose: () => void }) {
  const [data, setData] = useState<Balance | null>(null)
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false)
  const [error, setError] = useState(''), [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)
  const paying = useRef(false), requestId = useRef<string | null>(null)
  useEffect(() => {
    let cancelled = false
    void fetchAdvisorCommissionBalance(advisor.id).then(result => { if (!cancelled) { setData(result); requestId.current = null } })
      .catch(failure => { if (!cancelled) setError(getApiErrorMessage(failure, 'No se pudieron consultar las comisiones.')) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [advisor.id, revision])
  const pay = async () => {
    if (paying.current || loading || !data || data.pendingCommissionCop <= 0) return
    paying.current = true; setBusy(true); setError(''); setNotice('')
    try {
      requestId.current ??= crypto.randomUUID()
      const result = await payAdvisorCommissions(advisor.id, { requestId: requestId.current, snapshot: data.snapshot })
      setData(result); requestId.current = null; setNotice('Pago de comisión registrado. Puedes consultar el valor en el historial.')
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo registrar el pago. Puedes reintentar o actualizar el resumen.')) }
    finally { paying.current = false; setBusy(false) }
  }
  return <Modal isOpen onClose={onClose} busy={busy} labelledBy="advisor-balance-title" size="lg" className="advisors advisors__balance">
    <h2 id="advisor-balance-title">Comisiones de {advisor.name}</h2>
    {error && <ErrorMessage inline message={error} />}{notice && <Banner variant="success" message={notice} />}
    {loading ? <LoadingIndicator message="Consultando comisiones…" /> : data && <CommissionBalanceDetails data={data} />}
    <p>Las comisiones se generan cuando se confirma el pago del cliente. Pagar registra la liquidación del saldo mostrado; no realiza una transferencia bancaria.</p>
    <div className="advisors__actions">
      <Button variant="outline" disabled={busy || loading} onClick={() => { setLoading(true); setError(''); setNotice(''); setRevision(value => value + 1) }}>Actualizar resumen</Button>
      {!!data && data.pendingCommissionCop > 0 && <Button disabled={busy || loading} onClick={() => void pay()}>{busy ? 'Registrando pago…' : `Pagar ${formatCop(data.pendingCommissionCop)}`}</Button>}
    </div>
  </Modal>
}
