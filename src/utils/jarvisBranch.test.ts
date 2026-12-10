import { expect, it } from 'vitest'
import { jarvisBranchError, jarvisCustomerLabel, jarvisTerceroKey } from './jarvisBranch'
import { terceroToForm } from './jarvisTerceroForm'
import type { JarvisTercero } from '../types/jarvis'

it('la sucursal cero y una sucursal nueva tienen identidades diferentes para el mismo NIT', () => {
  expect(jarvisTerceroKey('NIT', '900123456')).toBe(jarvisTerceroKey('NIT', '900123456', 0))
  expect(jarvisTerceroKey('NIT', '900123456', 1)).not.toBe(jarvisTerceroKey('NIT', '900123456', 0))
  expect(jarvisTerceroKey('NIT', '900.123.456', 1)).toBe(jarvisTerceroKey('NIT', '900123456', 1))
})
it.each([-1, 1.2, NaN, Infinity, 2147483648])('rechaza la sucursal inválida %s', value => {
  expect(jarvisBranchError(value)).toContain('entero')
})
it('acepta cero y enteros positivos, y conserva la sucursal al editar', () => {
  expect(jarvisBranchError(0)).toBeNull()
  expect(jarvisBranchError(9)).toBeNull()
  expect(terceroToForm({ branch_code: 9 } as JarvisTercero).branch_code).toBe(9)
  expect(terceroToForm({} as JarvisTercero).branch_code).toBe(0)
})
it('identifica la sucursal elegida en el selector de facturación', () => {
  expect(jarvisCustomerLabel({ document_number: '900123', name: 'Cliente', branch_code: 7 })).toBe('900123 — Cliente · Sucursal 7')
  expect(jarvisCustomerLabel({ document_number: '900123', name: 'Cliente' })).toBe('900123 — Cliente')
})
