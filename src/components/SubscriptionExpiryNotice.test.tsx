import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import SubscriptionExpiryNotice from './SubscriptionExpiryNotice'
import type { SubscriptionAccess } from '../services/subscriptionAccessStore'

const mock = vi.hoisted(() => ({ items: [] as SubscriptionAccess[], notice: vi.fn() }))
vi.mock('../context/SubscriptionAccessContext', () => ({ useSubscriptionAccess: () => ({ items: mock.items, readOnly: false }) }))
vi.mock('./DocumentNotice', () => ({ default: (props: { title: string }) => { mock.notice(props); return <aside>{props.title}</aside> } }))
const base: SubscriptionAccess = { provider: 'JARVIS', startsAt: null, expiresAt: '2026-12-11T15:00:00Z', expired: false, notStarted: false, canWrite: true, daysRemaining: 10, status: 'ACTIVE' }

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-01T15:00:00Z'))
  mock.notice.mockClear()
  mock.items = [base, { ...base, provider: 'SIIGO' }]
})
afterEach(() => vi.useRealTimers())

it.each(['JARVIS', 'SIIGO'] as const)('shows the %s warning for 40 seconds using the active integration', provider => {
  renderToStaticMarkup(<MemoryRouter><SubscriptionExpiryNotice provider={provider} /></MemoryRouter>)
  expect(mock.notice).toHaveBeenCalledWith(expect.objectContaining({ variant: 'warning', durationMs: 40_000,
    title: provider === 'JARVIS' ? 'Tu certificado digital está próximo a vencerse' : 'Tu plan SIIGO está próximo a vencerse',
    message: expect.stringContaining('10 días'),
  }))
})

it.each(['JARVIS', 'SIIGO'] as const)('changes the %s notice to expired at the exact expiry time', provider => {
  vi.setSystemTime(new Date(base.expiresAt!))
  renderToStaticMarkup(<MemoryRouter><SubscriptionExpiryNotice provider={provider} /></MemoryRouter>)
  expect(mock.notice).toHaveBeenCalledWith(expect.objectContaining({ variant: 'error', durationMs: 40_000,
    title: provider === 'JARVIS' ? 'Tu certificado digital está vencido' : 'Tu plan SIIGO está vencido',
  }))
})

it('also warns when entering the plan and payments page directly', () => {
  renderToStaticMarkup(<MemoryRouter initialEntries={['/configuracion/mi-plan-y-pagos']}><SubscriptionExpiryNotice provider="JARVIS" /></MemoryRouter>)
  expect(mock.notice).toHaveBeenCalledTimes(1)
})

it('does not use the expiry of another integration or invent missing dates', () => {
  mock.items = [{ ...base, provider: 'SIIGO' }]
  renderToStaticMarkup(<MemoryRouter><SubscriptionExpiryNotice provider="JARVIS" /></MemoryRouter>)
  expect(mock.notice).not.toHaveBeenCalled()
  mock.items = [{ ...base, expiresAt: null }]
  renderToStaticMarkup(<MemoryRouter><SubscriptionExpiryNotice provider="JARVIS" /></MemoryRouter>)
  expect(mock.notice).not.toHaveBeenCalled()
})
