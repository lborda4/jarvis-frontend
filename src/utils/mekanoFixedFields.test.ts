import { expect, it } from 'vitest'
import { mekanoDueDate, mekanoPartyNit } from './mekanoFixedFields'

it.each([
  ['2026-12-25', '2027-01-24'], ['2026-01-31', '2026-03-02'], ['2024-02-01', '2024-03-02'],
  ['2026-02-01', '2026-03-03'], ['2024-02-29', '2024-03-30'],
])('suma 30 días calendario a %s', (date, expected) => expect(mekanoDueDate(date)).toBe(expected))
it.each([null, '', '2026-02-30', '2026-13-01', 'invalid'])('no inventa fechas para %s', date => expect(mekanoDueDate(date)).toBeNull())
it('quita el dígito de verificación separado por guion y conserva el NIT base', () => {
  expect(mekanoPartyNit(' 900.123.456-7 ')).toBe('900123456')
  expect(mekanoPartyNit('900123456')).toBe('900123456')
})
