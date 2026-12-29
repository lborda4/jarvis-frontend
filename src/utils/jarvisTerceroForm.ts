import {
  JARVIS_DOCUMENT_TYPE,
  JARVIS_ENTITY_TYPE,
  type CreateJarvisTerceroRequest,
  type JarvisEntityType,
  type JarvisTercero,
} from '../types/jarvis'
import { documentIdentificationValue } from './jarvisDocumentIdentifications'

export function entityTypeFromDocumentType(
  documentType?: string | null,
): JarvisEntityType {
  return documentType === JARVIS_DOCUMENT_TYPE.NIT
    ? JARVIS_ENTITY_TYPE.LEGAL_ENTITY
    : JARVIS_ENTITY_TYPE.NATURAL_PERSON
}

export function terceroToForm(tercero: JarvisTercero): CreateJarvisTerceroRequest {
  return {
    is_non_resident: tercero.is_non_resident ?? null,
    ...(tercero.type_document_identification_id != null ? { type_document_identification_id: tercero.type_document_identification_id } : {}),
    branch_code: tercero.branch_code ?? 0,
    document_type: tercero.document_type ? documentIdentificationValue({ id: 0, code: tercero.document_type, name: '' }) : 'NIT',
    document_number: tercero.document_number,
    name: tercero.name,
    check_digit: tercero.check_digit ?? '',
    entity_type: tercero.entity_type ?? undefined,
    tax_regime: tercero.tax_regime ?? undefined,
    tax_responsibility: tercero.tax_responsibility,
    municipality_id: tercero.municipality_id ?? undefined,
    type_regime_id: tercero.type_regime_id ?? undefined,
    email: tercero.email ?? '',
    copy_emails: tercero.copy_emails?.slice() ?? [],
    phone: tercero.phone ?? '',
    address: tercero.address ?? '',
  }
}
