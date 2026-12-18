import { expect, it } from 'vitest'
import { isNumericDianTaxCode } from './dianTaxCodes'

it.each(['01', '02', '03', '04', '05', '06', '07', '08', '20', '21', '22', '23', '24', '25', '26', '30', '32', '33', '34', '35', '36', ' 35 '])('acepta el código numérico del catálogo DIAN %s', code => {
  expect(isNumericDianTaxCode(code)).toBe(true)
})

it.each(['ZZ', 'zz', '99', '09', '31', '999', '1', 'IVA', '3A', '35.0', '', ' ', undefined, null])('excluye códigos genéricos, no catalogados o ausentes (%s)', code => {
  expect(isNumericDianTaxCode(code)).toBe(false)
})
