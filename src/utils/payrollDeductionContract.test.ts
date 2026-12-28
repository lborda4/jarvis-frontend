import { expect, it } from 'vitest'
import { buildPayrollLawDeductions, buildPayrollStructuredDeductions, buildPayrollValueDeductions, totals, type PayrollLine } from './payrollDomain'

const line = (concept: string, amount: number, extra: Partial<PayrollLine> = {}): PayrollLine => ({ id: concept, concept, kind: 'deduction', quantity: '1', amount: String(amount), ...extra })
const lines: PayrollLine[] = [
  line('eps', 60000, { typeLawDeductionsId: 1 }), line('pension', 60000, { typeLawDeductionsId: 2 }), line('solidarity', 15000, { typeLawDeductionsId: 3 }),
  line('labor_union', 15000, { percentage: '1' }), line('sanctions', 70000, { publicSanction: '50000', privateSanction: '20000' }),
  line('loan', 100000, { description: 'Libranza Banco XYZ' }), line('third_party_payment_deduction', 50000), line('advance', 200000),
  line('other_deduction', 30000, { description: 'Otro concepto' }), line('voluntary', 50000), line('withholding', 80000), line('afc', 50000),
  line('cooperative', 30000), line('garnishment', 100000), line('supplementary_plan', 40000), line('education', 60000), line('refund_deduction', 10000), line('debt', 50000),
]

it('mapea el ejemplo completo sin inventar el importe de subsistencia y calcula su total', () => {
  const deductions = { ...buildPayrollLawDeductions(lines), ...buildPayrollStructuredDeductions(lines), ...buildPayrollValueDeductions(lines), deductions_total: totals(lines).deductions }
  expect(deductions).toEqual({
    eps_type_law_deductions_id: 1, eps_deduction: 60000, pension_type_law_deductions_id: 2, pension_deduction: 60000,
    fondossp_type_law_deductions_id: 3, fondosp_deduction_SP: 15000, labor_union: [{ percentage: 1, deduction: 15000 }],
    sanctions: [{ public_sanction: 50000, private_sanction: 20000 }], orders: [{ description: 'Libranza Banco XYZ', deduction: 100000 }],
    third_party_payments: [{ third_party_payment: 50000 }], advances: [{ advance: 200000 }], other_deductions: [{ other_deduction: 30000, description_deduction: 'Otro concepto' }],
    voluntary_pension: 50000, withholding_at_source: 80000, afc: 50000, cooperative: 30000, tax_liens: 100000,
    supplementary_plan: 40000, education: 60000, refund: 10000, debt: 50000, deductions_total: '1070000.00',
  })
})
