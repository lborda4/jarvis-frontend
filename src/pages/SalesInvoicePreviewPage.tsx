import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import InvoicePdfPreview from '../components/InvoicePdfPreview'
import InvoiceAdjustmentBadges from '../components/InvoiceAdjustmentBadges'
import Button from '../components/Button'
import Banner from '../components/Banner'
import { invoiceDraftSendBlockReason, invoiceDraftStatusLabel } from '../utils/invoiceDraftStatus'
import LoadingIndicator from '../components/LoadingIndicator'
import PdfPreviewError from '../components/PdfPreviewError'
import DocumentPreviewActions from '../components/DocumentPreviewActions'
import InvoiceAttachmentAction from '../components/InvoiceAttachmentAction'
import DocumentEmailHistory from '../components/DocumentEmailHistory'
import SupportDocumentRetryButton from '../components/SupportDocumentRetryButton'
import type { DocumentEmailDelivery } from '../types/electronicDocument'
import type { InvoiceAttachment } from '../services/invoiceAttachmentService'
import { fetchJarvisInvoicePdfData } from '../services/jarvisService'
import { fetchInvoiceDraftPreview } from '../services/invoiceDraftPreviewService'
import { useAuth } from '../context/AuthContext'
import { jarvisPdfCopy, jarvisPdfKindFromFlags } from '../utils/jarvisPdfDocument'
import { formatJarvisDocumentNumber } from '../utils/jarvisDocumentNumber'
import { loadSalesInvoicePdfRenderer, PdfModuleLoadError } from '../utils/loadSalesInvoicePdfRenderer'

export default function SalesInvoicePreviewPage({
  supportDocument = false,
  creditNote = false,
  debitNote = false,
  adjustmentNote = false,
}: {
  supportDocument?: boolean
  creditNote?: boolean
  debitNote?: boolean
  adjustmentNote?: boolean
}) {
  const { id = '' } = useParams()
  const [searchParams] = useSearchParams()
  const isDraft = searchParams.get('borrador') === '1'
  const { user } = useAuth()
  const company = user?.company
  const navigate = useNavigate()
  const location = useLocation()
  const sendWarning = typeof location.state?.sendWarning === 'string' ? location.state.sendWarning : ''
  const fallback = jarvisPdfCopy(jarvisPdfKindFromFlags({ supportDocument, creditNote, debitNote, adjustmentNote }))
  const companyId = user?.company?.id
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ key: string; url: string; number: string; displayNumber: string; documentLabel: string; listPath: string; kind: string; isDemo: boolean; code: string; codeLabel: string; attachment?: InvoiceAttachment; emailDeliveries: DocumentEmailDelivery[]; sendBlockReason: string; reservationStatus?: string } | null>(null)
  const [failure, setFailure] = useState<{ key: string; reload: boolean } | null>(null)
  const key = `${companyId}:${id}:${isDraft}:${attempt}`
  useEffect(() => {
    let active = true
    let url: string | undefined
    async function load() {
      let stage = 'carga de datos y generador'
      try {
        if (isDraft && !company) return
        const expectedKind = jarvisPdfKindFromFlags({ supportDocument, creditNote, debitNote, adjustmentNote })
        const [draftPreview, issuedData, renderer] = await Promise.all([
          isDraft ? fetchInvoiceDraftPreview(id, expectedKind, company!) : Promise.resolve(null),
          isDraft ? Promise.resolve(null) : fetchJarvisInvoicePdfData(id),
          loadSalesInvoicePdfRenderer(),
        ])
        if (!active) return
        const data = draftPreview ?? issuedData!
        stage = 'generación del PDF'
        const blob = await renderer.generateSalesInvoicePdf(data)
        if (!active) return
        stage = 'apertura de la vista previa'
        url = URL.createObjectURL(blob)
        const kind = data.documentKind ?? jarvisPdfKindFromFlags({ supportDocument, creditNote, debitNote, adjustmentNote })
        const copy = { ...jarvisPdfCopy(kind), ...(data.isDemo ? { uniqueCode: 'Código de simulación' } : {}) }
        const reservationStatus = draftPreview?.draftNumbering?.status
        setResult({ reservationStatus, key, url, number: data.invoiceNumber || id, displayNumber: isDraft || !data.invoiceNumber ? data.invoiceNumber || id : formatJarvisDocumentNumber(data.prefix, data.invoiceNumber), documentLabel: isDraft ? `${copy.shortTitle} · ${invoiceDraftStatusLabel(reservationStatus)}` : copy.shortTitle, listPath: copy.listPath, kind, isDemo: data.isDemo === true, code: data.cufe ?? '', codeLabel: copy.uniqueCode, attachment: data.attachment, emailDeliveries: data.emailDeliveries ?? [], sendBlockReason: isDraft ? invoiceDraftSendBlockReason(reservationStatus) : '' })
      } catch (error) {
        if (active) {
          console.error('[Jarvis PDF] Falló la preparación de la factura.', { documentId: id, stage }, error)
          setFailure({ key, reload: error instanceof PdfModuleLoadError })
        }
      }
    }
    void load()
    return () => { active = false; if (url) URL.revokeObjectURL(url) }
  }, [id, key, supportDocument, creditNote, debitNote, adjustmentNote, fallback.shortTitle, isDraft, company])
  const current = result?.key === key ? result : null
  const error = failure?.key === key
  const listPath = current?.listPath ?? fallback.listPath
  const editPath = `${listPath}/${supportDocument ? 'nuevo' : 'nueva'}?borrador=${encodeURIComponent(id)}`
  return <main className="integration-page sales-invoice-preview">
    <Link to={listPath}>← Volver a la lista</Link>
    {sendWarning && <Banner variant="warning" message={sendWarning} />}
    {current?.sendBlockReason && <Banner variant="warning" message={current.sendBlockReason} />}
    {isDraft && current?.kind === 'SUPPORT_DOCUMENT' && current.reservationStatus === 'UNCERTAIN' && <SupportDocumentRetryButton draftId={id} onReopened={() => navigate(editPath)} />}
    {error ? <PdfPreviewError onRetry={() => {
      if (failure?.reload) window.location.reload()
      else setAttempt(value => value + 1)
    }} />
      : current ? <InvoicePdfPreview standalone number={current.number} displayNumber={current.displayNumber} documentLabel={current.documentLabel} documentCode={current.code} codeLabel={current.codeLabel} pdfUrl={current.url} onClose={() => navigate(listPath)}
        titleBadge={!isDraft && !current.isDemo && !company?.isDemo && ['ELECTRONIC_INVOICE', 'SUPPORT_DOCUMENT'].includes(current.kind) && <InvoiceAdjustmentBadges key={`${companyId}:${id}`} id={id} />}
        footer={!isDraft && <DocumentEmailHistory deliveries={current.emailDeliveries} />}
        actions={<>{isDraft ? !current.sendBlockReason && <><Link className="invoice-pdf__download" to={editPath}>Editar</Link><Button writeAction onClick={() => navigate(editPath, { state: { sendDraftToDian: id } })}>Enviar a la DIAN</Button></> : <DocumentPreviewActions key={`${companyId}:${id}`} id={id} number={current.number} kind={current.kind} isDemo={current.isDemo || company?.isDemo === true} onEmailSent={delivery => setResult(previous => previous?.key === key ? { ...previous, emailDeliveries: [...previous.emailDeliveries, delivery] } : previous)} />}{current.attachment && <InvoiceAttachmentAction key={`attachment:${companyId}:${id}`} id={id} draft={isDraft} attachment={current.attachment} />}</>} />
      : <LoadingIndicator message={`Preparando el PDF de ${fallback.shortTitle.toLowerCase()}…`} />}
  </main>
}
