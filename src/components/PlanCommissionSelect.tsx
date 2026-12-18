import { useId } from 'react'
import type { PlanCommissionClass } from '../utils/planCommission'

export default function PlanCommissionSelect({ value, percentage, onChange, onPercentageChange, disabled, allowEmpty = false }: {
  value: PlanCommissionClass | ''; percentage: string; onChange: (value: PlanCommissionClass | '') => void;
  onPercentageChange: (value: string) => void; disabled?: boolean; allowEmpty?: boolean;
}) {
  const id = useId()
  return <>
    <label className="admin-form__field">Clase de comisión<select value={value} onChange={event => onChange(event.target.value as PlanCommissionClass | '')} disabled={disabled}>
      {allowEmpty && <option value="">Sin configurar</option>}
      <option value="BASIC">Básica · 10 %</option><option value="PLUS">Plus · 15 %</option><option value="PRO">Pro · 20 %</option><option value="CUSTOM">Otro porcentaje…</option>
    </select></label>
    {value === 'CUSTOM' && <div className="admin-form__field">
      <label htmlFor={id}>Porcentaje de comisión (%)</label>
      <input id={id} type="number" min="0" max="100" step="0.01" required value={percentage} onChange={event => onPercentageChange(event.target.value)} disabled={disabled} aria-describedby={`${id}-help`} />
      <small id={`${id}-help`} className="admin-form__hint">Aplica a ventas nuevas y renovaciones de este plan.</small>
    </div>}
  </>
}
