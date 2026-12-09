import { expect, it } from 'vitest'
import { jarvisRegimeCode } from './jarvisTaxCatalog'

it.each([
  ['48', 'non_vat_responsible', '48'], ['49', 'vat_responsible', '49'],
  ['common', 'non_vat_responsible', '49'], ['special', 'vat_responsible', '48'],
  ['simplified', undefined, '49'], [undefined, 'non_vat_responsible', '49'],
])('restaura %s con IVA %s sin confundir los códigos y los valores antiguos', (regime, vat, expected) => {
  expect(jarvisRegimeCode(regime, vat)).toBe(expected)
})
