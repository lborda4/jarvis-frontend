import type { CreateAdminPlanRequest, ElectronicDocumentType } from '../types/admin'
import { customCommissionPercentage } from './planCommission'
import type { JarvisModule } from '../types/companyModules'

export interface AdminPlanDraft {
  name: string; product: CreateAdminPlanRequest['product']; price: string;
  commissionClass: CreateAdminPlanRequest['commissionClass']; commissionPercentage: string; documentLimit: string; unlimitedDocuments: boolean;
  modules: JarvisModule[]; employeeLimit: string; unlimitedEmployees: boolean; billingMonths: string;
  includesDigitalCertificate: boolean; includesRadian: boolean; includedDocumentTypes: ElectronicDocumentType[]
}
export const initialAdminPlanDraft = (): AdminPlanDraft => ({
  name: '', product: 'JARVIS', price: '', commissionClass: 'BASIC', commissionPercentage: '', documentLimit: '50', unlimitedDocuments: false,
  modules: ['BILLING'], employeeLimit: '2', unlimitedEmployees: false, billingMonths: '12',
  includesDigitalCertificate: true, includesRadian: true, includedDocumentTypes: ['PURCHASE_INVOICE', 'SUPPORT_DOCUMENT'],
})
function capacity(value: string, unlimited: boolean, label: string): number | null {
  if (unlimited) return null
  const number = Number(value)
  if (!value.trim() || !Number.isInteger(number) || number < 1 || number > 2147483647) throw new Error(`${label}: indica un entero mayor que cero.`)
  return number
}
export function buildCreateAdminPlanRequest(draft: AdminPlanDraft): CreateAdminPlanRequest {
  const name = draft.name.trim(), salePriceCop = Number(draft.price)
  if (!name || name.length > 255) throw new Error('Indica un nombre de hasta 255 caracteres.')
  if (!draft.price.trim() || !Number.isFinite(salePriceCop) || salePriceCop < 0 || salePriceCop > 999999999999.99 || Math.abs(Math.round(salePriceCop * 100) / 100 - salePriceCop) > 0.0000001) throw new Error('Indica un precio en COP mayor o igual a cero, con máximo dos decimales.')
  if (!['JARVIS', 'SIIGO', 'PURCHASE_DOWNLOADS'].includes(draft.product)) throw new Error('Selecciona un producto válido.')
  if (!['BASIC', 'PLUS', 'PRO', 'CUSTOM'].includes(draft.commissionClass)) throw new Error('Selecciona una clase de comisión.')
  const isJarvis = draft.product === 'JARVIS', billing = draft.modules.includes('BILLING'), payroll = draft.modules.includes('PAYROLL')
  const request: CreateAdminPlanRequest = { name, product: draft.product, salePriceCop, commissionClass: draft.commissionClass,
    documentLimit: isJarvis && !billing ? null : capacity(draft.documentLimit, draft.unlimitedDocuments, 'Documentos incluidos') }
  if (draft.commissionClass === 'CUSTOM') request.commissionPercentage = customCommissionPercentage(draft.commissionPercentage)
  if (isJarvis) {
    if (!draft.modules.length || draft.modules.some(module => !['BILLING', 'PAYROLL'].includes(module))) throw new Error('Selecciona Facturación, Nómina o ambos módulos.')
    const billingMonths = Number(draft.billingMonths)
    if (!draft.billingMonths.trim() || !Number.isInteger(billingMonths) || billingMonths < 1 || billingMonths > 1200) throw new Error('Indica una periodicidad de entre 1 y 1200 meses.')
    request.jarvis = { modules: [...new Set(draft.modules)], billingMonths,
      employeeLimit: payroll ? capacity(draft.employeeLimit, draft.unlimitedEmployees, 'Empleados incluidos') : null,
      includesDigitalCertificate: draft.includesDigitalCertificate, includesRadian: billing && draft.includesRadian }
  } else if (draft.product === 'SIIGO') {
    if (!draft.includedDocumentTypes.length || draft.includedDocumentTypes.some(type => !['PURCHASE_INVOICE', 'SUPPORT_DOCUMENT'].includes(type))) throw new Error('Selecciona al menos un tipo de documento de Siigo.')
    request.includedDocumentTypes = [...new Set(draft.includedDocumentTypes)]
  }
  return request
}

