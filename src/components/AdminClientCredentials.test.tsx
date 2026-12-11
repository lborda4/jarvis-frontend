import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import AdminClientCredentials from './AdminClientCredentials'
import type { AdminCompanyListItem } from '../types/admin'

it('muestra ambos campos y guarda el token enmascarado con sus últimos cuatro caracteres', () => {
  const company = { id: 'company', name: 'Cliente', nextPymeToken: 'token-privado-1234', idSoftware: 'software-actual' } as AdminCompanyListItem
  const html = renderToStaticMarkup(<AdminClientCredentials company={company} onUpdated={() => {}} />)
  expect(html).toContain('Configuración de NextPyme')
  expect(html).toContain('value="**1234"')
  expect(html).toContain('Cambiar token')
  expect(html).toContain('value="software-actual"')
  expect(html).toContain('Guardar token')
  expect(html).toContain('Guardar ID de software')
  expect(html).not.toContain(company.nextPymeToken)
})

it('permite configurar clientes sin credenciales sin inventar una máscara', () => {
  const company = { id: 'company', name: 'Cliente', nextPymeToken: null, idSoftware: null } as AdminCompanyListItem
  const html = renderToStaticMarkup(<AdminClientCredentials company={company} onUpdated={() => {}} />)
  expect(html).toContain('type="password"')
  expect(html).not.toContain('Cambiar token')
  expect(html).not.toContain('value="**')
})
