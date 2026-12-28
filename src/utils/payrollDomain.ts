import { payrollWorkedTime } from './payrollEmployment'
import { overtimeDefinition, overtimeErrors } from './payrollOvertime'

/** Monetary values are decimal strings; integer arithmetic avoids binary rounding. */
export function cents(value: unknown): bigint {
  const text = String(value ?? '')
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(text))
    throw new Error('Ingresa un valor positivo con máximo dos decimales.')
  const [whole, fraction = ''] = text.split('.')
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))
}
export function money(value: bigint): string {
  const sign = value < 0n ? '-' : ''
  const absolute = value < 0n ? -value : value
  return `${sign}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`
}
export function prorate(
  amount: string,
  quantity: string,
  divisor: string,
): string {
  const base = cents(amount),
    units = cents(quantity),
    reference = cents(divisor)
  if (reference <= 0n)
    throw new Error('Configura una base de cálculo mayor que cero.')
  return money((base * units + reference / 2n) / reference)
}
export interface PayrollLine {
  id: string
  concept: string
  kind: 'accrued' | 'deduction'
  amount: string
  nonSalaryAmount?: string
  epctvPayments?: PayrollEpctvPayments
  quantity: string
  percentage?: string
  paymentNS?: string
  interestPayment?: string
  startDate?: string
  endDate?: string
  type?: number
  nonWorkingDays?: string
  startTime?: string
  endTime?: string
  overtimeType?: 'normal' | 'night' | 'holiday'
  overtimeSurchargeId?: number
  typeLawDeductionsId?: number
  description?: string
  publicSanction?: string
  privateSanction?: string
  formula?: string
  manual?: boolean
  mapping?: string
}
export const payrollScalarAccruedFields = {
  salary: 'salary', transportation_allowance: 'transportation_allowance',
  salary_viatics: 'salary_viatics', non_salary_viatics: 'non_salary_viatics',
  endowment: 'endowment', sustenance_support: 'sustenance_support', telecommuting: 'telecommuting',
  retirement_bonus: 'withdrawal_bonus', withdrawal_bonus: 'withdrawal_bonus', compensation: 'compensation', refund: 'refund',
} as const
export const payrollArrayAccruedFields = {
  ordinary_compensation: ['compensations', 'ordinary_compensation'],
  extraordinary_compensation: ['compensations', 'extraordinary_compensation'],
  commissions: ['commissions', 'commission'], third_party_payments: ['third_party_payments', 'third_party_payment'],
  advances: ['advances', 'advance'],
} as const
export const payrollEpctvFields = [
  ['paymentS', 'Pago salarial'], ['paymentNS', 'Pago no salarial'],
  ['salary_food_payment', 'Alimentación salarial'], ['non_salary_food_payment', 'Alimentación no salarial'],
] as const
export type PayrollEpctvPayments = Record<typeof payrollEpctvFields[number][0], string>
export function payrollEpctvPayments(line?: Pick<PayrollLine, 'amount' | 'epctvPayments'>): PayrollEpctvPayments {
  return Object.fromEntries(payrollEpctvFields.map(([key]) => [key, line?.epctvPayments?.[key] ?? ''])) as PayrollEpctvPayments
}
export function payrollEpctvTotal(payments: PayrollEpctvPayments): string {
  return money(payrollEpctvFields.reduce((total, [key]) => total + cents(payments[key] || '0'), 0n))
}
export function payrollAdditionalAccruedErrors(line: PayrollLine): string[] {
  if ((line.mapping ?? line.concept) !== 'epctv_bonuses') return []
  if (!line.epctvPayments) return ['Completa el desglose de los cuatro valores de EPCTV.']
  try {
    const values = payrollEpctvPayments(line)
    if (cents(payrollEpctvTotal(values)) !== cents(line.amount)) return ['El total de EPCTV debe coincidir con sus cuatro valores.']
    return []
  } catch { return ['Revisa los cuatro valores de la bonificación EPCTV.'] }
}
export const payrollLawDeductionFields = {
  eps: ['eps_type_law_deductions_id', 'eps_deduction'],
  pension: ['pension_type_law_deductions_id', 'pension_deduction'],
  solidarity: ['fondossp_type_law_deductions_id', 'fondosp_deduction_SP'],
  subsistence: ['fondossp_sub_type_law_deductions_id', 'fondosp_deduction_sub'],
} as const

export function buildPayrollLawDeductions(lines: PayrollLine[], legacy: { epsTypeLawDeductionsId?: number; pensionTypeLawDeductionsId?: number } = {}) {
  const result: Record<string, number> = {}
  for (const [concept, [idField, valueField]] of Object.entries(payrollLawDeductionFields)) {
    const selected = lines.filter(line => (line.mapping ?? line.concept) === concept && line.kind === 'deduction')
    if (!selected.length) continue
    let id: number | undefined
    let amount = 0n
    for (const line of selected) {
      const chosen = line.typeLawDeductionsId ?? (concept === 'eps' ? legacy.epsTypeLawDeductionsId : concept === 'pension' ? legacy.pensionTypeLawDeductionsId : undefined)
      if (!Number.isSafeInteger(chosen) || chosen! <= 0) throw new Error('Selecciona el tipo de deducción de ley.')
      if (id !== undefined && id !== chosen) throw new Error('No mezcles tipos de deducción de ley para el mismo concepto.')
      id = chosen
      amount += cents(line.amount)
    }
    result[idField] = id!
    result[valueField] = Number(money(amount))
  }
  return result
}

export function payrollStructuredDeductionKind(key: string) {
  if (key === 'loan' || key === 'orders') return 'orders'
  if (key === 'labor_union' || key === 'sanctions') return key
  return undefined
}

export function payrollStructuredDeductionErrors(line: PayrollLine): string[] {
  const kind = payrollStructuredDeductionKind(line.mapping ?? line.concept)
  if (!kind) return []
  const errors: string[] = []
  try {
    if (line.kind !== 'deduction') errors.push('La naturaleza de la deducción es incorrecta.')
    if (kind === 'labor_union' && (cents(line.percentage ?? '') > 10000n)) errors.push('El porcentaje sindical debe estar entre 0 y 100.')
    if (kind === 'orders' && !line.description?.trim()) errors.push('Ingresa la descripción de la libranza.')
    if (kind === 'sanctions') {
      const total = cents(line.publicSanction || '0') + cents(line.privateSanction || '0')
      if (total <= 0n) errors.push('Ingresa el valor de la sanción pública o privada.')
      if (total !== cents(line.amount)) errors.push('El total de sanciones debe coincidir con sus valores público y privado.')
    }
  } catch {
    errors.push(kind === 'labor_union' ? 'Ingresa un porcentaje sindical entre 0 y 100 con máximo dos decimales.' : 'Revisa los valores de la deducción.')
  }
  return errors
}

export function buildPayrollStructuredDeductions(lines: PayrollLine[]) {
  const result: Record<string, Array<Record<string, string | number>>> = {}
  for (const line of lines) {
    const kind = payrollStructuredDeductionKind(line.mapping ?? line.concept)
    if (!kind) continue
    const errors = payrollStructuredDeductionErrors(line)
    if (errors.length) throw new Error(errors.join(' '))
    const payment = Number(money(cents(line.amount)))
    const row: Record<string, string | number> = kind === 'labor_union'
      ? { percentage: Number(line.percentage), deduction: payment }
      : kind === 'orders' ? { description: line.description!.trim(), deduction: payment }
      : {
          ...(line.publicSanction ? { public_sanction: Number(money(cents(line.publicSanction))) } : {}),
          ...(line.privateSanction ? { private_sanction: Number(money(cents(line.privateSanction))) } : {}),
        }
    ;(result[kind] ??= []).push(row)
  }
  return result
}

export function payrollArrayDeductionKind(key: string) {
  if (key === 'third_party_payments' || key === 'third_party_payment_deduction') return 'third_party_payments'
  if (key === 'advance' || key === 'advances') return 'advances'
  if (key === 'other_deduction' || key === 'other_deductions') return 'other_deductions'
  return undefined
}

export function payrollScalarDeductionField(key: string) {
  const fields: Record<string, string> = {
    voluntary: 'voluntary_pension', voluntary_pension: 'voluntary_pension',
    withholding: 'withholding_at_source', withholding_at_source: 'withholding_at_source',
    garnishment: 'tax_liens', tax_liens: 'tax_liens', refund_deduction: 'refund', refund: 'refund',
    afc: 'afc', cooperative: 'cooperative', supplementary_plan: 'supplementary_plan', education: 'education', debt: 'debt',
  }
  return Object.prototype.hasOwnProperty.call(fields, key) ? fields[key] : undefined
}

export function payrollValueDeductionErrors(line: PayrollLine): string[] {
  if (line.kind !== 'deduction') return []
  const key = line.mapping ?? line.concept
  if (!payrollArrayDeductionKind(key) && !payrollScalarDeductionField(key)) return []
  try {
    cents(line.amount)
    if (payrollArrayDeductionKind(key) === 'other_deductions' && line.description !== undefined && typeof line.description !== 'string')
      return ['Revisa la descripción de la deducción.']
    return []
  } catch { return ['Ingresa un valor de deducción válido con máximo dos decimales.'] }
}

export function buildPayrollValueDeductions(lines: PayrollLine[]) {
  const result: Record<string, number | Array<Record<string, string | number>>> = {}
  const scalarAmounts: Record<string, bigint> = {}
  for (const line of lines) {
    if (line.kind !== 'deduction') continue
    const key = line.mapping ?? line.concept
    const array = payrollArrayDeductionKind(key)
    const scalar = payrollScalarDeductionField(key)
    if (!array && !scalar) continue
    const errors = payrollValueDeductionErrors(line)
    if (errors.length) throw new Error(errors.join(' '))
    const amount = cents(line.amount)
    if (array) {
      const field = array === 'third_party_payments' ? 'third_party_payment' : array === 'advances' ? 'advance' : 'other_deduction'
      const row: Record<string, string | number> = { [field]: Number(money(amount)) }
      if (array === 'other_deductions' && line.description?.trim()) row.description_deduction = line.description.trim()
      const bucket = (result[array] ??= []) as Array<Record<string, string | number>>
      bucket.push(row)
    } else scalarAmounts[scalar!] = (scalarAmounts[scalar!] ?? 0n) + amount
  }
  for (const [field, amount] of Object.entries(scalarAmounts)) result[field] = Number(money(amount))
  return result
}

export type PayrollDeductionEntry = {
  payment: string
  percentage: string
}

export type PayrollDeductions = Record<string, PayrollDeductionEntry | string | number | Array<Record<string, string | number>> | undefined> & {
  eps?: PayrollDeductionEntry
  pension?: PayrollDeductionEntry
  eps_type_law_deductions_id?: number
  eps_deduction?: number
  pension_type_law_deductions_id?: number
  pension_deduction?: number
  deductions_total?: number
}

export interface PayrollInput {
  epsTypeLawDeductionsId?: number
  pensionTypeLawDeductionsId?: number
  period: string
  startDate: string
  endDate: string
  issueDate: string
  workedDays: string
  lines: PayrollLine[]
  noteType?: number
}
export interface PayrollWorker {
  firstName: string
  surname: string
  secondName?: string
  secondSurname?: string
  identification: string
  salary: string
  admittanceDate: string
  retirementDate?: string
  active?: boolean
  paymentMethodId: number
  typeWorkerId: number
  subTypeWorkerId: number
  documentTypeId: number
  highRiskPension?: boolean
  integralSalary?: boolean
  bankName?: string
  accountType?: string
  accountNumber?: string
}
export const VERIFIED_CONCEPTS = [
  'salary',
  'transportation_allowance',
  'eps',
  'pension',
  'solidarity',
  'subsistence',
  'labor_union',
  'sanctions',
  'loan',
  'orders',
  'third_party_payment_deduction', 'advance', 'other_deduction', 'other_deductions',
  'voluntary', 'voluntary_pension', 'withholding', 'withholding_at_source',
  'garnishment', 'tax_liens', 'afc', 'cooperative', 'supplementary_plan', 'education', 'refund_deduction', 'debt',
  'overtime_day',
  'overtime_night',
  'vacation', 'common_vacation', 'severance_interest',
  'night_surcharge', 'holiday_day', 'holiday_night',
  'overtime_holiday_day', 'overtime_day_holiday', 'overtime_holiday_night',
  'vacation_paid',
  'paid_vacation',
  'service_bonus',
  'premium',
  'severance',
  'retirement_bonus',
  'refund',
  'disability',
  'parental_leave',
  'maternity_leave',
  'compensation',
  'paid_leave',
  'unpaid_leave',
  'non_paid_leave',
  'salary_bonus',
  'non_salary_bonus',
  'salary_viatics',
  'non_salary_viatics',
  'salary_assistance',
  'non_salary_assistance',
  'legal_strike',
  'other_concepts',
  'ordinary_compensation',
  'extraordinary_compensation',
  'epctv_bonuses',
  'commissions',
  'advances',
  'endowment',
  'sustenance_support',
  'telecommuting',
  'withdrawal_bonus',
  'third_party_payments',
]
export function totals(lines: PayrollLine[]) {
  let accrued = 0n,
    deductions = 0n
  for (const line of lines) {
    if (line.kind === 'accrued') accrued += cents(payrollLinePayment(line))
    else if (line.kind === 'deduction') deductions += cents(line.amount)
    else throw new Error('Naturaleza del concepto inválida.')
  }
  return {
    accrued: money(accrued),
    deductions: money(deductions),
    net: money(accrued - deductions),
  }
}
export const payrollPeriodAccruedFields = {
  vacation: 'common_vacation', common_vacation: 'common_vacation',
  vacation_paid: 'paid_vacation', paid_vacation: 'paid_vacation',
  service_bonus: 'service_bonus', premium: 'service_bonus', severance: 'severance', severance_interest: 'severance',
  parental_leave: 'maternity_leave', maternity_leave: 'maternity_leave', paid_leave: 'paid_leave',
  unpaid_leave: 'non_paid_leave', non_paid_leave: 'non_paid_leave',
} as const
export function payrollPeriodAccruedField(code: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(payrollPeriodAccruedFields, code) ? payrollPeriodAccruedFields[code as keyof typeof payrollPeriodAccruedFields] : undefined
}
export function payrollLinePayment(line: PayrollLine): string {
  if (line.kind !== 'accrued') return money(cents(line.amount))
  const key = line.mapping ?? line.concept
  if (key === 'legal_strike' || payrollPeriodAccruedField(key) === 'non_paid_leave') return '0.00'
  const extra = payrollPeriodAccruedField(key) === 'service_bonus' ? line.paymentNS : key === 'severance' ? line.interestPayment : undefined
  return money(cents(line.amount) + cents(extra || '0'))
}
export function payrollPeriodAccruedRow(line: PayrollLine): Record<string, string | number> | undefined {
  const key = line.mapping ?? line.concept, field = payrollPeriodAccruedField(key)
  if (!field) return undefined
  if (field === 'severance') return { payment: key === 'severance_interest' ? '0.00' : money(cents(line.amount)), percentage: Number(line.percentage || '0'), interest_payment: key === 'severance_interest' ? money(cents(line.amount)) : money(cents(line.interestPayment || '0')) }
  const row: Record<string, string | number> = { quantity: Number(line.quantity) }
  if (!['paid_vacation', 'service_bonus'].includes(field)) Object.assign(row, { start_date: line.startDate ?? '', end_date: line.endDate ?? '' })
  if (field !== 'non_paid_leave') row.payment = money(cents(line.amount))
  if (field === 'service_bonus' && line.paymentNS !== undefined && line.paymentNS !== '') row.paymentNS = money(cents(line.paymentNS))
  return row
}
export function payrollPeriodAccruedErrors(line: PayrollLine, period: string): string[] {
  const key = line.mapping ?? line.concept, field = key === 'disability' ? 'work_disabilities' : payrollPeriodAccruedField(key)
  if (!field) return []
  const errors: string[] = []
  try { payrollLinePayment(line) } catch { errors.push('Revisa los valores de la prima o de los intereses de cesantías.') }
  if (field === 'severance') return errors
  const quantity = Number(line.quantity)
  if (!Number.isSafeInteger(quantity) || quantity <= 0) errors.push('Ingresa la cantidad de días de la novedad.')
  if (!['paid_vacation', 'service_bonus'].includes(field)) {
    if (!validDate(line.startDate ?? '') || !validDate(line.endDate ?? '') || line.startDate! > line.endDate!) errors.push('Revisa las fechas de la novedad.')
    else {
      if (line.startDate!.slice(0, 7) > period || line.endDate!.slice(0, 7) < period) errors.push('Las fechas de la novedad deben coincidir con el mes de nómina.')
      if (quantity > (Date.parse(line.endDate!) - Date.parse(line.startDate!)) / 86400000 + 1) errors.push('Los días de la novedad no pueden superar su rango de fechas.')
    }
  }
  if (field === 'non_paid_leave') {
    try { if (cents(line.amount) !== 0n) errors.push('La licencia no remunerada no lleva valor de pago.') } catch { errors.push('Revisa la licencia no remunerada.') }
  }
  return errors
}
export function payrollAccruedDetailErrors(line: PayrollLine, period: string): string[] {
  const key = line.mapping ?? line.concept
  const errors: string[] = []
  if (key === 'legal_strike') {
    if (!validDate(line.startDate ?? '') || !validDate(line.endDate ?? '') || line.startDate! > line.endDate! ||
      line.startDate!.slice(0, 7) !== period || line.endDate!.slice(0, 7) !== period)
      errors.push('Revisa las fechas de la huelga legal dentro del mes de la nómina.')
    else if (Number(line.quantity) !== (Date.parse(line.endDate!) - Date.parse(line.startDate!)) / 86400000 + 1)
      errors.push('Los días de huelga legal deben coincidir con las fechas seleccionadas.')
    try { if (cents(line.amount) !== 0n) errors.push('La huelga legal no lleva valor de pago.') }
    catch { errors.push('Revisa el valor interno de la huelga legal.') }
  }
  if (key === 'other_concepts') {
    if (!(line.description ?? line.formula ?? '').trim()) errors.push('Ingresa la descripción de otros conceptos devengados.')
    try {
      if (cents(line.nonSalaryAmount ?? '0') > cents(line.amount)) errors.push('El valor no salarial no puede superar el total del concepto.')
    } catch { errors.push('Revisa los valores salarial y no salarial del concepto.') }
  }
  return errors
}
export function validDate(value: string): boolean {
  const date = new Date(value)
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') &&
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  )
}
export function validatePayroll(
  state: PayrollInput,
  employee: PayrollWorker | null | undefined,
  transmission = false,
): string[] {
  const errors: string[] = []
  if (employee) {
    try {
      payrollWorkedTime(state.endDate, employee)
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Revisa el tiempo laborado.')
    }
  }
  if (!employee) errors.push('Selecciona un empleado de esta empresa.')
  if (
    !validDate(state.startDate) ||
    !validDate(state.endDate) ||
    state.startDate > state.endDate
  )
    errors.push('Revisa las fechas del período.')
  if (!validDate(state.issueDate)) errors.push('Revisa la fecha de emisión.')
  if (
    !/^\d{4}-\d{2}$/.test(state.period ?? '') ||
    state.startDate?.slice(0, 7) !== state.period ||
    state.endDate?.slice(0, 7) !== state.period
  )
    errors.push('El período debe coincidir con las fechas de liquidación.')
  if (!Array.isArray(state.lines) || (transmission && !state.lines.length))
    errors.push('Agrega al menos un devengado.')
  else if (state.lines.length) {
    if (state.lines.some((l: PayrollLine) => !l || typeof l !== 'object'))
      return ['Revisa los conceptos de nómina.']
    try {
      const total = totals(state.lines)
      if (total.net.startsWith('-'))
        errors.push('Las deducciones superan los devengados.')
    } catch {
      errors.push('Revisa los valores de los conceptos.')
    }
    if (!state.lines.some((l: PayrollLine) => l.kind === 'accrued'))
      errors.push('Agrega un devengado.')
    if (
      transmission &&
      state.lines.some(
        (l: PayrollLine) => !VERIFIED_CONCEPTS.includes(l.mapping ?? l.concept),
      )
    )
      errors.push('Hay conceptos pendientes de integración con NextPyme.')
    if (
      state.lines.some((l: PayrollLine) =>
        ['third_party_payments', 'advances', 'refund'].includes(l.mapping ?? l.concept) ? false :
        ((l.mapping ?? l.concept) in payrollLawDeductionFields || Boolean(payrollStructuredDeductionKind(l.mapping ?? l.concept)) || Boolean(payrollArrayDeductionKind(l.mapping ?? l.concept)) || Boolean(payrollScalarDeductionField(l.mapping ?? l.concept)))
          ? l.kind !== 'deduction'
          : VERIFIED_CONCEPTS.includes(l.mapping ?? l.concept) &&
            l.kind !== 'accrued',
      )
    )
      errors.push('La naturaleza de un concepto es incorrecta.')
    for (const line of state.lines as PayrollLine[]) {
      errors.push(...overtimeErrors(line, state.period))
      errors.push(...payrollAccruedDetailErrors(line, state.period))
      errors.push(...payrollAdditionalAccruedErrors(line))
      errors.push(...payrollPeriodAccruedErrors(line, state.period))
      errors.push(...payrollStructuredDeductionErrors(line))
      errors.push(...payrollValueDeductionErrors(line))
      try {
        if (cents(line.quantity) < 0n) errors.push('Cantidad inválida.')
        if (line.percentage !== undefined && cents(line.percentage) > 10000n)
          errors.push('Porcentaje fuera de rango.')
        if (
          transmission &&
          (line.mapping ?? line.concept) in payrollLawDeductionFields &&
          !Number.isSafeInteger(line.typeLawDeductionsId ?? ((line.mapping ?? line.concept) === 'eps' ? state.epsTypeLawDeductionsId : (line.mapping ?? line.concept) === 'pension' ? state.pensionTypeLawDeductionsId : undefined))
        )
          errors.push(
            'Selecciona el tipo de deducción de ley.',
          )
        if (
          transmission &&
          ['salary', 'transportation_allowance'].includes(
            line.mapping ?? line.concept,
          ) &&
          cents(line.quantity) === 0n
        )
          errors.push('Completa los días de salario y auxilio de transporte.')
        if (
          transmission &&
          ['disability'].includes(line.mapping ?? line.concept) &&
          (!Number.isSafeInteger(line.type) || line.type! <= 0)
        )
          errors.push('Completa el tipo de incapacidad.')
      } catch {
        errors.push('Revisa cantidades y porcentajes.')
      }
      if (
        (line.startDate || line.endDate) &&
        (!validDate(line.startDate ?? '') ||
          !validDate(line.endDate ?? '') ||
          line.startDate! > line.endDate!)
      )
        errors.push('Revisa las fechas de las novedades.')
    }
  }
  try {
    if (cents(state.workedDays) <= 0n || cents(state.workedDays) > 3100n)
      errors.push('Revisa los días trabajados.')
  } catch {
    errors.push('Revisa los días trabajados.')
  }
  if (employee && employee.active === false && transmission)
    errors.push('El empleado está inactivo.')
  if (employee && state.endDate < employee.admittanceDate)
    errors.push('El período termina antes del ingreso del empleado.')
  if (
    transmission &&
    (!employee?.paymentMethodId ||
      !employee?.typeWorkerId ||
      !employee?.subTypeWorkerId)
  )
    errors.push('Completa los datos de pago y trabajador.')
  if (transmission && (employee?.secondName || employee?.secondSurname))
    errors.push(
      'El envío de segundos nombres y apellidos está pendiente de verificar en el esquema completo de NextPyme. Se conservan en el empleado.',
    )
  if (employee?.retirementDate && state.startDate > employee.retirementDate)
    errors.push('El período comienza después del retiro del empleado.')
  return [...new Set(errors)]
}
export function buildPayrollPayload(
  state: PayrollInput,
  worker: PayrollWorker,
  number: number,
  prefix: string,
  predecessor?: {
    predecessor_number: string
    predecessor_cune: string
    predecessor_issue_date: string
  },
) {
  const errors = validatePayroll(state, worker, true)
  if (errors.length) throw new Error(errors.join(' '))
  const accrued: Record<string, Record<string, string | number>[]> & Partial<Record<typeof payrollScalarAccruedFields[keyof typeof payrollScalarAccruedFields] | 'worked_days' | 'accrued_total', number>> =
      {},
    deductions: PayrollDeductions = {},
    accruedTotal = cents(totals(state.lines).accrued),
    deductionsTotal = state.lines
      .filter((line: PayrollLine) => line.kind === 'deduction')
      .reduce((sum, line) => sum + cents(line.amount), 0n)
  accrued.worked_days = Number(state.workedDays)
  for (const line of state.lines as PayrollLine[]) {
    const key = line.mapping ?? line.concept
    const overtime = overtimeDefinition(key)
    if (overtime)
      (accrued[overtime.bodyKey] ??= []).push({ start_time: line.startTime!, end_time: line.endTime!, quantity: Number(line.quantity), percentage: line.overtimeSurchargeId!, payment: money(cents(line.amount)) })
    else if (line.kind === 'accrued') {
      if (key === 'disability') {
        ;(accrued.work_disabilities ??= []).push({ start_date: line.startDate ?? '', end_date: line.endDate ?? '', quantity: Number(line.quantity), type: Number(line.type ?? 0), payment: money(cents(line.amount)) })
        continue
      }
      const periodField = payrollPeriodAccruedField(key), periodRow = payrollPeriodAccruedRow(line)
      if (periodField && periodRow) {
        ;(accrued[periodField] ??= []).push(periodRow)
        continue
      }
      if (Object.prototype.hasOwnProperty.call(payrollScalarAccruedFields, key)) {
        const target = payrollScalarAccruedFields[key as keyof typeof payrollScalarAccruedFields]
        accrued[target] = Number(money(cents(String(accrued[target] ?? 0)) + cents(line.amount)))
        continue
      }
      if (Object.prototype.hasOwnProperty.call(payrollArrayAccruedFields, key)) {
        const [target, field] = payrollArrayAccruedFields[key as keyof typeof payrollArrayAccruedFields]
        if (target === 'compensations') {
          const [row] = (accrued.compensations ??= [{ ordinary_compensation: 0, extraordinary_compensation: 0 }])
          row[field] = Number(money(cents(String(row[field] ?? 0)) + cents(line.amount)))
        } else (accrued[target] ??= []).push({ [field]: Number(money(cents(line.amount))) })
        continue
      }
      if (['salary_bonus', 'non_salary_bonus'].includes(key)) {
        const bonusKey = key === 'salary_bonus' ? 'salary_bonus' : 'non_salary_bonus'
        ;(accrued.bonuses ??= []).push({
          [bonusKey]: Number(money(cents(line.amount)).replace(/[^\d.]/g, '')),
        } as Record<string, number>)
        continue
      }
      if (['salary_assistance', 'non_salary_assistance'].includes(key)) {
        const aidKey = key === 'salary_assistance' ? 'salary_assistance' : 'non_salary_assistance'
        ;(accrued.aid ??= []).push({
          [aidKey]: Number(money(cents(line.amount)).replace(/[^\d.]/g, '')),
        } as Record<string, number>)
        continue
      }
      if (['legal_strike'].includes(key)) {
        (accrued.legal_strike ??= []).push({
          start_date: line.startDate ?? '',
          end_date: line.endDate ?? '',
          quantity: Number(line.quantity),
        })
        continue
      }
      if (['other_concepts'].includes(key)) {
        const description = (line.description ?? line.formula ?? '').trim()
        ;(accrued.other_concepts ??= []).push({
          salary_concept: Number(money(cents(line.amount) - cents(line.nonSalaryAmount ?? '0'))),
          non_salary_concept: Number(line.nonSalaryAmount ?? '0'),
          description_concept: description,
        })
        continue
      }
      if (['epctv_bonuses'].includes(key)) {
        const values = payrollEpctvPayments(line)
        ;(accrued.epctv_bonuses ??= []).push(Object.fromEntries(payrollEpctvFields.map(([field]) => [field, Number(values[field] || '0')])))
        continue
      }
      (accrued[key] ??= []).push({
        payment: money(cents(line.amount)),
        worked_days: money(cents(line.quantity)),
      })
    } else {
      if (key in payrollLawDeductionFields || payrollStructuredDeductionKind(key) || payrollArrayDeductionKind(key) || payrollScalarDeductionField(key)) continue
      const previous = deductions[key]
      const previousEntry = typeof previous === 'object' && previous !== null && !Array.isArray(previous) ? previous : undefined
      if (
        previousEntry &&
        previousEntry.percentage !== money(cents(line.percentage ?? '0'))
      )
        throw new Error(
          'Agrupa las deducciones del mismo concepto con el mismo porcentaje.',
        )
      deductions[key] = {
        payment: money(
          cents(line.amount) + (previousEntry ? cents(previousEntry.payment) : 0n),
        ),
        percentage: money(cents(line.percentage ?? '0')),
      }
    }
  }
  const normalizedDeductions: PayrollDeductions = {
    ...Object.fromEntries(Object.entries(deductions).filter(([key]) => !(key in payrollLawDeductionFields))),
    ...buildPayrollLawDeductions(state.lines, state),
    ...buildPayrollStructuredDeductions(state.lines),
    ...buildPayrollValueDeductions(state.lines),
    deductions_total: Number(money(deductionsTotal)),
  }

  accrued.accrued_total = Number(money(accruedTotal))
  return {
    type_document_id: predecessor ? 10 : 9,
    ...(predecessor
      ? { type_note: state.noteType, predecessor }
      : { predecessor: {} }),
    number,
    prefix,
    period: {
      admision_date: worker.admittanceDate,
      settlement_start_date: state.startDate,
      settlement_end_date: state.endDate,
      worked_time: payrollWorkedTime(state.endDate, worker),
      issue_date: state.issueDate,
    },
    worker: {
      type_worker_id: worker.typeWorkerId,
      sub_type_worker_id: worker.subTypeWorkerId,
      type_document_identification_id: worker.documentTypeId,
      identification_number: worker.identification,
      surname: worker.surname,
      first_name: worker.firstName,
      high_risk_pension: false,
      integral_salary: !!worker.integralSalary,
      salary: money(cents(worker.salary)),
    },
    payment: {
      payment_method_id: worker.paymentMethodId,
      ...(worker.bankName
        ? {
            bank_name: worker.bankName,
            account_type: worker.accountType,
            account_number: worker.accountNumber,
          }
        : {}),
    },
    accrued_total: Number(money(accruedTotal)),
    accrued,
    deductions: normalizedDeductions,
  }
}
