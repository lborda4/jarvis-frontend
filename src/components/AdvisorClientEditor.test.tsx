import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import AdvisorClientEditor from './AdvisorClientEditor'
import { canRenewAdvisorClient } from '../utils/advisorClientRenewal'
import type { AdminCompanyListItem } from '../types/admin'

afterEach(() => vi.useRealTimers())
const company = (endsAt: string | null) => ({ id: 'client', name: 'Empresa', subscriptionDueDate: '2099-01-01', integrations: [{ active: true, provider: 'JARVIS', jarvisCertificateTerm: endsAt ? { startsAt: '2025-01-01T05:00:00Z', endsAt, checkedAt: '2026-01-01T05:00:00Z' } : null }] }) as AdminCompanyListItem

it('keeps editing limited to token and software ID without plan or commission details', () => {
  const html = renderToStaticMarkup(<AdvisorClientEditor company={company('2099-01-01T05:00:00Z')} pending={false} onClose={() => {}} onSaved={() => {}} onRenew={() => {}} />)
  expect(html).toContain('Token de NextPyme'); expect(html).toContain('ID de software')
  expect(html).toContain('type="password"')
  for (const text of ['Módulos de la renovación', 'Plan seleccionado', 'Tu comisión', 'Vencimiento actual', '>Renovar<']) expect(html).not.toContain(text)
})
it.each([
  ['2026-11-29T05:00:00Z', true], ['2026-11-30T05:00:00Z', true],
  ['2026-12-07T05:00:00Z', true], ['2026-12-08T05:00:00Z', false], [null, false],
])('offers renewal only for expired or soon-to-expire certificates: %s', (endsAt, expected) => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-30T15:00:00Z'))
  expect(canRenewAdvisorClient(company(endsAt))).toBe(expected)
  const html = renderToStaticMarkup(<AdvisorClientEditor company={company(endsAt)} pending={false} onClose={() => {}} onSaved={() => {}} onRenew={() => {}} />)
  expect(html.includes('>Renovar<')).toBe(expected)
})
