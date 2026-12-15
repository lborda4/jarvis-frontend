import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import AdminServiceInvoiceButton from './AdminServiceInvoiceButton'
const auth = vi.hoisted(() => ({ user: { role: 'admin' } }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }))
it('muestra Facturación únicamente al administrador', () => {
  const render = () => renderToStaticMarkup(<AdminServiceInvoiceButton companyId="buyer" source="sale" paymentId="paid-sale" />)
  expect(render()).toContain('Facturación')
  auth.user.role = 'advisor'
  expect(render()).toBe('')
  auth.user.role = 'user'
  expect(render()).toBe('')
  auth.user.role = 'admin'
})
