import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import ProtectedRoute from './ProtectedRoute'
import AdvisorAccountPage from '../pages/AdvisorAccountPage'
import CompanySelector from './CompanySelector'
import type { AuthCompany, AuthUser } from '../types/auth'

const auth = vi.hoisted(() => ({ user: { id: 'advisor', email: 'laura@example.test', name: 'Laura', role: 'advisor', company: null } as AuthUser, companies: [] as AuthCompany[], isLoading: false, isAuthenticated: true, logout: vi.fn(), switchCompany: vi.fn() }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }))
beforeEach(() => { auth.user.role = 'advisor'; auth.user.company = null; auth.companies = [] })
const privatePage = () => renderToStaticMarkup(<MemoryRouter initialEntries={['/factura-venta']}><Routes><Route element={<ProtectedRoute />}><Route path="/factura-venta" element={<p>Documentos privados</p>} /></Route></Routes></MemoryRouter>)
it('requiere seleccionar una empresa antes de entrar al área operativa del asesor', () => {
  auth.user.role = 'advisor'
  expect(privatePage()).not.toContain('Documentos privados')
  const html = renderToStaticMarkup(<MemoryRouter><AdvisorAccountPage /></MemoryRouter>)
  expect(html).toContain('Panel de asesor')
  expect(html).toContain('Crear empresa')
  expect(html).toContain('Cerrar sesión')
})
it('permite operar la empresa seleccionada y conserva el rol comercial', () => {
  auth.user.company = { id: 'linked', name: 'Mi empresa', nit: '900' }
  expect(privatePage()).toContain('Documentos privados')
  expect(auth.user.role).toBe('advisor')
})
it('muestra únicamente los vínculos de usuario al elegir una empresa', () => {
  auth.companies = [{ id: 'linked', name: 'Mi empresa', nit: '900' }, { id: 'other-linked', name: 'Otra empresa', nit: '901' }]
  auth.user.company = auth.companies[1]
  const html = renderToStaticMarkup(<MemoryRouter><AdvisorAccountPage /></MemoryRouter>)
  expect(html).toContain('Mi empresa')
  expect(html).toContain('Otra empresa')
  expect(html).toContain('aria-label="Empresa activa"')
  expect((html.match(/<select/g) ?? []).length).toBe(1)
  expect(html).not.toContain('Acceso a mis empresas')
  expect(html).not.toContain('Ir a la aplicación</button>')
  expect(html).not.toContain('portfolio-only')
})
it('no ofrece acceso a la aplicación sin empresas vinculadas ni al administrador que consulta un asesor', () => {
  auth.user.role = 'admin'
  auth.companies = [{ id: 'admin-company', name: 'Empresa admin', nit: '900' }]
  const html = renderToStaticMarkup(<MemoryRouter><AdvisorAccountPage advisorId="other-advisor" /></MemoryRouter>)
  expect(html).not.toContain('Acceso a mis empresas')
  expect(html).not.toContain('Ir a la aplicación')
})
it('conserva el acceso operativo de los usuarios normales', () => {
  auth.user.role = 'user'
  expect(privatePage()).toContain('Documentos privados')
})

it('muestra la empresa de prueba para admin con su identificador real y conserva la selección', () => {
  auth.user.role = 'admin'
  const demo = { id: 'shared-demo', name: 'Empresa demo Jarvis', nit: '900000000', isDemo: true }
  auth.companies = [demo, { id: 'real', name: 'Empresa real', nit: '900' }]
  auth.user.company = demo
  const html = renderToStaticMarkup(<MemoryRouter><CompanySelector location="company" /></MemoryRouter>)
  expect(html).toContain('value="shared-demo" selected=""')
  expect(html).toContain('Empresa demo Jarvis')
  expect(html).toContain('Empresa real')
  expect(html).not.toContain('__advisor_demo__')
})
