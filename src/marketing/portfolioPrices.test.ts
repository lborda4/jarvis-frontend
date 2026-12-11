import { expect, it } from 'vitest'
import { BILLING_PLANS, BILLING_TOP_UPS, COMPLIANCE_COMBOS, PAYROLL_PLAN, PAYROLL_TOP_UPS } from './catalog'
import { catalog } from '../quotation/quotationEngine.js'

it('mantiene los precios del portafolio en la web, el cotizador y sus PDFs', () => {
  const docs = [[10,25000],[25,45000],[50,80000],[75,117000],[100,150000],[150,202500],[200,240000],[250,275000],[350,350000],[500,400000]]
  expect(catalog.filter(item => item.recharge === 'docs').map(item => [item.docs, item.price])).toEqual(docs)
  for (const pack of BILLING_TOP_UPS) expect(docs).toContainEqual([pack.documents, pack.amount])
  expect(BILLING_TOP_UPS.find(item => item.documents === 250)).toMatchObject({ amount: 275000, price: '$275.000' })
  expect(BILLING_TOP_UPS.find(item => item.documents === 500)).toMatchObject({ amount: 400000, price: '$400.000' })
  expect([...BILLING_PLANS.map(item => item.amount), PAYROLL_PLAN.amount, ...COMPLIANCE_COMBOS.map(item => item.amount)]).toEqual([139900,139900,129900,225900,720000])
  expect(catalog.filter(item => item.recharge === 'employees').map(item => [item.employees, item.price])).toEqual(PAYROLL_TOP_UPS.map(item => [item.employees, item.amount]))
})
