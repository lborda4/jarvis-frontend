import { expect, it } from 'vitest'
import { buildCreateAdminPlanRequest, initialAdminPlanDraft } from './adminPlanCreation'

const draft = () => ({ ...initialAdminPlanDraft(), name: ' Nuevo plan ', price: '125000.50' })
it('crea un plan Jarvis completo con términos comerciales y precio numérico', () => {
  expect(buildCreateAdminPlanRequest({ ...draft(), modules: ['BILLING', 'PAYROLL'] })).toEqual({
    name: 'Nuevo plan', product: 'JARVIS', salePriceCop: 125000.5, commissionClass: 'BASIC', documentLimit: 50,
    jarvis: { modules: ['BILLING', 'PAYROLL'], billingMonths: 12, employeeLimit: 2, includesDigitalCertificate: true, includesRadian: true },
  })
})
it('permite nómina y cupos ilimitados sin agregar Radian ni documentos de facturación', () => {
  expect(buildCreateAdminPlanRequest({ ...draft(), modules: ['PAYROLL'], unlimitedEmployees: true })).toMatchObject({ documentLimit: null, jarvis: { employeeLimit: null, includesRadian: false } })
  expect(buildCreateAdminPlanRequest({ ...draft(), unlimitedDocuments: true }).documentLimit).toBeNull()
})
it.each(['SIIGO', 'PURCHASE_DOWNLOADS'] as const)('crea %s sin enviar los términos Jarvis ocultos del formulario', product => {
  const request = buildCreateAdminPlanRequest({ ...draft(), product })
  expect(request.product).toBe(product)
  expect(request).not.toHaveProperty('jarvis')
  if (product === 'SIIGO') expect(request.includedDocumentTypes).toEqual(['PURCHASE_INVOICE', 'SUPPORT_DOCUMENT'])
  else expect(request).not.toHaveProperty('includedDocumentTypes')
})
it.each([
  { name: ' ' }, { price: '' }, { price: '-1' }, { price: '1.234' }, { price: 'Infinity' },
  { documentLimit: '0' }, { documentLimit: '1.5' }, { documentLimit: '2147483648' },
  { modules: [] }, { billingMonths: '0' }, { billingMonths: '1.5' },
])('rechaza datos inválidos %j', invalid => {
  expect(() => buildCreateAdminPlanRequest({ ...draft(), ...invalid })).toThrow()
})
it('exige empleados para nómina y al menos un tipo de documento en Siigo', () => {
  expect(() => buildCreateAdminPlanRequest({ ...draft(), modules: ['PAYROLL'], employeeLimit: '' })).toThrow('Empleados')
  expect(() => buildCreateAdminPlanRequest({ ...draft(), product: 'SIIGO', includedDocumentTypes: [] })).toThrow('tipo de documento')
})
