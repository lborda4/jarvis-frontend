import { beforeEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import SalesInvoicePage from './SalesInvoicePage'
import type { InvoiceDraftState } from '../types/invoiceDraft'

// Run the page's async draft-loading effect in the server-rendering harness.
// State updates are retained for a second render, without a browser dependency.
const harness = vi.hoisted(() => ({
  cursor: 0,
  state: new Map<number, unknown>(),
  load: undefined as (() => void | (() => void)) | undefined,
  draft: vi.fn(),
  save: vi.fn(),
  activeSupportDraft: vi.fn(),
  rememberSupportDraft: vi.fn(),
}))
vi.mock('react', async importOriginal => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useState: <T,>(initial: T | (() => T)) => {
      const [value] = actual.useState(initial)
      const index = harness.cursor++
      return [harness.state.has(index) ? harness.state.get(index) : value, (next: T | ((previous: T) => T)) => {
        const previous = harness.state.has(index) ? harness.state.get(index) as T : value
        harness.state.set(index, typeof next === 'function' ? (next as (previous: T) => T)(previous) : next)
      }]
    },
    useEffect: (effect: () => void | (() => void), dependencies?: unknown[]) => {
      if (dependencies?.includes('existing-draft') && (dependencies.includes('ELECTRONIC_INVOICE') || dependencies.includes('SUPPORT_DOCUMENT'))) harness.load = effect
    },
  }
})
vi.mock('../context/IntegrationSetupContext', () => ({ useIntegrationSetup: () => ({ isSiigoCompany: false }) }))
vi.mock('../services/activeSupportDraft', () => ({ readActiveSupportDraft: harness.activeSupportDraft, rememberActiveSupportDraft: harness.rememberSupportDraft, clearActiveSupportDraft: vi.fn() }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { company: { id: 'company' } } }) }))
vi.mock('../services/invoiceDraftService', async importOriginal => ({
  ...await importOriginal<typeof import('../services/invoiceDraftService')>(),
  fetchInvoiceDraft: harness.draft,
  saveInvoiceDraft: harness.save,
}))
vi.mock('../services/jarvisService', async importOriginal => ({
  ...await importOriginal<typeof import('../services/jarvisService')>(),
  fetchJarvisCatalogs: async () => ({ taxes: [], paymentForms: [], currencies: [] }),
  fetchJarvisCredentialsStatus: async () => ({ electronicInvoiceResolution: { prefix: 'FE', nextConsecutive: 9 } }),
  fetchJarvisTaxes: async () => ({ items: [] }),
}))
vi.mock('../services/jarvisPaymentMethodService', async importOriginal => ({
  ...await importOriginal<typeof import('../services/jarvisPaymentMethodService')>(),
  fetchJarvisPaymentMethods: async () => ({ items: [] }),
}))

const state: InvoiceDraftState = {
  selectedCustomer: { id: 'customer', name: 'Cliente guardado', document_type: 'NIT', document_number: '900123456', branch_code: 0 },
  customerQuery: 'Cliente guardado', issueDate: '2026-12-10', dueDate: '2026-12-20', currency: 'COP',
  notes: 'Observación del borrador', headNote: '', footNote: '', discountIsPercent: false, generalDiscount: '0',
  lines: [{ id: 'line', productSearch: 'Servicio guardado', code: 'SERV', description: 'Servicio guardado', quantity: '2', unitValue: '100', priceOptions: [], selectedPriceId: '', discount: '0', taxChargeId: '', taxRetentionId: '', taxPercent: '0' }],
  paymentFormId: '1', paymentEntries: [], reteIcaId: '', reteIvaId: '', billingNumber: '', billingUuid: '', billingDate: '', reasonCode: '', reasonDescription: '', seze: '',
}
const render = (supportDocument = false, path = '/factura-venta/nueva?borrador=existing-draft') => {
  harness.cursor = 0
  return renderToStaticMarkup(<MemoryRouter initialEntries={[path]}><SalesInvoicePage supportDocument={supportDocument} /></MemoryRouter>)
}

it('recupera la condición de no residente del borrador de documento soporte', async () => {
  harness.draft.mockResolvedValue({ documentKind: 'SUPPORT_DOCUMENT', state: { ...state, supportNonResident: true }, numbering: { prefix: 'DOC', number: 5, status: 'RESERVED' } })
  render(true)
  harness.load!()
  await vi.waitFor(() => expect([...harness.state.values()]).toContain('Cliente guardado'))
  expect(render(true)).not.toContain('id="support-non-resident"')
  expect([...harness.state.values()]).toContain(true)
  expect(render(true)).not.toContain('Residencia fiscal del proveedor')
})

it.each([true, false, null])('conserva la residencia del tercero (%s) sin mostrarla en documento soporte', async is_non_resident => {
  harness.draft.mockResolvedValue({ documentKind: 'SUPPORT_DOCUMENT', state: { ...state, selectedCustomer: { ...state.selectedCustomer!, is_non_resident }, supportNonResident: false } })
  render(true)
  harness.load!()
  await vi.waitFor(() => expect([...harness.state.values()]).toContain('Cliente guardado'))
  const html = render(true)
  expect([...harness.state.values()]).toContainEqual(expect.objectContaining({ is_non_resident }))
  expect(html).not.toContain('Residencia fiscal del proveedor')
  expect(html).not.toContain('Proveedor no residente fiscal en Colombia')
  expect(html).not.toContain('id="support-non-resident"')
})

it('recupera la tasa aplicada del soporte sin reemplazarla por una referencia nueva', async () => {
  harness.draft.mockResolvedValue({ documentKind: 'SUPPORT_DOCUMENT', state: { ...state, currency: 'USD', exchangeRate: { currency: 'USD', documentDate: state.issueDate, rate: '3678.15', date: '2026-12-09' } }, numbering: { prefix: 'DOC', number: 5, status: 'RESERVED' } })
  render(true); harness.load!()
  await vi.waitFor(() => expect([...harness.state.values()]).toContain('Cliente guardado'))
  const html = render(true)
  expect(html).toContain('value="3678.15"')
  expect(html).toContain('Tasa aplicada (COP por 1 USD)')
})

it('conserva y muestra el correo alternativo al editar un borrador de facturación admin', async () => {
  harness.draft.mockResolvedValue({ documentKind: 'ELECTRONIC_INVOICE', state: { ...state, adminServiceInvoice: true, recipientEmail: 'envio@example.com' }, numbering: { prefix: 'FE', number: 5, status: 'RESERVED' } })
  render()
  harness.load!()
  await vi.waitFor(() => expect([...harness.state.values()]).toContain('Cliente guardado'))
  const html = render()
  expect(html).toContain('Facturación del servicio pagado')
  expect(html).toContain('value="envio@example.com"')
})
beforeEach(() => {
  harness.state.clear()
  harness.load = undefined
  vi.clearAllMocks()
  harness.activeSupportDraft.mockReset()
})

it.each(['RESERVED', 'UNCERTAIN', 'SENDING', 'SENT'])('recupera los datos y el consecutivo de un borrador %s al editarlo', async status => {
  harness.draft.mockResolvedValue({ documentKind: 'ELECTRONIC_INVOICE', state, numbering: { prefix: 'FE', number: 5, formNumber: 'resolution', status } })
  render()
  expect(harness.load).toBeDefined()
  harness.load!()
  await vi.waitFor(() => expect([...harness.state.values()]).toContain('Cliente guardado'))
  const html = render()
  expect(html).toContain('Cliente guardado')
  expect(html).toContain('Servicio guardado')
  expect(html).toContain('Observación del borrador')
  expect(html).toContain('FE-5 (Consecutivo reservado)')
  expect(html.includes('<fieldset disabled=""')).toBe(status !== 'RESERVED')
  expect(html.includes('Puedes consultar sus datos')).toBe(status !== 'RESERVED')
  expect(harness.save).not.toHaveBeenCalled()
})

it('advierte de inmediato si el tercero del borrador tiene NIT sin DV', async () => {
  harness.draft.mockResolvedValue({ documentKind: 'ELECTRONIC_INVOICE', state, numbering: { prefix: 'FE', number: 5, formNumber: 'resolution', status: 'RESERVED' } })
  render()
  harness.load!()
  await vi.waitFor(() => expect([...harness.state.values()]).toContain('Cliente guardado'))
  expect(render()).toContain('Completa o corrige el DV en sus datos antes de enviar la factura.')
})

it.each(['NIT', 'CC', '50'])('advierte del DV ausente en soporte enviado como NIT aunque el tercero sea %s', async document_type => {
  harness.draft.mockResolvedValue({ documentKind: 'SUPPORT_DOCUMENT', state: { ...state, selectedCustomer: { ...state.selectedCustomer!, document_type, check_digit: null } }, numbering: { prefix: 'DS', number: 5, status: 'RESERVED' } })
  render(true)
  harness.load!()
  await vi.waitFor(() => expect([...harness.state.values()]).toContain('Cliente guardado'))
  expect(render(true)).toContain('Completa o corrige el DV en sus datos antes de enviar la factura.')
})

it.each(['RESERVED', 'UNCERTAIN', 'SENDING'])('al volver a soporte recupera el mismo borrador y consecutivo con estado %s sin guardar otro', async status => {
  harness.activeSupportDraft.mockReturnValue('existing-draft')
  harness.draft.mockResolvedValue({ documentKind: 'SUPPORT_DOCUMENT', state, numbering: { prefix: 'DS', number: 37, status } })
  render(true, '/documento-soporte/nuevo')
  harness.load!()
  await vi.waitFor(() => expect([...harness.state.values()]).toContain('Cliente guardado'))
  const html = render(true, '/documento-soporte/nuevo')
  expect(html).toContain('DS-37 (Consecutivo reservado)')
  expect(html.includes('<fieldset disabled=""')).toBe(status !== 'RESERVED')
  expect(harness.draft).toHaveBeenCalledWith('existing-draft')
  expect(harness.save).not.toHaveBeenCalled()
})

it('crear nuevo soporte explicitamente no retoma el borrador anterior', () => {
  harness.activeSupportDraft.mockReturnValue('existing-draft')
  render(true, '/documento-soporte/nuevo?nuevo=1')
  expect(harness.activeSupportDraft).not.toHaveBeenCalled()
  expect(harness.draft).not.toHaveBeenCalled()
  expect(harness.save).not.toHaveBeenCalled()
})
