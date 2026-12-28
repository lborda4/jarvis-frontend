import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { payrollService, type Concept, type PayrollDetail, type PayrollState } from '../../services/payrollService'
import { isPayrollOvertime, overtimeMaster, overtimeConceptForSurcharge, payrollOvertimeClockParts, payrollOvertimeMinuteValue } from '../../utils/payrollOvertime'
import { cents, money, payrollArrayDeductionKind, payrollScalarDeductionField, payrollStructuredDeductionKind, validatePayroll, payrollEpctvPayments, payrollEpctvTotal, payrollEpctvFields, payrollPeriodAccruedField, payrollLinePayment, type PayrollLine } from '../../utils/payrollDomain'
import { shouldShowTablePagination } from '../../utils/tablePagination'
import { payrollQuantity } from '../../utils/payrollQuantity'
import { payrollRequiredDeductionErrors } from '../../utils/payrollRequiredDeductions'
import { resolvePayrollLawDeductionId, type PayrollLawDeductionOption } from '../../utils/payrollLawDeductionOptions'
import { currency, employeeName } from './payrollDefaults'
import { Field, Modal } from './PayrollPage'
import PayrollMoneyInput from './PayrollMoneyInput'
import PayrollDateRangeField from './PayrollDateRangeField'
import PayrollOvertimeTimeField from './PayrollOvertimeTimeField'
import { payrollNoveltyDateBounds, payrollNoveltyDateQuantity, payrollNoveltyLine, payrollOtherIncomeAmounts } from './payrollNoveltyDomain'
import { isPayrollAmountOnlyIncome, payrollAccruedMapping, isPayrollSalaryAllowance, payrollIncomeCategories, payrollIncomeCategory } from './payrollIncomeCategories'
import { payrollDeductionCategories, payrollDeductionCategory, payrollSocialDeductions, type PayrollSocialDeduction } from './payrollDeductionCategories'
import { payrollSocialAmounts, payrollSocialCode } from './payrollSocialNovelties'
import { payrollNoveltyKey, replacePayrollNoveltyLine } from './payrollNoveltyEntries'

const pageSize = 10
const dateLabel = (date: string) => date.split('-').reverse().join('/')
const timeLabel = (value: string) => `${dateLabel(value.slice(0, 10))} ${value.slice(11, 19)}`

export default function PayrollNoveltyModal({ detail, concepts, initial, busy, onClose, onSave, deferred = false, footer }: {
  detail: PayrollDetail
  concepts: Concept[]
  initial?: PayrollLine
  busy: boolean
  onClose: () => void
  onSave: (state: PayrollState) => Promise<void>
  deferred?: boolean
  footer?: ReactNode
}) {
  const allConcepts = [...concepts, ...detail.parameter_snapshot.concepts.filter(item => !concepts.some(current => current.code === item.code))]
  const findConcept = (code: string) => allConcepts.find(item => item.code === code)
  const savedLine = (code: string, kind: PayrollLine['kind'], state = detail.state) =>
    isPayrollOvertime({ concept: code, mapping: code.startsWith('internal_') ? findConcept(code)?.category : undefined }) ? undefined :
      state.lines.findLast(line => payrollNoveltyKey(line) === payrollNoveltyKey({ concept: code, kind }))
  const savedInitial = initial ?? savedLine('salary', 'accrued')
  const [editing, setEditing] = useState(initial)
  const [kind, setKind] = useState<'accrued' | 'deduction'>(initial?.kind ?? 'accrued')
  const [category, setCategory] = useState(() => payrollIncomeCategory(findConcept(initial?.concept ?? 'salary')))
  const [deductionCategory, setDeductionCategory] = useState(() => initial ? payrollDeductionCategory(findConcept(initial.concept)) : 'Seguridad social')
  const [socialAmounts, setSocialAmounts] = useState<Record<PayrollSocialDeduction, string>>(() =>
    payrollSocialAmounts(initial ? [...detail.state.lines, initial] : detail.state.lines))
  const [lawOptions, setLawOptions] = useState<PayrollLawDeductionOption[]>([])
  const [lawLoading, setLawLoading] = useState(false)
  const [lawError, setLawError] = useState('')
  const [lawAttempt, setLawAttempt] = useState(0)
  const [code, setCode] = useState(savedInitial?.concept ?? '')
  const [quantity, setQuantity] = useState(savedInitial?.quantity ?? '')
  const [salaryDays, setSalaryDays] = useState(savedInitial?.concept === 'salary' ? savedInitial.quantity : detail.state.workedDays)
  const [amount, setAmount] = useState(payrollAccruedMapping(findConcept(savedInitial?.concept ?? '')) === 'other_concepts' ? payrollOtherIncomeAmounts(savedInitial).salary : savedInitial?.amount ?? '')
  const [nonSalaryAmount, setNonSalaryAmount] = useState(savedInitial?.nonSalaryAmount ?? '')
  const [epctvPayments, setEpctvPayments] = useState(() => payrollEpctvPayments(savedInitial))
  const [percentage, setPercentage] = useState(savedInitial?.percentage ?? '')
  const [description, setDescription] = useState(savedInitial?.description ?? (payrollAccruedMapping(findConcept(savedInitial?.concept ?? '')) === 'other_concepts' ? savedInitial?.formula : '') ?? '')
  const [publicSanction, setPublicSanction] = useState(savedInitial?.publicSanction ?? '')
  const [privateSanction, setPrivateSanction] = useState(savedInitial?.privateSanction ?? '')
  const [paymentNS, setPaymentNS] = useState(savedInitial?.paymentNS ?? '')
  const [interestPayment, setInterestPayment] = useState(savedInitial?.interestPayment ?? '')
  const [disabilityType, setDisabilityType] = useState<number | ''>(savedInitial?.type ?? '')
  const [disabilityOptions, setDisabilityOptions] = useState<{ id: number; name: string; code?: string | null }[]>([])
  const [disabilityLoading, setDisabilityLoading] = useState(false)
  const [disabilityError, setDisabilityError] = useState('')
  const [disabilityAttempt, setDisabilityAttempt] = useState(0)
  const [startDate, setStartDate] = useState(savedInitial?.startDate ?? detail.state.startDate)
  const [endDate, setEndDate] = useState(savedInitial?.endDate ?? detail.state.endDate)
  const [nonWorkingDays, setNonWorkingDays] = useState(savedInitial?.nonWorkingDays ?? '0')
  const [startTime, setStartTime] = useState(savedInitial?.startTime ?? '')
  const [endTime, setEndTime] = useState(savedInitial?.endTime ?? '')
  const [overtimeOptions, setOvertimeOptions] = useState<{ id: number; name: string; code?: string | null }[]>([])
  const [selectedOvertimeSurchargeId, setSelectedOvertimeSurchargeId] = useState<number | ''>(savedInitial?.overtimeSurchargeId ?? '')
  const [overtimeError, setOvertimeError] = useState('')
  const [overtimeAttempt, setOvertimeAttempt] = useState(0)
  const allowanceChoices = concepts.filter(item => item.active && item.kind === 'accrued' && isPayrollSalaryAllowance(item))
  const [allowanceCode, setAllowanceCode] = useState(allowanceChoices[0]?.code ?? '')
  const [allowanceQuantity, setAllowanceQuantity] = useState(savedLine(allowanceCode, 'accrued')?.quantity ?? '')
  const [allowanceAmount, setAllowanceAmount] = useState(savedLine(allowanceCode, 'accrued')?.amount ?? '')
  const [page, setPage] = useState(1)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [validationError, setValidationError] = useState(false)
  const submitting = useRef(false)
  const draftIds = useRef<string[]>([])
  const locked = busy || saving
  const fixedSalary = kind === 'accrued' && category === 'Salario' && (!code || code === 'salary')
  const salaryRows = fixedSalary
  const disability = kind === 'accrued' && category === 'Incapacidades'
  const selectedCode = fixedSalary ? 'salary' : disability ? 'disability' : code
  const concept = fixedSalary
    ? concepts.find(item => item.code === 'salary' && item.active) ?? (editing?.concept === 'salary' ? findConcept('salary') : undefined)
    : disability ? concepts.find(item => item.code === 'disability' && item.active && item.kind === 'accrued') ?? (editing?.concept === 'disability' ? findConcept('disability') : undefined) : findConcept(code)
  const availableDeductionCategories = payrollDeductionCategories.filter(value =>
    concepts.some(item => item.active && item.kind === 'deduction' && payrollDeductionCategory(item) === value) ||
    editing?.kind === 'deduction' && payrollDeductionCategory(findConcept(editing.concept)) === value)
  const activeDeductionCategory = availableDeductionCategories.includes(deductionCategory)
    ? deductionCategory : availableDeductionCategories[0] ?? 'Otras deducciones'
  const socialRows = kind === 'deduction' && activeDeductionCategory === 'Seguridad social'
  useEffect(() => {
    if (!socialRows) return
    let active = true
    setLawLoading(true)
    setLawError('')
    void payrollService.lawDeductions().then(rows => {
      if (active) setLawOptions(rows)
    }).catch(() => {
      if (active) setLawError('No pudimos cargar los tipos de deducción de NextPyme. Intenta nuevamente.')
    }).finally(() => { if (active) setLawLoading(false) })
    return () => { active = false }
  }, [socialRows, lawAttempt])
  const requiredSocialEntry = (code: string) => ['eps', 'pension'].includes(code) &&
    payrollRequiredDeductionErrors({ ...detail.state, lines: detail.state.lines.filter(line => line.id !== editing?.id) })
      .some(error => error.includes(code === 'eps' ? 'EPS' : 'pensión'))
  const structuredDeduction = kind === 'deduction' && concept ? payrollStructuredDeductionKind(concept.code.startsWith('internal_') ? concept.category : concept.code) : undefined
  const deductionKey = concept?.code.startsWith('internal_') ? concept.category : concept?.code ?? ''
  const valueDeduction = kind === 'deduction' && Boolean(payrollArrayDeductionKind(deductionKey) || payrollScalarDeductionField(deductionKey))
  const otherDeduction = valueDeduction && payrollArrayDeductionKind(deductionKey) === 'other_deductions'
  const amountOnlyIncome = isPayrollAmountOnlyIncome(concept)
  const legalStrike = payrollAccruedMapping(concept) === 'legal_strike'
  const otherIncome = payrollAccruedMapping(concept) === 'other_concepts'
  const epctv = payrollAccruedMapping(concept) === 'epctv_bonuses'
  const periodField = payrollPeriodAccruedField(payrollAccruedMapping(concept))
  const unpaidLeave = periodField === 'non_paid_leave'
  const serviceBonus = periodField === 'service_bonus'
  const severance = periodField === 'severance'
  const crossMonthDates = periodField === 'maternity_leave'
  const choices = concepts.filter(item => item.active && item.kind === kind &&
    (kind === 'deduction' ? payrollDeductionCategory(item) === activeDeductionCategory : payrollIncomeCategory(item) === category) &&
    (!salaryRows || !isPayrollSalaryAllowance(item)))
  const dated = kind === 'accrued' ? legalStrike || (periodField ? !['paid_vacation', 'service_bonus', 'severance'].includes(periodField) : ['Vacaciones', 'Incapacidades', 'Licencias remuneradas'].includes(category)) : activeDeductionCategory === 'Licencias no remuneradas'
  const overtimeCode = concept ? concept.code.startsWith('internal_') ? concept.category : concept.code : ''
  const overtime = isPayrollOvertime({ concept: overtimeCode })
  const currentOvertimeSurchargeId = selectedOvertimeSurchargeId || overtimeMaster(overtimeOptions, overtimeCode)?.id || ''
  const availableOvertimeOptions = overtimeOptions.filter(row => choices.some(item =>
    (item.code.startsWith('internal_') ? item.category : item.code) === overtimeConceptForSurcharge(row)))
  useEffect(() => {
    if (!disability) return
    let active = true
    setDisabilityLoading(true)
    setDisabilityError('')
    setDisabilityOptions([])
    void payrollService.disabilityTypes().then(rows => {
      if (!active) return
      if (!rows.length) throw new Error('Catálogo vacío')
      setDisabilityOptions(rows)
    }).catch(() => {
      if (active) setDisabilityError('No pudimos cargar los tipos de incapacidad. Intenta nuevamente.')
    }).finally(() => { if (active) setDisabilityLoading(false) })
    return () => { active = false }
  }, [disability, disabilityAttempt])
  useEffect(() => {
    if (!overtime) return
    let active = true
    void payrollService.overtimeSurcharges().then(rows => {
      if (!active) return
      setOvertimeOptions(rows)
      setOvertimeError('')
    }).catch(() => {
      if (active) setOvertimeError('No pudimos cargar los recargos. Inténtalo de nuevo o comunícate con soporte.')
    })
    return () => { active = false }
  }, [overtime, overtimeAttempt])
  const vacation = kind === 'accrued' && (periodField === 'common_vacation' || !periodField && category === 'Vacaciones')
  let vacationDays = ''
  if (vacation) {
    try { vacationDays = payrollNoveltyDateQuantity(startDate, endDate, nonWorkingDays) } catch { /* Mostrar el cálculo cuando el rango y los días sean válidos. */ }
  }
  const quantityIsHours = category === 'Horas extras' && kind === 'accrued'
  const selectedQuantity = quantityIsHours ? quantity : payrollQuantity(fixedSalary ? salaryDays : quantity)
  const dateBounds = payrollNoveltyDateBounds(detail.state.period)
  const overtimeStart = payrollOvertimeClockParts(startTime, detail.state.startDate)
  const overtimeEnd = payrollOvertimeClockParts(endTime, overtimeStart.date)
  const currentPage = Math.min(page, Math.max(1, Math.ceil(detail.state.lines.length / pageSize)))
  const rows = detail.state.lines.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const resetForm = (state = detail.state) => {
    draftIds.current = []
    setEditing(undefined)
    setCode('')
    setSelectedOvertimeSurchargeId('')
    setQuantity('')
    setSalaryDays(detail.state.workedDays)
    setAmount('')
    setNonSalaryAmount('')
    setEpctvPayments(payrollEpctvPayments())
    setPercentage('')
    setDescription('')
    setPublicSanction('')
    setPrivateSanction('')
    setPaymentNS('')
    setInterestPayment('')
    setDisabilityType('')
    setSocialAmounts(payrollSocialAmounts(state.lines))
    setAllowanceQuantity('')
    setAllowanceAmount('')
    setStartDate(detail.state.startDate)
    setEndDate(detail.state.endDate)
    setNonWorkingDays('0')
    setStartTime('')
    setEndTime('')
    setError('')
  }
  const prepareSubmission = (preview = false) => {
    if (overtime && overtimeMaster(overtimeOptions, overtimeCode)?.id !== currentOvertimeSurchargeId)
      throw new Error('Selecciona el tipo de recargo de esta jornada antes de agregarla.')
    if (disability && (disabilityLoading || disabilityError || !disabilityOptions.some(row => row.id === disabilityType)))
      throw new Error('Selecciona un tipo de incapacidad de la tabla maestra.')
    let next = detail.state
    if (structuredDeduction === 'labor_union' && percentage === '') throw new Error('Ingresa el porcentaje del aporte sindical.')
    const selectedAmount = legalStrike || unpaidLeave ? '0' : epctv ? payrollEpctvTotal(epctvPayments) : otherIncome ? money(cents(amount || '0') + cents(nonSalaryAmount || '0')) : structuredDeduction === 'sanctions' ? money(cents(publicSanction || '0') + cents(privateSanction || '0')) : amount
    const entries: { concept: Concept; quantity: string; amount: string; primary: boolean; percentage?: string; typeLawDeductionsId?: number }[] = []
    if (socialRows) {
      for (const social of payrollSocialDeductions) {
        const socialAmount = socialAmounts[social.code]
        if (socialAmount === '') {
          if (requiredSocialEntry(social.code)) throw new Error(`Completa el valor de ${social.label.toLowerCase()}.`)
          continue
        }
        if (lawLoading || lawError) throw new Error(lawError || 'Espera mientras se cargan los tipos de deducción de NextPyme.')
        const saved = detail.state.lines.findLast(line => payrollSocialCode(line) === social.code)
        const legacyId = social.code === 'eps' ? detail.state.epsTypeLawDeductionsId : social.code === 'pension' ? detail.state.pensionTypeLawDeductionsId : undefined
        const socialType = resolvePayrollLawDeductionId(lawOptions, social.code, saved?.typeLawDeductionsId ?? legacyId)
        if (!socialType) throw new Error(`No se pudo identificar el tipo de ${social.label.toLowerCase()} en el catálogo de NextPyme. Revisa la configuración de integración.`)
        const configured = concepts.find(item => item.code === social.code && item.active && item.kind === 'deduction') ??
          (editing?.concept === social.code ? findConcept(social.code) : undefined)
        if (!configured) throw new Error(`Selecciona un concepto activo para ${social.label.toLowerCase()}.`)
        entries.push({ concept: configured, quantity: editing?.concept === social.code ? editing.quantity : '1', amount: socialAmount,
          primary: editing?.concept === social.code, typeLawDeductionsId: Number(socialType) })
      }
    } else if (concept && (!fixedSalary || amount)) entries.push({ concept, quantity: structuredDeduction || valueDeduction || amountOnlyIncome ? '1' : dated ? vacation || legalStrike ? payrollNoveltyDateQuantity(startDate, endDate, vacation ? nonWorkingDays : '0') : quantity || payrollNoveltyDateQuantity(startDate, endDate) : selectedQuantity, amount: selectedAmount, primary: true })
    else if (quantity || amount) throw new Error('Selecciona el tipo de ingreso o deducción.')
    if (salaryRows && (allowanceQuantity || allowanceAmount)) {
      const allowance = findConcept(allowanceCode)
      if (!allowance) throw new Error('Selecciona el tipo de auxilio.')
      entries.push({ concept: allowance, quantity: allowanceQuantity, amount: allowanceAmount, primary: false })
    }
    if (!entries.length) throw new Error('Ingresa al menos una novedad antes de agregar.')
    for (const [index, entry] of entries.entries()) {
      const existing = savedLine(entry.concept.code, entry.concept.kind, next)
      const id = entry.primary && editing ? editing.id : existing?.id ?? (preview ? `preview-${index}` : (draftIds.current[index] ??= crypto.randomUUID()))
      const key = payrollNoveltyKey({ concept: entry.concept.code, kind: entry.concept.kind })
      if (!overtime) next = { ...next, lines: next.lines.filter(item => payrollNoveltyKey(item) !== key || item.id === id) }
      const line = payrollNoveltyLine(next, entry.concept, {
        id,
        quantity: entry.quantity,
        amount: entry.amount,
        percentage: structuredDeduction === 'labor_union' ? percentage : entry.percentage ?? (entry.primary ? percentage || entry.concept.percentage || '0' : '0'),
        ...(structuredDeduction === 'orders' || otherDeduction || otherIncome ? { description: description.trim() } : {}),
        ...(otherIncome ? { nonSalaryAmount: nonSalaryAmount || '0' } : {}),
        ...(epctv ? { epctvPayments: { ...epctvPayments } } : {}),
        ...(structuredDeduction === 'sanctions' ? { publicSanction, privateSanction } : {}),
        paymentNS: serviceBonus ? paymentNS : undefined,
        interestPayment: severance && payrollAccruedMapping(concept) !== 'severance_interest' ? interestPayment : undefined,
        type: disability ? Number(disabilityType) : undefined,
        typeLawDeductionsId: entry.typeLawDeductionsId,
        manual: true,
        ...(dated ? { startDate, endDate } : {}),
        ...(vacation ? { nonWorkingDays } : {}),
        ...(overtime ? { startTime, endTime, overtimeSurchargeId: Number(currentOvertimeSurchargeId) || undefined } : {}),
      })
      next = { ...next, lines: replacePayrollNoveltyLine(next.lines, line), ...(line.concept === 'salary' ? { workedDays: line.quantity } : {}) }
    }
    return next
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (locked || submitting.current) return
    submitting.current = true
    setSaving(true)
    setError('')
    let preparing = true
    try {
      const next = prepareSubmission()
      preparing = false
      await onSave(next)
      setPage(Math.ceil(next.lines.length / pageSize))
      resetForm(next)
      if (!socialRows) {
        setCode(selectedCode)
        fillLine(savedLine(selectedCode, kind, next), next)
        fillAllowance(allowanceCode, next)
      }
      setSalaryDays(next.workedDays)
    } catch (cause) {
      setValidationError(preparing)
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar la novedad.')
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }
  const fillLine = (line: PayrollLine | undefined, state = detail.state) => {
    setSelectedOvertimeSurchargeId(line?.overtimeSurchargeId ?? '')
    setQuantity(line?.quantity ?? '')
    setSalaryDays(line?.concept === 'salary' ? line.quantity : state.workedDays)
    const other = payrollAccruedMapping(findConcept(line?.concept ?? '')) === 'other_concepts'
    setAmount(other ? payrollOtherIncomeAmounts(line).salary : line?.amount ?? '')
    setNonSalaryAmount(line?.nonSalaryAmount ?? '')
    setEpctvPayments(payrollEpctvPayments(line))
    setPercentage(line?.percentage ?? '')
    setDescription(line?.description ?? (other ? line?.formula : '') ?? '')
    setPublicSanction(line?.publicSanction ?? '')
    setPrivateSanction(line?.privateSanction ?? '')
    setPaymentNS(line?.paymentNS ?? '')
    setInterestPayment(line?.interestPayment ?? '')
    setDisabilityType(line?.type ?? '')
    setStartDate(line?.startDate ?? state.startDate)
    setEndDate(line?.endDate ?? state.endDate)
    setNonWorkingDays(line?.nonWorkingDays ?? '0')
    setStartTime(line?.startTime ?? '')
    setEndTime(line?.endTime ?? '')
  }
  const fillAllowance = (code: string, state = detail.state) => {
    const line = savedLine(code, 'accrued', state)
    setAllowanceQuantity(line?.quantity ?? '')
    setAllowanceAmount(line?.amount ?? '')
  }
  const chooseConcept = (code: string) => {
    resetForm()
    setCode(code)
    fillLine(savedLine(code, kind))
    fillAllowance(allowanceCode)
  }
  const chooseIncomeCategory = (value: typeof category) => {
    resetForm()
    setKind('accrued')
    setCategory(value)
    fillLine(savedLine(value === 'Salario' ? 'salary' : value === 'Incapacidades' ? 'disability' : '', 'accrued'))
    fillAllowance(allowanceCode)
  }
  const editLine = (line: PayrollLine) => {
    resetForm()
    setEditing(line)
    setKind(line.kind)
    setCategory(payrollIncomeCategory(findConcept(line.concept)))
    setDeductionCategory(payrollDeductionCategory(findConcept(line.concept)))
    const socialCode = payrollSocialCode(line)
    if (socialCode) setSocialAmounts(current => ({ ...current, [socialCode]: line.amount }))
    setCode(line.concept)
    fillLine(line)
  }
  const removeLine = async (line: PayrollLine) => {
    if (locked || submitting.current) return
    submitting.current = true
    setSaving(true)
    setError('')
    setValidationError(false)
    try {
      const next = { ...detail.state, lines: detail.state.lines.filter(item => item.id !== line.id) }
      const errors = validatePayroll(next, detail.employee_snapshot)
      if (errors.length) throw new Error(errors.join(' '))
      await onSave(next)
      if (editing?.id === line.id) resetForm(next)
      else {
        const socialCode = payrollSocialCode(line)
        if (socialCode) setSocialAmounts(current => ({ ...current, [socialCode]: payrollSocialAmounts(next.lines)[socialCode] }))
        else {
          if (payrollNoveltyKey(line) === payrollNoveltyKey({ concept: selectedCode, kind }))
            fillLine(savedLine(selectedCode, kind, next), next)
          fillAllowance(allowanceCode, next)
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo eliminar la novedad.')
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }
  // Recheck only an existing validation notice; saving errors remain until retry.
  let visibleError = error
  if (error && validationError) {
    try {
      prepareSubmission(true)
      visibleError = ''
    } catch (cause) {
      if (!(cause instanceof Error) || cause.message !== error) visibleError = ''
    }
  }
  return <Modal
    title="Registrar novedades de nómina"
    subtitle={`Ingresa los ingresos, deducciones y novedades de ${employeeName(detail.employee_snapshot)}.`}
    className="payroll__novelty-modal"
    onClose={() => { if (!locked) onClose() }}
  >
    <form onSubmit={event => void submit(event)}>
      <div className="payroll__novelty-tabs" role="group" aria-label="Tipo de novedad">
        {(['accrued', 'deduction'] as const).map(value => <button key={value} type="button" className="payroll__button" aria-pressed={kind === value} disabled={locked} onClick={() => { if (value === 'accrued') chooseIncomeCategory(category); else { resetForm(); setKind(value) } }}>
          {value === 'accrued' ? 'Ingresos' : 'Deducciones'}
        </button>)}
      </div>
      {kind === 'accrued' && <div className="payroll__income-categories" role="group" aria-label="Categoría de ingreso">
        {payrollIncomeCategories.map(value => <button key={value} type="button" aria-pressed={category === value} disabled={locked} onClick={() => chooseIncomeCategory(value)}>{value}</button>)}
      </div>}
      {kind === 'deduction' && <div className="payroll__income-categories" role="group" aria-label="Categoría de deducción">
        {availableDeductionCategories.map(value => <button key={value} type="button" aria-pressed={activeDeductionCategory === value} disabled={locked} onClick={() => { resetForm(); setDeductionCategory(value) }}>{value}</button>)}
      </div>}
      {socialRows && <p className="payroll__muted">Ingresa los valores de salud y pensión. Si el valor es cero, ingrésalo expresamente.</p>}
      {socialRows && lawLoading && <p role="status" className="payroll__muted">Cargando tipos de deducción…</p>}
      {socialRows && lawError && <p role="alert" className="payroll__notice payroll__notice--error">{lawError} <button type="button" className="payroll__link" disabled={locked} onClick={() => setLawAttempt(value => value + 1)}>Reintentar</button></p>}
      {socialRows ? <div className="payroll__social-fields">
        {payrollSocialDeductions.map(social => {
          const available = concepts.some(item => item.code === social.code && item.kind === 'deduction' && item.active) || editing?.concept === social.code
          return <fieldset key={social.code} className="payroll__social-card" disabled={locked || !available}>
            <legend>{social.label}{['solidarity', 'subsistence'].includes(social.code) ? ' (opcional)' : ' *'}</legend>
            <PayrollMoneyInput aria-label={social.label} placeholder="Ingresa el valor" required={requiredSocialEntry(social.code)} value={socialAmounts[social.code]} onValueChange={value => setSocialAmounts(current => ({ ...current, [social.code]: value }))} />
          </fieldset>
        })}
      </div> : <div className={`payroll__income-fields${dated || amountOnlyIncome || valueDeduction && !otherDeduction ? ' payroll__income-fields--dated' : ''}`}>
        {disability ? <Field label="Tipo de incapacidad">
          <select aria-label="Tipo de incapacidad" required value={disabilityType} disabled={locked || disabilityLoading || Boolean(disabilityError)} onChange={event => setDisabilityType(event.target.value === '' ? '' : Number(event.target.value))}>
            <option value="">{disabilityLoading ? 'Cargando tipos de incapacidad…' : 'Selecciona el tipo de incapacidad'}</option>
            {disabilityOptions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field> : <Field label={kind === 'accrued' ? 'Tipo de ingreso' : 'Tipo de deducción'}>
          {fixedSalary ? <input aria-label="Tipo de ingreso" value="Salario básico" readOnly /> : <select aria-label={kind === 'accrued' ? 'Tipo de ingreso' : 'Tipo de deducción'} value={selectedCode} disabled={locked} onChange={event => chooseConcept(event.target.value)}>
            <option value="">Selecciona el concepto</option>
            {choices.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
            {concept && !choices.some(item => item.code === code) && <option value={code}>{concept.name}</option>}
          </select>}
        </Field>}
        {(!dated || !vacation && !legalStrike) && !structuredDeduction && !valueDeduction && !amountOnlyIncome && <Field label={category === 'Horas extras' && kind === 'accrued' ? 'Horas' : 'Días'}>
          <input aria-label="Cantidad de la novedad" type="number" min={quantityIsHours ? '0.01' : '1'} max={fixedSalary ? '31' : undefined} step={quantityIsHours ? '0.01' : '1'} placeholder="Ingresa la cantidad" value={selectedQuantity} disabled={locked} onChange={event => fixedSalary ? setSalaryDays(event.target.value) : setQuantity(event.target.value)} />
        </Field>}
        {legalStrike || unpaidLeave ? null : epctv ? payrollEpctvFields.map(([key, label]) => <Field key={key} label={label}>
          <PayrollMoneyInput aria-label={label + ' EPCTV'} placeholder="Ingresa el valor" value={epctvPayments[key]} disabled={locked} onValueChange={value => setEpctvPayments(current => ({ ...current, [key]: value }))} />
        </Field>) : otherIncome ? <>
          <Field label="Valor salarial"><PayrollMoneyInput aria-label="Valor salarial del concepto" placeholder="Ingresa el valor salarial" value={amount} disabled={locked} onValueChange={setAmount} /></Field>
          <Field label="Valor no salarial"><PayrollMoneyInput aria-label="Valor no salarial del concepto" placeholder="Ingresa el valor no salarial" value={nonSalaryAmount} disabled={locked} onValueChange={setNonSalaryAmount} /></Field>
          <Field label="Descripción"><input aria-label="Descripción del concepto devengado" type="text" required placeholder="Describe el concepto, por ejemplo: bono extralegal" value={description} disabled={locked} onChange={event => setDescription(event.target.value)} /></Field>
        </> : structuredDeduction === 'sanctions' ? <>
          <Field label="Sanción pública"><PayrollMoneyInput aria-label="Valor de la sanción pública" placeholder="Ingresa el valor" value={publicSanction} disabled={locked} onValueChange={setPublicSanction} /></Field>
          <Field label="Sanción privada"><PayrollMoneyInput aria-label="Valor de la sanción privada" placeholder="Ingresa el valor" value={privateSanction} disabled={locked} onValueChange={setPrivateSanction} /></Field>
        </> : <Field label={severance && payrollAccruedMapping(concept) !== 'severance_interest' ? 'Valor de las cesantías' : 'Valor'}>
          <PayrollMoneyInput aria-label="Valor de la novedad" placeholder={code === 'severance' ? 'Ingresa el valor de las cesantías' : 'Ingresa el valor'} value={amount} disabled={locked} onValueChange={setAmount} />
        </Field>}
        {structuredDeduction === 'labor_union' && <Field label="Porcentaje de aporte sindical (%)"><input aria-label="Porcentaje de aporte sindical" type="number" min="0" max="100" step="0.01" required value={percentage} disabled={locked} onChange={event => setPercentage(event.target.value)} /></Field>}
        {structuredDeduction === 'orders' && <Field label="Descripción de la libranza"><input aria-label="Descripción de la libranza" type="text" required placeholder="Describe la libranza" value={description} disabled={locked} onChange={event => setDescription(event.target.value)} /></Field>}
        {otherDeduction && <Field label="Descripción (opcional)"><input aria-label="Descripción de la deducción" type="text" placeholder="Describe la deducción" value={description} disabled={locked} onChange={event => setDescription(event.target.value)} /></Field>}
        {serviceBonus && <Field label="Valor no salarial">
          <PayrollMoneyInput aria-label="Valor no salarial" placeholder="Ingresa el valor no salarial" value={paymentNS} disabled={locked} onValueChange={setPaymentNS} />
        </Field>}
        {severance && <>
          <Field label="Porcentaje de intereses">
            <input aria-label="Porcentaje de intereses" type="number" min="0" max="100" step="0.01" placeholder="Ingresa el porcentaje" value={percentage} disabled={locked} onChange={event => setPercentage(event.target.value)} />
          </Field>
          {payrollAccruedMapping(concept) !== 'severance_interest' && <Field label="Valor de los intereses de cesantías">
            <PayrollMoneyInput aria-label="Valor de los intereses de cesantías" placeholder="Ingresa los intereses" value={interestPayment} disabled={locked} onValueChange={setInterestPayment} />
          </Field>}
        </>}
        {salaryRows && allowanceChoices.length > 0 && <>
          <label className="payroll__allowance-field"><span className="payroll__sr-only">Tipo de auxilio</span>
            <select aria-label="Tipo de auxilio" value={allowanceCode} disabled={locked} onChange={event => { setAllowanceCode(event.target.value); fillAllowance(event.target.value) }}>
              {allowanceChoices.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
            </select>
          </label>
          <label><span className="payroll__mobile-field-label">Días del auxilio</span><input aria-label="Días del auxilio" type="number" min="1" step="1" placeholder="Ingresa la cantidad" value={payrollQuantity(allowanceQuantity)} disabled={locked} onChange={event => setAllowanceQuantity(event.target.value)} /></label>
          <label><span className="payroll__mobile-field-label">Valor del auxilio</span><PayrollMoneyInput aria-label="Valor del auxilio" placeholder="Ingresa el valor" value={allowanceAmount} disabled={locked} onValueChange={setAllowanceAmount} /></label>
        </>}
      </div>}
      {disability && disabilityError && <p className="payroll__notice payroll__notice--error" role="alert">{disabilityError} <button type="button" className="payroll__link" disabled={locked} onClick={() => setDisabilityAttempt(value => value + 1)}>Reintentar</button></p>}
      {(dated || kind === 'deduction' && !socialRows && !structuredDeduction && !valueDeduction) && <div className={`payroll__grid${vacation ? '' : ' payroll__grid--two'} payroll__novelty-extra`}>
        {kind === 'deduction' && !socialRows && !structuredDeduction && !valueDeduction && <Field label="Porcentaje"><input type="number" min="0" max="100" step="0.01" value={percentage || concept?.percentage || ''} disabled={locked} onChange={event => setPercentage(event.target.value)} /></Field>}
        {dated && <PayrollDateRangeField startDate={startDate} endDate={endDate} min={crossMonthDates ? '' : dateBounds.min} max={crossMonthDates ? '' : dateBounds.max} disabled={locked} onChange={(start, end) => { setStartDate(start); setEndDate(end); if (!vacation && !legalStrike) setQuantity(payrollNoveltyDateQuantity(start, end)) }} />}
        {vacation && <Field label="Días no hábiles"><input aria-label="Días no hábiles" type="number" required min="0" step="1" value={nonWorkingDays} disabled={locked} onChange={event => setNonWorkingDays(event.target.value)} /></Field>}
      </div>}
      {vacation && <p role="status" className="payroll__muted">{vacationDays ? `Días de vacaciones: ${vacationDays}` : 'Revisa las fechas y los días no hábiles para calcular los días de vacaciones.'}</p>}
      {legalStrike && <p role="status" className="payroll__muted">Días de huelga legal: {(() => { try { return payrollNoveltyDateQuantity(startDate, endDate) } catch { return 'Selecciona las fechas' } })()}</p>}
      {epctv && editing && !editing.epctvPayments && <p className="payroll__muted">Esta bonificación no tiene desglose guardado. Completa sus cuatro valores antes de guardarla.</p>}
      {overtime && <div className="payroll__grid payroll__novelty-extra payroll__overtime-fields">
        <Field label="Tipo de recargo de horas extra">
          <select aria-label="Tipo de recargo de horas extra" value={currentOvertimeSurchargeId} disabled={locked || overtimeOptions.length === 0} onChange={event => {
            const row = availableOvertimeOptions.find(item => item.id === Number(event.target.value))
            const mappedCode = row && overtimeConceptForSurcharge(row)
            const selected = choices.find(item => item.code === mappedCode) ?? choices.find(item => item.category === mappedCode)
            if (selected) setCode(selected.code)
            setSelectedOvertimeSurchargeId(row?.id ?? '')
          }}>
            <option value="">Selecciona un recargo</option>
            {availableOvertimeOptions.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
        </Field>
        <PayrollDateRangeField startDate={overtimeStart.date} endDate={overtimeEnd.date} min={dateBounds.min} max={dateBounds.max} disabled={locked} onChange={(start, end) => {
          setStartTime(payrollOvertimeMinuteValue(start, overtimeStart.hour, overtimeStart.minute))
          setEndTime(payrollOvertimeMinuteValue(end, overtimeEnd.hour, overtimeEnd.minute))
        }} />
        <PayrollOvertimeTimeField label="Inicio" value={startTime} defaultDate={overtimeStart.date} min={`${dateBounds.min}T00:00:00`} max={`${dateBounds.max}T23:59:59`} disabled={locked} onChange={setStartTime} showDate={false} />
        <PayrollOvertimeTimeField label="Fin" value={endTime} defaultDate={overtimeEnd.date} min={startTime || `${dateBounds.min}T00:00:00`} max={`${dateBounds.max}T23:59:59`} disabled={locked} onChange={setEndTime} showDate={false} />
        {overtimeError && <p role="alert">{overtimeError} <button type="button" className="payroll__link" onClick={() => setOvertimeAttempt(value => value + 1)}>Reintentar</button></p>}
      </div>}
      {overtime && <p className="payroll__muted">Agrega cada jornada por separado con su recargo, fechas, horas y valor. Puedes registrar varias jornadas del mismo tipo o de tipos diferentes en esta nómina.</p>}
      {!choices.length && !editing && !(salaryRows && allowanceChoices.length) && <p className="payroll__muted">No hay conceptos activos en esta categoría.</p>}
      {visibleError && <p className="payroll__notice payroll__notice--error" role="alert">{visibleError}</p>}
      <div className="payroll__toolbar payroll__novelty-actions">
        {editing && <button type="button" className="payroll__button" disabled={locked} onClick={() => socialRows ? resetForm() : chooseConcept(selectedCode)}>Cancelar edición</button>}
        <button className="payroll__button payroll__button--primary" disabled={locked || disability && (disabilityLoading || Boolean(disabilityError) || !disabilityOptions.some(row => row.id === disabilityType)) || overtime && (!currentOvertimeSurchargeId || Boolean(overtimeError)) || socialRows && (lawLoading || Boolean(lawError) || !Object.values(socialAmounts).some(value => value !== ''))}>{saving ? (deferred ? 'Aplicando…' : 'Guardando…') : editing || (socialRows ? detail.state.lines.some(line => payrollSocialCode(line)) : savedLine(selectedCode, kind) || salaryRows && savedLine(allowanceCode, 'accrued')) ? (deferred ? 'Aplicar cambios' : 'Guardar cambios') : overtime ? '+ Agregar jornada' : '+ Agregar'}</button>
      </div>
    </form>
    <section className="payroll__novelty-added" aria-label="Lista de novedades">
      <h3>Lista de novedades</h3>
      <div className="payroll__scroll payroll__novelty-list">
        <table>
          <thead><tr><th>Novedad</th><th>Período</th><th>Cantidad</th><th>Valor ingreso</th><th>Valor deducción</th><th>Acciones</th></tr></thead>
          <tbody>
            {!detail.state.lines.length && <tr><td colSpan={6} className="payroll__empty">Aún no hay novedades registradas</td></tr>}
            {rows.map(line => <tr key={line.id}>
              <td>{findConcept(line.concept)?.name ?? line.concept}</td>
              <td>{isPayrollAmountOnlyIncome(findConcept(line.concept)) ? '—' : line.startTime && line.endTime ? `${timeLabel(line.startTime)} – ${timeLabel(line.endTime)}` : `${dateLabel(line.startDate ?? detail.state.startDate)} – ${dateLabel(line.endDate ?? detail.state.endDate)}`}</td>
              <td>{isPayrollAmountOnlyIncome(findConcept(line.concept)) ? '—' : payrollQuantity(line.quantity)}</td>
              <td>{line.kind === 'accrued' && !['legal_strike', 'non_paid_leave', 'unpaid_leave'].includes(line.mapping ?? line.concept) ? currency(payrollLinePayment(line)) : '—'}</td>
              <td>{line.kind === 'deduction' ? currency(line.amount) : '—'}</td>
              <td><div className="payroll__toolbar"><button type="button" className="payroll__link" disabled={locked} onClick={() => editLine(line)}>Editar</button><button type="button" className="payroll__link" disabled={locked} onClick={() => void removeLine(line)}>Eliminar</button></div></td>
            </tr>)}
          </tbody>
        </table>
      </div>
      {shouldShowTablePagination(detail.state.lines.length, pageSize) && <nav className="payroll__pagination" aria-label="Páginas de novedades">
        <button type="button" className="payroll__button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Anterior</button>
        <span>{currentPage} / {Math.ceil(detail.state.lines.length / pageSize)}</span>
        <button type="button" className="payroll__button" disabled={currentPage * pageSize >= detail.state.lines.length} onClick={() => setPage(currentPage + 1)}>Siguiente</button>
      </nav>}
    </section>
    {deferred && <p className="payroll__muted">Los cambios se mantienen aquí hasta que pulses Guardar período.</p>}
    {footer}
  </Modal>
}
