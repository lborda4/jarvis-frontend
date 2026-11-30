import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import AdvisorCommissionPreview from './AdvisorCommissionPreview'
import type { AdminPlan, AdminJarvisTopUp } from '../types/admin'

const plan: AdminPlan = { id: 'plan', code: 'initial', name: 'Inscripción inicial', provider: 'JARVIS', documentLimit: 50, includedDocumentTypes: [], salePriceCop: 139900, commissionClass: 'BASIC' }
const topUp: AdminJarvisTopUp = { code: 'documents_25', name: 'Recarga 25 documentos', kind: 'DOCUMENTS', units: 25, priceCop: 45000, commissionClass: 'PLUS' }
const rates = { BASIC: 10, PLUS: 15, PRO: 20 }
const render = (plans: AdminPlan[], topUps: AdminJarvisTopUp[] = []) => renderToStaticMarkup(<AdvisorCommissionPreview plans={plans} topUps={topUps} rates={rates} />)

it('suma el plan y las recargas con sus respectivas tasas de comisión', () => {
  const html = render([plan], [topUp])
  expect(html).toContain('$13.990 COP')
  expect(html).toContain('$6.750 COP')
  expect(html).toContain('Total de la comisión</strong><strong>$20.740 COP')
  expect(render([plan])).toContain('Total de la comisión</strong><strong>$13.990 COP')
})

it('no muestra un total incompleto cuando falta configurar alguna comisión', () => {
  expect(render([plan], [{ ...topUp, commissionClass: undefined }])).toContain('Total de la comisión</strong><strong>Pendiente de configurar')
  expect(render([{ ...plan, salePriceCop: null }])).toContain('Total de la comisión</strong><strong>Pendiente de configurar')
})

it('admite comisiones de valor cero y mantiene oculto el resumen sin planes', () => {
  expect(render([{ ...plan, salePriceCop: 0 }])).toContain('Total de la comisión</strong><strong>$0 COP')
  expect(render([])).toBe('')
})
