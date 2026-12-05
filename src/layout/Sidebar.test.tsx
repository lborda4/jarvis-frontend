import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import Sidebar from './Sidebar'
import type { JarvisModule } from '../types/companyModules'

const state = vi.hoisted(() => ({ modules: undefined as JarvisModule[] | undefined, role: 'user', purchases: false }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({
  user: { name: 'Usuario', role: state.role, email: 'user@example.com', company: { id: 'company', name: 'Empresa', jarvisModules: state.modules } },
  companies: [], logout: vi.fn(), switchCompany: vi.fn(),
}) }))
vi.mock('../context/IntegrationSetupContext', () => ({ useIntegrationSetup: () => ({
  isJarvisCompany: !state.purchases, integrationMode: state.purchases ? 'purchases' : 'jarvis', documentQuotas: {},
  integrationProviders: state.purchases ? ['PURCHASES'] : ['JARVIS'],
  hasSupportDocumentAccess: !state.purchases,
  setupPath: '/configuracion/integracion-jarvis',
}) }))

beforeEach(() => { state.role = 'user'; state.purchases = false })
function render(modules?: JarvisModule[], pathname = '/') {
  state.modules = modules
  return renderToStaticMarkup(<MemoryRouter initialEntries={[pathname]}><Sidebar isOpen onClose={() => {}} onOpen={() => {}} /></MemoryRouter>)
}
it('muestra Mis compras independiente de Siigo y deja Configuración al final', () => {
  state.purchases = true; state.role = 'admin'
  const html = render()
  expect(html).toContain('href="/mis-compras"')
  expect(html).not.toContain('href="/factura-compra"')
  expect(html).not.toContain('href="/documento-soporte"')
  expect(html).not.toContain('Documentos electrónicos')
  expect(html.indexOf('Configuración')).toBeGreaterThan(html.indexOf('Administración'))
})
it('keeps plan and payments available in configuration for payroll-only companies', () => {
  const html = render(['PAYROLL'], '/configuracion/mi-plan-y-pagos')
  expect(html).toContain('Configuración inicial')
  expect(html).toContain('href="/configuracion/integracion-jarvis"')
  expect(html).toContain('href="/configuracion/mi-plan-y-pagos"')
  expect(html).toContain('Mi plan y pagos')
})
it('oculta nómina cuando solo se elige facturación', () => {
  const html = render(['BILLING'])
  expect(html).toContain('Documentos electrónicos')
  expect(html).not.toContain('Nómina electrónica')
})
it('permite al comercial regresar a su panel desde la aplicación', () => {
  state.role = 'advisor'
  const html = render(['BILLING'])
  expect(html).toContain('href="/asesor"')
  expect(html).toContain('Panel comercial')
  expect(html).not.toContain('href="/admin"')
})
it('oculta facturación y sus catálogos cuando solo se elige nómina', () => {
  const html = render(['PAYROLL'])
  expect(html).toContain('Nómina electrónica')
  expect(html).not.toContain('Documentos electrónicos')
  expect(html).not.toContain('Categorías')
  expect(html).not.toContain('Reportes')
})
it('conserva ambos módulos para empresas existentes', () => {
  const html = render()
  expect(html).toContain('Documentos electrónicos')
  expect(html).toContain('Nómina electrónica')
})

it('muestra solo nóminas y empleados en el menú desplegado de nómina', () => {
  const html = render(['PAYROLL'], '/nomina')
  expect(html).toContain('href="/nomina"')
  expect(html).toContain('href="/nomina/empleados"')
  expect(html).not.toContain('href="/nomina/configuracion"')
})

it('abre únicamente la rama del documento actual al entrar por una ruta interna', () => {
  const html = render(['BILLING', 'PAYROLL'], '/documento-soporte/importar')
  expect(html.match(/aria-expanded="true"/g)).toHaveLength(2)
  expect(html).toContain('id="sidebar-group-documentos-electronicos"')
  expect(html).toContain('id="sidebar-group-documento-soporte-grupo"')
  expect(html).not.toContain('id="sidebar-group-factura-venta-grupo"')
  expect(html).not.toContain('id="sidebar-group-categorias"')
  expect(html).not.toContain('id="sidebar-group-nomina-electronica"')
  expect(html).toMatch(/class="app-sidebar__child-link app-sidebar__child-link--active[^\"]*"[^>]*href="\/documento-soporte"/)
})

it('distingue empleados de nóminas al marcar la página actual', () => {
  const html = render(['BILLING', 'PAYROLL'], '/nomina/empleados')
  expect(html.match(/aria-expanded="true"/g)).toHaveLength(1)
  expect(html.match(/aria-current="page"/g)).toHaveLength(1)
  expect(html).toContain('id="sidebar-group-nomina-electronica"')
  expect(html).not.toContain('id="sidebar-group-documentos-electronicos"')
})
