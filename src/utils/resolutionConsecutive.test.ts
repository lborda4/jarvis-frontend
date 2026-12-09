import { expect, it } from 'vitest'
import { resolutionConsecutiveError, resolutionConsecutiveValue } from './resolutionConsecutive'

it('usa el próximo consecutivo en automático aunque haya un valor manual previo inválido', () => {
  const value = resolutionConsecutiveValue({ consecutiveMode: 'automatic', nextConsecutive: '248', manualConsecutive: '999' })
  expect(value).toBe('248')
  expect(resolutionConsecutiveError(value, 100, 500)).toBeNull()
})
it.each(['', '   '])('usa el próximo consecutivo cuando el manual está vacío (%s)', manualConsecutive => {
  const value = resolutionConsecutiveValue({ consecutiveMode: 'manual', nextConsecutive: '248', manualConsecutive })
  expect(value).toBe('248')
  expect(resolutionConsecutiveError(value, 100, 500)).toBeNull()
})
it.each([['300', null], ['501', 'El consecutivo debe estar entre 100 y 500.']])('usa y valida el consecutivo manual %s', (manualConsecutive, error) => {
  const value = resolutionConsecutiveValue({ consecutiveMode: 'manual', nextConsecutive: '248', manualConsecutive: manualConsecutive! })
  expect(value).toBe(manualConsecutive)
  expect(resolutionConsecutiveError(value, 100, 500)).toBe(error)
})

it.each(['100', '248', '500'])('acepta %s dentro del rango inclusivo', value => {
  expect(resolutionConsecutiveError(value, 100, 500)).toBeNull()
})
it.each(['99', '501'])('rechaza %s fuera del rango e informa sus límites', value => {
  expect(resolutionConsecutiveError(value, 100, 500)).toBe('El consecutivo debe estar entre 100 y 500.')
})
it.each(['0', '-1', '1.5', '1e2', 'texto', '9007199254740993'])('rechaza el consecutivo inválido %s', value => {
  expect(resolutionConsecutiveError(value, 1, 500)).toBe('El consecutivo debe ser un número entero mayor que cero.')
})
it('exige un valor y un rango válido', () => {
  expect(resolutionConsecutiveError('', 1, 100)).toContain('Ingresa el consecutivo')
  expect(resolutionConsecutiveError(' ', 1, 100)).toContain('Ingresa el consecutivo')
  expect(resolutionConsecutiveError('25', 100, 1)).toContain('rango de numeración válido')
})
