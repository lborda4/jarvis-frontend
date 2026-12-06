import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import AdminPlans from './AdminPlans'
import CreateCompanyForm from './CreateCompanyForm'
import type { AdminPlan } from '../types/admin'
const token: AdminPlan = { id: 'token', name: 'Tu token', code: 'PURCHASE_DOWNLOADS', provider: 'SIIGO', documentLimit: 100, includedDocumentTypes: ['PURCHASE_INVOICE'] }
it('presenta Tu token en el catálogo de Siigo sin un producto Mis compras', () => {
  const html = renderToStaticMarkup(<AdminPlans plans={[token]} loading={false} onUpdated={vi.fn()} />)
  expect(html).toContain('Tu token')
  expect(html).toContain('Siigo')
  expect(html).not.toContain('Mis compras')
  expect(html).not.toContain('value="PURCHASES"')
})
it('la creación de empresas ofrece solo Siigo, Jarvis y Bold como integraciones', () => {
  const html = renderToStaticMarkup(<CreateCompanyForm plans={[token]} cities={[]} topUpCatalog={[]} createCompany={vi.fn()} lookupName={vi.fn()} onCreated={vi.fn()} />)
  expect(html).toContain('SIIGO')
  expect(html).not.toContain('Mis compras')
  expect(html).not.toContain('PURCHASES')
})
