import type { AdminJarvisTopUp, AdminPlan } from '../types/admin'
import type { CommissionClass } from '../types/advisor'
import { formatCop } from '../utils/adminPlan'

const labels = { BASIC: 'Básica', PLUS: 'Plus', PRO: 'Pro', CUSTOM: 'Personalizada' }
export default function AdvisorCommissionPreview({ plans, topUps, rates, topUpCommissionBasis = 'PENDING' }: { plans: AdminPlan[]; topUps: AdminJarvisTopUp[]; rates: Record<CommissionClass, number>; topUpCommissionBasis?: 'PLAN' | 'PRODUCT' | 'PENDING' }) {
  if (!plans.length) return null
  const items = plans.map(plan => ({ name: plan.name, price: plan.commercialTerms?.priceCop ?? plan.salePriceCop, tier: plan.commissionClass, rate: plan.commissionClass === 'CUSTOM' ? plan.commissionPercentage : plan.commissionClass ? rates[plan.commissionClass] : null }))
  const jarvis = plans.find(plan => plan.provider === 'JARVIS')
  for (const item of topUps) items.push({ name: item.name, price: item.priceCop, tier: item.commissionClass ?? (topUpCommissionBasis === 'PLAN' ? jarvis?.commissionClass : null), rate: item.commissionClass ? rates[item.commissionClass] : topUpCommissionBasis === 'PLAN' && jarvis?.commissionClass ? jarvis.commissionClass === 'CUSTOM' ? jarvis.commissionPercentage : rates[jarvis.commissionClass] : null })
  const commissions = items.map(item => item.price == null || !item.tier || !Number.isFinite(item.price) || !Number.isFinite(item.rate)
    ? null : Math.round(item.price * item.rate!))
  const total = commissions.some(amount => amount === null) ? null : commissions.reduce<number>((sum, amount) => sum + amount!, 0)
  return <div className="advisor-preview"><h3>Tu comisión</h3>{items.map((item, index) => <p key={index}><span>{item.name}</span><strong>{commissions[index] === null ? 'Pendiente de configurar' : `${labels[item.tier!]} · ${item.rate} % · ${formatCop(commissions[index]! / 100)}`}</strong></p>)}
    <p className="advisor-preview__total"><strong>Total de la comisión</strong><strong>{total === null ? 'Pendiente de configurar' : formatCop(total / 100)}</strong></p>
    <small>Se suma al mes en que se registre el pago.</small></div>
}
