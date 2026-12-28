import { expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import PayrollNoveltyModal from './PayrollNoveltyModal'
import { blankEmployee, blankParameters, blankPayroll } from './payrollDefaults'
import type { PayrollDetail } from '../../services/payrollService'

vi.mock('./PayrollPage', () => ({
  Field: ({ label, children }: { label: string; children: ReactNode }) => <label>{label}{children}</label>,
  Modal: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))

it.each(['vacation_paid', 'service_bonus', 'severance', 'severance_interest', 'salary_viatics', 'non_salary_viatics'])('presenta los campos del contrato para %s', code => {
  const parameters = blankParameters('2026-11-01')
  const initial = { id: code, concept: code, kind: 'accrued' as const, quantity: '5', amount: '100000', paymentNS: '20000', interestPayment: '15000', percentage: '12' }
  const detail = { state: { ...blankPayroll('2026-11'), lines: [initial] }, employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={initial} busy={false} onClose={() => {}} onSave={async () => {}} />)
  expect(html).not.toContain('Fecha inicio y fecha fin')
  expect(html).not.toContain('Días no hábiles')
  if (['vacation_paid', 'service_bonus'].includes(code)) expect(html).toContain('aria-label="Cantidad de la novedad"')
  else expect(html).not.toContain('aria-label="Cantidad de la novedad"')
  if (code === 'service_bonus') expect(html).toContain('aria-label="Valor no salarial"')
  if (code === 'severance') expect(html).toContain('aria-label="Valor de los intereses de cesantías"')
})

it('licencia no remunerada pide fechas y cantidad sin pedir valor', () => {
  const parameters = blankParameters('2026-11-01')
  const initial = { id: 'leave', concept: 'unpaid_leave', kind: 'accrued' as const, quantity: '3', amount: '0', startDate: '2026-11-01', endDate: '2026-11-03' }
  const detail = { state: { ...blankPayroll('2026-11'), lines: [initial] }, employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={initial} busy={false} onClose={() => {}} onSave={async () => {}} />)
  expect(html).toContain('Fecha inicio y fecha fin')
  expect(html).toContain('aria-label="Cantidad de la novedad"')
  expect(html).not.toContain('aria-label="Valor de la novedad"')
})

it('muestra tres jornadas independientes y abre solo la seleccionada para editar', () => {
  const parameters = blankParameters('2026-11-01')
  const lines = [8, 12, 18].map(day => ({
    id: `journey-${day}`, concept: 'overtime_day', kind: 'accrued' as const, quantity: '2', amount: '100', overtimeSurchargeId: 19,
    startTime: `2026-11-${String(day).padStart(2, '0')}T17:00:00`, endTime: `2026-11-${String(day).padStart(2, '0')}T19:00:00`,
  }))
  const detail = { state: { ...blankPayroll('2026-11'), lines }, employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={lines[1]} busy={false} onClose={() => {}} onSave={async () => {}} />)
  for (const day of ['08', '12', '18']) expect(html).toContain(`${day}/11/2026 17:00:00`)
  expect(html.match(/>Editar<\/button>/g)).toHaveLength(3)
  expect(html).toContain('Agrega cada jornada por separado')
  expect(html).toContain('Guardar cambios')
  expect(html).not.toContain('aria-label="Páginas de novedades"')
})

it('presenta solo el selector maestro de incapacidad junto con valor y fechas', () => {
  const initial = { id: 'disability', concept: 'disability', kind: 'accrued' as const, quantity: '3', amount: '100', type: 17, startDate: '2026-11-16', endDate: '2026-11-18' }
  const parameters = blankParameters('2026-11-01')
  const detail = { state: blankPayroll('2026-11'), employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={initial} busy={false} onClose={() => {}} onSave={async () => {}} />)
  expect(html).toContain('<select aria-label="Tipo de incapacidad"')
  expect(html).not.toContain('aria-label="Tipo de ingreso"')
  expect(html).not.toContain('<input aria-label="Tipo de incapacidad"')
  expect(html).toContain('aria-label="Valor de la novedad"')
  expect(html).toContain('Fecha inicio y fecha fin')
  expect(html).toContain('16/11/2026 – 18/11/2026')
  expect(html).not.toContain('type="date"')
})

it('presenta solo los valores de las cuatro deducciones sin selectores ni etiquetas repetidas', () => {
  const parameters = blankParameters('2026-11-01')
  const initial = { id: 'eps', concept: 'eps', kind: 'deduction' as const, quantity: '1', amount: '100', typeLawDeductionsId: 31 }
  const detail = { state: blankPayroll('2026-11'), employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={initial} busy={false} onClose={() => {}} onSave={async () => {}} />)
  expect(html.match(/<fieldset/g)).toHaveLength(4)
  expect(html).not.toContain('<select aria-label="Tipo de deducción de ')
  expect(html).not.toContain('Valor de la deducción')
  expect(html).toContain('Fondo de subsistencia (opcional)')
  expect(html).not.toContain('aria-label="Tipo de deducción de fondo de salud"')
  expect(html).not.toContain('aria-label="Tipo de deducción de fondo de pensión"')
  expect(html).not.toContain('Porcentaje FSP')
  expect(html).not.toContain('Liquidación de contrato')
  expect(html).not.toContain('Licencias no remuneradas')
})

it('mantiene los cuatro valores guardados visibles al abrir seguridad social', () => {
  const parameters = blankParameters('2026-11-01')
  const lines = ['eps', 'pension', 'solidarity', 'subsistence'].map((concept, index) => ({ id: concept, concept, kind: 'deduction' as const, quantity: '1', amount: String((index + 1) * 1000) }))
  const detail = { state: { ...blankPayroll('2026-11'), lines }, employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={lines[0]} busy={false} onClose={() => {}} onSave={async () => {}} />)
  for (const amount of ['1.000,00', '2.000,00', '3.000,00', '4.000,00']) expect(html).toContain(`value="${amount}"`)
  expect(html).toContain('Guardar cambios')
})

it('precarga salario y auxilio guardados al abrir el formulario sin editar una fila', () => {
  const parameters = blankParameters('2026-11-01')
  const lines = [
    { id: 'salary', concept: 'salary', kind: 'accrued' as const, quantity: '13', amount: '1000000' },
    { id: 'allowance', concept: 'transportation_allowance', kind: 'accrued' as const, quantity: '13', amount: '40000' },
  ]
  const detail = { state: { ...blankPayroll('2026-11'), lines }, employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} busy={false} onClose={() => {}} onSave={async () => {}} />)
  expect(html).toContain('value="1.000.000,00"')
  expect(html).toContain('value="40.000,00"')
  expect(html).toContain('value="13"')
  expect(html).toContain('Guardar cambios')
})

it('conserva la categoría de liquidación cuando existe una deducción configurada', () => {
  const parameters = blankParameters('2026-11-01')
  parameters.concepts.push({ ...parameters.concepts.find(item => item.code === 'other_deduction')!, code: 'internal_final_discount', name: 'Descuento final', category: 'Liquidación' })
  const initial = { id: 'final', concept: 'internal_final_discount', kind: 'deduction' as const, quantity: '1', amount: '100' }
  const detail = { state: blankPayroll('2026-11'), employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={initial} busy={false} onClose={() => {}} onSave={async () => {}} />)
  expect(html).toContain('aria-pressed="true">Liquidación de contrato</button>')
  expect(html).toContain('Descuento final</option>')
})

it.each([
  ['labor_union', ['Porcentaje de aporte sindical', 'Valor de la novedad']],
  ['sanctions', ['Valor de la sanción pública', 'Valor de la sanción privada']],
  ['loan', ['Descripción de la libranza', 'Valor de la novedad']],
] as const)('presenta los campos requeridos para %s sin solicitar días', (concept, labels) => {
  const parameters = blankParameters('2026-11-01')
  const initial = { id: concept, concept, kind: 'deduction' as const, quantity: '1', amount: '100', percentage: '2', description: 'Cuota', publicSanction: '100' }
  const detail = { state: blankPayroll('2026-11'), employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={initial} busy={false} onClose={() => {}} onSave={async () => {}} />)
  for (const label of labels) expect(html).toContain(`aria-label="${label}"`)
  expect(html).not.toContain('aria-label="Cantidad de la novedad"')
  if (concept === 'sanctions') expect(html).not.toContain('aria-label="Valor de la novedad"')
})

it.each(['third_party_payment_deduction', 'advance', 'other_deduction', 'voluntary', 'withholding', 'afc', 'cooperative', 'garnishment', 'supplementary_plan', 'education', 'refund_deduction', 'debt'])('solicita solo valor para %s y descripción opcional cuando corresponde', concept => {
  const parameters = blankParameters('2026-11-01')
  const initial = { id: concept, concept, kind: 'deduction' as const, quantity: '1', amount: '100', description: 'Cuota' }
  const detail = { state: blankPayroll('2026-11'), employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={initial} busy={false} onClose={() => {}} onSave={async () => {}} />)
  expect(html).toContain('aria-label="Valor de la novedad"')
  expect(html).not.toContain('aria-label="Cantidad de la novedad"')
  expect(html).not.toContain('label>Porcentaje')
  if (concept === 'other_deduction') expect(html).toContain('Descripción (opcional)')
  else expect(html).not.toContain('aria-label="Descripción de la deducción"')
})

it.each(['salary_bonus', 'non_salary_bonus', 'internal_bonus', 'salary_assistance', 'non_salary_assistance', 'internal_aid'])('permite editar %s sin pedir días ni mostrar una cantidad ficticia', code => {
  const parameters = blankParameters('2026-11-01')
  if (code.startsWith('internal_')) parameters.concepts.push({ ...parameters.concepts.find(item => item.code === 'non_salary_bonus')!, code, category: code === 'internal_aid' ? 'non_salary_assistance' : 'non_salary_bonus' })
  const initial = { id: code, concept: code, kind: 'accrued' as const, quantity: '', amount: '250086' }
  const detail = { state: { ...blankPayroll('2026-11'), lines: [initial] }, employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={initial} busy={false} onClose={() => {}} onSave={async () => {}} />)
  expect(html).toContain('aria-label="Valor de la novedad"')
  expect(html).not.toContain('aria-label="Cantidad de la novedad"')
  expect(html).not.toContain('Fecha inicio')
  expect(html).not.toContain('Fecha fin')
  expect(html).toContain('payroll__income-fields payroll__income-fields--dated')
  expect(html).toContain('<td>—</td>')
})

it('otros devengados muestra ambos valores y descripción, sin días ni fechas', () => {
  const parameters = blankParameters('2026-11-01')
  const initial = { id: 'other', concept: 'other_concepts', kind: 'accrued' as const, quantity: '13', amount: '80000', nonSalaryAmount: '30000', description: 'Bono extralegal' }
  const detail = { state: { ...blankPayroll('2026-11'), lines: [initial] }, employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={initial} busy={false} onClose={() => {}} onSave={async () => {}} />)
  expect(html).toContain('aria-label="Valor salarial del concepto"')
  expect(html).toContain('value="50.000,00"')
  expect(html).toContain('aria-label="Valor no salarial del concepto"')
  expect(html).toContain('value="30.000,00"')
  expect(html).toContain('value="Bono extralegal"')
  expect(html).not.toContain('aria-label="Cantidad de la novedad"')
  expect(html).not.toContain('aria-label="Valor de la novedad"')
  expect(html).not.toContain('Fecha inicio')
})

it('huelga legal muestra fechas y días calculados sin pedir dinero', () => {
  const parameters = blankParameters('2026-11-01')
  const initial = { id: 'strike', concept: 'legal_strike', kind: 'accrued' as const, quantity: '2', amount: '0', startDate: '2026-11-01', endDate: '2026-11-02' }
  const detail = { state: { ...blankPayroll('2026-11'), lines: [initial] }, employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={initial} busy={false} onClose={() => {}} onSave={async () => {}} />)
  expect(html).toContain('Fecha inicio y fecha fin')
  expect(html).toContain('Días de huelga legal: 2')
  expect(html).not.toContain('aria-label="Valor de la novedad"')
  expect(html).not.toContain('aria-label="Cantidad de la novedad"')
})

it.each(['ordinary_compensation', 'extraordinary_compensation', 'commissions', 'third_party_payments', 'advances', 'endowment', 'sustenance_support', 'telecommuting', 'retirement_bonus', 'compensation', 'refund'])('muestra solo valor para %s sin pedir días ni fechas', code => {
  const parameters = blankParameters('2026-11-01')
  const initial = { id: code, concept: code, kind: 'accrued' as const, quantity: '15', amount: '50000' }
  const detail = { state: { ...blankPayroll('2026-11'), lines: [initial] }, employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={initial} busy={false} onClose={() => {}} onSave={async () => {}} />)
  expect(html).toContain('aria-label="Valor de la novedad"')
  expect(html).not.toContain('aria-label="Cantidad de la novedad"')
  expect(html).not.toContain('Fecha inicio')
  expect(html).not.toContain('Fecha fin')
})

it('EPCTV muestra cuatro importes independientes y los conserva al editar', () => {
  const parameters = blankParameters('2026-11-01')
  const initial = { id: 'epctv', concept: 'epctv_bonuses', kind: 'accrued' as const, quantity: '1', amount: '110000',
    epctvPayments: { paymentS: '50000', paymentNS: '30000', salary_food_payment: '20000', non_salary_food_payment: '10000' } }
  const detail = { state: { ...blankPayroll('2026-11'), lines: [initial] }, employee_snapshot: blankEmployee(), parameter_snapshot: parameters } as PayrollDetail
  const html = renderToStaticMarkup(<PayrollNoveltyModal detail={detail} concepts={parameters.concepts} initial={initial} busy={false} onClose={() => {}} onSave={async () => {}} />)
  for (const label of ['Pago salarial', 'Pago no salarial', 'Alimentación salarial', 'Alimentación no salarial']) expect(html).toContain(`aria-label="${label} EPCTV"`)
  for (const value of ['50.000,00', '30.000,00', '20.000,00', '10.000,00']) expect(html).toContain(`value="${value}"`)
  expect(html).not.toContain('aria-label="Valor de la novedad"')
  expect(html).not.toContain('aria-label="Cantidad de la novedad"')
  expect(html).not.toContain('Fecha inicio')
})
