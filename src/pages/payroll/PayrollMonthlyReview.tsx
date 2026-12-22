import { getApiErrorMessage } from '../../services/apiClient'
import { useEffect, useId, useRef, useState } from 'react'
import type { PayrollMonth } from './payrollMonths'
import { currency, employeeName, statusLabels } from './payrollDefaults'
import { payrollService, type Concept } from '../../services/payrollService'
import Modal from '../../components/Modal'
import PayrollMonthlyEmployeeModal from './PayrollMonthlyEmployeeModal'
import { shouldShowTablePagination } from '../../utils/tablePagination'
import { payrollMonthlySendQueue } from './payrollMonthlySelection'
import { payrollRequiredDeductionErrors } from '../../utils/payrollRequiredDeductions'
import DocumentSendOverlay from '../../components/DocumentSendOverlay'
import DocumentNotice from '../../components/DocumentNotice'
import ConfirmDialog from '../../components/ConfirmDialog'
import { payrollMonthlySendNotice } from './payrollMonthlySendNotice'
import { hasUnsavedPayrollNovelties } from './usePayrollNoveltyDrafts'
import { payrollAdjustmentLabel } from './payrollAdjustmentTargets'

function apiErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('response' in error)) return undefined
  const response = error.response
  if (typeof response !== 'object' || response === null || !('data' in response)) return undefined
  const data = response.data
  return typeof data === 'object' && data !== null && 'code' in data && typeof data.code === 'string'
    ? data.code
    : undefined
}

export default function PayrollMonthlyReview({ month, onBack, onReload, onBusyChange, concepts, onEditEmployee, onPayslip }: { month: PayrollMonth; onBack: () => void; onReload?: () => Promise<void>; onBusyChange?: (busy: boolean) => void; concepts?: Concept[]; onEditEmployee?: (id: string) => void; onPayslip?: (id: string, action: 'view' | 'download') => Promise<void> }) {
  const modalId = useId()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [notice, setNotice] = useState<ReturnType<typeof payrollMonthlySendNotice> | null>(null)
  const [error, setError] = useState('')
  const [productionNotice, setProductionNotice] = useState('')
  const [employeeId, setEmployeeId] = useState<string | null>(null)
  const [overrideSubmissionId, setOverrideSubmissionId] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const selectAllRef = useRef<HTMLInputElement>(null)
  const pageSize = 10
  const pages = Math.max(1, Math.ceil(month.employees.length / pageSize))
  const currentPage = Math.min(page, pages)
  const visibleEmployees = month.employees.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const employeeDetail = month.employees.find(employee => employee.id === employeeId)
  const [attempts, setAttempts] = useState<Record<string, { status: string }>>({})
  const allAccepted = month.employees.length > 0 && month.employees.every(employee =>
    (employee.submission?.status ?? attempts[employee.id]?.status ?? employee.status) === 'ACCEPTED')
  const pending = payrollMonthlySendQueue(month.employees, undefined, attempts)
  const selectedEmployees = payrollMonthlySendQueue(month.employees, selectedIds, attempts)
  const pendingIds = new Set(pending.map(employee => employee.id))
  const selected = new Set(selectedEmployees.map(employee => employee.id))
  const allSelected = pending.length > 0 && selectedEmployees.length === pending.length
  const partlySelected = selectedEmployees.length > 0 && !allSelected
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = partlySelected
  }, [partlySelected])
  const send = async () => {
    if (busy || !selectedEmployees.length) return
    if (hasUnsavedPayrollNovelties(selectedEmployees.flatMap(employee => employee.documents.map(document => document.id)))) {
      setConfirm(false)
      setError('Hay novedades sin guardar. Vuelve al período y pulsa Guardar período antes de enviar a la DIAN.')
      return
    }
    const queue = [...selectedEmployees]
    const statuses: string[] = []
    setNotice(null); setConfirm(false); setBusy(true); onBusyChange?.(true); setError('')
    try {
      for (const employee of queue) {
        setProgress(`${statuses.length + 1} de ${queue.length} · ${employeeName(employee.employee)}`)
        try {
          const missing = payrollRequiredDeductionErrors({ lines: employee.documents.flatMap(document => document.state.lines.map(line => ({ ...line,
            typeLawDeductionsId: line.typeLawDeductionsId ?? ((line.mapping ?? line.concept) === 'eps' ? document.state.epsTypeLawDeductionsId : (line.mapping ?? line.concept) === 'pension' ? document.state.pensionTypeLawDeductionsId : undefined),
          }))) })
          if (missing.length) throw new Error(missing.join(' '))
          const result = await payrollService.sendMonthlyEmployee(month.key, employee.id, employee.documents)
          statuses.push(result.status)
          setAttempts(previous => ({ ...previous, [employee.id]: { status: result.status } }))
        } catch {
          statuses.push('REJECTED')
          setAttempts(previous => ({ ...previous, [employee.id]: { status: 'REJECTED' } }))
        }
        await onReload?.()
      }
    } catch { setError('No se pudo actualizar el resumen. Actualízalo antes de volver a enviar.') }
    finally { setBusy(false); setProgress(''); onBusyChange?.(false); setNotice(payrollMonthlySendNotice(statuses, queue.length)) }
  }
  const verify = async (id: string) => {
    if (busy) return
    setBusy(true); onBusyChange?.(true); setError('')
    try {
      await payrollService.status(id)
      await onReload?.()
    } catch {
      setError('No se pudo confirmar el estado del envío. Verifica nuevamente antes de reenviar.')
    } finally { setBusy(false); onBusyChange?.(false) }
  }
  const prepareProduction = async (id: string, overrideUnverifiedHistory = false) => {
    if (busy) return
    setBusy(true); onBusyChange?.(true); setError(''); setProductionNotice(''); setNotice(null)
    try {
      await payrollService.prepareProduction(id, overrideUnverifiedHistory)
      await onReload?.()
      setAttempts({})
      setProductionNotice('La nómina quedó lista para producción. Selecciona el empleado y pulsa Enviar para transmitirla.')
    } catch (error) {
      setError(getApiErrorMessage(error, 'No se pudo preparar el envío en producción.'))
      if (!overrideUnverifiedHistory && apiErrorCode(error) === 'PAYROLL_PRODUCTION_HISTORY_UNVERIFIED')
        setOverrideSubmissionId(id)
    } finally { setBusy(false); onBusyChange?.(false) }
  }
  return <section className="payroll__card payroll-month-review">
    <div className="payroll-period__toolbar">
      <div><h2>Resumen mensual · {month.label}</h2><p>Acumulado del mes completo. Los filtros del listado no afectan este resumen.</p></div>
      <button className="payroll__button" disabled={busy} onClick={onBack}>Volver a nóminas</button>
    </div>
    <div className="payroll-month-review__content">
      {!allAccepted && month.warnings.length > 0 && <div className="payroll__notice">
        <ul>
          {month.warnings.map(warning => <li key={warning}>{warning}</li>)}
        </ul>
      </div>}
      {error && <div className="payroll__notice payroll__notice--error" role="alert">{error}</div>}
      {productionNotice && <p className="payroll__notice" role="status">{productionNotice}</p>}
      <div className="payroll-period__totals">
        <span>Ingresos <strong>{currency(month.accrued)}</strong></span>
        <span>Deducciones <strong>{currency(month.deductions)}</strong></span>
        <span>Neto del mes <strong>{currency(month.net)}</strong></span>
      </div>
      <h3>{month.employees.length} {month.employees.length === 1 ? 'empleado' : 'empleados'} · Un documento mensual por empleado</h3>
      <p className="payroll__muted" role="status">{selectedEmployees.length} de {pending.length} empleados pendientes seleccionados para envío. La casilla superior selecciona todos los pendientes del mes.</p>
      <div className="payroll-month-employees payroll-month-employees--selection" tabIndex={0} role="region" aria-label="Resumen de empleados del mes">
        <table><thead><tr><th><input ref={selectAllRef} type="checkbox" aria-label="Seleccionar todos los empleados pendientes del mes" checked={allSelected} disabled={busy || !pending.length}
          onChange={event => setSelectedIds(event.target.checked ? pending.map(employee => employee.id) : [])} /></th><th>Empleado</th><th>Ingresos</th><th>Deducciones</th><th>Neto del mes</th><th>Estado</th><th>Detalle</th></tr></thead>
          <tbody>{visibleEmployees.map(employee => {
            const status = employee.submission?.status ?? attempts[employee.id]?.status ?? employee.status
            const cune = status === 'ACCEPTED' ? employee.submission?.cune?.trim() : undefined
            return <tr key={employee.id}>
              <td><input type="checkbox" aria-label={`Enviar nómina de ${employeeName(employee.employee)}`} checked={selected.has(employee.id)} disabled={busy || !pendingIds.has(employee.id)}
                onChange={event => setSelectedIds(previous => event.target.checked ? [...new Set([...previous, employee.id])] : previous.filter(id => id !== employee.id))} /></td>
              <td><button type="button" className="payroll__link payroll-month-employees__name" onClick={() => setEmployeeId(employee.id)}>{employeeName(employee.employee)}</button><small>{employee.employee.identification} · {employee.documents.length} {employee.documents.length === 1 ? 'período' : 'períodos'}</small></td>
              <td>{currency(employee.accrued)}</td><td>{currency(employee.deductions)}</td><td><strong>{currency(employee.net)}</strong></td>
              <td><span className={`payroll__badge payroll__badge--${status}`}>{statusLabels[status] ?? status}</span>
                {cune && <small className="payroll-month-employees__cune">CUNE: <code>{cune}</code></small>}
                {employee.documents.find(document => document.adjustment)?.adjustment && <small>{payrollAdjustmentLabel(employee.documents.find(document => document.adjustment)?.adjustment)}</small>}
              </td>
              <td><button type="button" className="payroll__link" onClick={() => setEmployeeId(employee.id)}>Ver detalle</button>
                {status === 'UNCERTAIN' && employee.submission && <button type="button" className="payroll__link" disabled={busy} onClick={() => void verify(employee.submission!.id)}>Verificar envío</button>}
                {employee.submission?.testSubmission && ['UNCERTAIN', 'REJECTED'].includes(status) && <button type="button" className="payroll__link" disabled={busy} onClick={() => void prepareProduction(employee.submission!.id)}>Preparar envío en producción</button>}</td>
            </tr>
          })}</tbody>
        </table>
      </div>
      {shouldShowTablePagination(month.employees.length, pageSize) && <nav className="payroll__pagination" aria-label="Páginas de empleados del mes">
        <button className="payroll__button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Anterior</button><span>{currentPage} / {pages}</span><button className="payroll__button" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Siguiente</button>
      </nav>}
      <div className="payroll__toolbar"><button className="payroll__button payroll__button--primary" disabled={busy || !selectedEmployees.length} onClick={() => setConfirm(true)}>Enviar seleccionados a la DIAN ({selectedEmployees.length})</button></div>
    </div>
    <DocumentSendOverlay open={busy} documentTitle="nómina mensual" detail={progress ? `Transmitiendo a la DIAN · ${progress}` : 'Preparando el envío mensual a la DIAN'} />
    {notice && <DocumentNotice {...notice} onDismiss={() => setNotice(null)} />}
    <ConfirmDialog isOpen={Boolean(overrideSubmissionId)} title="Continuar con historial sin verificar"
      message="No se pudo confirmar que todos los intentos anteriores fueran de habilitación. Si alguno llegó a producción, continuar podría duplicar la nómina. Confirma solo si verificaste que no fue transmitida."
      confirmLabel="Confirmo y preparar en producción" variant="danger" isBusy={busy}
      onConfirm={() => { if (overrideSubmissionId) { const id = overrideSubmissionId; setOverrideSubmissionId(null); void prepareProduction(id, true) } }}
      onCancel={() => { if (!busy) setOverrideSubmissionId(null) }} />
    {employeeDetail && <PayrollMonthlyEmployeeModal key={employeeDetail.id} employee={employeeDetail} monthLabel={month.label} concepts={concepts}
      status={employeeDetail.submission?.status ?? attempts[employeeDetail.id]?.status ?? employeeDetail.status}
      busy={busy} onClose={() => setEmployeeId(null)}
      onPayslip={onPayslip}
      onEditEmployee={onEditEmployee ? () => { if (!busy) { setEmployeeId(null); onEditEmployee(employeeDetail.id) } } : undefined} />}
    {confirm && <Modal isOpen busy={busy} labelledBy={`${modalId}-confirm`} className="payroll-month-modal" onClose={() => setConfirm(false)}>
      <h2 id={`${modalId}-confirm`}>Confirmar envío mensual</h2>
      <p>Se enviará un documento mensual por cada uno de los {selectedEmployees.length} empleados seleccionados, acumulando sus ingresos, deducciones y fechas de pago de {month.label.toLocaleLowerCase('es')}.</p>
      <ul>{selectedEmployees.map(employee => <li key={employee.id}>{employeeName(employee.employee)} · {employee.employee.identification}</li>)}</ul>
      <button className="payroll__button payroll__button--primary" disabled={busy || !selectedEmployees.length} onClick={() => void send()}>Confirmar envío a la DIAN</button>
    </Modal>}
  </section>
}
