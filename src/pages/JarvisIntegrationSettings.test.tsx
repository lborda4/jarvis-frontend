import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import JarvisIntegrationSettings from './JarvisIntegrationSettings'
import { useJarvisIntegrationSettings } from '../hooks/useJarvisIntegrationSettings'
import { COMPANY_PERSON_TYPE } from '../types/admin'

vi.mock('../hooks/useJarvisIntegrationSettings', () => ({ useJarvisIntegrationSettings: vi.fn() }))
vi.mock('../components/AuthCompanyDisplay', () => ({ default: () => null }))
vi.mock('../components/CompanyLogoSettings', () => ({ default: () => null }))
vi.mock('../components/InvoiceAppearanceSettings', () => ({ default: () => null }))
vi.mock('../components/InviteAccountant', () => ({ default: () => null }))
vi.mock('../components/AdminBillingEnvironmentSettings', () => ({ default: () => null }))
vi.mock('../components/AdminPayrollNumberingSettings', () => ({ default: () => null }))

const base = {
  hasCompany: true, businessName: 'Empresa SAS', tradeName: 'Mi negocio',
  personType: COMPANY_PERSON_TYPE.LEGAL_ENTITY, givenNames: '', surnames: '',
  isNaturalPerson: false, hasValidIdentity: true,
  economicActivity: '4923', country: 'Colombia', department: 'Cundinamarca', municipality: 'Soacha',
  city: 'Soacha', email: 'persona@example.com', address: 'Calle 1', phone: '3001234567',
  taxRegime: '49', vatRegime: 'non_vat_responsible', taxResponsibility: 'R-99-PN',
  taxRegimeOptions: [{ id: 11, code: '48', name: 'Responsable de IVA' }, { id: 12, code: '49', name: 'No responsable de IVA' }],
  taxResponsibilityOptions: [{ id: 117, code: 'R-99-PN', name: 'No responsable' }],
  isBusy: false, isSaving: false, rutWarnings: [], steps: [{ id: 'company' }], activeStepId: 'company',
  isStepComplete: () => false, isStepUnlocked: () => true,
}

const resolutionSetup = {
  steps: [{ id: 'company' }, { id: 'resolutions' }], activeStepId: 'resolutions',
  hasPurchaseInvoiceAccess: true, hasSupportDocumentAccess: true,
  selectedInvoiceResolutionId: 'invoice', selectedSupportResolutionId: 'support',
  invoiceResolutionOptions: [{ id: 'invoice', prefix: 'FE', formNumber: '123', fromNumber: 100, toNumber: 500 }],
  supportResolutionOptions: [{ id: 'support', prefix: 'DS', formNumber: '456', fromNumber: 1, toNumber: 100 }],
  invoiceResolution: { fromNumber: '100', toNumber: '500', nextConsecutive: '248', consecutiveMode: 'automatic', manualConsecutive: '' },
  supportResolution: { fromNumber: '1', toNumber: '100', nextConsecutive: '12', consecutiveMode: 'automatic', manualConsecutive: '' },
}

function render(overrides: Record<string, unknown> = {}) {
  vi.mocked(useJarvisIntegrationSettings).mockReturnValue({ ...base, ...overrides } as unknown as ReturnType<typeof useJarvisIntegrationSettings>)
  return renderToStaticMarkup(<MemoryRouter><JarvisIntegrationSettings /></MemoryRouter>)
}

describe('identidad en la configuración de Jarvis', () => {
  beforeEach(() => vi.clearAllMocks())
  it('usa solo los dos regímenes de la tabla maestra y selecciona por código, no por ID', () => {
    const html = render()
    expect(html).toContain('<option value="48">Responsable de IVA</option>')
    expect(html).toContain('<option value="49" selected="">No responsable de IVA</option>')
    expect(html).not.toContain('Régimen común')
    expect(html).not.toContain('Régimen especial')
    expect(html).not.toContain('Régimen simplificado')
    expect(html).not.toContain('id="jarvis-vat-regime"')
    expect(html).toContain('value="R-99-PN" selected=""')
  })
  it('impide guardar sin las tablas maestras y muestra el error de consulta', () => {
    const html = render({ taxRegimeOptions: [], taxResponsibilityOptions: [], taxCatalogError: 'NextPyme no disponible' })
    expect(html).toContain('role="alert"')
    expect(html).toContain('Reintentar consulta')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Guardar y continuar/)
  })
  it('no muestra pasos ni avisos de facturación para una empresa solo de nómina', () => {
    const html = render({ showSetupRequiredNotice: true })
    expect(html).toContain('usar Jarvis con nómina')
    expect(html).not.toContain('Factura de Venta permanecerán bloqueados')
    expect(html).not.toContain('jarvis-step-panel-resolutions')
  })

  it('pide razón social para persona jurídica y conserva el nombre comercial', () => {
    const html = render()
    expect(html).toContain('id="jarvis-business-name"')
    expect(html).not.toContain('id="jarvis-given-names"')
    expect(html).toContain('id="jarvis-trade-name"')
    expect(html).toContain('value="Mi negocio"')
  })

  it('pide nombres y apellidos para persona natural y conserva el nombre comercial', () => {
    const html = render({ personType: COMPANY_PERSON_TYPE.NATURAL_PERSON, isNaturalPerson: true, givenNames: 'JUAN CAMILO', surnames: 'PEREZ GOMEZ' })
    expect(html).not.toContain('id="jarvis-business-name"')
    expect(html).toContain('id="jarvis-given-names"')
    expect(html).toContain('id="jarvis-surnames"')
    expect(html).toContain('value="JUAN CAMILO"')
    expect(html).toContain('value="PEREZ GOMEZ"')
    expect(html).toContain('id="jarvis-trade-name"')
    expect(html).toContain('value="Mi negocio"')
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Guardar y continuar/)
  })

  it('impide guardar una persona natural con identidad incompleta', () => {
    const html = render({ personType: COMPANY_PERSON_TYPE.NATURAL_PERSON, isNaturalPerson: true, hasValidIdentity: false })
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Guardar y continuar/)
  })

  it('espera a que termine la lectura del RUT para permitir guardar', () => {
    expect(render({ isBusy: true, isParsingRut: true })).toMatch(/<button[^>]*disabled=""[^>]*>Guardar y continuar/)
  })
})

describe('consecutivo al asignar resoluciones', () => {
  it('ofrece los botones Automático y Manual y usa automático por defecto sin pedir un número', () => {
    const html = render(resolutionSetup)
    expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*>Automático<\/button>/)
    expect(html).toMatch(/<button[^>]*aria-pressed="false"[^>]*>Manual<\/button>/)
    expect(html).toContain('Próximo consecutivo automático: 248')
    expect(html).not.toContain('id="jarvis-resolution-electronic_invoice-consecutive"')
    expect(html).not.toContain('id="jarvis-resolution-support_document-consecutive"')
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Guardar resoluciones/)
  })
  it('muestra un consecutivo independiente por tipo con límites autorizados y permite guardar', () => {
    const html = render({ ...resolutionSetup,
      invoiceResolution: { ...resolutionSetup.invoiceResolution, consecutiveMode: 'manual', manualConsecutive: '248' },
      supportResolution: { ...resolutionSetup.supportResolution, consecutiveMode: 'manual', manualConsecutive: '12' },
    })
    expect(html).toContain('id="jarvis-resolution-electronic_invoice-consecutive"')
    expect(html).toContain('id="jarvis-resolution-support_document-consecutive"')
    expect(html).toMatch(/<input[^>]*min="100"[^>]*max="500"[^>]*value="248"/)
    expect(html).toContain('Rango autorizado: 100–500')
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Guardar resoluciones/)
    expect(html).not.toContain('role="alert"')
  })
  it.each(['99', '501'])('muestra inmediatamente el error de %s y bloquea guardar', manualConsecutive => {
    const html = render({ ...resolutionSetup, invoiceResolution: { ...resolutionSetup.invoiceResolution, consecutiveMode: 'manual', manualConsecutive } })
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain('id="jarvis-resolution-electronic_invoice-consecutive-error"')
    expect(html).toContain('El consecutivo debe estar entre 100 y 500.')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Guardar resoluciones/)
  })
  it('valida documento soporte aunque el consecutivo de factura sea válido', () => {
    const html = render({ ...resolutionSetup, supportResolution: { ...resolutionSetup.supportResolution, consecutiveMode: 'manual', manualConsecutive: '101' } })
    expect(html).toContain('id="jarvis-resolution-support_document-consecutive-error"')
    expect(html).toContain('El consecutivo debe estar entre 1 y 100.')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Guardar resoluciones/)
  })
  it('permite guardar manual vacío usando el próximo consecutivo automático', () => {
    const html = render({ ...resolutionSetup, invoiceResolution: { ...resolutionSetup.invoiceResolution, consecutiveMode: 'manual', manualConsecutive: '' } })
    expect(html).toContain('Si lo dejas vacío, se usará el próximo consecutivo: 248.')
    expect(html).toContain('placeholder="248"')
    expect(html).not.toContain('aria-invalid="true"')
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Guardar resoluciones/)
  })
  it('ignora un manual anterior fuera del rango al elegir automático', () => {
    const html = render({ ...resolutionSetup, invoiceResolution: { ...resolutionSetup.invoiceResolution, manualConsecutive: '999' } })
    expect(html).not.toContain('aria-invalid="true"')
    expect(html).not.toContain('consecutivo debe estar entre')
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Guardar resoluciones/)
  })
  it('oculta el campo del tipo sin resolución seleccionada y permite guardar el otro', () => {
    const html = render({ ...resolutionSetup, selectedSupportResolutionId: '', supportResolution: { fromNumber: '', toNumber: '', nextConsecutive: '' } })
    expect(html).not.toContain('id="jarvis-resolution-support_document-consecutive"')
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Guardar resoluciones/)
  })
})
