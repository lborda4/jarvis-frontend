import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import AdminRoute from './AdminRoute'
import CompanySiigoPlanEditor from './CompanySiigoPlanEditor'
import type { AuthUser } from '../types/auth'
import type { AdminCompanyListItem } from '../types/admin'

const auth = vi.hoisted(() => ({
  user: { id: 'admin', name: 'Administradora', email: 'admin@example.test', role: 'admin', company: null } as AuthUser,
  companies: [], isLoading: false, isAuthenticated: true,
  logout: vi.fn(), refreshUser: vi.fn(), switchCompany: vi.fn(),
}))
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }))

describe('administración sin proveedor de integración de empresa', () => {
  it.each([null, { id: 'company', name: 'Empresa', nit: '900123456' }])('permite entrar al panel con company=%s', company => {
    auth.user = { ...auth.user, company }
    const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/admin']}><AdminRoute /></MemoryRouter>)
    expect(html).toContain('Panel de administración')
    expect(html).toContain('Clientes')
    expect(html).toContain('id="admin-tab-tracking" type="button" role="tab" aria-selected="true"')
    for (const section of ['overview', 'jarvis', 'bank-payments']) {
      expect(html).not.toContain(`id="admin-tab-${section}"`)
    }
    expect(html).toContain('Cerrar sesión')
  })

  it('permite abrir el editor de planes Siigo de un cliente fuera de la aplicación de empresa', () => {
    const company = { id: 'client', integrations: [{ id: 'siigo', provider: 'SIIGO', plan: null }] } as AdminCompanyListItem
    const html = renderToStaticMarkup(<MemoryRouter><AdminRoute><CompanySiigoPlanEditor company={company} onSaved={vi.fn()} /></AdminRoute></MemoryRouter>)
    expect(html).toContain('Plan Siigo')
    expect(html).toContain('Guardar plan Siigo')
  })
})
