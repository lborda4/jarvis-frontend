import { useEffect, useRef, useState } from 'react'
import { useIntegrationSetup } from '../context/IntegrationSetupContext'
import { useAuth } from '../context/AuthContext'
import { purchasesStatus, listPurchases, purchaseJobs, purchaseDocument, previewPurchases, importPurchases, type PurchaseAccount, type PurchaseRow, type PurchaseJob, type PurchasePreviewRow, type PurchaseFilters } from '../services/purchasesService'
import { getApiErrorMessage } from '../services/apiClient'
import { shouldShowTablePagination } from '../utils/tablePagination'
import { buildDetailedPurchasesWorkbook, buildPurchasesZip, purchaseArchiveName } from '../utils/purchaseDownloads'
import { triggerBrowserDownload } from '../utils/downloadFile'
import { formatCop } from '../utils/adminPlan'
import Button from '../components/Button'
import Modal from '../components/Modal'
import PageHeader from '../components/PageHeader'
import ErrorMessage from '../components/ErrorMessage'
import LoadingIndicator from '../components/LoadingIndicator'
import { buildWhatsappHref } from '../constants/contact'
import './MyPurchasesPage.css'

export default function MyPurchasesPage() {
  const { user } = useAuth()
  return <PurchasesContent key={user?.company?.id} />
}
function PurchasesContent() {
  const { integrationProviders } = useIntegrationSetup()
  const enabled = integrationProviders.includes('PURCHASES')
  const [account, setAccount] = useState<PurchaseAccount | null>(null)
  const [rows, setRows] = useState<PurchaseRow[]>([]), [total, setTotal] = useState(0), [page, setPage] = useState(1)
  const [filters, setFilters] = useState<PurchaseFilters>({ search: '', from: '', to: '' })
  const [search, setSearch] = useState(''), [revision, refresh] = useState(0)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [jobs, setJobs] = useState<PurchaseJob[]>([])
  const [error, setError] = useState(''), [loading, setLoading] = useState(true), [busy, setBusy] = useState('')
  const [preview, setPreview] = useState<{ file: File; rows: PurchasePreviewRow[] } | null>(null)
  const [previewSelected, setPreviewSelected] = useState<Set<number>>(new Set())
  const fileInput = useRef<HTMLInputElement>(null), busyRef = useRef(false), header = useRef<HTMLInputElement>(null)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => { const timer = setTimeout(() => setFilters(value => ({ ...value, search })), 300); return () => clearTimeout(timer) }, [search])
  useEffect(() => {
    if (!enabled) return
    let active = true
    Promise.resolve().then(async () => {
      if (!active) return
      setLoading(true)
      const [status, result, currentJobs] = await Promise.all([purchasesStatus(), listPurchases(filters, page), purchaseJobs()])
      if (!active) return
      setAccount(status); setRows(result.items); setTotal(result.total); setPage(result.page); setJobs(currentJobs)
    }).catch(failure => { if (active) setError(getApiErrorMessage(failure, 'No se pudieron cargar las compras.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [enabled, filters, page, revision])
  useEffect(() => {
    if (!jobs.some(job => job.status !== 'DONE')) return
    const timer = setInterval(() => refresh(value => value + 1), 4000)
    return () => clearInterval(timer)
  }, [jobs])
  const pageSelected = rows.filter(row => selected.has(row.id)).length
  useEffect(() => { if (header.current) header.current.indeterminate = pageSelected > 0 && pageSelected < rows.length }, [pageSelected, rows.length])
  const run = async (label: string, work: () => Promise<void>) => {
    if (busyRef.current) return
    busyRef.current = true; setBusy(label); setError('')
    try { await work() } catch (failure) { if (mounted.current) setError(getApiErrorMessage(failure, 'No se pudo completar la operación.')) }
    finally { busyRef.current = false; if (mounted.current) setBusy('') }
  }
  const changeFilters = (next: PurchaseFilters) => { setFilters(next); setPage(1); setSelected(new Set()) }
  const chooseFile = (file?: File) => { if (!file) return; void run('Validando Excel…', async () => {
    const result = await previewPurchases(file)
    if (!mounted.current) return
    setPreview({ file, rows: result }); setPreviewSelected(new Set(result.filter(row => !row.errors.length).map(row => row.rowIndex)))
  }) }
  const download = (format: 'excel' | 'xml' | 'pdf' | 'both') => void run('Preparando descarga…', async () => {
    if (!selected.size) throw new Error('Selecciona al menos una compra.')
    if (selected.size > 200) throw new Error('Puedes descargar hasta 200 compras por lote. Ajusta los filtros o la selección.')
    if (format === 'excel') {
      const documents = []
      for (const id of selected) {
        if (!mounted.current) return
        const document = await purchaseDocument(id, false)
        if (!mounted.current) return
        documents.push(document.detail)
      }
      const XLSX = (await import('xlsx-js-style')).default
      const data = XLSX.write(buildDetailedPurchasesWorkbook(documents), { type: 'array', bookType: 'xlsx' })
      triggerBrowserDownload(new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'detalle-compras.xlsx')
      return
    }
    const files: { name: string; data: Uint8Array }[] = []
    let byteSize = 0
    const addFile = (name: string, data: Uint8Array) => {
      byteSize += data.byteLength
      if (byteSize > 100 * 1024 * 1024) throw new Error('El lote supera 100 MB. Selecciona menos facturas para descargar.')
      files.push({ name, data })
    }
    const renderer = format !== 'xml' ? await import('../utils/purchaseInvoicePdf') : null
    for (const id of selected) {
      if (!mounted.current) return
      const document = await purchaseDocument(id, format !== 'pdf')
      if (!mounted.current) return
      const name = purchaseArchiveName(document.detail.invoiceNumber, document.detail.cufe)
      if (format !== 'pdf') {
        if (!document.xml) throw new Error('No se encontró el XML original de una compra seleccionada.')
        addFile(`${name}.xml`, new TextEncoder().encode(document.xml))
      }
      if (renderer) addFile(`${name}.pdf`, new Uint8Array(await (await renderer.generatePurchaseInvoicePdfBlob(document.detail)).arrayBuffer()))
    }
    if (mounted.current) triggerBrowserDownload(buildPurchasesZip(files), 'compras.zip')
  })
  if (!enabled) return <main className="my-purchases"><PageHeader title="Mis compras" /><ErrorMessage message="Esta empresa no tiene habilitado Mis compras. Solicita a administración que asigne el plan." /></main>
  return <main className="my-purchases">
    <PageHeader title="Mis compras" description="Consulta tus facturas y descarga su detalle en Excel o sus archivos en un ZIP." actions={<Button disabled={Boolean(busy) || loading || !account?.configured || account.expired || jobs.some(job => job.status !== 'DONE')} onClick={() => fileInput.current?.click()}>Cargar Excel DIAN</Button>} />
    <input ref={fileInput} type="file" accept=".xls,.xlsx" hidden onChange={event => { chooseFile(event.target.files?.[0]); event.target.value = '' }} />
    {error && <ErrorMessage message={error} />}
    {account && <section className="my-purchases__account"><div><strong>{account.name}</strong><span>{account.remaining == null ? 'Sin límite de facturas' : `${account.remaining} de ${account.documentLimit} facturas disponibles`}</span></div><div><span>{account.expiresAt ? `Vencimiento: ${new Date(account.expiresAt).toLocaleDateString('es-CO')}` : 'Vencimiento sin configurar'}</span><span>{account.priceCop == null ? 'Precio por definir' : formatCop(account.priceCop)}</span></div></section>}
    {account?.expired && <p className="my-purchases__notice" role="status">Tu plan está vencido. Puedes consultar y descargar tus compras; renueva para cargar nuevas facturas.</p>}
    {account && !account.configured && <p className="my-purchases__notice">Administración debe configurar el token de NextPyme de la empresa para consultar las facturas.</p>}
    <section className="my-purchases__card">
      <form className="my-purchases__filters" onSubmit={event => event.preventDefault()}>
        <label>Buscar factura o proveedor<input value={search} disabled={Boolean(busy)} onChange={event => { setSearch(event.target.value); setSelected(new Set()); setPage(1) }} placeholder="Número, nombre o NIT" /></label>
        <label>Desde<input type="date" value={filters.from} disabled={Boolean(busy)} onChange={event => changeFilters({ ...filters, from: event.target.value })} /></label>
        <label>Hasta<input type="date" value={filters.to} disabled={Boolean(busy)} onChange={event => changeFilters({ ...filters, to: event.target.value })} /></label>
      </form>
      <div className="my-purchases__actions"><span>{total} facturas · {selected.size} seleccionadas</span>
        <Button variant="outline" disabled={Boolean(busy) || loading || !total || total > 200} onClick={() => void run('Seleccionando…', async () => {
          const ids = new Set<string>(); let current = 1
          do { const result = await listPurchases(filters, current); result.items.forEach(row => ids.add(row.id)); if (current * result.limit >= result.total) break; current++ } while (current <= 10)
          if (mounted.current) setSelected(ids)
        })}>Seleccionar todas{total > 200 ? ' (máx. 200)' : ''}</Button>
        <Button disabled={!selected.size || Boolean(busy)} onClick={() => download('excel')}>Excel detallado</Button>
        <Button variant="outline" disabled={!selected.size || Boolean(busy)} onClick={() => download('pdf')}>PDF</Button>
        <Button variant="outline" disabled={!selected.size || Boolean(busy)} onClick={() => download('xml')}>XML</Button>
        <Button variant="outline" disabled={!selected.size || Boolean(busy)} onClick={() => download('both')}>PDF + XML</Button>
      </div>
      {busy && <p role="status">{busy}</p>}
      {loading && !rows.length ? <LoadingIndicator message="Cargando compras…" /> : <div className="my-purchases__table"><table><thead><tr><th><input ref={header} type="checkbox" aria-label="Seleccionar todas las facturas de esta página" disabled={!rows.length || Boolean(busy)} checked={rows.length > 0 && pageSelected === rows.length} onChange={event => { const next = new Set(selected); rows.forEach(row => event.target.checked ? next.add(row.id) : next.delete(row.id)); setSelected(next) }} /></th><th>Factura</th><th>Proveedor</th><th>Fecha</th><th>Total factura</th></tr></thead><tbody>
        {rows.map(row => <tr key={row.id}><td><input type="checkbox" aria-label={`Seleccionar factura ${row.invoice_number ?? row.cufe}`} checked={selected.has(row.id)} disabled={Boolean(busy)} onChange={event => { const next = new Set(selected); if (event.target.checked) next.add(row.id); else next.delete(row.id); setSelected(next) }} /></td><td>{row.invoice_number || 'Sin número'}</td><td>{row.supplier_name}<small>NIT {row.supplier_nit}</small></td><td>{row.issue_date?.slice(0, 10) || '—'}</td><td>${Number(row.total).toLocaleString('es-CO')} {row.currency || 'COP'}</td></tr>)}
        {!rows.length && <tr><td colSpan={5}>No hay compras con estos filtros. Carga el Excel de facturas recibidas de la DIAN para empezar.</td></tr>}
      </tbody></table></div>}
      {shouldShowTablePagination(total, 20) && <div className="my-purchases__pagination"><Button variant="outline" disabled={page === 1 || loading || Boolean(busy)} onClick={() => setPage(value => value - 1)}>Anterior</Button><span>{page} / {Math.ceil(total / 20)}</span><Button variant="outline" disabled={page * 20 >= total || loading || Boolean(busy)} onClick={() => setPage(value => value + 1)}>Siguiente</Button></div>}
      <p className="my-purchases__help">El Excel contiene una fila por ítem del XML. Los PDF son representaciones generadas desde el XML original. Volver a descargar una compra no consume cupo.</p>
    </section>
    {jobs[0] && <section className="my-purchases__card"><h2>Última carga</h2><p role="status">{jobs[0].status === 'DONE' ? 'Carga finalizada' : 'Consultando facturas…'} · {jobs[0].rows.filter(row => row.status === 'IMPORTED').length} nuevas · {jobs[0].rows.filter(row => row.status === 'REUSED').length} ya guardadas · {jobs[0].rows.filter(row => row.status === 'ERROR').length} con error</p>{jobs[0].rows.filter(row => row.status === 'ERROR').map(row => <p key={row.rowIndex}>Registro {row.rowIndex}: {row.issuerName} — {row.error}</p>)}</section>}
    <a href={buildWhatsappHref('Quiero información sobre el plan Mis compras.')} target="_blank" rel="noopener noreferrer">Consultar mi plan con un asesor</a>
    <Modal isOpen={Boolean(preview)} onClose={() => setPreview(null)} busy={Boolean(busy)} labelledBy="purchases-preview-title" size="lg">
      <h2 id="purchases-preview-title">Revisar compras para cargar</h2>
      {preview && error && <ErrorMessage message={error} />}
      {preview && <><p>Selecciona los registros válidos que quieres consultar. Máximo 200 facturas por archivo.</p><div className="my-purchases__table"><table><thead><tr><th><input type="checkbox" aria-label="Seleccionar todos los registros válidos" checked={preview.rows.some(row => !row.errors.length) && preview.rows.filter(row => !row.errors.length).every(row => previewSelected.has(row.rowIndex))} onChange={event => setPreviewSelected(new Set(event.target.checked ? preview.rows.filter(row => !row.errors.length).map(row => row.rowIndex) : []))} /></th><th>Registro</th><th>Proveedor</th><th>Resultado</th></tr></thead><tbody>{preview.rows.map(row => <tr key={row.rowIndex}><td><input type="checkbox" aria-label={`Seleccionar registro ${row.rowIndex}`} disabled={Boolean(busy) || Boolean(row.errors.length)} checked={previewSelected.has(row.rowIndex)} onChange={event => { const next = new Set(previewSelected); if (event.target.checked) next.add(row.rowIndex); else next.delete(row.rowIndex); setPreviewSelected(next) }} /></td><td>{row.rowIndex}</td><td>{row.issuerName}</td><td>{row.errors.join(' ') || 'Listo para cargar'}</td></tr>)}</tbody></table></div><Button disabled={Boolean(busy) || !previewSelected.size} onClick={() => void run('Iniciando carga…', async () => {
        await importPurchases(preview.file, [...previewSelected]); if (!mounted.current) return; setPreview(null); refresh(value => value + 1)
      })}>Cargar seleccionados ({previewSelected.size})</Button></>}
    </Modal>
  </main>
}
