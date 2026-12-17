import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { SubscriptionAccessProvider, useSubscriptionAccess } from './SubscriptionAccessContext'
import type { AuthUser } from '../types/auth'

const mock = vi.hoisted(() => ({ user: null as AuthUser | null, get: vi.fn() }))
vi.mock('./AuthContext', () => ({ useAuth: () => ({ user: mock.user, isAuthenticated: Boolean(mock.user) }) }))
vi.mock('../services/apiClient', () => ({ apiClient: { get: mock.get } }))
function Probe() { const { items, billingStatus, readOnly } = useSubscriptionAccess(); return <span>{JSON.stringify({ items, billingStatus, readOnly })}</span> }

it('dispone del acceso y de los avisos desde el primer render con el resumen del login', () => {
  mock.user = { id: 'user', name: 'Client', email: 'user@example.test', company: { id: 'company', name: 'Client', nit: '12345' },
    billingStatus: { companyId: 'company', checkedAt: '', resolutions: [], documents: [], access: [{ provider: 'JARVIS', startsAt: null, expiresAt: '2020-01-01T15:00:00Z', expired: true, notStarted: false, canWrite: false, daysRemaining: -1, status: 'ACTIVE' }] } }
  const html = renderToStaticMarkup(<MemoryRouter><SubscriptionAccessProvider><Probe /></SubscriptionAccessProvider></MemoryRouter>)
  expect(html).toContain('2020-01-01T15:00:00Z')
  expect(html).toContain('&quot;readOnly&quot;:true')
  expect(mock.get).not.toHaveBeenCalled()
})

it('descarta el resumen anterior cuando cambia la empresa', () => {
  mock.user = { id: 'user', name: 'Client', email: 'user@example.test', company: { id: 'other', name: 'Other', nit: '67890' },
    billingStatus: { companyId: 'company', checkedAt: '', access: [], documents: [], resolutions: [] } }
  const html = renderToStaticMarkup(<MemoryRouter><SubscriptionAccessProvider><Probe /></SubscriptionAccessProvider></MemoryRouter>)
  expect(html).toContain('&quot;billingStatus&quot;:null')
  expect(html).not.toContain('2020-01-01')
})
