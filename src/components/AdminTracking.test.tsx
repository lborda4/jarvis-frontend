import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import AdminTracking, { TrackingEditor } from './AdminTracking'
import type { AdminCompanyListItem } from '../types/admin'

const company = (id: string, clientStatus: AdminCompanyListItem['clientStatus'], endsAt: string) => ({
  id, name: id, nit: '900123456', createdAt: '2026-01-01T15:00:00Z', advisorId: 'advisor', clientStatus,
  integrations: [{ id: `integration-${id}`, provider: 'JARVIS', active: true, jarvisCertificateTerm: { endsAt }, plan: { id: 'plan', name: 'Plan anual' } }],
}) as AdminCompanyListItem

it('puts every client awaiting payment before earlier certificate expirations and keeps all records accessible', () => {
  const companies = [company('Activo', 'ACTIVE', '2020-01-01'), ...Array.from({ length: 10 }, (_, index) => company(`Pendiente-${index}`, 'VERIFY_PAYMENT', '2030-01-01'))]
  const html = renderToStaticMarkup(<MemoryRouter><AdminTracking companies={companies} loading={false} onUpdated={() => {}} onCreate={() => {}} /></MemoryRouter>)
  expect(html).toContain('Pendiente-0</strong>')
  expect(html).not.toContain('Activo</strong>')
  expect(html).toContain('Confirmar pago de Pendiente-0')
  expect(html).toContain('href="/admin/clientes/Pendiente-0?edit=profile#editar-cliente"')
  expect(html).toContain('Siguiente')
})

it('offers administrative payment verification in the editor without the removed sales report', () => {
  const html = renderToStaticMarkup(<MemoryRouter><TrackingEditor inline company={company('Pendiente', 'VERIFY_PAYMENT', '2030-01-01')} onSaved={() => {}} onClose={() => {}} /></MemoryRouter>)
  expect(html).toContain('Pagos del cliente')
  expect(html).toContain('Consultando pagos')
  expect(html).not.toContain('Ventas pendientes de pago')
  expect(html).not.toContain('Ver transferencias reportadas')
})

it('keeps the commercial table free of administrative payment actions', () => {
  const html = renderToStaticMarkup(<MemoryRouter><AdminTracking advisor companies={[company('Pendiente', 'VERIFY_PAYMENT', '2030-01-01')]} loading={false} onUpdated={() => {}} onCreate={() => {}} /></MemoryRouter>)
  expect(html).not.toContain('Confirmar pago')
  expect(html).toContain('href="/asesor/clientes/Pendiente?edit=credentials#editar-cliente"')
  expect(html).toContain('>Editar</a>')
  expect(html).not.toContain('Siguiente')
})

it('abre directamente la edición del cliente activo sin ofrecer confirmar un pago inexistente', () => {
  const html = renderToStaticMarkup(<MemoryRouter><AdminTracking companies={[company('Activo', 'ACTIVE', '2030-01-01')]} loading={false} onUpdated={() => {}} onCreate={() => {}} /></MemoryRouter>)
  expect(html).toContain('href="/admin/clientes/Activo?edit=profile#editar-cliente"')
  expect(html).not.toContain('Confirmar pago')
})
