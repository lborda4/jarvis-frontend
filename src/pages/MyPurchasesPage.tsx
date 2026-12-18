import { canRetryPurchaseRow } from '../utils/purchaseImportRetry'
import { useEffect, useRef, useState } from 'react'
import { useAutoDismissMessage } from '../hooks/useAutoDismissMessage'
import { createPortal } from 'react-dom'
import { useIntegrationSetup } from '../context/IntegrationSetupContext'
import { useAuth } from '../context/AuthContext'
import { purchasesStatus, listPurchases, deletePurchases, allPurchaseIds, purchaseJobs, purchaseDocument, previewPurchases, importPurchases, purchaseImportDetails, retryPurchaseImport, type PurchaseAccount, type PurchaseRow, type PurchaseJob, type PurchasePreviewRow, type PurchaseFilters, type PurchaseImportDetail } from '../services/purchasesService'
import { getApiErrorMessage } from '../services/apiClient'
import { shouldShowTablePagination } from '../utils/tablePagination'
import { buildDetailedPurchasesWorkbook, writeDetailedPurchasesWorkbook, buildPurchasesZip, purchaseArchiveName } from '../utils/purchaseDownloads'
import { triggerBrowserDownload } from '../utils/downloadFile'
import { purchaseJobProgress } from '../utils/purchaseJobProgress'
import { emptyPurchaseSelection, isPurchaseSelected, purchaseSelectionCount, changePurchaseSelection } from '../utils/purchaseSelection'
import { generatePurchaseInvoicePdfBlob } from '../utils/purchaseInvoicePdf'
import { purchaseImportDate, purchaseImportName } from '../utils/purchaseImport'
import { buildPurchaseImportResults } from '../utils/purchaseImportResults'
import PurchaseImportHistory from '../components/PurchaseImportHistory'
import { fetchUnitMeasures } from '../services/productService'
import Button from '../components/Button'
import { CloseIcon } from '../components/icons/SidebarIcons'
import Modal from '../components/Modal'
import PageHeader from '../components/PageHeader'
import ErrorMessage from '../components/ErrorMessage'
import LoadingIndicator from '../components/LoadingIndicator'
import Banner from '../components/Banner'
import ImportLoadingOverlay from '../components/supportDocument/ImportLoadingOverlay'
import './MyPurchasesPage.css'

// Deja pintar el loader antes de generar archivos en el hilo del navegador.
function allowLoadingPaint() {
  return new Promise<void>(resolve => {
    const timeout = window.setTimeout(finish, 100)
    let frame = window.requestAnimationFrame(() => { frame = window.requestAnimationFrame(finish) })
    function finish() {
      window.clearTimeout(timeout)
      window.cancelAnimationFrame(frame)
      resolve()
    }
  })
}

const downloadLabels = {
  excel: 'Preparando Excel…',
  pdf: 'Preparando PDF…',
  xml: 'Preparando XML…',
  both: 'Preparando PDF y XML…',
}

export default function MyPurchasesPage() {
  const { user } = useAuth()
  return <PurchasesContent key={user?.company?.id} companyNit={user?.company?.nit ?? ''} />
}
function PurchasesContent({ companyNit }: { companyNit: string }) {
  const { integrationMode } = useIntegrationSetup()
  const enabled = integrationMode === 'purchases'
  const [account, setAccount] = useState<PurchaseAccount | null>(null)
  const [rows, setRows] = useState<PurchaseRow[]>([]), [total, setTotal] = useState(0), [page, setPage] = useState(1)
  const [filters, setFilters] = useState<PurchaseFilters>({ search: '', from: '', to: '' })
  const [search, setSearch] = useState(''), [revision, refresh] = useState(0)
  const [selected, setSelected] = useState(emptyPurchaseSelection)
  const [deleteIds, setDeleteIds] = useState<string[] | null>(null)
  const [notice, setNotice] = useAutoDismissMessage()
  const [view, setView] = useState<'documents' | 'imports'>('documents')
  const [activeImport, setActiveImport] = useState<PurchaseImportDetail | null>(null)
  const [jobs, setJobs] = useState<PurchaseJob[]>([])
  const [dismissedCompletionId, setDismissedCompletionId] = useState<string | null>(null)
  const [dismissedReviewId, setDismissedReviewId] = useState<string | null>(null)
  const [error, setError] = useAutoDismissMessage()
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState('')
  const [operationProgress, setOperationProgress] = useState<{ processed: number; total: number; label: string } | null>(null)
  const [progressUnavailable, setProgressUnavailable] = useState(false)
  const [preview, setPreview] = useState<{ file: File; rows: PurchasePreviewRow[] } | null>(null)
  const [previewSelected, setPreviewSelected] = useState<Set<number>>(new Set())
  const fileInput = useRef<HTMLInputElement>(null), busyRef = useRef(false), header = useRef<HTMLInputElement>(null)
  const mounted = useRef(true)
  const activeJob = jobs.find(job => job.status !== 'DONE')
  const activeJobId = activeJob?.id
  const importProgress = activeJob ? purchaseJobProgress(activeJob) : null
  const completedJob = !activeJob && jobs[0]?.status === 'DONE' ? jobs[0] : null
  const completedJobId = completedJob?.id
  const completedProgress = completedJob ? purchaseJobProgress(completedJob) : null
  useEffect(() => {
    if (!completedJobId) return
    const timer = window.setTimeout(() => setDismissedCompletionId(completedJobId), 5_000)
    return () => window.clearTimeout(timer)
  }, [completedJobId])
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => { const timer = setTimeout(() => setFilters(value => ({ ...value, search })), 300); return () => clearTimeout(timer) }, [search])
  useEffect(() => {
    if (!enabled) return
    let active = true
    Promise.resolve().then(async () => {
      if (!active) return
      setLoading(true)
      const [status, result, currentJobs, currentImport] = await Promise.all([purchasesStatus(), listPurchases(filters, page), purchaseJobs(), filters.importId ? purchaseImportDetails(filters.importId) : null])
      if (!active) return
      setAccount(status); setRows(result.items); setTotal(result.total); setPage(result.page); setJobs(currentJobs)
      if (currentImport) setActiveImport(currentImport)
    }).catch(failure => { if (active) setError(getApiErrorMessage(failure, 'No se pudieron cargar las compras.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [enabled, filters, page, revision])
  useEffect(() => {
    if (!activeJobId) return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      try {
        const currentJobs = await purchaseJobs()
        if (!active) return
        setJobs(currentJobs); setProgressUnavailable(false)
        if (!currentJobs.some(job => job.id === activeJobId && job.status !== 'DONE')) refresh(value => value + 1)
      } catch {
        if (active) setProgressUnavailable(true)
      } finally {
        if (active) timer = setTimeout(poll, 2000)
      }
    }
    timer = setTimeout(poll, 1000)
    return () => { active = false; clearTimeout(timer) }
  }, [activeJobId])
  const selectedCount = purchaseSelectionCount(selected, total)
  const pageSelected = rows.filter(row => isPurchaseSelected(selected, row.id)).length
  useEffect(() => { if (header.current) header.current.indeterminate = pageSelected > 0 && pageSelected < rows.length }, [pageSelected, rows.length])
  const run = async (label: string, work: () => Promise<void>, progress?: { total: number; label: string }) => {
    if (busyRef.current) return
    busyRef.current = true; setBusy(label); setError(''); setNotice('')
    setOperationProgress(progress ? { processed: 0, ...progress } : null)
    try { await allowLoadingPaint(); if (mounted.current) await work() } catch (failure) { if (mounted.current) setError(getApiErrorMessage(failure, 'No se pudo completar la operación.')) }
    finally { busyRef.current = false; if (mounted.current) { setBusy(''); setOperationProgress(null) } }
  }
  const changeFilters = (next: PurchaseFilters) => { setFilters(next); setPage(1); setSelected(emptyPurchaseSelection()) }
  const openDocuments = (item: PurchaseImportDetail | null) => {
    setActiveImport(item); setView('documents'); setSearch(''); setRows([]); setTotal(0); setLoading(true); setError('')
    changeFilters({ search: '', from: '', to: '', group: 'ALL', ...(item ? { importId: item.id } : {}) })
  }
  const chooseFile = (file?: File) => { if (!file) return; void run('Validando Excel…', async () => {
    const result = await previewPurchases(file)
    if (!mounted.current) return
    setPreview({ file, rows: result }); setPreviewSelected(new Set(result.filter(row => !row.errors.length).map(row => row.rowIndex)))
  }) }
  const prepareDelete = () => void run('Preparando selección…', async () => {
    const ids = selected.all ? (await allPurchaseIds(filters)).filter(id => !selected.ids.has(id)) : [...selected.ids]
    if (!ids.length) throw new Error('No hay registros seleccionados para eliminar. Actualiza el listado.')
    if (ids.length > 10000) throw new Error('Selecciona hasta 10000 registros por eliminación.')
    if (mounted.current) setDeleteIds(ids)
  })
  const confirmDelete = () => void run('Eliminando registros…', async () => {
    if (!deleteIds?.length) return
    const result = await deletePurchases(deleteIds)
    if (!mounted.current) return
    setDeleteIds(null); setSelected(emptyPurchaseSelection()); setRows([]); setLoading(true)
    setNotice(result.deleted ? `Se eliminaron ${result.deleted} registros del listado.` : 'Los registros seleccionados ya estaban eliminados.')
    refresh(value => value + 1)
  })
  const retryFailed = (job: PurchaseJob) => void run('Preparando reintentos…', async () => {
    await retryPurchaseImport(job.id)
    if (!mounted.current) return
    setDismissedCompletionId(null)
    setJobs(current => [{ ...job, status: 'PENDING', rows: job.rows.map(row => row.status === 'ERROR' ? { ...row, status: undefined, error: undefined, attempts: 0 } : row) }, ...current.filter(item => item.id !== job.id)])
    setProgressUnavailable(false)
  })
  const exportResults = (job: PurchaseJob) => void run('Preparando resultado de la carga…', async () => {
    const data = buildPurchaseImportResults(job.rows)
    triggerBrowserDownload(new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'resultado-carga.xlsx')
  })
  const download = (format: 'excel' | 'xml' | 'pdf' | 'both') => void run(downloadLabels[format], async () => {
    if (!selectedCount) throw new Error('Selecciona al menos una compra.')
    const ids = selected.all ? (await allPurchaseIds(filters)).filter(id => !selected.ids.has(id)) : [...selected.ids]
    if (!mounted.current) return
    if (!ids.length) throw new Error('No hay compras seleccionadas con los filtros actuales.')
    if (format === 'excel') {
      const units = await fetchUnitMeasures()
      const documents = []
      for (const id of ids) {
        if (!mounted.current) return
        const document = await purchaseDocument(id, false)
        if (!mounted.current) return
        documents.push(document.detail)
        setOperationProgress({ processed: documents.length, total: ids.length, label: 'facturas preparadas' })
        await allowLoadingPaint()
      }
      if (!mounted.current) return
      setBusy('Generando tu archivo Excel…')
      await allowLoadingPaint()
      if (!mounted.current) return
      const data = writeDetailedPurchasesWorkbook(buildDetailedPurchasesWorkbook(documents, units))
      triggerBrowserDownload(new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'detalle-compras.xlsx')
      return
    }
    const files: { name: string; data: Uint8Array }[] = []
    const archiveNames = new Set<string>()
    let byteSize = 0
    const addFile = (name: string, data: Uint8Array) => {
      byteSize += data.byteLength
      if (byteSize > 100 * 1024 * 1024) throw new Error('El lote supera 100 MB. Selecciona menos facturas para descargar.')
      files.push({ name, data })
    }
    let processed = 0
    for (const id of ids) {
      if (!mounted.current) return
      const document = await purchaseDocument(id, format !== 'pdf')
      if (!mounted.current) return
      const name = purchaseArchiveName(document.detail, companyNit, archiveNames)
      if (format !== 'pdf') {
        if (!document.xml) throw new Error('No se encontró el XML original de una compra seleccionada.')
        addFile(`${name}.xml`, new TextEncoder().encode(document.xml))
      }
      if (format !== 'xml') addFile(`${name}.pdf`, new Uint8Array(await (await generatePurchaseInvoicePdfBlob(document.detail)).arrayBuffer()))
      if (mounted.current) setOperationProgress({ processed: ++processed, total: ids.length, label: 'facturas preparadas' })
      await allowLoadingPaint()
    }
    if (!mounted.current) return
    setBusy('Generando tu archivo ZIP…')
    await allowLoadingPaint()
    if (mounted.current) triggerBrowserDownload(buildPurchasesZip(files), 'compras.zip')
  }, { total: selectedCount, label: 'facturas preparadas' })
  if (!enabled) return <main className="my-purchases"><PageHeader title="Tu token" /><ErrorMessage message="Esta empresa no tiene habilitado Tu token. Solicita a administración que asigne el plan." /></main>
  const loadSelectedButton = preview && <Button disabled={Boolean(busy) || !previewSelected.size} onClick={() => void run('Iniciando carga…', async () => {
    const job = await importPurchases(preview.file, [...previewSelected])
    if (!mounted.current) return
    setJobs(current => [{ id: job.id, status: 'PENDING', rows: preview.rows.filter(row => previewSelected.has(row.rowIndex)) }, ...current.filter(item => item.id !== job.id)])
    setPreview(null); setProgressUnavailable(false)
  }, { total: previewSelected.size, label: 'facturas procesadas' })}>Cargar seleccionados ({previewSelected.size})</Button>
  return <main className="my-purchases" inert={Boolean(activeJob || busy)}>
    <PageHeader title="Tu token" description="Consulta tus facturas y descarga su detalle en Excel o sus archivos en un ZIP." actions={<Button disabled={Boolean(busy) || loading || !account?.configured || account.expired || jobs.some(job => job.status !== 'DONE')} onClick={() => fileInput.current?.click()}>Cargar Excel</Button>} />
    <input ref={fileInput} type="file" accept=".xls,.xlsx" hidden onChange={event => { chooseFile(event.target.files?.[0]); event.target.value = '' }} />
    {error && <ErrorMessage message={error} />}
    {notice && <Banner variant="success" message={notice} />}
    {completedProgress && completedJobId !== dismissedCompletionId && <Banner variant={completedProgress.errors ? 'warning' : 'success'} message={`Carga finalizada: ${completedProgress.processed} de ${completedProgress.total} facturas procesadas · ${completedProgress.imported} nuevas · ${completedProgress.reused} ya guardadas${completedProgress.errors ? ` · ${completedProgress.errors} por revisar` : ''}`} />}
    {completedJob && completedJobId !== dismissedReviewId && completedProgress && completedProgress.errors > 0 && <details className="my-purchases__notice my-purchases__notice--dismissible">
      <summary>Ver facturas por revisar ({completedProgress.errors})<Button variant="ghost" size="sm" className="my-purchases__notice-close" aria-label="Cerrar facturas por revisar" onClick={event => { event.preventDefault(); event.stopPropagation(); setDismissedReviewId(completedJob.id) }}><CloseIcon /></Button></summary>
      <p>Revisa el detalle de estos registros. El Excel detallado contiene los documentos cargados; descarga el resultado de la carga para revisar todos los CUFEs.</p>
      <div className="my-purchases__actions">{completedJob.rows.some(canRetryPurchaseRow) && <Button writeAction disabled={Boolean(busy) || !account || account.expired} onClick={() => retryFailed(completedJob)}>Reintentar pendientes</Button>}<Button variant="outline" disabled={Boolean(busy)} onClick={() => exportResults(completedJob)}>Excel de resultados</Button></div>
      {completedJob.rows.filter(row => row.status === 'ERROR').map(row => <p key={row.rowIndex}>Registro {row.rowIndex}: {row.cufe} — {getApiErrorMessage(new Error(row.error ?? ''), 'No se pudo consultar esta factura. Inténtalo de nuevo.')}</p>)}
    </details>}
    {account?.expired && <p className="my-purchases__notice" role="status">Tu plan está vencido. Puedes consultar y descargar tus compras; renueva para cargar nuevas facturas.</p>}
    {account && !account.configured && <p className="my-purchases__notice">Administración debe configurar el token de NextPyme de la empresa para consultar las facturas.</p>}
    <nav className="my-purchases__actions" aria-label="Vista de documentos">
      <Button variant={view === 'documents' && !activeImport ? 'primary' : 'outline'} disabled={Boolean(busy)} aria-pressed={view === 'documents' && !activeImport} onClick={() => openDocuments(null)}>Todos los documentos</Button>
      <Button variant={view === 'imports' || activeImport ? 'primary' : 'outline'} disabled={Boolean(busy)} aria-pressed={view === 'imports' || Boolean(activeImport)} onClick={() => setView('imports')}>Por importación</Button>
    </nav>
    {view === 'imports' ? <PurchaseImportHistory revision={revision} onOpen={openDocuments} /> : <section className="my-purchases__card">
      {activeImport && <>
        <div className="my-purchases__actions"><Button variant="outline" disabled={Boolean(busy)} onClick={() => setView('imports')}>Volver a importaciones</Button><h2>{purchaseImportName(activeImport.fileName)}</h2></div>
        <p className="my-purchases__help">Cargado el {purchaseImportDate(activeImport.createdAt)} · {activeImport.totalRows} registros · {activeImport.importedRows} nuevos · {activeImport.reusedRows} ya guardados</p>
        <div className="my-purchases__actions"><Button variant="outline" disabled={Boolean(busy)} onClick={() => exportResults(activeImport)}>Excel de resultados</Button>{activeImport.status === 'DONE' && activeImport.rows.some(canRetryPurchaseRow) && <Button writeAction disabled={Boolean(busy) || !account || account.expired} onClick={() => retryFailed(activeImport)}>Reintentar pendientes ({activeImport.rows.filter(canRetryPurchaseRow).length})</Button>}</div>
        {activeImport.errorRows > 0 && <details className="my-purchases__notice"><summary>Registros por revisar ({activeImport.errorRows})</summary>{activeImport.rows.filter(row => row.status === 'ERROR').map(row => <p key={row.rowIndex}>{row.issuerName || row.cufe} — {getApiErrorMessage(new Error(row.error ?? ''), 'No se pudo consultar este documento.')}</p>)}</details>}
      </>}
      <form className="my-purchases__filters" onSubmit={event => event.preventDefault()}>
        <label>Buscar factura, proveedor o CUFE<input value={search} disabled={Boolean(busy)} onChange={event => { setSearch(event.target.value); setSelected(emptyPurchaseSelection()); setPage(1) }} placeholder="Número, nombre, NIT o CUFE" /></label>
        <label>Desde<input type="date" value={filters.from} disabled={Boolean(busy)} onChange={event => changeFilters({ ...filters, from: event.target.value })} /></label>
        <label>Hasta<input type="date" value={filters.to} disabled={Boolean(busy)} onChange={event => changeFilters({ ...filters, to: event.target.value })} /></label>
        <label>Documentos<select value={filters.group ?? 'ALL'} disabled={Boolean(busy)} onChange={event => changeFilters({ ...filters, group: event.target.value as PurchaseFilters['group'] })}><option value="ALL">Emitidos y recibidos</option><option value="EMITIDO">Solo emitidos</option><option value="RECIBIDO">Solo recibidos</option></select></label>
      </form>
      <div className="my-purchases__actions"><span>{total} facturas · {selectedCount} seleccionadas</span>
        <Button variant="outline" disabled={Boolean(busy) || loading || !total || search !== filters.search} onClick={() => setSelected({ all: true, ids: new Set() })}>Seleccionar todas ({total})</Button>
        {selectedCount > 0 && <Button variant="outline" disabled={Boolean(busy)} onClick={() => setSelected(emptyPurchaseSelection())}>Quitar selección</Button>}
        <Button disabled={!selectedCount || Boolean(busy)} onClick={() => download('excel')}>Excel detallado</Button>
        <Button variant="outline" disabled={!selectedCount || Boolean(busy)} onClick={() => download('pdf')}>PDF</Button>
        <Button variant="outline" disabled={!selectedCount || Boolean(busy)} onClick={() => download('xml')}>XML</Button>
        <Button variant="outline" disabled={!selectedCount || Boolean(busy)} onClick={() => download('both')}>PDF + XML</Button>
        <Button variant="outline-danger" writeAction disabled={!selectedCount || Boolean(busy) || loading || Boolean(activeJob) || !account || account.expired || search !== filters.search} onClick={prepareDelete}>Eliminar seleccionados ({selectedCount})</Button>
      </div>
      {loading && !rows.length ? <LoadingIndicator message="Cargando compras…" /> : <div className="my-purchases__table"><table><thead><tr><th><input ref={header} type="checkbox" aria-label="Seleccionar todas las facturas de esta página" disabled={!rows.length || Boolean(busy)} checked={rows.length > 0 && pageSelected === rows.length} onChange={event => setSelected(changePurchaseSelection(selected, rows.map(row => row.id), event.target.checked))} /></th><th>Factura</th><th>CUFE</th><th>Proveedor</th><th>Fecha</th><th>Total factura</th></tr></thead><tbody>
        {rows.map(row => <tr key={row.id}><td><input type="checkbox" aria-label={`Seleccionar factura ${row.invoice_number ?? row.cufe}`} checked={isPurchaseSelected(selected, row.id)} disabled={Boolean(busy)} onChange={event => setSelected(changePurchaseSelection(selected, [row.id], event.target.checked))} /></td><td>{row.invoice_number || 'Sin número'}</td><td><span className="my-purchases__cufe">{row.cufe}</span></td><td>{row.supplier_name}<small>NIT {row.supplier_nit}</small></td><td>{row.issue_date?.slice(0, 10) || '—'}</td><td>${Number(row.total).toLocaleString('es-CO')} {row.currency || 'COP'}</td></tr>)}
        {!rows.length && <tr><td colSpan={6}>No hay compras con estos filtros. Carga el Excel de la DIAN o un Excel con CUFEs en la primera columna para empezar.</td></tr>}
      </tbody></table></div>}
      {shouldShowTablePagination(total, 20) && <div className="my-purchases__pagination"><Button variant="outline" disabled={page === 1 || loading || Boolean(busy)} onClick={() => setPage(value => value - 1)}>Anterior</Button><span>{page} / {Math.ceil(total / 20)}</span><Button variant="outline" disabled={page * 20 >= total || loading || Boolean(busy)} onClick={() => setPage(value => value + 1)}>Siguiente</Button></div>}
      <p className="my-purchases__help">Puedes cargar el Excel de la DIAN o un archivo .xls o .xlsx con CUFEs en la primera columna, con o sin título. El filtro usa el grupo del Excel: los documentos sin grupo se incluyen en todas las opciones. Se omiten las celdas inválidas y los CUFEs repetidos. El Excel de descarga contiene una fila por ítem del XML. Volver a descargar un documento no consume cupo.</p>
    </section>}
    <Modal isOpen={deleteIds !== null} onClose={() => setDeleteIds(null)} busy={Boolean(busy)} labelledBy="purchases-delete-title" size="sm">
      <h2 id="purchases-delete-title">Eliminar registros</h2>
      <p>Vas a eliminar {deleteIds?.length ?? 0} registros de tus listados, incluidos los de cada importación.</p>
      <p>El cupo consumido se mantiene. Puedes recuperar estos documentos volviendo a cargar sus CUFEs.</p>
      {error && <ErrorMessage message={error} />}
      <div className="my-purchases__actions">
        <Button variant="outline" disabled={Boolean(busy)} onClick={() => setDeleteIds(null)}>Cancelar</Button>
        <Button variant="danger" writeAction disabled={Boolean(busy) || !deleteIds?.length || !account || account.expired} onClick={confirmDelete}>Eliminar {deleteIds?.length ?? 0} registros</Button>
      </div>
    </Modal>
    <Modal isOpen={Boolean(preview)} onClose={() => setPreview(null)} busy={Boolean(busy)} labelledBy="purchases-preview-title" size="lg">
      <h2 id="purchases-preview-title">Revisar compras para cargar</h2>
      {preview && error && <ErrorMessage message={error} />}
      {preview && <><p>Los CUFEs válidos están seleccionados para consultar. Puedes desmarcar los que no quieras cargar.</p>{loadSelectedButton}<div className="my-purchases__table"><table><thead><tr><th><input type="checkbox" aria-label="Seleccionar todos los registros válidos" checked={preview.rows.some(row => !row.errors.length) && preview.rows.filter(row => !row.errors.length).every(row => previewSelected.has(row.rowIndex))} onChange={event => setPreviewSelected(new Set(event.target.checked ? preview.rows.filter(row => !row.errors.length).map(row => row.rowIndex) : []))} /></th><th>Registro</th><th>Proveedor</th><th>Resultado</th></tr></thead><tbody>{preview.rows.map(row => <tr key={row.rowIndex}><td><input type="checkbox" aria-label={`Seleccionar registro ${row.rowIndex}`} disabled={Boolean(busy) || Boolean(row.errors.length)} checked={previewSelected.has(row.rowIndex)} onChange={event => { const next = new Set(previewSelected); if (event.target.checked) next.add(row.rowIndex); else next.delete(row.rowIndex); setPreviewSelected(next) }} /></td><td>{row.rowIndex}</td><td>{row.issuerName || "Proveedor por consultar"}<small>{row.cufe}</small></td><td>{row.errors.join(' ') || 'Listo para cargar'}</td></tr>)}</tbody></table></div>{loadSelectedButton}</>}
    </Modal>
    {(activeJob || busy) && typeof document !== 'undefined' && createPortal(<ImportLoadingOverlay
      title={activeJob ? 'Cargando tus documentos' : busy}
      tips={activeJob ? ['Estamos preparando tus documentos. Gracias por esperar.', 'Si son muchos documentos, la carga puede tardar un poco más.'] : ['Estamos preparando todo para ti.']}
      progress={importProgress ? { processed: importProgress.processed, total: importProgress.total, label: 'facturas procesadas' } : operationProgress ?? undefined}
      hint={progressUnavailable ? 'Estamos intentando actualizar el avance. La carga continúa en el servidor.' : activeJob ? 'El avance se actualiza automáticamente.' : 'Espera un momento mientras terminamos.'}
    />, document.body)}
  </main>
}
