import type { BillingInitialPurchase } from '../types/billing'
import { formatCop } from '../utils/adminPlan'

const paymentLabels = { PAID: 'Pago registrado', PARTIALLY_PAID: 'Pago parcial', UNPAID: 'Pendiente de pago' }

export default function BillingInitialPurchases({ purchases }: { purchases: BillingInitialPurchase[] }) {
  if (!purchases.length) return null
  return <section aria-label="Compra inicial">
    <h2>Compra inicial</h2>
    <div className="billing-table-wrap"><table className="integration-table">
      <thead><tr><th>Fecha</th><th>Compra</th><th>Valor</th><th>Estado del pago</th></tr></thead>
      <tbody>{purchases.map(purchase => <tr key={purchase.id}>
        <td>{new Date(purchase.createdAt).toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric' })}<small>{purchase.provider === 'JARVIS' ? 'Jarvis' : 'Siigo'}</small></td>
        <td>{purchase.items.map(item => <span className="billing-history__item" key={item.id}>{item.kind === 'PLAN' ? 'Plan' : 'Recarga'}: {item.name} · {formatCop(item.amountCents / 100)}</span>)}</td>
        <td className="billing-amount">{formatCop(purchase.amountCents / 100)}</td>
        <td><span className={'billing-status billing-status--' + (purchase.paymentStatus === 'PAID' ? 'success' : 'warning')}>{paymentLabels[purchase.paymentStatus]}</span></td>
      </tr>)}</tbody>
    </table></div>
  </section>
}
