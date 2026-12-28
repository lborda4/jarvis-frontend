import type { Concept } from '../../services/payrollService'
import { payrollArrayAccruedFields, payrollScalarAccruedFields } from '../../utils/payrollDomain'

export const payrollIncomeCategories = [
  'Salario', 'Vacaciones', 'Horas extras', 'Incapacidades',
  'Licencias remuneradas', 'Liquidación de contrato', 'Otros ingresos',
] as const

export type PayrollIncomeCategory = typeof payrollIncomeCategories[number]

export function payrollIncomeCategory(concept?: Pick<Concept, 'category'>): PayrollIncomeCategory {
  const category = concept?.category.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() ?? ''
  if (category.includes('salario')) return 'Salario'
  if (category.includes('vacacion')) return 'Vacaciones'
  if (category.includes('hora') || category.includes('recargo')) return 'Horas extras'
  if (category.includes('incapacidad')) return 'Incapacidades'
  if (category.includes('licencia')) return 'Licencias remuneradas'
  if (category.includes('liquidacion')) return 'Liquidación de contrato'
  return 'Otros ingresos'
}

export function isPayrollSalaryAllowance(concept: Concept): boolean {
  return concept.code === 'transportation_allowance' ||
    (payrollIncomeCategory(concept) === 'Salario' && /transporte|conectividad/i.test(concept.name))
}

export function isPayrollBonus(concept?: Pick<Concept, 'code' | 'category' | 'kind'>): boolean {
  if (!concept || concept.kind !== 'accrued') return false
  const mapping = concept.code.startsWith('internal_') ? concept.category : concept.code
  return ['salary_bonus', 'non_salary_bonus'].includes(mapping)
}

export function payrollAccruedMapping(concept?: Pick<Concept, 'code' | 'category' | 'kind'>): string {
  if (!concept || concept.kind !== 'accrued') return ''
  return concept.code.startsWith('internal_') ? concept.category : concept.code
}

export function isPayrollAmountOnlyIncome(concept?: Pick<Concept, 'code' | 'category' | 'kind'>): boolean {
  const mapping = payrollAccruedMapping(concept)
  if (['salary', 'transportation_allowance'].includes(mapping)) return false
  return ['salary_bonus', 'non_salary_bonus', 'salary_assistance', 'non_salary_assistance', 'other_concepts', 'epctv_bonuses', 'severance', 'severance_interest'].includes(mapping) ||
    Object.prototype.hasOwnProperty.call(payrollArrayAccruedFields, mapping) || Object.prototype.hasOwnProperty.call(payrollScalarAccruedFields, mapping)
}
