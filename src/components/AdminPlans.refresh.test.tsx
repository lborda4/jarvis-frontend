import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import AdminPlans from './AdminPlans'
import type { AdminPlan } from '../types/admin'
import { initialAdminPlanDraft } from '../utils/adminPlanCreation'

// Render the catalog with an in-progress form, including while a focus refresh loads.
const state = vi.hoisted(() => ({ cursor: 0, values: new Map<number, unknown>() }))
vi.mock('react', async importOriginal => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useState: <T,>(initial: T | (() => T)) => {
      const result = actual.useState(initial)
      const index = state.cursor++
      return [state.values.has(index) ? state.values.get(index) : result[0], result[1]]
    },
  }
})

const plan: AdminPlan = {
  id: 'token-plan', name: 'Nombre guardado', code: 'SIIGO_TOKEN', provider: 'SIIGO',
  documentLimit: null, includedDocumentTypes: ['PURCHASE_INVOICE'], salePriceCop: 100000,
}
const render = (loading: boolean, plans: AdminPlan[] = [plan]) => {
  state.cursor = 0
  return renderToStaticMarkup(<AdminPlans plans={plans} loading={loading} onUpdated={vi.fn()} />)
}
beforeEach(() => state.values.clear())

it('mantiene el editor y sus campos sin guardar durante la actualización del catálogo', () => {
  state.values.set(4, plan.id)
  state.values.set(7, 'Nombre sin guardar')
  state.values.set(14, '120000')
  for (const loading of [false, true, false]) {
    const html = render(loading)
    expect(html).toContain('value="Nombre sin guardar"')
    expect(html).toContain('value="120000"')
    expect(html).toContain('Guardar plan')
    expect(html).not.toContain('Cargando catálogo')
  }
})

it('mantiene el formulario de creación durante una actualización incluso con catálogo vacío', () => {
  state.values.set(5, true)
  state.values.set(7, { ...initialAdminPlanDraft(), name: 'Nuevo plan sin guardar', price: '150000' })
  for (const loading of [false, true, false]) {
    const html = render(loading, [])
    expect(html).toContain('role="dialog"')
    expect(html).toContain('value="Nuevo plan sin guardar"')
    expect(html).toContain('value="150000"')
  }
})

it('muestra la carga inicial sin presentar un resultado vacío como definitivo', () => {
  const html = render(true, [])
  expect(html).toContain('Cargando catálogo')
  expect(html).not.toContain('No hay resultados')
})

it('incluye Mekano dentro de planes adicionales con selección por empresa', () => {
  state.cursor = 0
  const html = renderToStaticMarkup(<AdminPlans initialView="addons" plans={[plan]} loading={false} onUpdated={vi.fn()} />)
  expect(html).toContain('Planes adicionales')
  expect(html).toContain('Plantilla Mekano')
  expect(html).toContain('Plan adicional opcional')
  expect(html).toContain('Elegir plan por empresa')
  expect(html).not.toContain('Crear nuevo plan')
})
