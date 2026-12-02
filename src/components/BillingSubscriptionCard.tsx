import type { BillingOverview } from '../types/billing'
import { JARVIS_MODULE_LABELS } from '../types/companyModules'
import { formatAdminPlanPrice } from '../utils/adminPlan'
import Button from './Button'

type Subscription = BillingOverview['subscriptions'][number]
const numberLabel = (value: number) => value.toLocaleString('es-CO')
const dateLabel = (value: string | null) => value ? new Date(value).toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric' }) : 'Sin fecha registrada'

export default function BillingSubscriptionCard({ subscription: item, busy, onRenew }: { subscription: Subscription; busy: boolean; onRenew: () => void }) {
  const unlimited = item.documentLimit === null
  const used = Math.max(0, item.documentsUsed)
  const remaining = Math.max(0, item.documentsRemaining ?? (item.documentLimit === null ? 0 : item.documentLimit - used))
  const percent = item.documentLimit && item.documentLimit > 0 ? Math.min(100, remaining / item.documentLimit * 100) : 0
  return <article className="integration-card billing-plan">
    <div className="billing-plan__heading">
      <div className="billing-plan__identity"><span className="billing-provider">{item.provider === 'JARVIS' ? 'Jarvis' : 'Siigo'}</span><h2>{item.plan?.name ?? 'Sin plan asignado'}</h2></div>
      <span className={'billing-status ' + (item.access.canWrite ? 'billing-status--success' : 'billing-status--warning')}>{item.access.canWrite ? 'Activo' : item.access.expired ? 'Vencido' : 'Inactivo'}</span>
    </div>
    <div className="billing-plan__body">
      <div className="billing-plan__details">
        {item.plan?.commercialTerms && <p>{item.plan.commercialTerms.modules.map(module => JARVIS_MODULE_LABELS[module]).join(' · ')}<small>{formatAdminPlanPrice(item.plan)}</small></p>}
        <dl><div><dt>Vencimiento</dt><dd>{dateLabel(item.access.expiresAt)}</dd></div>
          {item.plan?.commercialTerms?.modules.includes('PAYROLL') && <div><dt>Cupo de empleados</dt><dd>{item.employeeLimit === null ? 'Sin límite' : item.employeeLimit}</dd></div>}</dl>
        <Button variant="outline" disabled={busy} onClick={onRenew}>Renovar plan</Button>
      </div>
      <div className="billing-quota">
        <span className="billing-quota__label">Documentos disponibles</span>
        <div className="billing-quota__balance"><strong>{!item.plan ? 'Sin cupo asignado' : unlimited ? 'Sin límite' : numberLabel(remaining)}</strong>{item.plan && !unlimited && <span>de {numberLabel(item.documentLimit!)} documentos</span>}</div>
        {item.plan && !unlimited && <>
          <div className="billing-quota__track" role="progressbar" aria-label="Documentos disponibles" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-valuetext={`${numberLabel(remaining)} de ${numberLabel(item.documentLimit!)} documentos disponibles`}>
            <div className="billing-quota__fill" style={{ width: `${percent}%` }} />
          </div>
          <div className="billing-quota__summary"><span>{numberLabel(used)} usados</span><span>Cupo total: {numberLabel(item.documentLimit!)}</span></div>
        </>}
        {item.plan && unlimited && <p className="billing-quota__unlimited">{numberLabel(used)} documentos usados · Sin tope de consumo</p>}
      </div>
    </div>
  </article>
}
