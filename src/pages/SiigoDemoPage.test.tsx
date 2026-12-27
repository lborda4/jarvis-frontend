import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import SiigoDemoPage from './SiigoDemoPage'
import CompanySelector from '../components/CompanySelector'

const auth = vi.hoisted(() => ({
  user: { id: 'admin', role: 'admin', name: 'Admin', company: { id: 'real', name: 'Empresa real', nit: '123' } },
  companies: [{ id: 'real', name: 'Empresa real', nit: '123' }], isLoading: false, isAuthenticated: true, switchCompany: vi.fn(),
}))
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }))
beforeEach(() => { auth.user.role = 'admin'; auth.isAuthenticated = true })
const renderDemo = () => renderToStaticMarkup(<MemoryRouter initialEntries={['/demo/siigo']}><SiigoDemoPage /></MemoryRouter>)

it.each(['admin', 'advisor'])('permite al %s usar la plantilla sin configurar credenciales ni sustituir su empresa activa', role => {
  auth.user.role = role
  const html = renderDemo()
  expect(html).toContain('Documento soporte · Demo Siigo')
  expect(html).toContain('value="__siigo_demo__" selected=""')
  expect(html).toContain('Empresa real')
  expect(html).toContain('Descargar plantilla')
  expect(html).toContain('Subir Excel')
  expect(html).toContain('Sin conexión con Siigo ni la DIAN')
  expect(html).toContain('Volver al panel')
  expect(html).not.toContain('Páginas de documentos demo')
  expect(auth.switchCompany).not.toHaveBeenCalled()
})

it('ofrece la demo en el selector del panel y conserva la opción Jarvis del asesor', () => {
  auth.user.role = 'advisor'
  const html = renderToStaticMarkup(<MemoryRouter><CompanySelector location="panel" /></MemoryRouter>)
  expect(html).toContain('Empresa demo Siigo')
  expect(html).toContain('Empresa demo Jarvis')
  expect(html).toContain('Empresa real')
})

it('no muestra la demo a usuarios sin sesión o sin rol de admin/asesor', () => {
  auth.isAuthenticated = false
  expect(renderDemo()).not.toContain('Subir Excel')
  auth.isAuthenticated = true
  auth.user.role = 'user'
  expect(renderDemo()).not.toContain('Subir Excel')
})
