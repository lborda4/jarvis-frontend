import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const fixture = JSON.parse(fs.readFileSync(path.join(root, 'src/utils/fixtures/nextpyme-payroll-concepts.json'), 'utf8'))
const schema = Object.fromEntries(fixture.blocks.map(block => [block.field, Object.fromEntries(block.children.map(field => [field.field, field]))]))

// Load pure local domain functions without starting the frontend, API or database.
function loadTypeScript(filename, cache = new Map()) {
  filename = path.resolve(filename)
  if (cache.has(filename)) return cache.get(filename).exports
  const module = { exports: {} }
  cache.set(filename, module)
  const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023, esModuleInterop: true }, fileName: filename }).outputText
  const nativeRequire = createRequire(filename)
  const localRequire = specifier => specifier.startsWith('.') && fs.existsSync(path.resolve(path.dirname(filename), specifier + '.ts'))
    ? loadTypeScript(path.resolve(path.dirname(filename), specifier + '.ts'), cache) : nativeRequire(specifier)
  new Function('require', 'module', 'exports', compiled)(localRequire, module, module.exports)
  return module.exports
}

export function conceptShapeErrors(block, field, value) {
  const definition = schema[block] && Object.hasOwn(schema[block], field) ? schema[block][field] : undefined
  const location = `${block}.${field}`
  if (!definition) return [`${location}: campo no documentado`]
  const errors = []
  const inspect = (entry, rule, at) => {
    if (rule.types.includes('array')) {
      if (!Array.isArray(entry)) { errors.push(`${at}: debe ser una lista`); return }
      entry.forEach((row, index) => {
        const rowPath = `${at}[${index}]`
        if (!row || typeof row !== 'object' || Array.isArray(row)) { errors.push(`${rowPath}: debe ser un objeto`); return }
        const children = Object.fromEntries((rule.children ?? []).map(child => [child.field, child]))
        for (const child of rule.children ?? []) if (child.required && (row[child.field] === undefined || row[child.field] === null)) errors.push(`${rowPath}.${child.field}: obligatorio`)
        for (const [key, childValue] of Object.entries(row)) {
          if (!Object.hasOwn(children, key)) errors.push(`${rowPath}.${key}: campo no documentado`)
          else inspect(childValue, children[key], `${rowPath}.${key}`)
        }
      })
    } else if (rule.types.some(type => ['numeric', 'integer'].includes(type))) {
      const numeric = typeof entry === 'number' ? Number.isFinite(entry) : typeof entry === 'string' && /^\d+(?:\.\d+)?$/.test(entry)
      if (!numeric || rule.types.includes('integer') && !Number.isSafeInteger(Number(entry))) errors.push(`${at}: debe ser numérico`)
    } else if (typeof entry !== 'string') errors.push(`${at}: debe ser texto`)
  }
  inspect(value, definition, location)
  return errors
}

const accruedTargets = {
  salary: 'salary', transportation_allowance: 'transportation_allowance',
  overtime_day: 'HEDs', overtime_night: 'HENs', night_surcharge: 'HRNs', holiday_day: 'HRDDFs', holiday_night: 'HRNDFs', overtime_holiday_day: 'HEDDFs', overtime_day_holiday: 'HEDDFs', overtime_holiday_night: 'HENDFs',
  vacation: 'common_vacation', common_vacation: 'common_vacation', vacation_paid: 'paid_vacation', paid_vacation: 'paid_vacation', service_bonus: 'service_bonus', premium: 'service_bonus', severance: 'severance', severance_interest: 'severance', disability: 'work_disabilities',
  parental_leave: 'maternity_leave', maternity_leave: 'maternity_leave', paid_leave: 'paid_leave', unpaid_leave: 'non_paid_leave', non_paid_leave: 'non_paid_leave',
  salary_bonus: 'bonuses', non_salary_bonus: 'bonuses', salary_viatics: 'salary_viatics', non_salary_viatics: 'non_salary_viatics', salary_assistance: 'aid', non_salary_assistance: 'aid', legal_strike: 'legal_strike', other_concepts: 'other_concepts', ordinary_compensation: 'compensations', extraordinary_compensation: 'compensations', epctv_bonuses: 'epctv_bonuses', commissions: 'commissions', advances: 'advances', endowment: 'endowment', sustenance_support: 'sustenance_support', telecommuting: 'telecommuting', retirement_bonus: 'withdrawal_bonus', withdrawal_bonus: 'withdrawal_bonus', compensation: 'compensation', refund: 'refund', third_party_payments: 'third_party_payments',
}
const deductionTargets = {
  eps: 'eps_deduction', pension: 'pension_deduction', solidarity: 'fondosp_deduction_SP', subsistence: 'fondosp_deduction_sub', labor_union: 'labor_union', sanctions: 'sanctions', loan: 'orders', orders: 'orders',
  third_party_payment_deduction: 'third_party_payments', third_party_payments: 'third_party_payments', advance: 'advances', advances: 'advances', other_deduction: 'other_deductions', other_deductions: 'other_deductions', voluntary: 'voluntary_pension', voluntary_pension: 'voluntary_pension', withholding: 'withholding_at_source', withholding_at_source: 'withholding_at_source', garnishment: 'tax_liens', tax_liens: 'tax_liens', afc: 'afc', cooperative: 'cooperative', supplementary_plan: 'supplementary_plan', education: 'education', refund_deduction: 'refund', refund: 'refund', debt: 'debt',
}

export function auditPayrollMappings(backendRoot = path.resolve(root, '../jarvis-backend')) {
  const front = loadTypeScript(path.join(root, 'src/utils/payrollDomain.ts'))
  const back = loadTypeScript(path.join(backendRoot, 'src/payroll/payroll-domain.ts'))
  const defaults = loadTypeScript(path.join(root, 'src/pages/payroll/payrollDefaults.ts')).defaultConcepts
  const entries = defaults.map(concept => ({ ...concept, catalog: true }))
  for (const code of new Set([...front.VERIFIED_CONCEPTS, ...back.VERIFIED_CONCEPTS])) {
    if (entries.some(concept => concept.code === code)) continue
    entries.push({ code, name: code, kind: Object.hasOwn(deductionTargets, code) && !Object.hasOwn(accruedTargets, code) ? 'deduction' : 'accrued', catalog: false })
  }
  const worker = { firstName: 'Ana', surname: 'Pérez', identification: '123456', salary: '4000000', admittanceDate: '2026-01-01', typeWorkerId: 1, subTypeWorkerId: 1, documentTypeId: 3, paymentMethodId: 1, workerCode: 'EMP001', address: 'Calle 1', municipalityId: 439, typeContractId: 1 }
  const base = { period: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30', issueDate: '2026-11-30', workedDays: '30', payrollPeriodId: 4, paymentDates: ['2026-11-30'] }
  const salary = { id: 'salary', concept: 'salary', kind: 'accrued', amount: '4000000', quantity: '30' }
  const rows = entries.map(concept => {
    const block = concept.kind === 'accrued' ? 'accrued' : 'deductions'
    const target = (concept.kind === 'accrued' ? accruedTargets : deductionTargets)[concept.code]
    const line = { id: 'audit', concept: concept.code, kind: concept.kind, amount: ['unpaid_leave', 'non_paid_leave', 'legal_strike'].includes(concept.code) ? '0' : '100.25', quantity: '2', percentage: '12', typeLawDeductionsId: 31, type: 17, startDate: '2026-11-02', endDate: '2026-11-03', startTime: '2026-11-02T08:00:00', endTime: '2026-11-02T10:00:00', overtimeSurchargeId: 19, description: 'Prueba de mapeo', ...(concept.code === 'sanctions' ? { publicSanction: '100.25' } : {}) }
    const input = { ...base, lines: [salary, line] }
    const inspect = domain => {
      try {
        // This is the mode used by the actual backend send route.
        const payload = domain.buildPayrollPayload(input, worker, 1, 'NI', undefined, { validation: 'provider' })
        if (!target) return { status: 'REVISAR', errors: ['Concepto sin clasificación inequívoca en el contrato'], emitted: payload[block] }
        const value = payload[block]?.[target]
        const errors = value === undefined ? [`${block}.${target}: falta el desglose`] : conceptShapeErrors(block, target, value)
        const amountField = ['salary_bonus', 'non_salary_bonus', 'salary_assistance', 'non_salary_assistance'].includes(concept.code) ? concept.code : null
        if (amountField && !value?.some?.(entry => entry[amountField] !== undefined)) errors.push(`${block}.${target}[].${amountField}: falta el valor`)
        return { status: errors.length ? 'ERROR' : 'OK', errors, emitted: value }
      } catch (error) { return { status: 'BLOQUEADO', errors: [error.message] } }
    }
    return { code: concept.code, name: concept.name, kind: concept.kind, catalog: concept.catalog, expected: target ? `${block}.${target}` : null, frontend: inspect(front), backend: inspect(back) }
  })
  return { source: fixture.source, reviewedAt: fixture.reviewedAt, scope: 'Datos sintéticos; contrato y forma del JSON. No verifica XML, empresas ni transmisiones reales.', backendRoot, catalogCount: defaults.length, rows }
}

function markdown(report) {
  const catalog = report.rows.filter(row => row.catalog)
  const counts = Object.fromEntries(['OK', 'ERROR', 'BLOQUEADO', 'REVISAR'].map(status => [status, catalog.filter(row => row.backend.status === status).length]))
  const q = value => String.fromCharCode(96) + value + String.fromCharCode(96)
  return [
    '# Auditoría de mapeos de nómina',
    'Revisión: ' + report.reviewedAt + '. [Contrato de NextPyme](' + report.source + ').',
    report.scope,
    'Se revisaron ' + report.catalogCount + ' conceptos del catálogo y ' + (report.rows.length - report.catalogCount) + ' códigos adicionales. Backend del catálogo: ' + Object.entries(counts).map(([status, count]) => count + ' ' + status).join(', ') + '.',
    'El backend construye y transmite el JSON. El modo actual de validación del proveedor admite campos genéricos no documentados. Que un valor figure en el total no garantiza que DIAN reciba su desglose. La tabla comprueba la forma de cada concepto; no certifica aceptación DIAN.',
    '## Bonificación no salarial',
    'El código actual construye ' + q('accrued.bonuses[].non_salary_bonus') + ' en ambos serializadores. Para explicar el incidente real hay que comparar ' + q('state.lines') + ', ' + q('transmissions[].request') + ' y el XML del mismo documento. No se consultaron transmisiones reales.',
    '## Inventario completo',
    '| Concepto | Naturaleza | Destino esperado | Frontend | Backend | Hallazgo del backend |\n| --- | --- | --- | --- | --- | --- |\n' + report.rows.map(row => '| ' + row.name + ' (' + q(row.code) + ') | ' + row.kind + ' | ' + (row.expected ? q(row.expected) : 'Clasificar') + ' | ' + row.frontend.status + ' | ' + row.backend.status + ' | ' + row.backend.errors.join('; ').replaceAll('|', '/') + ' |').join('\n'),
    '## Cómo repetir la revisión',
    q('npm run audit:payroll-mappings') + ' lee el código actual con datos ficticios, sin iniciar servicios ni hacer envíos. Devuelve código 1 mientras haya diferencias. ' + q('--write') + ' actualiza este informe y el JSON. Se puede indicar ' + q('--backend <ruta>') + ' para otra ubicación del backend.',
    'El contrato revisado se conserva en ' + q('src/utils/fixtures/nextpyme-payroll-concepts.json') + '. Los conceptos personalizados de una empresa requieren revisar además su configuración y snapshot.',
    '## Propuesta pendiente de autorización',
    q('proposals/payroll-mapping.patch') + ' propone mapeos explícitos, una misma serialización para originales y reemplazos, validación estructural antes de guardar la transmisión y bloqueo de conceptos ambiguos. Incluye pruebas de conceptos y bonificaciones. NO está aplicado ni validado con la suite completa del backend; esa validación es obligatoria antes de integrarlo. El frontend de producción conserva el ajuste anterior de bonificaciones.',
    'Auxilio extralegal (' + q('allowance') + '), viáticos genéricos (' + q('travel') + ') y otros devengados (' + q('other') + ') necesitan clasificación explícita. EPCTV necesita importes separados; no se debe duplicar un mismo valor. La propuesta los bloquea hasta modelarlos.',
    '## Comprobación del incidente real',
    '1. Recuperar el documento y su intento de transmisión mediante ' + q('payrollService.get(id)') + '.\n2. Revisar la línea y su ' + q('mapping') + ' en ' + q('state.lines') + ' con el snapshot del documento.\n3. Comparar el desglose ' + q('accrued.bonuses[].non_salary_bonus') + ' y su valor exacto en la solicitud histórica.\n4. Descargar el XML del mismo documento y verificar el concepto de bonificación no salarial.\n5. Si falta en la solicitud, revisar serializador y versión desplegada. Si está en la solicitud y falta en el XML, revisar el procesamiento y la respuesta de NextPyme. No reenviar documentos aceptados antes de confirmar el diagnóstico.',
  ].join('\n\n') + '\n'
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const backendIndex = process.argv.indexOf('--backend')
  const report = auditPayrollMappings(backendIndex < 0 ? undefined : process.argv[backendIndex + 1])
  if (process.argv.includes('--write')) {
    fs.writeFileSync(path.join(root, 'docs/payroll-mapping-audit.md'), markdown(report))
    fs.writeFileSync(path.join(root, 'docs/payroll-mapping-audit.json'), JSON.stringify(report, null, 2) + '\n')
  }
  for (const row of report.rows.filter(row => row.backend.status !== 'OK')) console.log(`${row.code}: ${row.backend.status} — ${row.backend.errors.join('; ')}`)
  const failed = report.rows.filter(row => row.backend.status !== 'OK').length
  console.log(`${report.rows.length} conceptos revisados; ${failed} requieren corrección o clasificación en el backend.`)
  process.exitCode = failed ? 1 : 0
}
