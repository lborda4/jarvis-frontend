import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import AdminClientCredentials from './AdminClientCredentials'
import type { AdminCompanyListItem } from '../types/admin'

it('muestra la fecha real del certificado en Colombia al recibir la configuración guardada', () => {
  const company = { id: 'company', name: 'Cliente', integrations: [{ provider: 'JARVIS', active: true, jarvisCertificateTerm: { startsAt: '2026-01-02T03:00:00Z', endsAt: '2027-01-02T03:00:00Z', checkedAt: '2026-12-16T12:00:00Z' } }] } as AdminCompanyListItem
  const html = renderToStaticMarkup(<AdminClientCredentials company={company} onUpdated={() => {}} />)
  expect(html).toContain('Vencimiento del certificado digital:')
  expect(html).toContain('01/01/2027')
})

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
