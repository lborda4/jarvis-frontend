import { expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { customCommissionPercentage, planCommissionLabel } from './planCommission'
import { buildCreateAdminPlanRequest, initialAdminPlanDraft } from './adminPlanCreation'
import PlanCommissionSelect from '../components/PlanCommissionSelect'
import AdvisorCommissionPreview from '../components/AdvisorCommissionPreview'

it.each(['0', '12.5', '12,5', '100', '7.25'])('acepta el porcentaje %s', value => {
  expect(customCommissionPercentage(value)).toBe(Number(value.replace(',', '.')))
})
it.each(['', ' ', '-1', '100.01', 'Infinity', 'NaN', '12.345'])('rechaza el porcentaje %s', value => {
  expect(() => customCommissionPercentage(value)).toThrow('entre 0 y 100')
})
it.each(['JARVIS', 'SIIGO', 'PURCHASE_DOWNLOADS'] as const)('envía el porcentaje personalizado del plan %s', product => {
  expect(buildCreateAdminPlanRequest({ ...initialAdminPlanDraft(), name: 'Nuevo', price: '100000', product, commissionClass: 'CUSTOM', commissionPercentage: '12,5' })).toMatchObject({ commissionClass: 'CUSTOM', commissionPercentage: 12.5 })
})
it('no envía un porcentaje oculto si se vuelve a la clase estándar', () => {
  expect(buildCreateAdminPlanRequest({ ...initialAdminPlanDraft(), name: 'Nuevo', price: '100000', commissionPercentage: '12.5' })).not.toHaveProperty('commissionPercentage')
})
it('ofrece el porcentaje personalizado y muestra su campo con límites', () => {
  const html = renderToStaticMarkup(<PlanCommissionSelect value="CUSTOM" percentage="12.5" onChange={vi.fn()} onPercentageChange={vi.fn()} />)
  for (const text of ['Otro porcentaje', 'Porcentaje de comisión', 'min="0"', 'max="100"', 'step="0.01"', 'value="12.5"', 'ventas nuevas y renovaciones']) expect(html).toContain(text)
})
it('presenta el porcentaje guardado y calcula la vista previa del asesor', () => {
  expect(planCommissionLabel('CUSTOM', 12.5)).toContain('12,5 %')
  const html = renderToStaticMarkup(<AdvisorCommissionPreview plans={[{ id: 'custom', name: 'Nuevo', code: 'custom', provider: 'SIIGO', documentLimit: null, includedDocumentTypes: [], salePriceCop: 100000, commissionClass: 'CUSTOM', commissionPercentage: 12.5 }]} topUps={[]} rates={{ BASIC: 10, PLUS: 15, PRO: 20 }} />)
  expect(html).toContain('Personalizada · 12.5 %')
  expect(html).toContain('12.500')
})
