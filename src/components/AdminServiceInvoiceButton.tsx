import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fetchServiceInvoiceContext, prepareServiceInvoice, suggestedServiceProduct, type ServiceInvoiceContext, type ServiceInvoiceDocument, type ServiceInvoiceReference } from '../services/adminServiceInvoicing'
import { getApiErrorMessage } from '../services/apiClient'
import { fetchInvoiceDraft, saveInvoiceDraft } from '../services/invoiceDraftService'
import { fetchInvoiceDraftPreview } from '../services/invoiceDraftPreviewService'
import { fetchJarvisInvoicePdfData } from '../services/jarvisService'
import { loadSalesInvoicePdfRenderer } from '../utils/loadSalesInvoicePdfRenderer'
import type { InvoiceDraftState } from '../types/invoiceDraft'
import { formatCop } from '../utils/adminPlan'
import { invoiceDraftSendBlockReason } from '../utils/invoiceDraftStatus'
import Button from './Button'
import Modal from './Modal'
import ErrorMessage from './ErrorMessage'
import LoadingIndicator from './LoadingIndicator'
import InvoicePdfPreview from './InvoicePdfPreview'
import DocumentEmailModal from './DocumentEmailModal'
import './AdminServiceInvoiceButton.css'

function ServiceInvoiceModal({ reference, onClose }: { reference: ServiceInvoiceReference; onClose: () => void }) {
  const { user, switchCompany } = useAuth()
  const navigate = useNavigate()
  const [context, setContext] = useState<ServiceInvoiceContext | null>(null)
  const [selections, setSelections] = useState<{ productId: string; priceId: string }[]>([])
  const [email, setEmail] = useState(''), [address, setAddress] = useState(''), [documentType, setDocumentType] = useState('NIT')
  const [municipality, setMunicipality] = useState(''), [method, setMethod] = useState('')
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [emailOpen, setEmailOpen] = useState(false)
  const [preview, setPreview] = useState<{ url: string; number: string; document: ServiceInvoiceDocument; sendBlockReason: string } | null>(null)
  const working = useRef(false), pdfUrl = useRef<string | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    fetchServiceInvoiceContext(reference, controller.signal).then(data => {
      if (controller.signal.aborted) return
      setContext(data); setEmail(data.buyer.email); setAddress(data.buyer.address); setDocumentType(data.buyer.documentType)
      setMunicipality(String(data.buyer.municipalityId ?? '')); setMethod(data.methods.find(m => m.name.toLowerCase().includes('transferencia'))?.id ?? data.methods[0]?.id ?? '')
      setSelections(data.purchases.map(purchase => { const p = suggestedServiceProduct(purchase, data.products); return { productId: p?.id ?? '', priceId: p?.prices[0]?.id ?? '' } }))
    }).catch(failure => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure, 'No se pudo preparar la facturación.')) })
    return () => { controller.abort(); if (pdfUrl.current) URL.revokeObjectURL(pdfUrl.current) }
  }, [reference])
  const run = async (work: () => Promise<void>) => {
    if (working.current) return
    working.current = true; setBusy(true); setError('')
    try { await work() } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo preparar la factura. El pago registrado se conserva.')) }
    finally { working.current = false; setBusy(false) }
  }
  const showPreview = () => void run(async () => {
    if (!context) return
    const result = context.document ? { issuer: context.issuer, document: context.document } : await prepareServiceInvoice(reference, {
      selections, recipientEmail: email, documentType, address, municipalityId: Number(municipality), paymentMethodId: method,
    })
    // Keep the identity even when switching companies or loading the PDF fails; retry reopens this draft.
    setContext(current => current ? { ...current, document: result.document } : current)
    if (user?.company?.id !== result.issuer.id) await switchCompany(result.issuer.id)
    const [data, renderer] = await Promise.all([
      result.document.issued ? fetchJarvisInvoicePdfData(result.document.id) : fetchInvoiceDraftPreview(result.document.id, 'ELECTRONIC_INVOICE', result.issuer),
      loadSalesInvoicePdfRenderer(),
    ])
    let sendBlockReason = ''
    if (!result.document.issued) {
      const draft = await fetchInvoiceDraft<InvoiceDraftState>(result.document.id)
      setEmail(draft.state.recipientEmail ?? context.buyer.email)
      sendBlockReason = invoiceDraftSendBlockReason(draft.numbering?.status)
    }
    const blob = await renderer.generateSalesInvoicePdf(data)
    if (pdfUrl.current) URL.revokeObjectURL(pdfUrl.current)
    pdfUrl.current = URL.createObjectURL(blob)
    setPreview({ url: pdfUrl.current, number: data.invoiceNumber || 'Borrador', document: result.document, sendBlockReason })
  })
  const continueInJarvis = (emit: boolean) => void run(async () => {
    if (!context || !preview || preview.document.issued || preview.sendBlockReason) return
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new Error('Revisa el correo de envío.')
    if (user?.company?.id !== context.issuer.id) await switchCompany(context.issuer.id)
    const draft = await fetchInvoiceDraft<InvoiceDraftState>(preview.document.id)
    const blockReason = invoiceDraftSendBlockReason(draft.numbering?.status)
    if (blockReason) { setPreview(current => current ? { ...current, sendBlockReason: blockReason } : current); return }
    await saveInvoiceDraft(preview.document.id, 'ELECTRONIC_INVOICE', { ...draft.state, recipientEmail: email.trim(), adminServiceInvoice: true })
    navigate(`/factura-venta/nueva?borrador=${encodeURIComponent(preview.document.id)}`, emit ? { state: { sendDraftToDian: preview.document.id } } : undefined)
    onClose()
  })
  return <>
    <Modal isOpen busy={busy} labelledBy="service-invoice-title" size={preview ? 'lg' : 'md'} className={`service-invoice${preview ? ' service-invoice--preview' : ''}`} onClose={onClose}>
      <h2 id="service-invoice-title">Facturación</h2>
      {!context ? !error && <LoadingIndicator message="Consultando cliente y catálogo de Jarvis…" /> : <>
        <p className="service-invoice__issuer">Emisor: <strong>{context.issuer.name}</strong></p>
        <p><strong>{context.buyer.name}</strong> · {context.buyer.documentNumber}</p>
        {preview ? <>
          {!preview.document.issued && <label className="service-invoice__field">Correo de envío<input type="email" value={email} disabled={busy} onChange={e => setEmail(e.target.value)} /><small>Puedes cambiarlo para esta factura sin modificar el correo del tercero.</small></label>}
          <InvoicePdfPreview standalone documentLabel={preview.document.issued ? 'Factura' : 'Borrador de factura'} number={preview.number} pdfUrl={preview.url} onClose={onClose} />
          {preview.sendBlockReason && <p role="status">{preview.sendBlockReason}</p>}
          <div className="service-invoice__actions">{preview.document.issued ? <Button onClick={() => setEmailOpen(true)}>Enviar correo</Button> : !preview.sendBlockReason && <>
            <Button variant="outline" disabled={busy} onClick={() => continueInJarvis(false)}>Editar en Jarvis</Button>
            <Button disabled={busy} onClick={() => continueInJarvis(true)}>{busy ? 'Preparando…' : 'Emitir y enviar factura'}</Button>
          </>}</div>
        </> : <form onSubmit={e => { e.preventDefault(); showPreview() }}>
          {context.document ? <p>Esta compra ya tiene {context.document.issued ? 'una factura emitida' : 'un borrador guardado'}. Se abrirá el mismo documento.</p> : <>
            {context.purchases.map((purchase, index) => {
              const selection = selections[index], product = context.products.find(p => p.id === selection?.productId)
              return <fieldset className="service-invoice__purchase" disabled={busy} key={index}><legend>{purchase.name} · Pagado: {formatCop(purchase.amountCop)}</legend>
                <label className="service-invoice__field">Producto del catálogo<select required value={selection?.productId ?? ''} onChange={e => {
                  const product = context.products.find(p => p.id === e.target.value)
                  setSelections(rows => rows.map((row, i) => i === index ? { productId: e.target.value, priceId: product?.prices[0]?.id ?? '' } : row))
                }}><option value="">Seleccionar producto</option>{context.products.map(p => <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>)}</select></label>
                {product && <><p>{product.description || product.name}</p><label className="service-invoice__field">Precio guardado<select required value={selection.priceId} onChange={e => setSelections(rows => rows.map((row, i) => i === index ? { ...row, priceId: e.target.value } : row))}>
                  <option value="">Seleccionar precio</option>{product.prices.map(p => <option key={p.id} value={p.id}>{p.name} · {formatCop(p.price)} {product.priceIncludesIva ? '(IVA incluido)' : '(antes de impuestos)'}</option>)}</select></label></>}
              </fieldset>
            })}
            <label className="service-invoice__field">Medio de pago recibido<select required disabled={busy} value={method} onChange={e => setMethod(e.target.value)}><option value="">Seleccionar</option>{context.methods.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
            <label className="service-invoice__field">Correo de envío<input required type="email" maxLength={254} disabled={busy} value={email} onChange={e => setEmail(e.target.value)} /></label>
            {!context.buyer.existing && <>
              <p>Se creará este cliente como tercero de JARVIS COLOMBIA con los datos registrados. Completa la información faltante.</p>
              <label className="service-invoice__field">Tipo de documento<select value={documentType} disabled={busy} onChange={e => setDocumentType(e.target.value)}><option value="NIT">NIT</option><option value="CC">Cédula de ciudadanía</option></select></label>
              <label className="service-invoice__field">Dirección<input required maxLength={255} disabled={busy} value={address} onChange={e => setAddress(e.target.value)} /></label>
              <label className="service-invoice__field">Municipio<select required disabled={busy} value={municipality} onChange={e => setMunicipality(e.target.value)}><option value="">Seleccionar</option>{context.municipalities.map(m => <option key={m.id} value={m.id}>{m.name} · {m.code}</option>)}</select></label>
            </>}
            <p className="service-invoice__hint">Revisa el total en la previsualización. Preparar el borrador no emite la factura ni envía correos.</p>
          </>}
          <div className="service-invoice__actions"><Button type="submit" disabled={busy}>{busy ? 'Preparando…' : context.document ? 'Ver documento' : 'Previsualizar factura'}</Button></div>
        </form>}
      </>}
      {error && <ErrorMessage inline message={error} />}
    </Modal>
    {emailOpen && preview?.document.issued && <DocumentEmailModal id={preview.document.id} number={preview.number} documentLabel="factura" partyLabel="cliente" onClose={() => setEmailOpen(false)} />}
  </>
}

export default function AdminServiceInvoiceButton({ companyId, source, paymentId, disabled = false }: ServiceInvoiceReference & { disabled?: boolean }) {
  const { user } = useAuth()
  const [reference, setReference] = useState<ServiceInvoiceReference | null>(null)
  if (user?.role !== 'admin') return null
  return <><Button size="sm" variant="outline" disabled={disabled} onClick={() => setReference({ companyId, source, paymentId })}>Facturación</Button>
    {reference && <ServiceInvoiceModal reference={reference} onClose={() => setReference(null)} />}</>
}
