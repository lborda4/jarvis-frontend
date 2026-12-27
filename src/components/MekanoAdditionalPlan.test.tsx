import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import MekanoAdditionalPlan from './MekanoAdditionalPlan'
import MekanoTemplatePage from '../pages/MekanoTemplatePage'
import type { MekanoStatus } from '../services/mekanoService'

const access = vi.hoisted(() => ({ status: null as MekanoStatus | null, enabled: false, loading: false, error: '', refresh: vi.fn() }))
vi.mock('../context/MekanoAccessContext', () => ({ useMekanoAccess: () => access }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { company: { id: 'company', name: 'Empresa', nit: '123' } } }) }))
vi.mock('react-router-dom', async original => ({ ...await original<typeof import('react-router-dom')>(), Navigate: ({ to }: { to: string }) => <p data-redirect={to}>Cambiar página</p> }))
beforeEach(() => {
  access.status = { product: { code: 'MEKANO_TEMPLATE', name: 'Plantilla Mekano', active: true, priceCop: 105000, billingMode: 'ANNUAL' }, enabled: false, canRead: false, expiresAt: null }
  access.enabled = false; access.loading = false; access.error = ''
})
const render = () => renderToStaticMarkup(<MemoryRouter><MekanoAdditionalPlan /></MemoryRouter>)

it('ofrece el adicional opcional en planes sin habilitar el acceso antes de contratarlo', () => {
  const html = render()
  expect(html).toContain('Planes adicionales')
  expect(html).toContain('Elegir este plan con mi asesor')
  expect(html).not.toContain('href="/plantilla-mekano"')
  const page = renderToStaticMarkup(<MemoryRouter><MekanoTemplatePage /></MemoryRouter>)
  expect(page).toContain('data-redirect="/configuracion/mi-plan-y-pagos?tab=addons"')
  expect(page).not.toContain('Exportar Excel')
})

it('muestra el acceso al módulo solo con el plan activado', () => {
  access.enabled = true
  expect(render()).toContain('href="/plantilla-mekano"')
  expect(render()).not.toContain('Elegir este plan con mi asesor')
})

it('espera la verificación y permite reintentar un error sin mostrar acceso al módulo', () => {
  access.loading = true
  expect(renderToStaticMarkup(<MemoryRouter><MekanoTemplatePage /></MemoryRouter>)).toContain('Verificando plan')
  access.loading = false; access.status = null; access.error = 'Sin conexión'
  const html = render()
  expect(html).toContain('Reintentar')
  expect(html).not.toContain('href="/plantilla-mekano"')
})
