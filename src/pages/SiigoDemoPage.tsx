import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isAdminRole, isAdvisorRole } from '../constants/userRole'
import CompanySelector from '../components/CompanySelector'
import SidebarBrand from '../components/SidebarBrand'
import Button from '../components/Button'
import ExcelImportLayout from '../components/ExcelImportLayout'
import ErrorMessage from '../components/ErrorMessage'
import SuccessMessage from '../components/SuccessMessage'
import LoadingIndicator from '../components/LoadingIndicator'
import ImportSelectionCheckbox from '../components/ImportSelectionCheckbox'
import useImportSelection from '../hooks/useImportSelection'
import { triggerBrowserDownload } from '../utils/downloadFile'
import { shouldShowTablePagination } from '../utils/tablePagination'
import { createSiigoDemoTemplate, readSiigoDemoWorkbook, SIIGO_DEMO_MAX_BYTES, simulateSiigoSupportSend, type SiigoDemoDocument } from '../utils/siigoSupportDemo'
import '../layout/AppLayout.css'
import '../components/AdminSidebar.css'
import '../styles/integration.css'
import './SupportDocumentsImportPage.css'
import './SiigoDemoPage.css'

const PAGE_SIZE = 10
const statuses: Record<SiigoDemoDocument['status'], string> = {
  ready: 'Listo para simular', invalid: 'Revisar Excel', validating: 'Validando…', sending: 'Simulando envío…', sent: 'Enviado (simulado)',
}

export default function SiigoDemoPage() {
  const { user, isLoading, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [rows, setRows] = useState<SiigoDemoDocument[]>([])
  const [fileName, setFileName] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [page, setPage] = useState(1)
  const [menuOpen, setMenuOpen] = useState(false)
  const lock = useRef(false)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const selection = useImportSelection(rows, row => !row.errors.length && row.status === 'ready')
  const sent = rows.filter(row => row.status === 'sent').length
  const invalid = rows.filter(row => row.errors.length).length
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const currentPage = Math.min(page, pages)
  const showPagination = shouldShowTablePagination(rows.length, PAGE_SIZE)
  const visible = showPagination ? rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) : rows
  const back = isAdminRole(user?.role) ? '/admin' : '/asesor'

  const run = async (label: string, action: (signal: AbortSignal) => Promise<void>) => {
    if (lock.current) return
    lock.current = true
    const current = new AbortController()
    controller.current = current
    setBusy(label); setError(''); setSuccess('')
    try { await action(current.signal) }
    catch (failure) { if (!current.signal.aborted) setError(failure instanceof Error ? failure.message : 'No se pudo completar la demostración.') }
    finally { lock.current = false; if (!current.signal.aborted) setBusy('') }
  }
  const readFile = (file: File) => void run('Leyendo y validando Excel en la demo…', async signal => {
    setRows([]); setPage(1); selection.reset(); setFileName(file.name)
    if (!/\.xlsx?$/i.test(file.name)) throw new Error('Selecciona un archivo .xlsx o .xls.')
    if (file.size > SIIGO_DEMO_MAX_BYTES) throw new Error('El archivo no debe superar 5 MB.')
    const buffer = await file.arrayBuffer()
    signal.throwIfAborted()
    setRows(readSiigoDemoWorkbook(buffer))
  })
  const send = () => {
    const selected = selection.selectedRows
    if (!selected.length) return
    void run('Simulando carga y envío a Siigo…', async signal => {
      const count = await simulateSiigoSupportSend(selected, update => {
        setRows(current => current.map(row => row.row === update.row ? update : row))
        setBusy(`${statuses[update.status]} ${update.reference}`)
      }, signal)
      setSuccess(`Simulación completada: ${count} documento(s). No se enviaron datos a Siigo ni a la DIAN.`)
    })
  }
  const reset = () => {
    if (lock.current) return
    setRows([]); setPage(1); setFileName(''); setError(''); setSuccess(''); selection.reset()
  }

  if (isLoading) return <LoadingIndicator message="Abriendo empresa demo Siigo…" />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (!isAdminRole(user?.role) && !isAdvisorRole(user?.role)) return <Navigate to="/inicio" replace />

  return <div className="app-layout siigo-demo-layout">
    <aside className="admin-sidebar" aria-label="Empresa demo Siigo">
      <SidebarBrand>
        <span className="app-sidebar__brand-title">Empresa demo Siigo</span>
        <CompanySelector location="demo" disabled={Boolean(busy)} />
        <button className="admin-sidebar__toggle" type="button" aria-expanded={menuOpen} aria-controls="siigo-demo-menu" onClick={() => setMenuOpen(value => !value)}>{menuOpen ? 'Cerrar menú' : 'Abrir menú'}</button>
      </SidebarBrand>
      <div id="siigo-demo-menu" className={`admin-sidebar__menu${menuOpen ? ' admin-sidebar__menu--open' : ''}`}>
        <span className="admin-sidebar__caption">DEMOSTRACIÓN</span>
        <nav className="admin-sidebar__sections" aria-label="Secciones de demo Siigo"><button type="button" aria-current="page" onClick={() => setMenuOpen(false)}>Documento soporte</button></nav>
        <div className="admin-sidebar__footer"><Link to={back}>← Volver al panel</Link></div>
      </div>
    </aside>
    <div className="app-layout__content">
      <ExcelImportLayout presentation="page" title="Documento soporte · Demo Siigo" reviewTitle="Documentos soporte" backLabel="Volver al panel"
        description="Sube tu plantilla diligenciada para probar la carga y el envío simulado. Los datos se procesan en este navegador y se descartan al salir."
        className="support-import" fileName={fileName} hasPreview={rows.length > 0} autoReview
        busy={Boolean(busy)} status={busy || undefined}
        importLabel={`Simular envío a Siigo${selection.selectedRows.length ? ` (${selection.selectedRows.length})` : ''}`}
        importDisabled={!selection.selectedRows.length} finished={sent + invalid === rows.length}
        onDownload={() => triggerBrowserDownload(new Blob([createSiigoDemoTemplate()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'plantilla-documento-soporte-demo-siigo.xlsx')}
        onFile={readFile} onImport={send} onClose={() => navigate(back)}
        notice={<><p role="note" className="support-import__summary">Empresa de demostración · Sin conexión con Siigo ni la DIAN. Todos los envíos y números generados son simulados.</p>{error && <ErrorMessage inline message={error} />}{success && <SuccessMessage message={success} />}</>}
      >
        <p role="status" className="support-import__summary">Documentos: {rows.length} · Seleccionados: {selection.selectedRows.length} · Enviados (simulados): {sent} · Con errores: {invalid}</p>
        <div className="support-import__file-actions"><Button variant="outline" disabled={Boolean(busy)} onClick={reset}>Nueva demostración</Button><span>Se agrupan los ítems por tipo de identificación, tercero, prefijo y consecutivo.</span></div>
        <div className="support-import__table-wrap" tabIndex={0} aria-label="Revisión de documentos demo Siigo">
          <table className="integration-table">
            <thead><tr><th><ImportSelectionCheckbox label="Seleccionar todos los documentos válidos" checked={selection.allSelected} indeterminate={selection.someSelected} disabled={Boolean(busy) || selection.noneAvailable} onChange={selection.toggleAll} /></th><th>Documento / Fecha</th><th>Tercero</th><th>Ítems / Cuenta contable</th><th>Total</th><th>Estado</th></tr></thead>
            <tbody>{visible.map(row => <tr key={row.row}>
              <td><ImportSelectionCheckbox label={`Seleccionar documento ${row.reference}`} checked={selection.isSelected(row)} disabled={Boolean(busy) || !selection.isEligible(row)} onChange={() => selection.toggle(row)} /></td>
              <td><strong>{row.reference}</strong><span>{row.date}</span></td>
              <td>{row.name || row.identification}<span>{row.type} {row.identification}</span></td>
              <td>{row.items.map(item => <p key={item.row}>{item.quantity} × {item.description}<br />Cuenta: {item.account || 'Sugerencia demo'}{item.costCenter && ` · Centro: ${item.costCenter}`}</p>)}</td>
              <td className="support-import__amount">{row.total.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<span>{row.currency}</span></td>
              <td><strong className={`support-import__status--${row.status === 'validating' ? 'sending' : row.status}`}>{statuses[row.status]}</strong>
                {row.simulatedNumber && <span>{row.simulatedNumber} · Número de prueba</span>}
                {row.errors.length > 0 && <ul>{row.errors.map((message, index) => <li key={index}>{message}</li>)}</ul>}
              </td>
            </tr>)}</tbody>
          </table>
        </div>
        {showPagination && <nav className="support-import__pagination" aria-label="Páginas de documentos demo"><Button variant="outline" disabled={Boolean(busy) || currentPage === 1} onClick={() => setPage(currentPage - 1)}>Anterior</Button><span>Página {currentPage} de {pages}</span><Button variant="outline" disabled={Boolean(busy) || currentPage === pages} onClick={() => setPage(currentPage + 1)}>Siguiente</Button></nav>}
      </ExcelImportLayout>
    </div>
  </div>
}
