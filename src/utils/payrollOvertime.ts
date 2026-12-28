export interface DayOvertimeLine {
  concept: string
  mapping?: string
  startTime?: string
  endTime?: string
  overtimeSurchargeId?: number
  quantity: string
  amount: string
}

/** The editor captures minutes; DIAN still receives the required seconds component. */
export function payrollOvertimeMinuteValue(date: string, hour: string, minute: string): string {
  return date ? `${date}T${hour}:${minute}:00` : ''
}

export function payrollOvertimeClockParts(value: string, fallbackDate: string) {
  const [date, time = ''] = value.split('T')
  const [hour = '', minute = '00'] = time.split(':')
  return {
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : fallbackDate,
    hour: /^(?:[01]\d|2[0-3])$/.test(hour) ? hour : '',
    minute: /^[0-5]\d$/.test(minute) ? minute : '00',
  }
}

export const payrollOvertimeDefinitions = [
  { code: 'overtime_day', masterName: 'hora extra diurna', label: 'horas extra diurnas', bodyKey: 'HEDs' },
  { code: 'overtime_night', masterName: 'hora extra nocturna', label: 'horas extra nocturnas', bodyKey: 'HENs' },
  { code: 'night_surcharge', masterName: 'hora recargo nocturno', label: 'recargo nocturno', bodyKey: 'HRNs' },
  { code: 'overtime_holiday_day', masterName: 'hora extra diurna dominical y festivos', label: 'horas extra diurnas dominicales y festivas', bodyKey: 'HEDDFs' },
  { code: 'holiday_day', masterName: 'hora recargo diurno dominical y festivos', label: 'recargo diurno dominical o festivo', bodyKey: 'HRDDFs' },
  { code: 'overtime_holiday_night', masterName: 'hora extra nocturna dominical y festivos', label: 'horas extra nocturnas dominicales y festivas', bodyKey: 'HENDFs' },
  { code: 'holiday_night', masterName: 'hora recargo nocturno dominical y festivos', label: 'recargo nocturno dominical o festivo', bodyKey: 'HRNDFs' },
] as const

export function overtimeDefinition(code: string) {
  return payrollOvertimeDefinitions.find(item => item.code === (code === 'overtime_day_holiday' ? 'overtime_holiday_day' : code))
}
export const isPayrollOvertime = (line: Pick<DayOvertimeLine, 'concept' | 'mapping'>) =>
  Boolean(overtimeDefinition(line.mapping ?? line.concept))
export const isDayOvertime = (line: Pick<DayOvertimeLine, 'concept' | 'mapping'>) =>
  (line.mapping ?? line.concept) === 'overtime_day'

export function validPayrollTime(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value)) return false
  const date = new Date(`${value}Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 19) === value
}

export function overtimeErrors(line: DayOvertimeLine, period: string): string[] {
  const definition = overtimeDefinition(line.mapping ?? line.concept)
  if (!definition) return []
  const errors: string[] = []
  if (!validPayrollTime(line.startTime ?? '') || !validPayrollTime(line.endTime ?? '') || line.startTime! >= line.endTime!)
    errors.push(`Revisa la fecha y hora de inicio y fin de las ${definition.label}.`)
  else if (line.startTime!.slice(0, 7) !== period || line.endTime!.slice(0, 7) !== period)
    errors.push('Las horas extra deben estar dentro del mes de la nómina.')
  if (!Number.isSafeInteger(line.overtimeSurchargeId) || line.overtimeSurchargeId! <= 0)
    errors.push(`Carga el recargo de ${definition.label} antes de guardar.`)
  if (![line.quantity, line.amount].every(value => /^\d{1,12}(\.\d{1,2})?$/.test(value) && Number(value) > 0))
    errors.push('La cantidad de horas y el valor a pagar deben ser mayores que cero.')
  return errors
}

export function overtimeMaster(rows: { id: number; name: string; code?: string | null }[], code = 'overtime_day') {
  const definition = overtimeDefinition(code)
  if (!definition) return undefined
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
  return rows.find(row => {
    if (!Number.isSafeInteger(row.id) || row.id <= 0) return false
    return normalize(row.name) === normalize(definition.masterName)
  })
}
export function overtimeConceptForSurcharge(row: { id: number; name: string }) {
  return payrollOvertimeDefinitions.find(definition => overtimeMaster([row], definition.code))?.code
}
export const dayOvertimeErrors = overtimeErrors
export const dayOvertimeMaster = overtimeMaster
