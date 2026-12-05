import { expect, it } from 'vitest'
import { adminNeedsCompanies, advisorNeedsDashboard } from './panelDataNeeds'
import { isPanelPath } from './panelScope'

it('abre ambos paneles sin solicitar empresas ni el resumen de clientes', () => {
  expect(adminNeedsCompanies('overview')).toBe(false)
  expect(advisorNeedsDashboard('overview')).toBe(false)
  expect(adminNeedsCompanies('plans')).toBe(false)
  expect(advisorNeedsDashboard('create')).toBe(false)
  expect(advisorNeedsDashboard('commissions')).toBe(false)
})
it('carga las empresas al abrir clientes o pedir el resumen', () => {
  expect(adminNeedsCompanies('tracking')).toBe(true)
  expect(adminNeedsCompanies('overview', true)).toBe(true)
  expect(advisorNeedsDashboard('clients')).toBe(true)
  expect(advisorNeedsDashboard('overview', true)).toBe(true)
  expect(adminNeedsCompanies('jarvis', false, true)).toBe(false)
})
it('separa los paneles de las pantallas operativas y no confunde prefijos', () => {
  for (const path of ['/admin', '/admin/clientes/a', '/asesor', '/asesor/clientes/a']) expect(isPanelPath(path)).toBe(true)
  for (const path of ['/inicio', '/documento-soporte', '/administrar', '/asesoria']) expect(isPanelPath(path)).toBe(false)
})
