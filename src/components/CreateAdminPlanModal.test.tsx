import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import CreateAdminPlanModal from './CreateAdminPlanModal'
import AdminPlans from './AdminPlans'

it('ofrece crear planes desde el catálogo vacío', () => {
  const html = renderToStaticMarkup(<AdminPlans plans={[]} loading={false} onUpdated={vi.fn()} />)
  expect(html).toContain('Crear nuevo plan')
})
it('presenta un modal accesible con productos, precio, comisión, cupos y módulos', () => {
  const html = renderToStaticMarkup(<CreateAdminPlanModal onClose={vi.fn()} onCreated={vi.fn()} />)
  for (const text of ['role="dialog"', 'aria-modal="true"', 'Crear nuevo plan', 'Tu token', 'Siigo', 'Precio de venta', 'Clase de comisión', 'Documentos incluidos', 'Facturación', 'Nómina', 'Periodicidad', 'certificado digital', 'Radian', 'Cancelar']) expect(html).toContain(text)
  expect(html).not.toContain('value="BOLD"')
})
