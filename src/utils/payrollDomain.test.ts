import { describe, expect, it } from 'vitest'
import { payrollOvertimeMinuteValue } from './payrollOvertime'
import payrollProviderSchema from './fixtures/nextpyme-payroll-concepts.json'
import {
  buildPayrollPayload,
  cents,
  money,
  prorate,
  totals,
  validatePayroll,
  validDate,
} from './payrollDomain'
const worker = {
  firstName: 'Ana',
  surname: 'Pérez',
  salary: '2000000',
  identification: '12345678',
  typeWorkerId: 1,
  subTypeWorkerId: 1,
  documentTypeId: 3,
  paymentMethodId: 1,
  admittanceDate: '2026-01-01',
  active: true,
}
const state = {
  employeeId: 'employee',
  period: '2026-10',
  startDate: '2026-10-01',
  endDate: '2026-10-31',
  issueDate: '2026-11-01',
  workedDays: '30',
  lines: [
    {
      id: 'salary',
      concept: 'salary',
      kind: 'accrued' as const,
      amount: '2000000.10',
      quantity: '30',
    },
    {
      id: 'eps',
      concept: 'eps', typeLawDeductionsId: 31,
      kind: 'deduction' as const,
      amount: '80000.01',
      quantity: '1',
      percentage: '4',
    },
  ],
}

it('envía tres jornadas por recargo en sus siete grupos y suma cada pago una sola vez', () => {
  const types = [
    ['overtime_day', 'HEDs', 19], ['overtime_night', 'HENs', 23],
    ['night_surcharge', 'HRNs', 31], ['overtime_holiday_day', 'HEDDFs', 37],
    ['holiday_day', 'HRDDFs', 41], ['overtime_holiday_night', 'HENDFs', 43],
    ['holiday_night', 'HRNDFs', 47],
  ] as const
  const lines = types.flatMap(([concept, , overtimeSurchargeId]) => [8, 12, 18].map(day => ({
    id: concept + day, concept, kind: 'accrued' as const, quantity: '2', amount: '100.25', overtimeSurchargeId,
    startTime: `2026-10-${String(day).padStart(2, '0')}T17:00:00`, endTime: `2026-10-${String(day).padStart(2, '0')}T19:00:00`,
  })))
  const payload = buildPayrollPayload({ ...state, lines: [...state.lines, ...lines] }, worker, 1, 'NI')
  for (const [concept, key, id] of types) {
    expect(payload.accrued[key]).toEqual(lines.filter(line => line.concept === concept).map(line => ({
      start_time: line.startTime, end_time: line.endTime, quantity: 2, percentage: id, payment: '100.25',
    })))
  }
  expect(payload.accrued_total).toBe(2002105.35)
})
describe('nómina: precisión y validación', () => {
  it('permite guardar un borrador vacío sin permitir enviarlo', () => {
    const empty = { ...state, lines: [] }
    expect(validatePayroll(empty, worker)).toEqual([])
    expect(validatePayroll(empty, worker, true)).toContain('Agrega al menos un devengado.')
  })
  it('bloquea un campo de trabajador cuyo mapeo no está verificado', () =>
    expect(
      validatePayroll(state, { ...worker, secondSurname: 'López' }, true).join(
        ' ',
      ),
    ).toContain('pendiente de verificar'))
  it('permite conceptos internos con un mapeo verificado', () => {
    const input = {
      ...state,
      lines: [
        { ...state.lines[0], concept: 'internal_bonus', mapping: 'salary' },
      ],
    }
    expect(validatePayroll(input, worker, true)).toEqual([])
    expect(
      buildPayrollPayload(input, worker, 1, 'NE').accrued.salary,
    ).toBe(2000000.10)
  })
  it('suma centavos sin error binario', () =>
    expect(
      totals([
        { ...state.lines[0], amount: '0.10' },
        { ...state.lines[0], amount: '0.20' },
      ]).net,
    ).toBe('0.30'))
  it('descuenta deducciones del neto', () =>
    expect(totals(state.lines)).toEqual({
      accrued: '2000000.10',
      deductions: '80000.01',
      net: '1920000.09',
    }))
  it('redondea prorrateos al centavo', () =>
    expect(prorate('100', '1', '3')).toBe('33.33'))
  it('rechaza bases cero', () =>
    expect(() => prorate('100', '1', '0')).toThrow())
  it.each(['-1', 'NaN', '1,23', '0.001', 'Infinity', '1e3'])(
    'rechaza importe %s',
    (value) => expect(() => cents(value)).toThrow(),
  )
  it('conserva signos en totales', () => expect(money(-101n)).toBe('-1.01'))
  it.each(['2026-02-30', '2026-13-01', 'invalid', ''])(
    'rechaza fecha %s sin lanzar',
    (value) => expect(validDate(value)).toBe(false),
  )
  it('permite guardar conceptos sin mapeo pero bloquea transmisión', () => {
    const input = {
      ...state,
      lines: [...state.lines, { ...state.lines[0], concept: 'custom_benefit' }],
    }
    expect(validatePayroll(input, worker)).toEqual([])
    expect(validatePayroll(input, worker, true).join(' ')).toContain(
      'pendientes de integración',
    )
  })
  it('bloquea neto negativo', () =>
    expect(
      validatePayroll({ ...state, lines: [state.lines[1]] }, worker).join(' '),
    ).toContain('superan'))
  it('bloquea períodos ajenos al mes seleccionado', () =>
    expect(
      validatePayroll({ ...state, period: '2026-09' }, worker).join(' '),
    ).toContain('coincidir'))
  it('bloquea empleado inactivo al transmitir', () =>
    expect(
      validatePayroll(state, { ...worker, active: false }, true),
    ).toContain('El empleado está inactivo.'))
  it('bloquea períodos anteriores al ingreso', () =>
    expect(
      validatePayroll(state, { ...worker, admittanceDate: '2026-11-01' })
        .length,
    ).toBeGreaterThan(0))
  it('permite ingreso y retiro durante el período liquidado', () => {
    expect(validatePayroll({ ...state, workedDays: '11' }, { ...worker, admittanceDate: '2026-10-10', retirementDate: '2026-10-20' })).toEqual([])
  })
  it('construye estructura verificada sin datos internos', () => {
    const payload = buildPayrollPayload(state, worker, 1, 'NE')
    expect(payload.type_document_id).toBe(9)
    expect(payload.period).toEqual({
      admision_date: '2026-01-01',
      settlement_start_date: '2026-10-01',
      settlement_end_date: '2026-10-31',
      worked_time: 300,
      issue_date: '2026-11-01',
    })
    expect(payload.predecessor).toEqual({})
    expect(payload.accrued.salary).toBe(2000000.10)
    expect(payload.accrued.worked_days).toBe(30)
    expect(payload.deductions.eps_deduction).toBe(80000.01)
    expect(payload).not.toHaveProperty('employeeId')
  })
  it('serializa el bloque de deducciones sociales del proveedor', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'eps',
          concept: 'eps', typeLawDeductionsId: 31,
          kind: 'deduction' as const,
          amount: '60000',
          quantity: '1',
          percentage: '4',
          mapping: 'eps',
        },
        {
          id: 'pension',
          concept: 'pension', typeLawDeductionsId: 51,
          kind: 'deduction' as const,
          amount: '60000',
          quantity: '1',
          percentage: '4',
          mapping: 'pension',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.deductions).not.toHaveProperty('eps')
    expect(payload.deductions).not.toHaveProperty('pension')
    expect(payload.deductions.eps_type_law_deductions_id).toBe(31)
    expect(payload.deductions.eps_deduction).toBe(60000)
    expect(payload.deductions.pension_type_law_deductions_id).toBe(51)
    expect(payload.deductions.pension_deduction).toBe(60000)
    expect(payload.deductions.deductions_total).toBe(120000)
  })
  it('serializa vacaciones compensadas como paid_vacation', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'vacation-paid',
          concept: 'vacation_paid',
          kind: 'accrued' as const,
          amount: '250000',
          quantity: '5',
          mapping: 'vacation_paid',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.paid_vacation).toEqual([
      { quantity: 5, payment: '250000.00' },
    ])
  })
  it('serializa prima de servicios con paymentNS opcional', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'service-bonus',
          concept: 'service_bonus',
          kind: 'accrued' as const,
          amount: '1500000',
          quantity: '30',
          paymentNS: '100000',
          mapping: 'service_bonus',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.service_bonus).toEqual([
      { quantity: 30, payment: '1500000.00', paymentNS: '100000.00' },
    ])
  })
  it('serializa cesantías con payment, percentage e interest_payment', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'severance',
          concept: 'severance',
          kind: 'accrued' as const,
          amount: '1500000',
          quantity: '30',
          percentage: '12',
          interestPayment: '15000',
          mapping: 'severance',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.severance).toEqual([
      { payment: '1500000.00', percentage: 12, interest_payment: '15000.00' },
    ])
  })
  it('serializa incapacidades laborales con type y fechas', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'work-disability',
          concept: 'disability',
          kind: 'accrued' as const,
          amount: '250000',
          quantity: '5',
          startDate: '2026-10-05',
          endDate: '2026-10-10',
          type: 17,
          mapping: 'disability',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.work_disabilities).toEqual([
      {
        start_date: '2026-10-05',
        end_date: '2026-10-10',
        quantity: 5,
        type: 17,
        payment: '250000.00',
      },
    ])
  })
  it('serializa licencia de maternidad o paternidad con fechas y pago', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'maternity-leave',
          concept: 'parental_leave',
          kind: 'accrued' as const,
          amount: '4500000',
          quantity: '90',
          startDate: '2026-10-01',
          endDate: '2027-01-01',
          mapping: 'maternity_leave',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.maternity_leave).toEqual([
      {
        start_date: '2026-10-01',
        end_date: '2027-01-01',
        quantity: 90,
        payment: '4500000.00',
      },
    ])
  })
  it('serializa licencias remuneradas con fechas y pago', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'paid-leave',
          concept: 'paid_leave',
          kind: 'accrued' as const,
          amount: '100000',
          quantity: '2',
          startDate: '2026-10-01',
          endDate: '2026-10-02',
          mapping: 'paid_leave',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.paid_leave).toEqual([
      {
        start_date: '2026-10-01',
        end_date: '2026-10-02',
        quantity: 2,
        payment: '100000.00',
      },
    ])
  })
  it('serializa licencias no remuneradas con fechas y cantidad', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'unpaid-leave',
          concept: 'unpaid_leave',
          kind: 'accrued' as const,
          amount: '0',
          quantity: '3',
          startDate: '2026-10-01',
          endDate: '2026-10-03',
          mapping: 'non_paid_leave',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.non_paid_leave).toEqual([
      {
        start_date: '2026-10-01',
        end_date: '2026-10-03',
        quantity: 3,
      },
    ])
  })
  it('serializa viáticos salariales y no salariales', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'salary-viatics',
          concept: 'salary_viatics',
          kind: 'accrued' as const,
          amount: '50000',
          quantity: '1',
          mapping: 'salary_viatics',
        },
        {
          id: 'non-salary-viatics',
          concept: 'non_salary_viatics',
          kind: 'accrued' as const,
          amount: '30000',
          quantity: '1',
          mapping: 'non_salary_viatics',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.salary_viatics).toBe(50000)
    expect(payload.accrued.non_salary_viatics).toBe(30000)
  })
  it('serializa bonificaciones salariales y no salariales', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'salary-bonus',
          concept: 'salary_bonus',
          kind: 'accrued' as const,
          amount: '100000',
          quantity: '1',
          mapping: 'salary_bonus',
        },
        {
          id: 'non-salary-bonus',
          concept: 'non_salary_bonus',
          kind: 'accrued' as const,
          amount: '50000',
          quantity: '1',
          mapping: 'non_salary_bonus',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.bonuses).toEqual([
      { salary_bonus: 100000 },
      { non_salary_bonus: 50000 },
    ])
  })
  it('serializa auxilios salariales y no salariales', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'salary-assistance',
          concept: 'salary_assistance',
          kind: 'accrued' as const,
          amount: '50000',
          quantity: '1',
          mapping: 'salary_assistance',
        },
        {
          id: 'non-salary-assistance',
          concept: 'non_salary_assistance',
          kind: 'accrued' as const,
          amount: '30000',
          quantity: '1',
          mapping: 'non_salary_assistance',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.aid).toEqual([
      { salary_assistance: 50000 },
      { non_salary_assistance: 30000 },
    ])
  })
  it('serializa huelga legal con fechas y cantidad', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'legal-strike',
          concept: 'legal_strike',
          kind: 'accrued' as const,
          amount: '0',
          quantity: '2',
          startDate: '2026-10-01',
          endDate: '2026-10-02',
          mapping: 'legal_strike',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.legal_strike).toEqual([
      {
        start_date: '2026-10-01',
        end_date: '2026-10-02',
        quantity: 2,
      },
    ])
  })
  it('serializa otros conceptos devengados con descripción', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'other-concepts',
          concept: 'other_concepts',
          kind: 'accrued' as const,
          amount: '50000',
          quantity: '1',
          formula: 'Bono extralegal',
          mapping: 'other_concepts',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.other_concepts).toEqual([
      {
        salary_concept: 50000,
        non_salary_concept: 0,
        description_concept: 'Bono extralegal',
      },
    ])
  })
  it('conserva ambos valores y la descripción escrita de otros devengados sin enviar cantidad', () => {
    const payload = buildPayrollPayload({ ...state, lines: [...state.lines, {
      id: 'other', concept: 'other_concepts', kind: 'accrued', quantity: '1', amount: '80000', nonSalaryAmount: '30000', description: 'Bono extralegal',
    }] }, worker, 1, 'NI')
    expect(payload.accrued.other_concepts).toEqual([{ salary_concept: 50000, non_salary_concept: 30000, description_concept: 'Bono extralegal' }])
    expect(payload.accrued_total).toBe(2080000.10)
  })
  it.each([
    { amount: '80000', nonSalaryAmount: '90000', description: 'Bono' },
    { amount: '80000', nonSalaryAmount: '-1', description: 'Bono' },
    { amount: '80000', nonSalaryAmount: '30000', description: '  ' },
  ])('bloquea un desglose o descripción inválidos: %j', patch => {
    expect(() => buildPayrollPayload({ ...state, lines: [...state.lines, {
      id: 'other', concept: 'other_concepts', kind: 'accrued', quantity: '1', ...patch,
    }] }, worker, 1, 'NI')).toThrow()
  })
  it('serializa compensaciones ordinarias y extraordinarias', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'ordinary-compensation',
          concept: 'ordinary_compensation',
          kind: 'accrued' as const,
          amount: '100000',
          quantity: '1',
          mapping: 'ordinary_compensation',
        },
        {
          id: 'extraordinary-compensation',
          concept: 'extraordinary_compensation',
          kind: 'accrued' as const,
          amount: '50000',
          quantity: '1',
          mapping: 'extraordinary_compensation',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.compensations).toEqual([
      { ordinary_compensation: 100000, extraordinary_compensation: 50000 },
    ])
  })
  it('serializa bonificaciones EPCTV con pagos salariales y de alimentación', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'epctv-bonuses',
          concept: 'epctv_bonuses',
          kind: 'accrued' as const,
          amount: '110000',
          epctvPayments: { paymentS: '50000', paymentNS: '30000', salary_food_payment: '20000', non_salary_food_payment: '10000' },
          quantity: '1',
          mapping: 'epctv_bonuses',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.epctv_bonuses).toEqual([
      {
        paymentS: 50000,
        paymentNS: 30000,
        salary_food_payment: 20000,
        non_salary_food_payment: 10000,
      },
    ])
  })
  it('serializa comisiones', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'commission',
          concept: 'commissions',
          kind: 'accrued' as const,
          amount: '200000',
          quantity: '1',
          mapping: 'commissions',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.commissions).toEqual([
      { commission: 200000 },
    ])
  })
  it('serializa anticipos devengados', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'advance',
          concept: 'advances',
          kind: 'accrued' as const,
          amount: '200000',
          quantity: '1',
          mapping: 'advances',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.advances).toEqual([
      { advance: 200000 },
    ])
  })
  it('serializa dotación', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'endowment',
          concept: 'endowment',
          kind: 'accrued' as const,
          amount: '50000',
          quantity: '1',
          mapping: 'endowment',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.endowment).toBe(50000)
  })
  it('serializa apoyo de sostenimiento', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'sustenance-support',
          concept: 'sustenance_support',
          kind: 'accrued' as const,
          amount: '30000',
          quantity: '1',
          mapping: 'sustenance_support',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.sustenance_support).toBe(30000)
  })
  it('serializa indemnización', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'compensation',
          concept: 'compensation',
          kind: 'accrued' as const,
          amount: '1000000',
          quantity: '1',
          mapping: 'compensation',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.compensation).toBe(1000000)
  })
  it('incluye el total devengado del período', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1640606', quantity: '30' },
        {
          id: 'deduction',
          concept: 'eps', typeLawDeductionsId: 31,
          kind: 'deduction' as const,
          amount: '50000',
          quantity: '1',
          percentage: '4',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued_total).toBe(1640606)
  })
  it('serializa reintegro', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'refund',
          concept: 'refund',
          kind: 'accrued' as const,
          amount: '20000',
          quantity: '1',
          mapping: 'refund',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.refund).toBe(20000)
  })
  it('serializa bonificación por retiro', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'retirement-bonus',
          concept: 'retirement_bonus',
          kind: 'accrued' as const,
          amount: '500000',
          quantity: '1',
          mapping: 'withdrawal_bonus',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.withdrawal_bonus).toBe(500000)
  })
  it('serializa teletrabajo', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'telecommuting',
          concept: 'telecommuting',
          kind: 'accrued' as const,
          amount: '50000',
          quantity: '1',
          mapping: 'telecommuting',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.telecommuting).toBe(50000)
  })
  it('serializa pagos a terceros', () => {
    const payload = buildPayrollPayload({
      ...state,
      lines: [
        { ...state.lines[0], amount: '1500000', quantity: '30' },
        {
          id: 'third-party-payment',
          concept: 'third_party_payments',
          kind: 'accrued' as const,
          amount: '100000',
          quantity: '1',
          mapping: 'third_party_payments',
        },
      ],
    }, worker, 1, 'SETP')

    expect(payload.accrued.third_party_payments).toEqual([
      { third_party_payment: 100000 },
    ])
  })
  it('mantiene referencia del original en notas', () => {
    const predecessor = {
      predecessor_number: 'NE1',
      predecessor_cune: 'abc',
      predecessor_issue_date: '2026-10-01',
    }
    const payload = buildPayrollPayload(
      { ...state, noteType: 2 },
      worker,
      2,
      'NE',
      predecessor,
    )
    expect(payload.type_document_id).toBe(10)
    expect(payload).toMatchObject({ type_note: 2 })
    expect(payload.predecessor).toEqual(predecessor)
  })
  it('separa antigüedad acumulada y días de la quincena sin usar la fecha de emisión', () => {
    const payload = buildPayrollPayload({
      ...state, endDate: '2026-10-15', issueDate: '2026-11-20', workedDays: '15',
      lines: [{ ...state.lines[0], quantity: '15' }],
    }, worker, 1, 'SETP')
    expect(payload.period.worked_time).toBe(285)
    expect(payload.accrued.worked_days).toBe(15)
  })
})

it.each(['00', '21'])('sends overtime with seconds %s and preserves original precision when untouched', seconds => {
  const startTime = seconds === '00' ? payrollOvertimeMinuteValue('2026-10-12', '20', '41') : '2026-10-12T20:41:21'
  const payload = buildPayrollPayload({ ...state, lines: [...state.lines, {
    id: 'extra', concept: 'overtime_day', kind: 'accrued' as const, quantity: '1', amount: '10000',
    overtimeSurchargeId: 19, startTime, endTime: `2026-10-12T21:41:${seconds}`,
  }] }, worker, 1, 'NE')
  expect(payload.accrued.HEDs[0]).toMatchObject({ start_time: startTime, end_time: `2026-10-12T21:41:${seconds}`, quantity: 1, payment: '10000.00' })
})

it('suma el desglose EPCTV una sola vez y agrega alias de valores simples con precisión', () => {
  const payload = buildPayrollPayload({ ...state, lines: [...state.lines,
    { id: 'epctv', concept: 'epctv_bonuses', kind: 'accrued', quantity: '1', amount: '110000',
      epctvPayments: { paymentS: '50000', paymentNS: '30000', salary_food_payment: '20000', non_salary_food_payment: '10000' } },
    { id: 'a', concept: 'retirement_bonus', kind: 'accrued', quantity: '1', amount: '0.10' },
    { id: 'b', concept: 'internal_retire', mapping: 'withdrawal_bonus', kind: 'accrued', quantity: '1', amount: '0.20' },
  ] }, worker, 1, 'NI')
  expect(payload.accrued.epctv_bonuses).toEqual([{ paymentS: 50000, paymentNS: 30000, salary_food_payment: 20000, non_salary_food_payment: 10000 }])
  expect(payload.accrued.withdrawal_bonus).toBe(0.3)
  expect(payload.accrued_total).toBe(2110000.40)
})

it('separa pagos a terceros, anticipos y reintegros devengados de sus deducciones', () => {
  const lines = ['third_party_payments', 'advances', 'refund'].flatMap(concept => [
    { id: concept + '-in', concept, kind: 'accrued' as const, quantity: '1', amount: '100' },
    { id: concept + '-out', concept, kind: 'deduction' as const, quantity: '1', amount: '20' },
  ])
  const payload = buildPayrollPayload({ ...state, lines: [...state.lines, ...lines] }, worker, 1, 'NI')
  expect(payload.accrued.third_party_payments).toEqual([{ third_party_payment: 100 }])
  expect(payload.deductions.third_party_payments).toEqual([{ third_party_payment: 20 }])
  expect(payload.accrued.advances).toEqual([{ advance: 100 }])
  expect(payload.deductions.advances).toEqual([{ advance: 20 }])
  expect(payload.accrued.refund).toBe(100)
  expect(payload.deductions.refund).toBe(20)
})

it('completa todos los campos obligatorios del esquema de compensaciones al ingresar solo un tipo', () => {
  const payload = buildPayrollPayload({ ...state, lines: [...state.lines, {
    id: 'ordinary', concept: 'ordinary_compensation', kind: 'accrued', quantity: '1', amount: '100000',
  }] }, worker, 1, 'NI')
  expect(payload.accrued.compensations).toEqual([{ ordinary_compensation: 100000, extraordinary_compensation: 0 }])
  const definition = payrollProviderSchema.blocks.find(block => block.field === 'accrued')!.children.find(field => field.field === 'compensations')!
  for (const field of definition.children!.filter(field => field.required)) {
    expect(payload.accrued.compensations[0]).toHaveProperty(field.field)
  }
})

it('incluye prima no salarial e intereses una sola vez y omite el pago en licencias no remuneradas', () => {
  const payload = buildPayrollPayload({ ...state, lines: [...state.lines,
    { id: 'prima', concept: 'service_bonus', kind: 'accrued', quantity: '30', amount: '1500000', paymentNS: '100000' },
    { id: 'ces', concept: 'severance', kind: 'accrued', quantity: '1', amount: '1500000', interestPayment: '15000', percentage: '12' },
    { id: 'leave', concept: 'unpaid_leave', kind: 'accrued', quantity: '3', amount: '0', startDate: '2026-10-01', endDate: '2026-10-03' },
  ] }, worker, 1, 'NI')
  expect(payload.accrued_total).toBe(5115000.10)
  expect(payload.accrued.accrued_total).toBe(payload.accrued_total)
  expect(payload.accrued.non_paid_leave).toEqual([{ start_date: '2026-10-01', end_date: '2026-10-03', quantity: 3 }])
  const schema = payrollProviderSchema.blocks.find(block => block.field === 'accrued')!
  for (const name of ['service_bonus', 'severance', 'non_paid_leave']) {
    const definition = schema.children.find(field => field.field === name)!
    for (const field of definition.children!.filter(field => field.required)) expect(payload.accrued[name][0]).toHaveProperty(field.field)
  }
})
