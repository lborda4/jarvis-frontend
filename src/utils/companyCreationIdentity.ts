import { COMPANY_PERSON_TYPE } from '../types/admin'

export type CompanyCreationDocumentType = 'NIT' | 'CC'
export interface CompanyPersonalNames { firstName: string; secondName: string; firstSurname: string; secondSurname: string }
export const emptyCompanyPersonalNames = (): CompanyPersonalNames => ({ firstName: '', secondName: '', firstSurname: '', secondSurname: '' })
export const defaultCompanyPersonType = (documentType: CompanyCreationDocumentType) => documentType === 'CC' ? COMPANY_PERSON_TYPE.NATURAL_PERSON : COMPANY_PERSON_TYPE.LEGAL_ENTITY
const cleanName = (value: string) => value.trim().replace(/\s+/g, ' ')

export function companyCreationName(documentType: CompanyCreationDocumentType, businessName: string, names: CompanyPersonalNames): string {
  if (documentType === 'NIT') return cleanName(businessName)
  if (!names.firstName.trim() || !names.firstSurname.trim()) return ''
  return [names.firstName, names.secondName, names.firstSurname, names.secondSurname].map(cleanName).filter(Boolean).join(' ')
}
