import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { catalog, defaults, totals, validation, coverage, paymentLines, paymentMessage, buildPdf, LOGO_PNG, PAYMENT_QR_PNG, type QuotationForm, type QuotationItem } from '../quotation/quotationEngine.js'
import { quotationFilename, quotationPdfBase64, sendQuotationEmail } from '../services/quotationService'
import { getApiErrorMessage } from '../services/apiClient'
import { formatCop } from '../utils/adminPlan'
import Button from './Button'
import Modal from './Modal'
import ErrorMessage from './ErrorMessage'
import SuccessMessage from './SuccessMessage'
import InvoicePdfPreview from './InvoicePdfPreview'
import './CommercialQuotation.css'

type Quote = { id: string; form: QuotationForm; items: QuotationItem[] }
const newQuote = (advisor: string): Quote => ({ id: crypto.randomUUID(), form: { ...defaults(), advisor }, items: [] })
const periods = ['Anual', 'Mensual', 'Por paquete', 'Pago único']

export default function CommercialQuotation({ advisorName }: { advisorName?: string }) {
  const { user } = useAuth()
  const storageKey = `jarvis-commercial-quotes:${user?.id ?? 'session'}`
  const [quote, setQuote] = useState<Quote>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
      if (saved?.draft?.form && Array.isArray(saved.draft.items)) return saved.draft
    } catch { /* Storage can be unavailable; download and email remain available. */ }
    return newQuote(advisorName ?? user?.name ?? '')
  })
  const [history, setHistory] = useState<Quote[]>(() => {
    try { const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null'); return Array.isArray(saved?.history) ? saved.history : [] } catch { return [] }
  })
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [storageError, setStorageError] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [recipient, setRecipient] = useState('')
  const [message, setMessage] = useState('')
  const [emailQuote, setEmailQuote] = useState<Quote | null>(null)
  const requestId = useRef(crypto.randomUUID())
  const [pdf, setPdf] = useState<{ url: string; number: string } | null>(null)
  const [customName, setCustomName] = useState('')
  const [customPrice, setCustomPrice] = useState('0')
  const [customPeriod, setCustomPeriod] = useState('Pago único')
  const [customBenefits, setCustomBenefits] = useState('')
  const { form, items } = quote
  const amount = totals(items, form)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { localStorage.setItem(storageKey, JSON.stringify({ draft: quote, history })); setStorageError('') }
      catch { setStorageError('No se pudo guardar en este navegador. Descarga el PDF para conservar la cotización.') }
    }, 0)
    return () => window.clearTimeout(timer)
  }, [storageKey, quote, history])
  useEffect(() => () => { if (pdf) URL.revokeObjectURL(pdf.url) }, [pdf])

  const setField = (key: string, value: string) => setQuote(current => ({ ...current, form: { ...current.form, [key]: value } }))
  const changeItem = (id: string, changes: Partial<QuotationItem>) => setQuote(current => ({ ...current, items: current.items.map(item => item.id === id ? { ...item, ...changes } : item) }))
  const select = (id: string, enabled: boolean) => {
    const product = catalog.find(item => item.id === id)!
    setQuote(current => ({ ...current, items: enabled ? [
      ...current.items.filter(item => item.id !== id && !((product.fe && item.fe) || (product.ne && item.ne))),
      { ...product, qty: 1, benefits: product.benefits.map(text => ({ text, on: true })) },
    ] : current.items.filter(item => item.id !== id) }))
  }
  const check = () => {
    const problems = validation(items, form)
    setSuccess(''); setError(problems.join(' '))
    return !problems.length
  }
  const generate = () => {
    if (!check()) return null
    try { return buildPdf({ f: form, items }) } catch { setError('No se pudo generar el PDF. Revisa los datos de la cotización.'); return null }
  }
  const preview = () => {
    const bytes = generate()
    if (bytes) setPdf({ url: URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })), number: form.number })
  }
  const download = () => {
    const bytes = generate()
    if (!bytes) return
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }))
    const anchor = document.createElement('a')
    anchor.href = url; anchor.download = quotationFilename(form.number, form.client); anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
    setSuccess('PDF descargado.')
  }
  const save = () => {
    if (!check()) return
    setHistory(current => [structuredClone(quote), ...current.filter(item => item.id !== quote.id)])
    setSuccess('Cotización guardada en este navegador.')
  }
  const openEmail = () => {
    if (!check()) return
    setEmailQuote(structuredClone(quote)); setRecipient(form.email); setMessage('')
    requestId.current = crypto.randomUUID(); setEmailOpen(true)
  }
  const email = async () => {
    if (busyRef.current || !emailQuote) return
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient.trim())) { setError('Ingresa un correo de destino válido.'); return }
    busyRef.current = true; setBusy(true); setError(''); setSuccess('')
    try {
      await sendQuotationEmail({ requestId: requestId.current, recipient: recipient.trim(), clientName: emailQuote.form.client,
        quotationNumber: emailQuote.form.number, advisorName: emailQuote.form.advisor, total: totals(emailQuote.items, emailQuote.form).total,
        message, pdfBase64: quotationPdfBase64(buildPdf({ f: emailQuote.form, items: emailQuote.items })) })
      setEmailOpen(false); setSuccess(`Cotización enviada a ${recipient.trim()} con el PDF adjunto.`)
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo confirmar el envío del correo. Intenta nuevamente.')) }
    finally { busyRef.current = false; setBusy(false) }
  }
  const field = (key: string, label: string, type = 'text', maxLength = 180) => <label className="admin-form__field" key={key}>{label}<input type={type} value={form[key] ?? ''} maxLength={maxLength} onChange={event => setField(key, event.target.value)} /></label>
  const text = (key: string, label: string, maxLength = 6000) => <label className="admin-form__field" key={key}>{label}<textarea value={form[key] ?? ''} maxLength={maxLength} rows={3} onChange={event => setField(key, event.target.value)} /></label>
  const toggle = (key: string, label: string) => <label className="quotation__check" key={key}><input type="checkbox" checked={form[key] === 'yes'} onChange={event => setField(key, event.target.checked ? 'yes' : 'no')} />{label}</label>
  const editor = (item: QuotationItem) => <div className="quotation__item-editor">
    <div className="admin-form__grid">
      <label className="admin-form__field">Nombre en la cotización<input value={item.name} maxLength={160} onChange={event => changeItem(item.id, { name: event.target.value })} /></label>
      <label className="admin-form__field">Cantidad<input type="number" min="1" max={item.recharge || item.custom ? 10000 : 1} step="1" value={item.qty} onChange={event => changeItem(item.id, { qty: Number(event.target.value) })} /></label>
      <label className="admin-form__field">Precio unitario (COP)<input type="number" min="0" max="100000000000" value={item.price} onChange={event => changeItem(item.id, { price: Number(event.target.value) })} /></label>
      <label className="admin-form__field">Cobro<select value={item.period} onChange={event => changeItem(item.id, { period: event.target.value })}>{periods.map(period => <option key={period}>{period}</option>)}</select></label>
      {['fe', 'combo'].includes(item.id) && <label className="admin-form__field">Documentos incluidos<select value={item.docs} onChange={event => { const docs = Number(event.target.value); changeItem(item.id, { docs, benefits: item.benefits.map(benefit => ({ ...benefit, text: benefit.text.replace(new RegExp(`^${item.docs} documentos`), `${docs} documentos`) })) }) }}><option value={25}>25 documentos</option><option value={50}>50 documentos</option></select></label>}
    </div>
    <p>Beneficios incluidos en el PDF</p>
    {item.benefits.map((benefit, index) => <label key={index} className="quotation__check"><input type="checkbox" checked={benefit.on} onChange={event => changeItem(item.id, { benefits: item.benefits.map((entry, at) => at === index ? { ...entry, on: event.target.checked } : entry) })} />{benefit.text}</label>)}
    <details><summary>Editar textos de los beneficios</summary><label className="admin-form__field">Un beneficio por línea<textarea value={item.benefits.map(benefit => benefit.text).join('\n')} maxLength={6000} rows={4} onChange={event => changeItem(item.id, { benefits: event.target.value.split('\n').map(value => ({ text: value, on: true })) })} /></label></details>
    <Button variant="outline-danger" onClick={() => setQuote(current => ({ ...current, items: current.items.filter(entry => entry.id !== item.id) }))}>Quitar producto o servicio</Button>
  </div>

  return <div className="quotation">
    <div className="quotation__toolbar"><Button variant="outline" onClick={() => { save(); }}>Guardar cotización</Button><Button variant="outline" onClick={() => setHistoryOpen(true)}>Cotizaciones guardadas</Button><Button variant="outline" onClick={() => { setQuote(newQuote(advisorName ?? user?.name ?? '')); setError(''); setSuccess('') }}>Nueva cotización</Button></div>
    {storageError && <ErrorMessage inline message={storageError} />}
    {!emailOpen && error && <ErrorMessage inline message={error} />}{success && <SuccessMessage message={success} />}
    <div className="quotation__layout"><div className="quotation__fields">
      <section className="admin-card"><h2>1. Datos del cliente</h2><div className="admin-form__grid">
        {field('client', 'Cliente o razón social *')}{field('nit', 'NIT / identificación')}{field('contact', 'Persona de contacto', 'text', 120)}{field('email', 'Correo del cliente', 'email', 150)}{field('phone', 'Teléfono', 'tel', 80)}{field('number', 'Número de cotización *', 'text', 60)}{field('date', 'Fecha de emisión *', 'date')}{field('validity', 'Vigencia (días)', 'number')}{field('advisor', 'Asesor comercial', 'text', 120)}
      </div></section>
      <section className="admin-card"><h2>2. Productos y beneficios</h2><p>Precios editables del cotizador comercial. Revisa los valores antes de enviar tu oferta.</p><label className="admin-form__field">Buscar producto<input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label className="admin-form__field">Agregar producto<select value="" onChange={event => { if (event.target.value) select(event.target.value, true) }}>
          <option value="">Selecciona un producto para agregar</option>
          {[...new Set(catalog.map(product => product.group))].map(group => {
            const options = catalog.filter(product => product.group === group && !items.some(item => item.id === product.id) && product.name.toLocaleLowerCase('es').includes(search.trim().toLocaleLowerCase('es')))
            return options.length > 0 && <optgroup key={group} label={group}>{options.map(product => <option key={product.id} value={product.id}>{product.name} · {product.period} · {formatCop(product.price)}</option>)}</optgroup>
          })}
        </select></label>
        {!items.length && <p>Selecciona los productos que deseas incluir en la cotización.</p>}
        {items.map(item => <details className="quotation__product" key={item.id}><summary>{item.name}<small>{item.qty} × {formatCop(item.price)} · {item.period} · Editar producto y beneficios</small></summary>{editor(item)}</details>)}
        <details><summary>Agregar producto o servicio personalizado</summary><form className="admin-form" onSubmit={event => { event.preventDefault(); const price = Number(customPrice); if (!customName.trim() || !Number.isFinite(price) || price < 0 || price > 1e11) return; setQuote(current => ({ ...current, items: [...current.items, { id: crypto.randomUUID(), group: 'Personalizados', name: customName.trim(), qty: 1, price, period: customPeriod, custom: true, benefits: customBenefits.split('\n').filter(value => value.trim()).map(value => ({ text: value.trim(), on: true })) }] })); setCustomName(''); setCustomPrice('0'); setCustomBenefits('') }}>
          <label className="admin-form__field">Nombre<input required maxLength={160} value={customName} onChange={event => setCustomName(event.target.value)} /></label><label className="admin-form__field">Precio unitario<input required type="number" min="0" max="100000000000" value={customPrice} onChange={event => setCustomPrice(event.target.value)} /></label><label className="admin-form__field">Cobro<select value={customPeriod} onChange={event => setCustomPeriod(event.target.value)}>{periods.map(period => <option key={period}>{period}</option>)}</select></label><label className="admin-form__field">Beneficios, uno por línea<textarea maxLength={6000} value={customBenefits} onChange={event => setCustomBenefits(event.target.value)} /></label><Button type="submit">Agregar a la cotización</Button>
        </form></details>
      </section>
      <section className="admin-card"><h2>3. Ajustes de la oferta</h2><div className="admin-form__grid"><label className="admin-form__field">Tipo de descuento<select value={form.discountType} onChange={event => setField('discountType', event.target.value)}><option value="none">Sin descuento</option><option value="percent">Porcentaje (%)</option><option value="fixed">Valor en pesos (COP)</option></select></label>{field('discount', 'Descuento', 'number')}{field('tax', 'Impuesto a adicionar (%)', 'number')}{field('bonus', 'Documentos de obsequio', 'number')}</div>{text('payment', 'Forma de pago', 3000)}{text('notes', 'Observaciones para el cliente')}</section>
      <section className="admin-card"><h2>4. Medios de pago</h2>{toggle('payBankEnabled', 'Transferencia a cuenta bancaria')}<div className="admin-form__grid">{field('payBank', 'Banco', 'text', 100)}{field('payAccountType', 'Tipo de cuenta', 'text', 60)}{field('payAccount', 'Número de cuenta', 'text', 80)}{field('payHolder', 'Titular', 'text', 150)}{field('payNit', 'NIT del titular', 'text', 40)}</div>{toggle('payKeyEnabled', 'Pago por llave Bre-B')}{field('payKey', 'Llave Bre-B', 'text', 100)}{toggle('payQREnabled', 'Incluir QR original de Bancolombia en el PDF')}{toggle('payLinkEnabled', 'PSE o tarjeta mediante enlace de pago')}{field('payUrl', 'Enlace de pago (opcional)', 'url', 2000)}{text('payInstructions', 'Instrucciones después del pago', 2000)}<details><summary>Mensaje para WhatsApp</summary><textarea readOnly rows={10} value={paymentMessage(form)} aria-label="Mensaje de medios de pago para WhatsApp" /></details></section>
      <details className="admin-card"><summary>Datos de JARVIS y condiciones comerciales</summary><div className="admin-form__grid">{field('company', 'Nombre del emisor', 'text', 150)}{field('companyPhone', 'WhatsApp', 'text', 80)}{field('companyEmail', 'Correo comercial', 'email', 150)}{field('companyWeb', 'Sitio web', 'text', 150)}</div>{text('terms', 'Condiciones generales')}</details>
    </div>
    <aside className="quotation__summary"><section className="admin-card"><img src={LOGO_PNG} alt="JARVIS" className="quotation__logo" /><h2>Tu cotización</h2><p>{form.number} · {form.client || 'Nombre del cliente'}</p>{items.map(item => <div className="quotation__summary-row" key={item.id}><span>{item.name}<small>{item.qty} × {formatCop(item.price)} · {item.period}</small></span><strong>{formatCop(item.price * item.qty)}</strong></div>)}<dl><div><dt>Subtotal</dt><dd>{formatCop(amount.subtotal)}</dd></div><div><dt>Descuento</dt><dd>{formatCop(amount.discount)}</dd></div><div><dt>Impuesto ({form.tax}%)</dt><dd>{formatCop(amount.tax)}</dd></div><div className="quotation__total"><dt>Total inicial</dt><dd>{formatCop(amount.total)}</dd></div></dl>{coverage(items, form).map(value => <p key={value}>{value}</p>)}{items.some(item => item.period === 'Mensual') && <p>El total inicial incluye el primer mes de los servicios mensuales.</p>}<div className="quotation__toolbar"><Button variant="outline" onClick={preview}>Ver PDF</Button><Button onClick={download}>Descargar PDF</Button><Button onClick={openEmail}>Enviar al correo</Button></div><p className="quotation__hint">Las cotizaciones guardadas se conservan en este navegador y para tu cuenta.</p></section>
      <section className="admin-card"><h2>Medios de pago</h2><p className="quotation__payment-text">{paymentLines(form)}</p>{form.payQREnabled === 'yes' && <img src={PAYMENT_QR_PNG} alt="QR original de pago JARVIS" className="quotation__qr" />}</section>
    </aside></div>
    {pdf && <InvoicePdfPreview number={pdf.number} documentLabel="Cotización" pdfUrl={pdf.url} onClose={() => setPdf(null)} />}
    <Modal isOpen={emailOpen} onClose={() => setEmailOpen(false)} labelledBy="quotation-email-title" busy={busy}><h2 id="quotation-email-title">Enviar cotización por correo</h2><p>El cliente recibirá una plantilla de JARVIS con la cotización {emailQuote?.form.number} adjunta en PDF.</p><form className="admin-form" onSubmit={event => { event.preventDefault(); void email() }}><label className="admin-form__field">Correo del destinatario<input type="email" required maxLength={150} value={recipient} disabled={busy} onChange={event => setRecipient(event.target.value)} /></label><label className="admin-form__field">Mensaje adicional<textarea maxLength={3000} rows={4} value={message} disabled={busy} onChange={event => setMessage(event.target.value)} /></label>{error && <ErrorMessage inline message={error} />}<Button type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar cotización'}</Button></form></Modal>
    <Modal isOpen={historyOpen} onClose={() => setHistoryOpen(false)} labelledBy="quotation-history-title" size="lg"><h2 id="quotation-history-title">Cotizaciones guardadas</h2>{!history.length && <p>Aún no hay cotizaciones guardadas en este navegador.</p>}{history.map(saved => <div className="quotation__history-item" key={saved.id}><span>{saved.form.number} · {saved.form.client}</span><div className="quotation__toolbar"><Button variant="outline" onClick={() => { setQuote(structuredClone(saved)); setHistoryOpen(false); setError(''); setSuccess('') }}>Abrir</Button><Button variant="outline-danger" onClick={() => setHistory(current => current.filter(entry => entry.id !== saved.id))}>Eliminar</Button></div></div>)}</Modal>
  </div>
}
