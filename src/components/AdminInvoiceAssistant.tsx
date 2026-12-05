import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getApiErrorMessage } from '../services/apiClient'
import { confirmAssistantInvoice, createAssistantSession, fetchAssistantCapabilities, fetchAssistantSession, sendAssistantMessage, type AssistantSummary, type InvoiceAssistantSession } from '../services/invoiceAssistantService'
import Banner from './Banner'
import Button from './Button'
import LoadingIndicator from './LoadingIndicator'
import './AdminInvoiceAssistant.css'

const cop = (value: number) => `${new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 2 }).format(value)} COP`
const pending = (session: InvoiceAssistantSession | null) => session?.status === 'THINKING' || session?.status === 'ISSUING'

export function AssistantInvoiceSummary({ summary, busy, onConfirm }: { summary: AssistantSummary; busy: boolean; onConfirm: () => void }) {
  const [confirmed, setConfirmed] = useState(false)
  return <section className="invoice-assistant__summary" aria-label="Resumen de la factura">
    <div className="invoice-assistant__summary-heading"><h3>Revisa tu factura</h3>{summary.company.isDemo && <span>Demostración</span>}</div>
    <p><strong>{summary.company.name}</strong><br />{summary.customer.name} · {summary.customer.document}</p>
    <ul className="invoice-assistant__lines">{summary.lines.map((line, index) => <li key={`${line.code}:${index}`}>
      <div><strong>{line.name}</strong><small>{line.code} · {line.quantity} × {cop(line.unitValue)} antes de IVA</small><small>IVA {line.taxRate}%: {cop(line.taxAmount)}</small></div><strong>{cop(line.total)}</strong>
    </li>)}</ul>
    <dl className="invoice-assistant__totals"><div><dt>Subtotal</dt><dd>{cop(summary.subtotal)}</dd></div><div><dt>IVA</dt><dd>{cop(summary.taxes)}</dd></div><div><dt>Total</dt><dd>{cop(summary.total)}</dd></div></dl>
    <p className="invoice-assistant__detail">Pago: {summary.payment} · Vencimiento: {summary.dueDate}</p>
    {summary.observations && <p className="invoice-assistant__detail">Observaciones: {summary.observations}</p>}
    <label className="invoice-assistant__confirmation"><input type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)} />
      {summary.company.isDemo ? 'Confirmo crear esta factura de demostración, sin envío real a la DIAN.' : 'Revisé los datos y confirmo emitir esta factura y enviarla a la DIAN.'}
    </label>
    <Button disabled={busy || !confirmed} onClick={onConfirm}>{busy ? 'Procesando…' : summary.company.isDemo ? 'Confirmar factura de prueba' : 'Confirmar y emitir factura'}</Button>
  </section>
}

export default function AdminInvoiceAssistant() {
  const { user, switchCompany } = useAuth()
  const navigate = useNavigate()
  const [capabilities, setCapabilities] = useState<Awaited<ReturnType<typeof fetchAssistantCapabilities>> | null>(null)
  const [companyId, setCompanyId] = useState('')
  const [session, setSession] = useState<InvoiceAssistantSession | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [error, setError] = useState('')
  const working = useRef(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const storageKey = `jarvis:invoice-assistant:v1:${user?.id}:${companyId}`

  useEffect(() => {
    const controller = new AbortController()
    fetchAssistantCapabilities(controller.signal).then(next => {
      if (controller.signal.aborted) return
      setCapabilities(next)
      setCompanyId(current => current || next.companies.find(company => company.isDemo)?.id || next.companies[0]?.id || '')
    }).catch(failure => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure, 'No se pudo cargar el asistente.')) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    if (!companyId) return
    void Promise.resolve().then(async () => {
      if (controller.signal.aborted) return
      let saved: string | null = null
      try { saved = localStorage.getItem(storageKey) } catch { /* Storage is optional. */ }
      if (!saved) return
      setRestoring(true)
      try {
        const previous = await fetchAssistantSession(saved, controller.signal)
        if (!controller.signal.aborted && previous.companyId === companyId) setSession(previous)
      } catch {
        if (!controller.signal.aborted) { try { localStorage.removeItem(storageKey) } catch { /* Optional storage. */ } }
      } finally { if (!controller.signal.aborted) setRestoring(false) }
    })
    return () => controller.abort()
  }, [companyId, storageKey])

  useEffect(() => {
    if (session?.companyId === companyId) { try { localStorage.setItem(storageKey, session.id) } catch { /* Optional storage. */ } }
    bottomRef.current?.scrollIntoView({ block: 'nearest' })
  }, [session, storageKey, companyId])

  const run = async (work: () => Promise<void>) => {
    if (working.current) return
    working.current = true; setBusy(true); setError('')
    try { await work() }
    catch (failure) {
      setError(getApiErrorMessage(failure, 'No se pudo completar la operación. Actualiza la conversación antes de intentar de nuevo.'))
      if (session) { try { setSession(await fetchAssistantSession(session.id)) } catch { /* Keep the last known state; refresh remains available. */ } }
    } finally { working.current = false; setBusy(false) }
  }
  const start = () => void run(async () => { setSession(await createAssistantSession(companyId)); setText('') })
  const send = (event: FormEvent) => {
    event.preventDefault()
    if (!session || !text.trim()) return
    void run(async () => { setSession(await sendAssistantMessage(session, text.trim(), crypto.randomUUID())); setText('') })
  }
  const openInvoice = () => void run(async () => {
    if (!session?.result) return
    if (user?.company?.id !== session.companyId) await switchCompany(session.companyId)
    navigate(`/factura-venta/${encodeURIComponent(session.result.invoiceId)}/visualizar`)
  })
  const terminal = session && ['ISSUED', 'REVIEW_REQUIRED', 'CANCELLED'].includes(session.status)

  return <section className="invoice-assistant">
    <div className="invoice-assistant__intro"><h2>Prueba tu asistente de facturación</h2><p>Escribe como lo harías por WhatsApp. La IA prepara los datos y tú revisas antes de emitir.</p></div>
    <Banner variant="info" message="La conexión del número de WhatsApp está pendiente. Puedes probar aquí el asistente con la IA de Jarvis; las conversaciones quedan guardadas durante 24 horas." />
    {error && <Banner variant="error" message={error} />}
    {!capabilities ? !error && <LoadingIndicator message="Preparando asistente…" /> : <>
      {!capabilities.aiConfigured && <Banner variant="warning" message="OpenRouter no está habilitado. Se utiliza la misma configuración que la integración de Siigo." />}
      <div className="invoice-assistant__toolbar"><label>Empresa<select value={companyId} disabled={busy || pending(session) || restoring} onChange={event => { setSession(null); setRestoring(false); setText(''); setError(''); setCompanyId(event.target.value) }}>
        {capabilities.companies.map(company => <option key={company.id} value={company.id}>{company.name}{company.isDemo ? ' · Demo' : ''}</option>)}
      </select></label><Button variant="outline" disabled={!companyId || busy || restoring || pending(session) || !capabilities.aiConfigured} onClick={start}>{session ? 'Nueva conversación' : 'Iniciar conversación'}</Button>
        {session && <Button variant="ghost" disabled={busy} onClick={() => void run(async () => setSession(await fetchAssistantSession(session.id)))}>Actualizar estado</Button>}
      </div>
      {!capabilities.companies.length && <p>No tienes empresas Jarvis vinculadas con facturación habilitada.</p>}
      <p className="invoice-assistant__detail">Primera versión: texto, clientes y productos existentes, COP, IVA del producto y un medio de pago. Descuentos, retenciones y otros casos se revisan en el formulario de facturación. Recomendamos empezar con la empresa demo.</p>
      {restoring && <LoadingIndicator message="Recuperando conversación…" />}
      {session && <div className="invoice-assistant__workspace"><div className="invoice-assistant__chat">
        <div className="invoice-assistant__messages" role="log" aria-label="Conversación con Jarvis" aria-live="polite">{session.messages.map((message, index) => <article key={index} className={`invoice-assistant__message invoice-assistant__message--${message.role}`}><span>{message.role === 'user' ? 'Tú' : 'Jarvis'}</span><p>{message.text}</p></article>)}<div ref={bottomRef} /></div>
        {pending(session) && <Banner variant="warning" message={session.status === 'ISSUING' ? 'Hay un envío reservado. Actualiza el estado y revisa el historial antes de crear otra factura.' : 'La IA está procesando el mensaje. Actualiza el estado en unos instantes.'} />}
        {session.status === 'REVIEW_REQUIRED' && <Banner variant="warning" message="Este envío necesita revisión en el historial de facturas. No se volverá a enviar desde esta conversación." />}
        {!terminal && <form onSubmit={send} className="invoice-assistant__composer"><label htmlFor="assistant-message">Tu mensaje</label><textarea id="assistant-message" rows={3} maxLength={2000} value={text} disabled={busy || pending(session) || restoring} onChange={event => setText(event.target.value)} placeholder="Factura a Laura dos unidades del producto ASE-01, pago en efectivo." /><div><small>{text.length}/2000</small><Button type="submit" disabled={busy || pending(session) || !text.trim() || !capabilities.aiConfigured}>{busy ? 'Procesando…' : 'Enviar mensaje'}</Button></div></form>}
        {session.result && <div className="invoice-assistant__result"><strong>{session.result.number}</strong><p>{session.result.message}</p><Button onClick={openInvoice} disabled={busy}>Ver factura y PDF</Button></div>}
      </div>{session.status === 'READY' && session.summary && <AssistantInvoiceSummary key={`${session.id}:${session.revision}`} summary={session.summary} busy={busy} onConfirm={() => void run(async () => setSession(await confirmAssistantInvoice(session)))} />}</div>}
    </>}
  </section>
}
