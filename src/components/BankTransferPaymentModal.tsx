import { useRef, useState } from 'react'
import type { BillingPaymentInstructions } from '../types/billing'
import { reportBillingPayment } from '../services/billingService'
import { getApiErrorMessage } from '../services/apiClient'
import { formatCop } from '../utils/adminPlan'
import Button from './Button'
import Modal from './Modal'
import Banner from './Banner'
import ErrorMessage from './ErrorMessage'
import './BankTransferPaymentModal.css'

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
export default function BankTransferPaymentModal({ payment, reportOnly = false, onClose, onReported }: {
  payment: BillingPaymentInstructions; reportOnly?: boolean; onClose: () => void; onReported: () => void
}) {
  const { order, bankTransfer: bank } = payment
  const [reference, setReference] = useState(order.paymentReport?.reference ?? '')
  const [paidOn, setPaidOn] = useState(order.paymentReport?.paidOn ?? today())
  const [notes, setNotes] = useState(order.paymentReport?.notes ?? '')
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [copied, setCopied] = useState(false)
  const busyRef = useRef(false)
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busyRef.current) return
    busyRef.current = true; setBusy(true); setError('')
    try { await reportBillingPayment(order.id, { reference: reference.trim(), paidOn, notes: notes.trim() }); onReported() }
    catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo reportar el pago.')) }
    finally { busyRef.current = false; setBusy(false) }
  }
  return <Modal isOpen busy={busy} onClose={onClose} size="lg" labelledBy="bank-transfer-title">
    <div className="bank-transfer">
      <h2 id="bank-transfer-title">{reportOnly ? 'Reportar un pago realizado' : 'Paga tu compra por transferencia'}</h2>
      <p className="bank-transfer__total">Valor exacto a transferir <strong>{formatCop(order.amountCents / 100)}</strong></p>
      <p className="bank-transfer__reference">Referencia de tu compra: <strong>{order.id}</strong></p>
      <ul className="bank-transfer__items">{order.items.map(item => <li key={item.provider + item.code}>{item.name}</li>)}</ul>
      {reportOnly ? <Banner variant="warning" message="El plazo para transferir a esta compra venció. Si ya realizaste el pago, repórtalo para que administración lo revise. Para un pago nuevo, prepara otra compra." /> : <div className="bank-transfer__grid">
        <div className="bank-transfer__qr"><a className="bank-transfer__qr-frame" href={bank.qrImageUrl} target="_blank" rel="noopener noreferrer" aria-label="Ampliar QR bancario"><img src={bank.qrImageUrl} alt={`QR bancario de ${bank.holder} para pagar con ${bank.bank}`} /></a>
          <a href={bank.qrDocumentUrl} target="_blank" rel="noopener noreferrer">Abrir QR original del banco (PDF)</a></div>
        <div className="bank-transfer__details"><h3>Escanea el QR o usa la llave</h3><dl><dt>Banco</dt><dd>{bank.bank}</dd><dt>Destinatario</dt><dd>{bank.holder}</dd><dt>Llave de pago</dt><dd className="bank-transfer__key">{bank.key}</dd></dl>
          <Button variant="outline" disabled={busy} onClick={() => { void navigator.clipboard.writeText(bank.key).then(() => setCopied(true)).catch(() => setError('No se pudo copiar la llave. Puedes seleccionarla y copiarla manualmente.')) }}>{copied ? 'Llave copiada' : 'Copiar llave'}</Button>
          <ol><li>Abre la aplicación de tu banco y usa el QR o la llave.</li><li>Verifica el destinatario y transfiere el valor exacto de esta compra.</li><li>Regresa aquí y reporta la referencia del pago.</li></ol>
          <p>Si tu banco permite añadir un concepto, usa la referencia de esta compra. En el reporte escribe el número del movimiento que te dio el banco.</p>
        </div>
      </div>}
      <Banner variant="info" message="El saldo y la renovación se activan después de que administración verifica el ingreso en el banco. Reportar el pago no confirma que el dinero haya llegado." />
      <form onSubmit={event => void submit(event)} className="bank-transfer__form">
        <h3>Ya realicé el pago</h3>
        <div className="bank-transfer__fields"><label>Referencia del movimiento bancario<input required minLength={4} maxLength={120} value={reference} disabled={busy} onChange={event => setReference(event.target.value)} placeholder="Número que aparece en tu comprobante" /></label>
          <label>Fecha de la transferencia<input required type="date" min={new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(order.createdAt))} max={today()} value={paidOn} disabled={busy} onChange={event => setPaidOn(event.target.value)} /></label></div>
        <label>Nota para administración (opcional)<textarea maxLength={500} value={notes} disabled={busy} onChange={event => setNotes(event.target.value)} rows={2} /></label>
        {error && <ErrorMessage inline message={error} />}
        <div className="modal-dialog__actions"><Button variant="outline" disabled={busy} onClick={onClose}>Cerrar</Button><Button type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Reportar pago'}</Button></div>
      </form>
    </div>
  </Modal>
}
