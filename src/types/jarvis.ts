export const JARVIS_ENTITY_TYPE = {
  NATURAL_PERSON: 'natural_person',
  LEGAL_ENTITY: 'legal_entity',
} as const

export type JarvisEntityType =
  (typeof JARVIS_ENTITY_TYPE)[keyof typeof JARVIS_ENTITY_TYPE]

export const JARVIS_TAX_REGIME = {
  VAT_RESPONSIBLE: '48',
  VAT_NON_RESPONSIBLE: '49',
  SIMPLIFIED: 'simplified',
  COMMON: 'common',
  SPECIAL: 'special',
} as const

export type JarvisTaxRegime =
  (typeof JARVIS_TAX_REGIME)[keyof typeof JARVIS_TAX_REGIME]

export const JARVIS_VAT_REGIME = {
  RESPONSIBLE: 'vat_responsible',
  NON_RESPONSIBLE: 'non_vat_responsible',
} as const

export type JarvisVatRegime =
  (typeof JARVIS_VAT_REGIME)[keyof typeof JARVIS_VAT_REGIME]

export const JARVIS_TAX_RESPONSIBILITY = {
  LARGE_TAXPAYER: 'O-13',
  SELF_WITHHOLDER: 'O-15',
  VAT_WITHHOLDING_AGENT: 'O-23',
  SIMPLE_REGIME: 'O-47',
  NOT_APPLICABLE: 'R-99-PN',
} as const

export type JarvisTaxResponsibility =
  (typeof JARVIS_TAX_RESPONSIBILITY)[keyof typeof JARVIS_TAX_RESPONSIBILITY]

export const JARVIS_DOCUMENT_TYPE = {
  NIT: 'NIT',
  CC: 'CC',
  CE: 'CE',
  PA: 'PA',
} as const

export type JarvisDocumentType =
  (typeof JARVIS_DOCUMENT_TYPE)[keyof typeof JARVIS_DOCUMENT_TYPE] | (string & {})

export interface SaveJarvisCredentialsRequest {
  ica_rate?: number
  person_type?: import('./admin').CompanyPersonType
  given_names?: string
  surnames?: string
  business_name: string
  trade_name?: string
  tax_regime: JarvisTaxRegime
  vat_regime: JarvisVatRegime
  tax_responsibility: string
  economic_activity: string
  country: string
  department: string
  municipality: string
  city: string
  email: string
  address: string
  phone: string
}

export interface SaveJarvisCredentialsResponse {
  success: boolean
  business_name: string
  configured_at: string
}

export interface JarvisSubscriptionPlan {
  id: string
  name: string
  code: string
  documentLimit: number | null
  includedDocumentTypes: string[]
}

export interface JarvisSubscriptionStatus {
  status: 'ACTIVE' | 'SUSPENDED' | 'CANCELLED' | null
  startedAt: string | null
  documentLimit: number | null
  documentsUsed: number
  remaining: number | null
  includedDocumentTypes: string[]
  plan: JarvisSubscriptionPlan | null
}

export interface JarvisDianResolution {
  kind: 'SUPPORT_DOCUMENT' | 'ELECTRONIC_INVOICE' | 'CREDIT_NOTE' | 'DEBIT_NOTE' | 'SUPPORT_CREDIT_NOTE'
  formNumber?: string | null
  nit?: string | null
  checkDigit?: string | null
  businessName?: string | null
  documentTypeLabel: string
  modalityCode?: string | null
  prefix: string
  fromNumber: number
  toNumber: number
  nextConsecutive?: number | null
  requestType?: string | null
  year?: string | null
  authorizedAt?: string | null
  technicalKey?: string | null
  dateFrom?: string | null
  dateTo?: string | null
  configuredAt?: string | null
}

/** Resolución vigente en la DIAN, consultada a NextPyme. No trae `kind`: la
 * DIAN identifica cada rango por prefijo y no distingue factura de documento
 * soporte, así que cuál va en cada tipo lo elige el usuario. */
export interface JarvisAvailableResolution {
  id: string
  prefix: string
  formNumber?: string | null
  fromNumber: number
  toNumber: number
  nextConsecutive?: number | null
  /** Null en documento soporte: la DIAN no le asigna clave técnica. */
  technicalKey?: string | null
  authorizedAt?: string | null
  dateFrom?: string | null
  dateTo?: string | null
  documentTypeLabel?: string | null
  typeDocumentId?: number | null
}

export interface ListJarvisAvailableResolutionsResponse {
  resolutions: JarvisAvailableResolution[]
}

/** Los tipos de documento que emite la integración Jarvis, con su
 * type_document_id de NextPyme y el nombre exacto con el que los reporta.
 * El nombre se usa cuando la respuesta no trae el id; tiene que coincidir
 * completo porque hay tipos vecinos que comparten texto y NO son estos:
 * "Factura electrónica de venta - exportación" (2) y "Nota de Ajuste al
 * Documento Soporte Electrónico" (13). */
export const JARVIS_RESOLUTION_DOCUMENT_TYPES = {
  DEBIT_NOTE: { id: 5, label: 'nota débito' },
  CREDIT_NOTE: { id: 4, label: 'nota crédito' },
  SUPPORT_CREDIT_NOTE: {
    id: 13,
    label: 'nota de ajuste al documento soporte electrónico',
  },
  ELECTRONIC_INVOICE: {
    id: 1,
    label: 'factura electrónica de venta',
  },
  SUPPORT_DOCUMENT: {
    id: 11,
    label: 'documento soporte electrónico',
  },
} as const

function matchesDocumentTypeLabel(
  label: string | null | undefined,
  documentType: (typeof JARVIS_RESOLUTION_DOCUMENT_TYPES)[keyof typeof JARVIS_RESOLUTION_DOCUMENT_TYPES],
): boolean {
  const normalized = label?.trim().toLowerCase() ?? ''
  if (!normalized) {
    return false
  }

  if (documentType.id === JARVIS_RESOLUTION_DOCUMENT_TYPES.SUPPORT_DOCUMENT.id) {
    return (
      normalized.includes('documento soporte') &&
      !normalized.includes('ajuste')
    )
  }

  if (documentType.id === JARVIS_RESOLUTION_DOCUMENT_TYPES.ELECTRONIC_INVOICE.id) {
    return (
      normalized.includes('factura electrónica de venta') &&
      !normalized.includes('exportación')
    )
  }

  return normalized === documentType.label
}

/** true si la resolución pertenece a ese tipo de documento.
 * Los rangos crudos de GetNumberingRange casi nunca traen type_document_id
 * ni el label de NextPyme: en factura vs documento soporte se usa la clave
 * técnica (la DIAN solo se la asigna a la factura electrónica). */
export function isResolutionOfDocumentType(
  resolution: JarvisAvailableResolution,
  documentType: (typeof JARVIS_RESOLUTION_DOCUMENT_TYPES)[keyof typeof JARVIS_RESOLUTION_DOCUMENT_TYPES],
): boolean {
  if (resolution.typeDocumentId != null && resolution.typeDocumentId !== 0) {
    return resolution.typeDocumentId === documentType.id
  }

  if (matchesDocumentTypeLabel(resolution.documentTypeLabel, documentType)) {
    return true
  }

  const hasTechnicalKey = Boolean(resolution.technicalKey?.trim())
  if (documentType.id === JARVIS_RESOLUTION_DOCUMENT_TYPES.SUPPORT_DOCUMENT.id) {
    return !hasTechnicalKey
  }

  if (documentType.id === JARVIS_RESOLUTION_DOCUMENT_TYPES.ELECTRONIC_INVOICE.id) {
    return hasTechnicalKey
  }

  return false
}

export interface JarvisCredentialsStatusResponse {
  ica_rate?: number
  person_type?: import('./admin').CompanyPersonType
  given_names?: string
  surnames?: string
  configured: boolean
  subscription: JarvisSubscriptionStatus
  business_name?: string
  trade_name?: string
  economic_activity?: string
  tax_regime?: JarvisTaxRegime
  vat_regime?: JarvisVatRegime
  tax_responsibility?: string
  country?: string
  department?: string
  municipality?: string
  city?: string
  email?: string
  address?: string
  phone?: string
  configured_at?: string
  supportDocumentResolution?: JarvisDianResolution | null
  debitNoteResolution?: JarvisDianResolution | null
  creditNoteResolution?: JarvisDianResolution | null
  supportCreditNoteResolution?: JarvisDianResolution | null
  electronicInvoiceResolution?: JarvisDianResolution | null
  supportDocumentResolutionConfigured?: boolean
  electronicInvoiceResolutionConfigured?: boolean
}

export interface JarvisTercero {
  is_non_resident?: boolean | null
  type_document_identification_id?: number | null
  branch_code?: number
  payment_method_id?: number | null
  copy_emails?: string[]
  id: string
  document_type: string
  document_number: string
  check_digit: string | null
  name: string
  entity_type: JarvisEntityType | null
  tax_regime: JarvisTaxRegime | null
  tax_responsibility: string
  email: string | null
  phone: string | null
  address: string | null
  municipality_id: number | null
  type_regime_id: number | null
  type_regime_name?: string | null
  created_at: string
  updated_at: string
}

export interface JarvisTercerosListResponse {
  items: JarvisTercero[]
  total: number
}

export interface CreateJarvisTerceroRequest {
  is_non_resident?: boolean | null
  type_document_identification_id?: number
  branch_code?: number
  payment_method_id?: number
  copy_emails?: string[]
  document_type: JarvisDocumentType
  document_number: string
  name: string
  check_digit?: string
  entity_type?: JarvisEntityType
  tax_regime?: JarvisTaxRegime
  tax_responsibility?: string
  email?: string
  phone?: string
  address?: string
  municipality_id?: number
  type_regime_id?: number
}

export interface CreateJarvisTerceroResponse {
  success: boolean
  tercero: JarvisTercero
}

export interface JarvisTerceroPaymentMethod {
  id: number
  code: string
  name: string
}

export interface LookupJarvisTerceroNitResponse {
  found: boolean
  document_number: string
  check_digit: string | null
  name: string | null
  email: string | null
  phone: string | null
  address: string | null
  cityCode?: string | null
  cityName?: string | null
  stateCode?: string | null
  /** ID interno de NextPyme, distinto del código DANE de cityCode. */
  municipalityId?: number | null
}

/** Proveedor distinto (NIT + tipo de documento) pendiente de crear como
 * tercero Jarvis — ya viene enriquecido con NextPyme del lado del backend
 * (ver GET terceros/pending). `document_id` identifica un documento
 * pendiente de ese proveedor, para reanudar su preparación tras crearlo. */
export interface PendingJarvisSupplier {
  document_id: string
  document_type: string
  document_number: string
  name: string | null
  email: string | null
}

export interface ListPendingJarvisSuppliersResponse {
  items: PendingJarvisSupplier[]
}

export interface JarvisTypeLiability {
  id: number
  code: string
  name: string
}

export interface ListJarvisTypeLiabilitiesResponse {
  items: JarvisTypeLiability[]
}

export interface JarvisMunicipality {
  id: number
  code: string | null
  name: string
}

export interface ListJarvisMunicipalitiesResponse {
  items: JarvisMunicipality[]
}

export interface JarvisTypeRegime {
  id: number
  code: string | null
  name: string
}

export interface ListJarvisTypeRegimesResponse {
  items: JarvisTypeRegime[]
}

export interface CreateJarvisTercerosBulkRequestItem {
  document_id: string
  document_type: JarvisDocumentType
  document_number: string
  name: string
  email?: string
}

export interface CreateJarvisTercerosBulkResponse {
  created: number
  skipped: number
}

export const JARVIS_ENTITY_TYPE_OPTIONS: Array<{
  value: JarvisEntityType
  label: string
}> = [
  { value: JARVIS_ENTITY_TYPE.NATURAL_PERSON, label: 'Persona natural' },
  { value: JARVIS_ENTITY_TYPE.LEGAL_ENTITY, label: 'Persona jurídica' },
]

export const JARVIS_TAX_REGIME_OPTIONS: Array<{
  value: JarvisTaxRegime
  label: string
}> = [
    { value: JARVIS_TAX_REGIME.VAT_RESPONSIBLE, label: 'Responsable de IVA' },
    { value: JARVIS_TAX_REGIME.VAT_NON_RESPONSIBLE, label: 'No responsable de IVA' },
]

export const JARVIS_VAT_REGIME_OPTIONS: Array<{
  value: JarvisVatRegime
  label: string
}> = [
  { value: JARVIS_VAT_REGIME.RESPONSIBLE, label: 'Responsable de IVA' },
  {
    value: JARVIS_VAT_REGIME.NON_RESPONSIBLE,
    label: 'No responsable de IVA',
  },
]

export const JARVIS_TAX_RESPONSIBILITY_OPTIONS: Array<{
  value: JarvisTaxResponsibility
  label: string
}> = [
  {
    value: JARVIS_TAX_RESPONSIBILITY.LARGE_TAXPAYER,
    label: 'Gran contribuyente',
  },
  {
    value: JARVIS_TAX_RESPONSIBILITY.SELF_WITHHOLDER,
    label: 'Autorretenedor',
  },
  {
    value: JARVIS_TAX_RESPONSIBILITY.VAT_WITHHOLDING_AGENT,
    label: 'Agente de retención en el impuesto sobre las ventas',
  },
  {
    value: JARVIS_TAX_RESPONSIBILITY.SIMPLE_REGIME,
    label: 'Régimen Simple de Tributación – SIMPLE',
  },
  {
    value: JARVIS_TAX_RESPONSIBILITY.NOT_APPLICABLE,
    label: 'No responsable R-99-PN',
  },
]

export const JARVIS_DOCUMENT_TYPE_OPTIONS: Array<{
  value: JarvisDocumentType
  label: string
}> = [
  { value: JARVIS_DOCUMENT_TYPE.NIT, label: 'NIT' },
  { value: JARVIS_DOCUMENT_TYPE.CC, label: 'Cédula de ciudadanía' },
  { value: JARVIS_DOCUMENT_TYPE.CE, label: 'Cédula de extranjería' },
  { value: JARVIS_DOCUMENT_TYPE.PA, label: 'Pasaporte' },
]

export const JARVIS_TAX_CATEGORY = {
  IMPUESTO: 'IMPUESTO',
  RETENCION: 'RETENCION',
} as const

export type JarvisTaxCategory =
  (typeof JARVIS_TAX_CATEGORY)[keyof typeof JARVIS_TAX_CATEGORY]

/** Sugerencias para el campo "Tipo de impuesto" — texto libre, el usuario
 * puede escribir uno propio (no es un enum cerrado). */
export const JARVIS_TAX_TYPE_SUGGESTIONS = [
  'IVA',
  'Retefuente',
  'ReteICA',
  'ReteIVA',
  'Imconsumo',
  'Bebidas azucaradas',
  'Comestibles ultraprocesados',
] as const

/** ReteICA no lleva tarifa manual (por defecto se divide en mil, pedido
 * explícito) — el formulario oculta el campo Tarifa cuando el "Tipo de
 * impuesto" tipeado coincide con este valor, sin distinguir mayúsculas. */
export function isReteIcaTaxType(taxType: string): boolean {
  return taxType.trim().toLowerCase() === 'reteica'
}

export interface JarvisTax {
  id: string
  category: JarvisTaxCategory
  code: string
  name: string
  tax_type: string
  rate: number | null
  is_active: boolean
  is_in_use: boolean
  created_at: string
  updated_at: string
}

export interface JarvisTaxesListResponse {
  items: JarvisTax[]
  total: number
}

/** El código NO lo elige el cliente (pedido explícito) — lo asigna el
 * backend como numeración interna, y el impuesto nace siempre Activo. */
export interface CreateJarvisTaxRequest {
  category: JarvisTaxCategory
  name: string
  tax_type: string
  rate?: number | null
}

export interface UpdateJarvisTaxRequest {
  category?: JarvisTaxCategory
  code?: string
  name?: string
  tax_type?: string
  rate?: number | null
  is_active?: boolean
}

export interface CreateJarvisTaxResponse {
  success: boolean
  tax: JarvisTax
}

export interface UpdateJarvisTaxResponse {
  success: boolean
  tax: JarvisTax
}

export interface DeleteJarvisTaxResponse {
  success: boolean
}
