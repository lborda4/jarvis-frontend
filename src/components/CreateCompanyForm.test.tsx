import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import CreateCompanyForm from './CreateCompanyForm'

it.each([false, true])('inicia con NIT, nombre de empresa y persona jurídica para comercial=%s', advisor => {
  const html = renderToStaticMarkup(<CreateCompanyForm advisor={advisor} plans={[]} cities={[]} topUpCatalog={[]} createCompany={vi.fn()} lookupName={vi.fn()} onCreated={vi.fn()} />)
  expect(html).toContain('Tipo de documento')
  expect(html).toContain('<option value="NIT" selected="">NIT</option>')
  expect(html).toContain('Nombre de la empresa')
  expect(html).toContain('<option value="LEGAL_ENTITY" selected="">Persona jurídica</option>')
  expect(html).not.toContain('Primer apellido')
  expect(html).toContain('Plan independiente o adicional')
  expect(html).toContain('Puedes elegir solo Mekano o añadirlo a otro plan')
})
