import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import SessionBillingNotices from './SessionBillingNotices'
import type { SessionBillingStatus } from '../types/sessionBillingStatus'

const mock = vi.hoisted(() => ({ billingStatus: null as SessionBillingStatus | null, notice: vi.fn() }))
vi.mock('../context/SubscriptionAccessContext', () => ({ useSubscriptionAccess: () => ({ billingStatus: mock.billingStatus }) }))
vi.mock('./DocumentNotice', () => ({ default: (props: { title: string }) => { mock.notice(props); return <aside>{props.title}</aside> } }))
beforeEach(() => { mock.notice.mockClear(); mock.billingStatus = null })

it('muestra un solo aviso a la vez y prioriza documentos agotados frente a la resolución próxima a vencer', () => {
  const future = new Date(Date.now() + 5 * 86_400_000)
  mock.billingStatus = { companyId: 'company', checkedAt: new Date().toISOString(),
    access: [{ provider: 'JARVIS', startsAt: null, expiresAt: null, expired: false, notStarted: false, canWrite: true, daysRemaining: null, status: 'ACTIVE' }],
    documents: [{ provider: 'JARVIS', documentLimit: 100, documentsUsed: 100, remaining: 0 }],
    resolutions: [{ kind: 'electronic_invoice', prefix: 'FV', formNumber: '1876', dateFrom: null, dateTo: future.toISOString().slice(0, 10) }],
  }
  renderToStaticMarkup(<MemoryRouter><SessionBillingNotices /></MemoryRouter>)
  expect(mock.notice).toHaveBeenCalledTimes(1)
  expect(mock.notice).toHaveBeenCalledWith(expect.objectContaining({ title: 'Te has quedado sin documentos disponibles', durationMs: 40_000, onDismiss: expect.any(Function) }))
})

it('no muestra avisos cuando aún no hay resumen de la empresa activa', () => {
  renderToStaticMarkup(<MemoryRouter><SessionBillingNotices /></MemoryRouter>)
  expect(mock.notice).not.toHaveBeenCalled()
})
