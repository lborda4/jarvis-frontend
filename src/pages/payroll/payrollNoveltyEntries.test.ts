import { expect, it } from 'vitest'
import type { PayrollLine } from '../../utils/payrollDomain'
import { payrollNoveltyKey, replacePayrollNoveltyLine } from './payrollNoveltyEntries'

it('conserva tres jornadas del mismo recargo y edita únicamente la jornada elegida', () => {
  const journeys: PayrollLine[] = [8, 12, 18].map(day => ({
    id: `journey-${day}`, concept: 'overtime_day', kind: 'accrued', quantity: '2', amount: '100.25', overtimeSurchargeId: 19,
    startTime: `2026-11-${String(day).padStart(2, '0')}T17:00:00`, endTime: `2026-11-${String(day).padStart(2, '0')}T19:00:00`,
  }))
  let lines: PayrollLine[] = []
  for (const journey of journeys) lines = replacePayrollNoveltyLine(lines, journey)
  expect(lines).toEqual(journeys)
  const changed = { ...journeys[1], concept: 'overtime_night', amount: '200', overtimeSurchargeId: 23 }
  lines = replacePayrollNoveltyLine(lines, changed)
  expect(lines).toEqual([journeys[0], changed, journeys[2]])
  expect(lines.filter(line => line.id !== changed.id)).toEqual([journeys[0], journeys[2]])
})

it('mantiene independientes jornadas personalizadas homologadas al mismo recargo', () => {
  const first: PayrollLine = { id: 'first', concept: 'internal_extra', mapping: 'overtime_day', kind: 'accrued', quantity: '1', amount: '10' }
  const second = { ...first, id: 'second', amount: '20' }
  expect(replacePayrollNoveltyLine([first], second)).toEqual([first, second])
})

it.each(['salary', 'transportation_allowance', 'vacation', 'disability', 'overtime_day', 'service_bonus', 'severance', 'loan', 'sanctions', 'other_deduction', 'voluntary'])('actualiza %s con todos sus datos sin crear otra fila', concept => {
  const original: PayrollLine = { id: 'saved', concept, kind: 'accrued', quantity: '15', amount: '100' }
  const changed = { ...original, quantity: '10', amount: '200', percentage: '3', description: 'Cambio', startDate: '2026-11-01', endDate: '2026-11-10', type: 2 }
  const result = replacePayrollNoveltyLine([original], changed)
  expect(result).toEqual([changed])
  expect(replacePayrollNoveltyLine(result, changed)).toEqual([changed])
  expect(original.amount).toBe('100')
})

it('elimina duplicados del mismo concepto sin modificar otros conceptos ni otra clase de movimiento', () => {
  const old: PayrollLine = { id: 'old', concept: 'salary', kind: 'accrued', amount: '100', quantity: '15' }
  const other = { ...old, id: 'other', concept: 'transportation_allowance' }
  const deduction = { ...old, id: 'deduction', kind: 'deduction' as const }
  const latest = { ...old, id: 'latest', amount: '200' }
  expect(replacePayrollNoveltyLine([old, other, latest, deduction], { ...latest, amount: '300' }))
    .toEqual([{ ...latest, amount: '300' }, other, deduction])
})

it('distingue los conceptos personalizados aunque tengan la misma homologación', () => {
  expect(payrollNoveltyKey({ concept: 'internal_one', mapping: 'commissions', kind: 'accrued' }))
    .not.toBe(payrollNoveltyKey({ concept: 'internal_two', mapping: 'commissions', kind: 'accrued' }))
})
