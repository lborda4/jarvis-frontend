import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import AdminTracking, { TrackingEditor } from './AdminTracking'
import type { AdminCompanyListItem } from '../types/admin'

const company = (id: string, clientStatus: AdminCompanyListItem['clientStatus'], endsAt: string) => ({
  id, name: id, nit: '900123456', createdAt: '2026-01-01T15:00:00Z', advisorId: 'advisor', clientStatus,
  integrations: [{ id: `integration-${id}`, provider: 'JARVIS', active: true, jarvisCertificateTerm: { endsAt }, plan: { id: 'plan', name: 'Plan anual' } }],
}) as AdminCompanyListItem

it.each([true, false])('deja solo Editar en las acciones del listado de clientes; comercial=%s', advisor => {
  const html = renderToStaticMarkup(<MemoryRouter><AdminTracking advisor={advisor} companies={[company('Cliente', 'ACTIVE', '2099-01-01')]} loading={false} onUpdated={() => {}} onCreate={() => {}} /></MemoryRouter>)
  expect(html).toContain('>Editar</a>')
  expect(html).not.toContain('Reenviar correo')
  expect(html).not.toContain('Enviar correo')
})

it.each([false, true])('ordena próximos vencimientos antes de paginar para admin y comercial=%s', advisor => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-14T17:00:00Z'))
  try {
    const recent = { ...company('Reciente', 'VERIFY_PAYMENT', '2030-01-01'), createdAt: '2026-12-14T12:00:00Z' }
    const companies = [recent, ...Array.from({ length: 10 }, (_, index) => company(`Por-vencer-${index}`, 'ACTIVE', '2026-12-15T12:00:00Z'))]
    const html = renderToStaticMarkup(<MemoryRouter><AdminTracking advisor={advisor} companies={companies} loading={false} onUpdated={() => {}} onCreate={() => {}} /></MemoryRouter>)
    expect(html).toContain('Por-vencer-0</strong>')
    expect(html).not.toContain('Reciente</strong>')
    expect(html).toContain('Siguiente')
  } finally { vi.useRealTimers() }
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
  expect(html).not.toContain('Ya pagó')
  expect(html).toContain('href="/asesor/clientes/Pendiente?edit=credentials#editar-cliente"')
  expect(html).toContain('>Editar</a>')
  expect(html).not.toContain('Siguiente')
})

it('abre directamente la edición del cliente activo sin ofrecer confirmar un pago inexistente', () => {
  const html = renderToStaticMarkup(<MemoryRouter><AdminTracking companies={[company('Activo', 'ACTIVE', '2030-01-01')]} loading={false} onUpdated={() => {}} onCreate={() => {}} /></MemoryRouter>)
  expect(html).toContain('href="/admin/clientes/Activo?edit=profile#editar-cliente"')
  expect(html).not.toContain('Confirmar pago')
  expect(html).not.toContain('Ya pagó')
})

it.each(['advisor', null])('muestra Ya pagó en admin para clientes por verificar, con asesor=%s', advisorId => {
  const pending = { ...company('Pendiente', 'VERIFY_PAYMENT', '2030-01-01'), advisorId }
  const html = renderToStaticMarkup(<MemoryRouter><AdminTracking companies={[pending]} loading={false} onUpdated={() => {}} onCreate={() => {}} /></MemoryRouter>)
  expect(html).toContain('aria-label="Ya pagó: Pendiente"')
  expect(html).toContain('>Ya pagó</button>')
})

it('prepara la confirmación de un pago directo sin registrarlo al abrir el formulario', () => {
  const onSaved = vi.fn()
  const html = renderToStaticMarkup(<MemoryRouter><TrackingEditor inline initialPaymentReceived company={{ ...company('Directo', 'VERIFY_PAYMENT', '2030-01-01'), advisorId: null }} onSaved={onSaved} onClose={() => {}} /></MemoryRouter>)
  expect(html).toContain('>Confirmar pago</h2>')
  expect(html).toContain('value="paid" selected=""')
  expect(onSaved).not.toHaveBeenCalled()
})
