import { describe, expect, it } from 'vitest'
import { dayOvertimeErrors, dayOvertimeMaster, validPayrollTime, payrollOvertimeClockParts, payrollOvertimeMinuteValue, overtimeConceptForSurcharge, overtimeDefinition } from './payrollOvertime'
const line = { concept: 'overtime_day', startTime: '2026-11-08T17:00:00', endTime: '2026-11-08T19:30:00', quantity: '2.5', amount: '100000.25', overtimeSurchargeId: 19 }

it.each([
  ['Hora Extra Diurna', 'overtime_day', 'HEDs'],
  ['Hora Extra Nocturna', 'overtime_night', 'HENs'],
  ['Hora Recargo Nocturno', 'night_surcharge', 'HRNs'],
  ['Hora Extra Diurna Dominical y Festivos', 'overtime_holiday_day', 'HEDDFs'],
  ['Hora Recargo Diurno Dominical y Festivos', 'holiday_day', 'HRDDFs'],
  ['Hora Extra Nocturna Dominical y Festivos', 'overtime_holiday_night', 'HENDFs'],
  ['Hora Recargo Nocturno Dominical y Festivos', 'holiday_night', 'HRNDFs'],
])('identifica %s sin confundirlo con otro recargo', (name, code, bucket) => {
  const row = { id: 71, name }
  expect(overtimeConceptForSurcharge(row)).toBe(code)
  expect(dayOvertimeMaster([row], code)).toBe(row)
  expect(overtimeDefinition(code)?.bodyKey).toBe(bucket)
  expect(dayOvertimeErrors({ ...line, concept: code, overtimeSurchargeId: 71 }, '2026-11')).toEqual([])
})
it('no acepta un recargo desconocido ni confunde el alias dominical con horas ordinarias', () => {
  expect(overtimeConceptForSurcharge({ id: 71, name: 'Desconocido' })).toBeUndefined()
  expect(overtimeDefinition('overtime_day_holiday')?.bodyKey).toBe('HEDDFs')
})

it('creates minute-based times with zero seconds without timezone conversion', () => {
  for (const [hour, minute] of [['00', '00'], ['12', '01'], ['20', '41'], ['23', '59']]) {
    const value = payrollOvertimeMinuteValue('2026-11-12', hour, minute)
    expect(value).toBe(`2026-11-12T${hour}:${minute}:00`)
    expect(validPayrollTime(value)).toBe(true)
  }
})
it('rejects unfinished time selections before they can be submitted', () => {
  const value = payrollOvertimeMinuteValue('2026-11-12', '', '41')
  expect(payrollOvertimeClockParts(value, '2026-11-01')).toEqual({ date: '2026-11-12', hour: '', minute: '41' })
  expect(validPayrollTime(value)).toBe(false)
  expect(dayOvertimeErrors({ ...line, startTime: value }, '2026-11')).not.toEqual([])
})
it('reads legacy times without mutating their original precision', () => {
  const value = '2026-11-12T20:41:21'
  expect(payrollOvertimeClockParts(value, '2026-11-01')).toEqual({ date: '2026-11-12', hour: '20', minute: '41' })
  expect(value).toBe('2026-11-12T20:41:21')
})
describe('Horas extra diurnas', () => {
  it('acepta todos los datos y conserva el ID del catálogo, sin tratarlo como porcentaje', () => expect(dayOvertimeErrors(line, '2026-11')).toEqual([]))
  it.each([
    { startTime: '' }, { endTime: '' }, { endTime: line.startTime }, { endTime: '2026-11-08T16:00:00' },
    { startTime: '2026-11-31T17:00:00' }, { endTime: '2026-12-01T19:00:00' }, { overtimeSurchargeId: 0 },
    { quantity: '0' }, { amount: '-1' },
  ])('rechaza datos incompletos o inválidos: %j', patch => expect(dayOvertimeErrors({ ...line, ...patch }, '2026-11').length).toBeGreaterThan(0))
  it('valida la fecha, hora y segundos sin convertir de zona horaria', () => {
    expect(validPayrollTime('2028-02-29T05:00:59')).toBe(true)
    for (const value of ['2026-02-29T05:00:00', '2026-11-08T24:00:00', '2026-11-08T05:00:00Z']) expect(validPayrollTime(value)).toBe(false)
  })
  it('resuelve por nombre en el catálogo sin fijar el ID ni confundir nocturnas', () => {
    expect(dayOvertimeMaster([{ id: 1, name: 'Hora Extra Nocturna' }, { id: 19, name: 'Hora Extra Diurna', code: '1' }])?.id).toBe(19)
    expect(dayOvertimeMaster([{ id: 1, name: 'Hora Extra Diurna Dominical y Festivos' }])).toBeUndefined()
  })
})
