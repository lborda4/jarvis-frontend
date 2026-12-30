import { peekCachedQuery } from '../services/queryCache'
import { shouldShowTablePagination } from '../utils/tablePagination'
import { invoiceDraftSendBlockReason, invoiceDraftStatusLabel } from '../utils/invoiceDraftStatus'
import { formatJarvisDocumentNumber } from '../utils/jarvisDocumentNumber'
import PageHeader from '../components/PageHeader'
import CreationTutorial from '../components/CreationTutorial'
import { deleteInvoiceDraft } from '../services/invoiceDraftService'
import { readActiveSupportDraft } from '../services/activeSupportDraft'
import SupportDocumentRetryButton from '../components/SupportDocumentRetryButton'
import DateRangeFilter from '../components/DateRangeFilter'
import InvoiceNoteActions from '../components/InvoiceNoteActions'
import DocumentEmailModal, { MailIcon } from '../components/DocumentEmailModal'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../components/Button'
import ErrorMessage from '../components/ErrorMessage'
import LoadingIndicator from '../components/LoadingIndicator'
import { ImportIcon, PlusIcon } from '../components/icons/ImportIcons'
import { SALES_INVOICE_BULK_IMPORT_ENABLED, SUPPORT_DOCUMENT_BULK_IMPORT_ENABLED } from '../constants/featureFlags'
import { getApiErrorMessage } from '../services/apiClient'
import { fetchJarvisInvoicePdfData, fetchJarvisInvoiceXml } from '../services/jarvisService'
import { loadSalesInvoicePdfRenderer } from '../utils/loadSalesInvoicePdfRenderer'
import { triggerBrowserDownload } from '../utils/downloadFile'
import { jarvisHistoryQueryKey, fetchJarvisCreditNotes, fetchJarvisDebitNotes, fetchJarvisSalesInvoices, fetchJarvisSupportCreditNotes, fetchJarvisSupportInvoices, type JarvisSalesInvoiceList } from '../services/jarvisService'
import './SalesInvoiceListPage.css'


function InvoiceIcon() {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5Z" strokeLinejoin="round"/><path d="M14 3v5h5M8 12h8M8 16h5" strokeLinecap="round"/></svg>
}

function ViewIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
}

function displayDate(date: string) {
  if (!date) return '—'
  return new Date(`${date}T12:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
}

function displayTotal(invoice: JarvisSalesInvoiceList['items'][number], netPayable: boolean) {
  const total = netPayable ? invoice.netPayable ?? invoice.total : invoice.total
  return total != null && total !== '' && Number.isFinite(Number(total))
    ? Number(total).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '—'
}

function displaySentTime(sentAt: string) {
  if (!sentAt || !/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(sentAt)) return null
  const date = new Date(sentAt)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).format(date)
}

function SentTime({ sentAt }: { sentAt: string }) {
  const time = displaySentTime(sentAt)
  return time ? <span className="sales-history__muted" title="Hora de envío en Colombia"><time dateTime={sentAt}>{time} (COL)</time></span> : null
}

function AdjustmentStatus({ invoice }: { invoice: JarvisSalesInvoiceList['items'][number] }) {
  if (invoice.status === 'SAVED' || !invoice.adjustmentStatus || invoice.adjustmentStatus === 'NONE') {
    return <span className="sales-history__muted">—</span>
  }
  const groups = [
    { kind: 'credit', label: 'nota crédito', path: '/nota-credito', notes: invoice.relatedCreditNotes ?? [], present: invoice.adjustmentStatus === 'CREDIT_NOTE' || invoice.adjustmentStatus === 'CREDIT_AND_DEBIT' },
    { kind: 'debit', label: 'nota débito', path: '/nota-debito', notes: invoice.relatedDebitNotes ?? [], present: invoice.adjustmentStatus === 'DEBIT_NOTE' || invoice.adjustmentStatus === 'CREDIT_AND_DEBIT' },
  ]
  return <div className="sales-history__adjustments">{groups.filter(group => group.present).map(group => {
    const notes = [...new Map(group.notes.map(note => [note.id, note])).values()]
    const className = 'sales-history__status sales-history__status--adjusted'
    const links = notes.map(note => {
      const number = formatJarvisDocumentNumber(note.prefix, note.number)
      return <Link key={note.id} className={notes.length === 1 ? className : undefined} to={`${group.path}/${encodeURIComponent(note.id)}/visualizar`} aria-label={`Ver ${group.label} ${number}`}>
        {notes.length === 1 ? `Con ${group.label} · ${number}` : number}
      </Link>
    })
    return notes.length === 1 ? <span key={group.kind}>{links}</span>
      : <span key={group.kind} className={className}>Con {group.label}{links.length > 0 && <> · <span className="sales-history__adjustment-links">{links}</span></>}</span>
  })}</div>
}

export default function SalesInvoiceListPage({ supportDocument = false, creditNote = false, debitNote = false, adjustmentNote = false }: { supportDocument?: boolean; creditNote?: boolean; debitNote?: boolean; adjustmentNote?: boolean }) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const urlSearch = searchParams.get('buscar')?.trim() ?? ''
  const previousUrlSearch = useRef(urlSearch)
  const newPath = debitNote ? '/nota-debito/nueva' : adjustmentNote ? '/nota-ajuste/nueva' : creditNote ? '/nota-credito/nueva' : supportDocument ? '/documento-soporte/nuevo' : '/factura-venta/nueva'
  const plural = debitNote ? 'notas débito' : adjustmentNote ? 'notas de ajuste' : creditNote ? 'notas crédito' : supportDocument ? 'documentos soporte' : 'facturas'
  const newLabel = debitNote ? 'Nueva nota débito' : adjustmentNote ? 'Nueva nota de ajuste' : creditNote ? 'Nueva nota crédito' : supportDocument ? 'Nuevo documento soporte' : 'Nueva factura'
  const codeLabel = (creditNote || debitNote) ? 'CUDE' : (supportDocument || adjustmentNote) ? 'CUDS' : 'CUFE'
  const isNoteList = creditNote || debitNote || adjustmentNote
  const partyLabel = supportDocument || adjustmentNote ? 'Proveedor' : 'Cliente'
  const [search, setSearch] = useState(urlSearch)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [filters, setFilters] = useState({ search: urlSearch, from: '', to: '', page: 1 })
  const [revision, setRevision] = useState(0)
  const cached = peekCachedQuery<JarvisSalesInvoiceList>(jarvisHistoryQueryKey(debitNote ? 'debit' : adjustmentNote ? 'adjustment' : creditNote ? 'credit' : supportDocument))
  const refreshRequested = useRef(false)
  const [data, setData] = useState<JarvisSalesInvoiceList>(() => cached ?? { items: [], total: 0, page: 1, pageSize: 20 })
  const [isLoading, setIsLoading] = useState(!cached)
  const [error, setError] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState('')
  const downloadInProgress = useRef(false)
  const [emailDocument, setEmailDocument] = useState<JarvisSalesInvoiceList['items'][number] | null>(null)
  const isSalesInvoice = !supportDocument && !creditNote && !debitNote && !adjustmentNote
  const canImport = !isNoteList && (supportDocument ? SUPPORT_DOCUMENT_BULK_IMPORT_ENABLED : SALES_INVOICE_BULK_IMPORT_ENABLED)
  const showNoteActions = isSalesInvoice || supportDocument
  const listPath = debitNote ? '/nota-debito' : adjustmentNote ? '/nota-ajuste' : creditNote ? '/nota-credito' : supportDocument ? '/documento-soporte' : '/factura-venta'
  const documentLabel = debitNote ? 'nota débito' : adjustmentNote ? 'nota de ajuste' : creditNote ? 'nota crédito' : supportDocument ? 'documento' : 'factura'

  const downloadPdf = async (id: string) => {
    if (downloadInProgress.current) return
    downloadInProgress.current = true
    setDownloadingId(id); setDownloadError('')
    try {
      const [invoice, renderer] = await Promise.all([fetchJarvisInvoicePdfData(id), loadSalesInvoicePdfRenderer()])
      const blob = await renderer.generateSalesInvoicePdf(invoice)
      const number = (invoice.invoiceNumber || id).replace(/[^a-zA-Z0-9_-]/g, '_')
      triggerBrowserDownload(blob, `Factura-${number}.pdf`)
    } catch (failure) {
      setDownloadError(getApiErrorMessage(failure, 'No se pudo descargar el PDF. Intenta nuevamente.'))
    } finally { downloadInProgress.current = false; setDownloadingId(null) }
  }

  const downloadXml = async (id: string, number: string) => {
    if (downloadInProgress.current) return
    downloadInProgress.current = true
    setDownloadingId(id); setDownloadError('')
    try {
      const blob = await fetchJarvisInvoiceXml(id)
      triggerBrowserDownload(blob, `Factura-${number.replace(/[^a-zA-Z0-9_-]/g, '_') || 'venta'}.xml`)
    } catch (failure) {
      setDownloadError(getApiErrorMessage(failure, 'No se pudo descargar el XML. Intenta nuevamente.'))
    } finally { downloadInProgress.current = false; setDownloadingId(null) }
  }

  useEffect(() => {
    if (previousUrlSearch.current === urlSearch) return
    previousUrlSearch.current = urlSearch
    setSearch(urlSearch); setFrom(''); setTo(''); setIsLoading(true); setExpandedId(null)
    setFilters({ search: urlSearch, from: '', to: '', page: 1 })
  }, [urlSearch])

  useEffect(() => {
    let active = true
    const fetchHistory = debitNote ? fetchJarvisDebitNotes : adjustmentNote ? fetchJarvisSupportCreditNotes : creditNote ? fetchJarvisCreditNotes : supportDocument ? fetchJarvisSupportInvoices : fetchJarvisSalesInvoices
    const force = refreshRequested.current
    refreshRequested.current = false
    fetchHistory(filters, { force }).then((response) => {
      if (active) setData(response)
    }).catch((failure) => {
      if (active) setError(getApiErrorMessage(failure, 'No pudimos cargar el historial. Intenta nuevamente.'))
    }).finally(() => { if (active) setIsLoading(false) })
    return () => { active = false }
  }, [filters, revision, supportDocument, creditNote, debitNote, adjustmentNote])

  const reload = () => { refreshRequested.current = true; setIsLoading(true); setError(null); setRevision((current) => current + 1) }
  const removeSaved = async (id: string) => {
    setDeletingId(id)
    try {
      await deleteInvoiceDraft(id)
      if (data.items.length === 1 && filters.page > 1) setFilters(current => ({ ...current, page: current.page - 1 }))
      reload()
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo eliminar el documento guardado.')) }
    finally { setDeletingId(null) }
  }
  const applyFilters = (event: FormEvent) => {
    event.preventDefault()
    if (from && to && from > to) { setError('La fecha inicial no puede ser posterior a la fecha final.'); return }
    setIsLoading(true); setError(null); setExpandedId(null)
    setFilters({ search: search.trim(), from, to, page: 1 })
    previousUrlSearch.current = search.trim()
    const next = new URLSearchParams(searchParams)
    if (search.trim()) next.set('buscar', search.trim()); else next.delete('buscar')
    setSearchParams(next)
  }
  const clearFilters = () => {
    setSearch(''); setFrom(''); setTo(''); setError(null); setIsLoading(true); setExpandedId(null)
    setFilters({ search: '', from: '', to: '', page: 1 })
    previousUrlSearch.current = ''
    const next = new URLSearchParams(searchParams); next.delete('buscar'); setSearchParams(next)
  }
  const changePage = (page: number) => {
    setIsLoading(true); setError(null); setExpandedId(null)
    setFilters((current) => ({ ...current, page }))
  }
  const hasFilters = Boolean(filters.search || filters.from || filters.to)
  const activeSupportDraft = supportDocument ? readActiveSupportDraft() : null
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize))

  return <main className="sales-history integration-page">
    <PageHeader
      title={debitNote ? 'Notas débito' : adjustmentNote ? 'Notas de ajuste' : creditNote ? 'Notas crédito' : supportDocument ? 'Documentos soporte' : 'Facturas de venta'}
      description={`Consulta tus ${plural} y crea ${supportDocument ? 'uno nuevo' : 'una nueva'} cuando lo necesites.`}
      actions={<>
        {(isSalesInvoice || creditNote) && <CreationTutorial kind={creditNote ? 'credit' : 'sales'} />}
        {canImport && (supportDocument
          ? <Link className="btn btn--outline btn--md" to="/documento-soporte/importar"><ImportIcon />Importar documentos soporte</Link>
          : <Link className="btn btn--outline btn--md" to="/factura-venta/importar"><ImportIcon />Importar facturas de venta</Link>)}
        {activeSupportDraft && <Link className="sales-history__new" to={`${newPath}?borrador=${encodeURIComponent(activeSupportDraft)}`}>Continuar documento pendiente</Link>}
        <Link className={activeSupportDraft ? 'btn btn--outline btn--md' : 'sales-history__new'} to={supportDocument ? `${newPath}?nuevo=1` : newPath}>{!isNoteList && <PlusIcon />}{activeSupportDraft ? 'Crear otro' : newLabel}</Link>
      </>}
    />
    {downloadingId && <LoadingIndicator message="Preparando descarga del PDF…" />}
    {downloadError && <ErrorMessage message={downloadError} />}

    <section className="sales-history__card integration-card" aria-label={`Historial de ${plural}`}>
      <div className="sales-history__heading integration-card-header">
        <div><h2>{isNoteList ? 'Notas' : supportDocument ? 'Documentos' : 'Facturas'} <span className="sales-history__count">{isLoading || error ? '—' : data.total}</span></h2><p>Los documentos más recientes aparecen primero.</p></div>
        <Button variant="outline" className="sales-history__refresh" type="button" disabled={isLoading} onClick={reload}>↻ Actualizar</Button>
      </div>

      <form className="sales-history__filters integration-filters" onSubmit={applyFilters}>
        <label className="sales-history__search">Buscar documento<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={(creditNote || debitNote) ? "Número, cliente, documento o CUDE" : (supportDocument || adjustmentNote) ? "Número, proveedor, documento o CUDS" : "Número, cliente, documento o CUFE"} /></label>
        <DateRangeFilter from={from} to={to} disabled={isLoading} onApply={range => { setFrom(range.dateFrom ?? ''); setTo(range.dateTo ?? '') }} />
        <Button type="submit" variant="primary" disabled={isLoading}>Buscar</Button>
        {hasFilters && <Button type="button" variant="ghost" disabled={isLoading} onClick={clearFilters}>Limpiar</Button>}
      </form>

      <div aria-live="polite" aria-busy={isLoading}>
        {error ? <div className="sales-history__empty"><ErrorMessage message={error} /><Button variant="outline" onClick={reload}>Reintentar</Button></div>
          : isLoading ? <div className="sales-history__loading"><LoadingIndicator message="Cargando historial..." /></div>
          : data.items.length === 0 ? <div className="sales-history__empty">
            <span className="sales-history__empty-icon"><InvoiceIcon /></span>
            <h3>{hasFilters ? `No encontramos ${plural} con esos filtros` : 'Tu historial comienza aquí'}</h3>
            <p>{hasFilters ? `Prueba otro número, tercero, ${codeLabel} o rango de fechas.` : 'Los documentos aparecerán en este listado.'}</p>
            {hasFilters ? <Button variant="outline" onClick={clearFilters}>Limpiar filtros</Button> : <Link className="sales-history__new" to={supportDocument ? `${newPath}?nuevo=1` : newPath}>{newLabel}</Link>}
          </div> : <>
            <div className="sales-history__table-wrap" role="region" aria-label={`Tabla de ${plural}`} tabIndex={0}><table className={`integration-table${isSalesInvoice ? ' sales-history__table--sales' : ''}`}>
              <colgroup>
                <col className="sales-history__col--number" /><col className="sales-history__col--date" />
                <col className="sales-history__col--customer" /><col className="sales-history__col--amount" />
                <col className="sales-history__col--status" />{isSalesInvoice && <col className="sales-history__col--adjustment" />}
                <col className="sales-history__col--actions" />
              </colgroup>
              <thead><tr><th>{debitNote ? 'Nota débito' : adjustmentNote ? 'Nota de ajuste' : creditNote ? 'Nota crédito' : supportDocument ? 'Documento soporte' : 'Factura'}</th><th>Fecha de emisión</th><th>{partyLabel}</th><th className="sales-history__amount">{isSalesInvoice ? 'Neto a pagar' : 'Total'}</th><th className="sales-history__state-cell">Estado</th>{isSalesInvoice && <th className="sales-history__state-cell">Estado de ajuste</th>}<th>Acciones</th></tr></thead>
              <tbody>{data.items.map((invoice) => <tr key={invoice.id}>
                <td data-label={isNoteList ? 'Nota' : supportDocument ? 'Documento soporte' : 'Factura'}>{!invoice.number ? <span className="sales-history__muted">—</span> : <strong className="sales-history__number">{formatJarvisDocumentNumber(invoice.prefix, invoice.number)}</strong>}
                  {invoice.cufe && <><button type="button" className="sales-history__detail" aria-expanded={expandedId === invoice.id} onClick={() => setExpandedId(expandedId === invoice.id ? null : invoice.id)}>{expandedId === invoice.id ? `Ocultar ${codeLabel}` : `Ver ${codeLabel}`}</button>{expandedId === invoice.id && <p className="sales-history__cufe">{invoice.cufe}</p>}</>}
                </td>
                <td data-label="Fecha de emisión">{displayDate(invoice.issueDate)}{invoice.status === 'SENT' && <SentTime sentAt={invoice.sentAt} />}</td>
                <td data-label={partyLabel}><strong>{invoice.customerName || '—'}</strong><span className="sales-history__muted">{invoice.customerIdentification}</span></td>
                <td data-label={isSalesInvoice ? 'Neto a pagar' : 'Total'} className="sales-history__amount"><strong>{displayTotal(invoice, isSalesInvoice)}</strong><span className="sales-history__muted">{invoice.currency}</span></td>
                <td data-label="Estado" className="sales-history__state-cell"><span className={`sales-history__status${invoice.status === 'SAVED' ? ' sales-history__status--draft' : ''}`} title={invoice.status === 'SAVED' ? invoiceDraftSendBlockReason(invoice.reservationStatus ?? undefined) : undefined}>{invoice.status === 'SAVED' ? invoiceDraftStatusLabel(invoice.reservationStatus ?? undefined) : `${supportDocument ? 'Enviado' : 'Enviada'} a DIAN`}</span></td>
                {isSalesInvoice && <td data-label="Estado de ajuste" className="sales-history__state-cell"><AdjustmentStatus invoice={invoice} /></td>}
                <td data-label="Acciones" className="sales-history__actions-cell"><div className="sales-history__actions">
                  {invoice.status === 'SAVED' ? <>
                    <Link className="sales-history__view" to={`${listPath}/${encodeURIComponent(invoice.id)}/visualizar?borrador=1`} title="Visualizar" aria-label={`Visualizar ${documentLabel} sin enviar`}><ViewIcon /></Link>
                    {supportDocument && invoice.reservationStatus === 'UNCERTAIN' && <SupportDocumentRetryButton draftId={invoice.id} onReopened={() => navigate(`${newPath}?borrador=${encodeURIComponent(invoice.id)}`)} />}
                    {!invoiceDraftSendBlockReason(invoice.reservationStatus ?? undefined) && <>
                    <Link className="sales-history__view" to={`${newPath}?borrador=${encodeURIComponent(invoice.id)}`} title="Editar" aria-label={`Editar ${documentLabel} sin enviar`}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m16 3 5 5L8 21H3v-5L16 3ZM13 6l5 5" strokeLinecap="round" strokeLinejoin="round" /></svg></Link>
                    <button type="button" className="sales-history__view" title={deletingId === invoice.id ? 'Eliminando...' : 'Eliminar'} aria-label={`Eliminar ${documentLabel} sin enviar`} aria-busy={deletingId === invoice.id} disabled={deletingId !== null} onClick={() => void removeSaved(invoice.id)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
                    </>}
                  </> : <>
                  <Link className="sales-history__view" to={`${listPath}/${encodeURIComponent(invoice.id)}/visualizar`} title="Visualizar" aria-label={`Visualizar ${documentLabel} ${formatJarvisDocumentNumber(invoice.prefix, invoice.number)}`}>
                    <ViewIcon />
                  </Link>
                  <button type="button" className="sales-history__view" title="Enviar correo" aria-label={`Enviar correo ${documentLabel} ${formatJarvisDocumentNumber(invoice.prefix, invoice.number)}`} onClick={() => setEmailDocument(invoice)}><MailIcon /></button>
                  {showNoteActions && <InvoiceNoteActions supportDocument={supportDocument} invoiceId={invoice.id} number={invoice.number.startsWith(invoice.prefix) ? invoice.number : `${invoice.prefix}${invoice.number}`}
                    onDownload={isSalesInvoice ? () => void downloadPdf(invoice.id) : undefined}
                    onDownloadXml={isSalesInvoice ? () => void downloadXml(invoice.id, invoice.number.startsWith(invoice.prefix) ? invoice.number : `${invoice.prefix}${invoice.number}`) : undefined} downloadDisabled={Boolean(downloadingId)} />}
                  </>}
                </div></td>
              </tr>)}</tbody>
            </table></div>
            {shouldShowTablePagination(data.total,data.pageSize) && <footer className="sales-history__pagination"><span>{(data.page - 1) * data.pageSize + 1}–{Math.min(data.page * data.pageSize, data.total)} de {data.total} {plural}</span><div><button type="button" disabled={data.page <= 1} onClick={() => changePage(data.page - 1)}>Anterior</button><span>{data.page} / {pages}</span><button type="button" disabled={data.page >= pages} onClick={() => changePage(data.page + 1)}>Siguiente</button></div></footer>}
          </>}
      </div>
    </section>
    {emailDocument && <DocumentEmailModal key={emailDocument.id} id={emailDocument.id} number={emailDocument.number.startsWith(emailDocument.prefix) ? emailDocument.number : `${emailDocument.prefix}${emailDocument.number}`} documentLabel={documentLabel} partyLabel={partyLabel} onClose={() => setEmailDocument(null)} />}
  </main>
}
