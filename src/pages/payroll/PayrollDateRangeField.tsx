import { useId, useRef, useState } from 'react'
import Button from '../../components/Button'
import DateRangePicker from '../../components/DateRangePicker'
import './PayrollDateRangeField.css'

export default function PayrollDateRangeField({ startDate, endDate, min, max, disabled, onChange }: {
  startDate: string; endDate: string; min: string; max: string; disabled: boolean
  onChange: (start: string, end: string) => void
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const format = (value: string) => value.split('-').reverse().join('/')
  const summary = startDate && endDate ? `${format(startDate)} – ${format(endDate)}` : 'Seleccionar fechas'
  return <div className="payroll-date-range" ref={root}>
    <span id={`${id}-label`}>Fecha inicio y fecha fin</span>
    <Button variant="outline" aria-label={`Fecha inicio y fecha fin: ${summary}`} aria-expanded={open && !disabled} aria-controls={open && !disabled ? id : undefined} disabled={disabled} onClick={() => setOpen(current => !current)}>{summary}</Button>
    {open && !disabled && <div id={id} role="group" aria-labelledby={`${id}-label`}>
      <DateRangePicker dateFrom={startDate || null} dateTo={endDate || null} min={min} max={max} autoApply onApply={({ dateFrom, dateTo }) => {
        if (!dateFrom || !dateTo) return
        onChange(dateFrom, dateTo)
        setOpen(false)
        root.current?.querySelector<HTMLButtonElement>(':scope > button')?.focus()
      }} />
    </div>}
  </div>
}
