import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import DefaultAppRedirect from './DefaultAppRedirect'

const setup = vi.hoisted(() => ({ isCheckingSetup: false, requiresSetup: true, setupPath: '/configuracion/integracion-jarvis', isJarvisCompany: true, isSupportDocumentEnabled: false, integrationMode: 'jarvis' }))
const auth = vi.hoisted(() => ({ user: { company: { jarvisModules: undefined as ('BILLING' | 'PAYROLL')[] | undefined } } }))
const mekano = vi.hoisted(() => ({ standalone: false, enabled: true, loading: false }))
vi.mock('../context/MekanoAccessContext', () => ({ useMekanoAccess: () => mekano }))
vi.mock('react-router-dom', async original => ({ ...await original<typeof import('react-router-dom')>(), Navigate: ({ to }: { to: string }) => <p data-redirect={to} /> }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('../context/IntegrationSetupContext', () => ({ useIntegrationSetup: () => setup }))
vi.mock('../pages/JarvisDashboardPage', () => ({ default: () => <p>Tablero de inicio Jarvis</p> }))
it('abre el tablero Jarvis al entrar aunque la configuración esté pendiente', () => {
  expect(renderToStaticMarkup(<MemoryRouter><DefaultAppRedirect /></MemoryRouter>)).toContain('Tablero de inicio Jarvis')
})
it('abre Mekano sin requerir configuración de facturación cuando es el único plan', () => {
  mekano.standalone = true
  const html = renderToStaticMarkup(<MemoryRouter><DefaultAppRedirect /></MemoryRouter>)
  expect(html).toContain('data-redirect="/plantilla-mekano"')
  expect(html).not.toContain('Tablero de inicio Jarvis')
  mekano.standalone = false
})
