import { describe, expect, it } from 'vitest'
import { colombiaToday, companyTrackingStatus, compareTrackingCompanies, trackingCsvCell, trackingDocumentBalance, trackingBillingMonths, trackingPeriodLabel, trackingDueDate } from './companyTracking'
import type { AdminCompanyListItem, AdminIntegrationItem } from '../types/admin'

describe('seguimiento de empresas', () => {
  const client = (id: string, createdAt: string, dueDate: string | null, clientStatus = 'ACTIVE') => ({ id, createdAt, subscriptionDueDate: dueDate, clientStatus }) as AdminCompanyListItem
  const sortedIds = (clients: AdminCompanyListItem[]) => clients.sort((a, b) => compareTrackingCompanies(a, b, '2026-12-14')).map(c => c.id)
  it('prioriza hoy y los próximos siete días por vencimiento, antes que clientes recientes o pagos pendientes', () => {
    expect(sortedIds([
      client('reciente', '2026-12-14T12:00:00Z', null, 'VERIFY_PAYMENT'),
      client('siete-dias', '2026-01-01T12:00:00Z', '2026-12-21'),
      client('ocho-dias', '2026-12-13T12:00:00Z', '2026-12-22'),
      client('hoy', '2026-02-01T12:00:00Z', '2026-12-14'),
      client('vencido', '2026-12-12T12:00:00Z', '2026-12-13'),
    ])).toEqual(['hoy', 'siete-dias', 'reciente', 'ocho-dias', 'vencido'])
  })
  it('sin próximos vencimientos ordena del más reciente al más antiguo, incluyendo la hora de creación', () => {
    expect(sortedIds([
      client('antiguo', '2026-01-01T12:00:00Z', '2026-12-30', 'VERIFY_PAYMENT'),
      client('mañana', '2026-12-14T12:00:00Z', null),
      client('tarde', '2026-12-14T18:00:00Z', '2026-01-01'),
    ])).toEqual(['tarde', 'mañana', 'antiguo'])
  })
  it('desempata el mismo vencimiento por creación reciente y deja las fechas inválidas al final', () => {
    expect(sortedIds([
      client('invalido', 'invalid', null),
      client('antiguo', '2026-01-01T12:00:00Z', '2026-12-15'),
      client('reciente', '2026-12-14T12:00:00Z', '2026-12-15'),
    ])).toEqual(['reciente', 'antiguo', 'invalido'])
  })
  it('usa el certificado de Jarvis aunque la fecha calculada de la empresa sea diferente', () => {
    const company = { subscriptionDueDate: '2028-12-01', integrations: [{ provider: 'JARVIS', jarvisCertificateTerm: { startsAt: '2025-11-22T03:00:00Z', endsAt: '2026-11-22T03:00:00Z', checkedAt: '2026-01-01T15:00:00Z' } } as AdminIntegrationItem] }
    expect(trackingDueDate(company)).toBe('2026-11-21')
    expect(companyTrackingStatus(company, '2026-11-22')).toBe('OVERDUE')
    expect(trackingDueDate({ ...company, integrations: [{ provider: 'JARVIS' } as AdminIntegrationItem] })).toBeNull()
    expect(trackingDueDate({ ...company, integrations: [{ provider: 'SIIGO' } as AdminIntegrationItem] })).toBeNull()
  })
  it('no clasifica como vencida una empresa sin certificado aunque tenga una fecha antigua calculada', () => {
    const company = { subscriptionDueDate: '2020-01-01', integrations: [{ provider: 'JARVIS', active: true } as AdminIntegrationItem] }
    expect(trackingDueDate(company)).toBeNull()
    expect(companyTrackingStatus(company, '2026-11-30')).toBe('UNCONFIGURED')
    expect(trackingDueDate({ ...company, integrations: [{ ...company.integrations[0], jarvisCertificateTerm: { startsAt: '', endsAt: 'invalid', checkedAt: '' } }] })).toBeNull()
  })
  it('reutiliza el certificado guardado de Siigo para mostrar y clasificar el vencimiento', () => {
    const company = { integrations: [{ provider: 'SIIGO', active: true, jarvisCertificateTerm: { startsAt: '2026-12-16T03:00:00Z', endsAt: '2027-12-16T03:00:00Z', checkedAt: '2026-12-16T12:00:00Z' } } as AdminIntegrationItem] }
    expect(trackingDueDate(company)).toBe('2027-12-15')
    expect(companyTrackingStatus(company, '2027-12-15')).toBe('DUE_TODAY')
    expect(trackingDueDate({ integrations: [{ ...company.integrations[0], active: false }] })).toBeNull()
  })
  it('muestra los meses configurados y conserva los periodos antiguos', () => {
    expect(trackingBillingMonths({ billingCycle: 'MONTHLY' })).toBe(1)
    expect(trackingBillingMonths({ billingCycle: 'ANNUAL' })).toBe(12)
    expect(trackingBillingMonths({})).toBeNull()
    expect(trackingPeriodLabel({ billingMonths: 3, billingCycle: 'ANNUAL' })).toBe('3 meses')
    expect(trackingPeriodLabel({ billingMonths: 1 })).toBe('1 mes')
    expect(trackingPeriodLabel({ billingCycle: 'ANNUAL' })).toBe('12 meses')
    expect(trackingPeriodLabel({})).toBe('Sin definir')
  })
  it('distingue cupos agotados, sin límite y saldos no informados', () => {
    const integration = {} as AdminIntegrationItem
    expect(trackingDocumentBalance(integration)).toBe('—')
    integration.documentQuota = { documentLimit: 50, documentsUsed: 50, remaining: 0 }
    expect(trackingDocumentBalance(integration)).toBe('0')
    integration.documentQuota = { documentLimit: 2000, documentsUsed: 500, remaining: 1500 }
    expect(trackingDocumentBalance(integration)).toBe('1.500')
    integration.documentQuota = { documentLimit: null, documentsUsed: 500, remaining: null }
    expect(trackingDocumentBalance(integration)).toBe('Sin límite')
  })
  it.each([
    [null, 'UNCONFIGURED'], ['2026-09-30', 'OVERDUE'], ['2026-10-01', 'DUE_TODAY'],
    ['2026-10-08', 'DUE_SOON'], ['2026-10-09', 'CURRENT'], ['not-a-date', 'UNCONFIGURED'],
  ])('clasifica vencimiento %s', (subscriptionDueDate, expected) => {
    expect(companyTrackingStatus({ subscriptionDueDate }, '2026-10-01')).toBe(expected)
  })
  it('usa el día de Colombia y no el del equipo del administrador', () => {
    expect(colombiaToday(new Date('2026-10-02T02:00:00Z'))).toBe('2026-10-01')
  })
  it('protege la exportación frente a fórmulas y escapa comillas', () => {
    expect(trackingCsvCell('=HYPERLINK("url")')).toBe('"\'=HYPERLINK(""url"")"')
    expect(trackingCsvCell('Empresa "A"')).toBe('"Empresa ""A"""')
  })
})
