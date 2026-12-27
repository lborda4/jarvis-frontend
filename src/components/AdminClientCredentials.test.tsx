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

it.each(['JARVIS', 'SIIGO'])('permite consultar el certificado de %s con el token guardado sin exigir ID de software', provider => {
  const company = { id: 'company', name: 'Cliente', nit: '901987654', nextPymeToken: 'private-company-token', idSoftware: null, integrations: [{ provider, active: true }] } as AdminCompanyListItem
  const html = renderToStaticMarkup(<AdminClientCredentials company={company} onUpdated={() => {}} />)
  expect(html).toContain('Sin consultar.')
  expect(html).toContain('901987654')
  expect(html).toContain('el token de NextPyme guardado de esta misma empresa')
  expect(html).not.toContain('private-company-token')
  const button = html.match(/<button[^>]*>Actualizar fecha de vencimiento<\/button>/)?.[0]
  expect(button).toBeTruthy()
  expect(button).not.toContain('disabled')
})

it.each(['demo', 'inactive', 'no-integration'])('bloquea la consulta real de certificado para %s', kind => {
  const company = { id: 'company', name: 'Cliente', isDemo: kind === 'demo', integrations: kind === 'no-integration' ? [] : [{ provider: 'JARVIS', active: kind !== 'inactive' }] } as AdminCompanyListItem
  const html = renderToStaticMarkup(<AdminClientCredentials company={company} onUpdated={() => {}} />)
  expect(html.match(/<button[^>]*>Actualizar fecha de vencimiento<\/button>/)?.[0]).toContain('disabled')
})
