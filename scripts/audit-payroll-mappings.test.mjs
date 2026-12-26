import assert from 'node:assert/strict'
import { test } from 'node:test'
import { conceptShapeErrors } from './audit-payroll-mappings.mjs'

test('acepta el desglose de bonificación no salarial, con centavos como cadena decimal', () => {
  assert.deepEqual(conceptShapeErrors('accrued', 'bonuses', [{ non_salary_bonus: '250086.25' }]), [])
})

test('rechaza bonificaciones enviadas como campo suelto o con días inventados', () => {
  assert.match(conceptShapeErrors('accrued', 'non_salary_bonus', 100).join(), /campo no documentado/)
  assert.match(conceptShapeErrors('accrued', 'bonuses', [{ non_salary_bonus: 100, quantity: 30 }]).join(), /bonuses\[0\].quantity/)
})

test('distingue un valor de una lista aunque ambos contengan el mismo importe', () => {
  assert.deepEqual(conceptShapeErrors('accrued', 'salary_viatics', '100.25'), [])
  assert.match(conceptShapeErrors('accrued', 'salary_viatics', [{ salary_viatics: 100.25 }]).join(), /debe ser numérico/)
  assert.match(conceptShapeErrors('accrued', 'commissions', '100.25').join(), /debe ser una lista/)
})

test('identifica las fechas ausentes de vacaciones disfrutadas', () => {
  assert.deepEqual(conceptShapeErrors('accrued', 'common_vacation', [{ quantity: 2, payment: 100 }]), [
    'accrued.common_vacation[0].start_date: obligatorio', 'accrued.common_vacation[0].end_date: obligatorio',
  ])
})

test('mantiene la estructura distinta de prima de servicios', () => {
  assert.deepEqual(conceptShapeErrors('accrued', 'service_bonus', [{ quantity: 30, payment: 1500000, paymentNS: 100000 }]), [])
  assert.match(conceptShapeErrors('accrued', 'service_bonus', [{ payment: 1500000 }]).join(), /quantity: obligatorio/)
})

test('rechaza filas inválidas, cantidades no numéricas y campos heredados del prototipo', () => {
  assert.match(conceptShapeErrors('deductions', 'orders', [null]).join(), /debe ser un objeto/)
  assert.match(conceptShapeErrors('accrued', 'paid_vacation', [{ quantity: 'dos', payment: 100 }]).join(), /quantity: debe ser numérico/)
  assert.match(conceptShapeErrors('accrued', '__proto__', 100).join(), /campo no documentado/)
})
