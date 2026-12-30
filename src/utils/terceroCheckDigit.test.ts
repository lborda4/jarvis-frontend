import { expect, it } from 'vitest'
import { terceroCheckDigitError } from './terceroCheckDigit'

it.each([undefined, null, '', ' ', '12', 'x'])('exige un DV para NIT: %s', digit => {
  expect(terceroCheckDigitError('NIT', digit)).toContain('antes de enviar la factura')
})
it.each(['0', '1', '9', ' 0 '])('acepta DV de un dígito, incluido cero: %s', digit => {
  expect(terceroCheckDigitError('NIT', digit)).toBeNull()
})
it.each(['CC', 'CE', 'PASAPORTE'])('no exige DV para %s', type => {
  expect(terceroCheckDigitError(type, '')).toBeNull()
})
