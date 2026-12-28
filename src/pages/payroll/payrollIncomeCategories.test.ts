import { expect, it } from 'vitest'
import { defaultConcepts } from './payrollDefaults'
import { isPayrollSalaryAllowance, payrollIncomeCategories, payrollIncomeCategory, isPayrollAmountOnlyIncome, payrollAccruedMapping } from './payrollIncomeCategories'

it('mantiene accesibles los conceptos existentes en las siete categorías', () => {
  const incomes = defaultConcepts.filter(item => item.kind === 'accrued')
  expect(new Set(incomes.map(payrollIncomeCategory)).size).toBe(7)
  for (const concept of incomes) expect(payrollIncomeCategories).toContain(payrollIncomeCategory(concept))
  expect(payrollIncomeCategory({ category: 'Comisiones especiales' })).toBe('Otros ingresos')
  expect(payrollIncomeCategory({ category: 'Liquidación' })).toBe('Liquidación de contrato')
})

it('separa el auxilio del salario sin inventar nuevos códigos de concepto', () => {
  expect(isPayrollSalaryAllowance(defaultConcepts.find(item => item.code === 'transportation_allowance')!)).toBe(true)
  expect(isPayrollSalaryAllowance(defaultConcepts.find(item => item.code === 'salary')!)).toBe(false)
})

it('pide solo valor para bonos y auxilios y conserva los días del auxilio de transporte', () => {
  for (const code of ['salary_bonus', 'non_salary_bonus', 'salary_assistance', 'non_salary_assistance', 'other_concepts']) {
    const concept = defaultConcepts.find(item => item.code === code)!
    expect(isPayrollAmountOnlyIncome(concept)).toBe(true)
    expect(isPayrollAmountOnlyIncome({ ...concept, code: 'internal_extra', category: code })).toBe(true)
    expect(isPayrollAmountOnlyIncome({ ...concept, kind: 'deduction' })).toBe(false)
  }
  expect(isPayrollAmountOnlyIncome(defaultConcepts.find(item => item.code === 'transportation_allowance'))).toBe(false)
  expect(isPayrollAmountOnlyIncome(defaultConcepts.find(item => item.code === 'legal_strike'))).toBe(false)
  expect(payrollAccruedMapping({ code: 'internal_strike', category: 'legal_strike', kind: 'accrued' })).toBe('legal_strike')
})
