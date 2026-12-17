import { describe, expect, it } from 'vitest'
import type { SessionBillingStatus } from '../types/sessionBillingStatus'
import { extractAuthUser } from './authTokens'
import { extractSessionBillingStatus, sessionBillingNotices } from './sessionBillingStatus'

const now = new Date('2026-12-16T15:00:00Z')
const status = (): SessionBillingStatus => ({ companyId: 'company', checkedAt: now.toISOString(),
  access: [{ provider: 'JARVIS', startsAt: '2025-12-26T15:00:00Z', expiresAt: '2026-12-26T15:00:00Z', expired: false, notStarted: false, canWrite: true, daysRemaining: 10, status: 'ACTIVE' }],
  resolutions: [{ kind: 'electronic_invoice', prefix: 'FV', formNumber: '1876', dateFrom: '2025-12-26', dateTo: '2026-12-26' }],
  documents: [{ provider: 'JARVIS', documentLimit: 100, documentsUsed: 90, remaining: 10 }],
})

describe('avisos del resumen de login', () => {
  it('incluye certificado/plan, resolución seleccionada y documentos bajos, con fecha y acciones', () => {
    const notices = sessionBillingNotices(status(), now)
    expect(notices).toHaveLength(3)
    expect(notices[0].message).toContain('El plan vence junto con el certificado')
    expect(notices[1]).toMatchObject({ variant: 'warning', message: expect.stringContaining('prefijo FV, vence en 10 días'), action: 'Revisar resolución' })
    expect(notices[1].message).toContain('26/12/2026')
    expect(notices[2].message).toContain('10 documentos disponibles de 100')
  })

  it.each([[11, 0], [10, 1], [1, 1], [0, 1], [-1, 1]])('avisa con %s días para vencer, incluyendo vencidas', (days, count) => {
    const snapshot = status(); snapshot.access = []; snapshot.documents = []
    const date = new Date(Date.parse('2026-12-16T12:00:00Z') + days * 86_400_000).toISOString().slice(0, 10)
    snapshot.resolutions[0].dateTo = date
    const notices = sessionBillingNotices(snapshot, now)
    expect(notices).toHaveLength(count)
    if (count) expect(notices[0].variant).toBe(days < 0 ? 'error' : 'warning')
    if (days === 0) expect(notices[0].message).toContain('vence hoy')
  })

  it('mantiene la resolución vigente hasta terminar su último día en Colombia', () => {
    const snapshot = status(); snapshot.access = []; snapshot.documents = []; snapshot.resolutions[0].dateTo = '2026-12-16'
    expect(sessionBillingNotices(snapshot, new Date('2026-12-17T04:59:59Z'))[0].message).toContain('vence hoy')
    expect(sessionBillingNotices(snapshot, new Date('2026-12-17T05:00:00Z'))[0].variant).toBe('error')
  })

  it.each([null, '', 'invalid', '2026-02-30'])('no inventa alertas para vigencia desconocida o inválida: %s', dateTo => {
    const snapshot = status(); snapshot.access = []; snapshot.documents = []; snapshot.resolutions[0].dateTo = dateTo
    expect(sessionBillingNotices(snapshot, now)).toEqual([])
  })

  it('prioriza errores, distingue agotados y no alerta por saldos amplios o ilimitados', () => {
    const snapshot = status(); snapshot.documents[0].remaining = 0
    expect(sessionBillingNotices(snapshot, now)[0]).toMatchObject({ variant: 'error', title: 'Te has quedado sin documentos disponibles' })
    snapshot.documents[0].remaining = 11
    expect(sessionBillingNotices(snapshot, now).filter(item => item.id.startsWith('documents:'))).toEqual([])
    snapshot.documents[0].documentLimit = null; snapshot.documents[0].remaining = null
    expect(sessionBillingNotices(snapshot, now).filter(item => item.id.startsWith('documents:'))).toEqual([])
  })

  it('prioriza la renovación del certificado y plan frente a recargas de un plan vencido', () => {
    const snapshot = status(); snapshot.documents[0].remaining = 0
    const notices = sessionBillingNotices(snapshot, new Date('2026-12-26T15:00:00Z'))
    expect(notices[0].title).toBe('Tu certificado digital está vencido')
    expect(notices.filter(item => item.id.startsWith('documents:'))).toEqual([])
  })

  it('preserva el resumen al parsear login y /me sin aceptar datos de otra empresa ni campos privados', () => {
    const billingStatus = { ...status(), secret: 'private-token' }
    const user = extractAuthUser({ user: { id: 'user', name: 'Client', email: 'user@example.test', company: { id: 'company', name: 'Client', nit: '901485265' }, billingStatus } })
    expect(user?.billingStatus).toEqual(status())
    expect(JSON.stringify(user?.billingStatus)).not.toContain('private-token')
    expect(extractSessionBillingStatus(billingStatus, 'foreign')).toBeUndefined()
    expect(extractSessionBillingStatus(undefined, 'company')).toBeUndefined()
  })
})
