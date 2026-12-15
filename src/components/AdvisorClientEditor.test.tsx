import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import AdvisorClientEditor, { AdvisorClientTokenField } from './AdvisorClientEditor'
import { canRenewAdvisorClient } from '../utils/advisorClientRenewal'
import type { AdminCompanyListItem } from '../types/admin'

afterEach(() => vi.useRealTimers())
const company = (endsAt: string | null) => ({ id: 'client', name: 'Empresa', subscriptionDueDate: '2099-01-01', integrations: [{ active: true, provider: 'JARVIS', jarvisCertificateTerm: endsAt ? { startsAt: '2025-01-01T05:00:00Z', endsAt, checkedAt: '2026-01-01T05:00:00Z' } : null }] }) as AdminCompanyListItem

it('muestra la terminación del token guardado y ofrece cambiarlo sin usar la máscara como valor nuevo', () => {
  const html = renderToStaticMarkup(<AdvisorClientTokenField hasToken hint="**1234" value="" onChange={() => {}} disabled={false} loading={false} />)
  expect(html).toMatch(/<input[^>]*type="text"[^>]*readOnly=""[^>]*value="\*\*1234"/)
  expect(html).toContain('Cambiar token')
  expect(html).not.toContain('type="password"')
})
it('mantiene el campo protegido y editable cuando aún no hay token configurado', () => {
  const html = renderToStaticMarkup(<AdvisorClientTokenField hasToken={false} hint={null} value="" onChange={() => {}} disabled={false} loading={false} />)
  expect(html).toContain('type="password"')
  expect(html).not.toContain('readOnly=""')
  expect(html).not.toContain('Cambiar token')
})
it('mantiene oculta la credencial si el servidor anterior no devuelve terminación', () => {
  const html = renderToStaticMarkup(<AdvisorClientTokenField hasToken hint={null} value="" onChange={() => {}} disabled={false} loading={false} />)
  expect(html).toContain('value="**"')
})

it('permite editar el correo de bienvenida y reenviarlo junto a las credenciales sin alterar planes ni comisiones', () => {
  const html = renderToStaticMarkup(<AdvisorClientEditor company={company('2099-01-01T05:00:00Z')} onCancel={() => {}} onSaved={() => {}} />)
  expect(html).toContain('Token de NextPyme'); expect(html).toContain('ID de software')
  expect(html).toContain('Correo de bienvenida'); expect(html).toContain('Reenviar correo')
  expect(html).toContain('type="password"')
  expect(html).toContain('<section class="admin-card" aria-labelledby="advisor-client-edit-title">')
  expect(html).not.toContain('role="dialog"')
  expect(html).not.toContain('modal-dialog')
  for (const text of ['Módulos de la renovación', 'Plan seleccionado', 'Tu comisión', 'Vencimiento actual', '>Renovar<']) expect(html).not.toContain(text)
})
it.each([
  ['2026-11-29T05:00:00Z', true], ['2026-11-30T05:00:00Z', true],
  ['2026-12-07T05:00:00Z', true], ['2026-12-08T05:00:00Z', false], [null, false],
])('offers renewal only for expired or soon-to-expire certificates: %s', (endsAt, expected) => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-30T15:00:00Z'))
  expect(canRenewAdvisorClient(company(endsAt))).toBe(expected)
})
