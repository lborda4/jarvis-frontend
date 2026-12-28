import { useId } from 'react'
import { payrollOvertimeClockParts, payrollOvertimeMinuteValue } from '../../utils/payrollOvertime'
import './PayrollOvertimeTimeField.css'

export default function PayrollOvertimeTimeField({ label, value, defaultDate, min, max, disabled, onChange, showDate = true }: {
  label: string; value: string; defaultDate: string; min: string; max: string; disabled: boolean
  onChange: (value: string) => void
  showDate?: boolean
}) {
  const id = useId()
  const { date, hour, minute } = payrollOvertimeClockParts(value, defaultDate)
  const numbers = (count: number) => Array.from({ length: count }, (_, number) => String(number).padStart(2, '0'))
  const displayHour = hour ? `${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? 'a. m.' : 'p. m.'}` : ''
  const hasOriginalSeconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:(?!00)\d{2}$/.test(value)
  return <fieldset className="payroll-overtime-time" disabled={disabled}>
    <legend>{label}</legend>
    {showDate ? <label htmlFor={`${id}-date`}>Fecha<input id={`${id}-date`} aria-label={`Fecha de ${label.toLowerCase()}`} type="date" required min={min.slice(0, 10)} max={max.slice(0, 10)} value={date} onChange={event => onChange(payrollOvertimeMinuteValue(event.target.value, hour, minute))} /></label> : <small>{date.split('-').reverse().join('/')}</small>}
    <div className="payroll-overtime-time__clock">
      <label htmlFor={`${id}-hour`}>Hora (24 h)<select id={`${id}-hour`} aria-label={`Hora de ${label.toLowerCase()}`} required value={hour} onChange={event => onChange(payrollOvertimeMinuteValue(date, event.target.value, minute))}>
        <option value="">Hora</option>{numbers(24).map(number => <option key={number} value={number}>{number}</option>)}
      </select></label>
      <span className="payroll-overtime-time__separator" aria-hidden="true">:</span>
      <label htmlFor={`${id}-minute`}>Minutos<select id={`${id}-minute`} aria-label={`Minutos de ${label.toLowerCase()}`} required value={minute} onChange={event => onChange(payrollOvertimeMinuteValue(date, hour, event.target.value))}>
        {numbers(60).map(number => <option key={number} value={number}>{number}</option>)}
      </select></label>
    </div>
    <p className="payroll-overtime-time__preview" aria-live="polite">{displayHour || 'Selecciona la hora y los minutos'}</p>
    {hasOriginalSeconds && <small>Se conserva la precisión del horario original hasta que lo cambies.</small>}
  </fieldset>
}
