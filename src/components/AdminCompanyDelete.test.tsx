import { beforeEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import AdminCompanyDelete from './AdminCompanyDelete'
import type { AdminCompanyListItem } from '../types/admin'
const user = vi.hoisted(() => ({ role: 'user' }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user }) }))
const company = { id: 'client', name: 'Cliente', nit: '900123456' } as AdminCompanyListItem
beforeEach(() => { user.role = 'user' })
it.each(['user', 'advisor'])('hides deletion for %s', role => {
  user.role = role
  expect(renderToStaticMarkup(<AdminCompanyDelete company={company} onDeleted={() => {}} />)).toBe('')
})
it('offers permanent deletion only to admins and protects the Jarvis issuer', () => {
  user.role = 'admin'
  expect(renderToStaticMarkup(<AdminCompanyDelete company={company} onDeleted={() => {}} />)).toContain('Eliminar empresa</button>')
  const html = renderToStaticMarkup(<AdminCompanyDelete company={{ ...company, nit: '902086460' }} onDeleted={() => {}} />)
  expect(html).toContain('principal de Jarvis no se puede eliminar')
  expect(html).not.toContain('Eliminar empresa</button>')
})
