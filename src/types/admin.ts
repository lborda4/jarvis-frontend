export const INTEGRATION_PROVIDER = {
  SIIGO: 'SIIGO',
  JARVIS: 'JARVIS',
  BOLD: 'BOLD',
} as const

export type IntegrationProvider =
  (typeof INTEGRATION_PROVIDER)[keyof typeof INTEGRATION_PROVIDER]

export const COMPANY_PERSON_TYPE = {
  NATURAL_PERSON: 'NATURAL_PERSON',
  LEGAL_ENTITY: 'LEGAL_ENTITY',
} as const

export type CompanyPersonType =
  (typeof COMPANY_PERSON_TYPE)[keyof typeof COMPANY_PERSON_TYPE]

export const SUBSCRIPTION_STATUS = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  CANCELLED: 'CANCELLED',
} as const

export type SubscriptionStatus =
  (typeof SUBSCRIPTION_STATUS)[keyof typeof SUBSCRIPTION_STATUS]

export const ELECTRONIC_DOCUMENT_TYPE = {
  PURCHASE_INVOICE: 'PURCHASE_INVOICE',
  SUPPORT_DOCUMENT: 'SUPPORT_DOCUMENT',
} as const

export type ElectronicDocumentType =
  (typeof ELECTRONIC_DOCUMENT_TYPE)[keyof typeof ELECTRONIC_DOCUMENT_TYPE]

export interface AdminCompanyResponsible {
  name: string
  phone: string
  email: string
}

export interface AdminPlan {
  commissionClass?: 'BASIC' | 'PLUS' | 'PRO' | 'CUSTOM' | null
  commissionPercentage?: number | null
  salePriceCop?: number | null
  commercialTerms?: {
    priceCop: number
    billingMonths: number
    employeeLimit: number | null
    modules: import('./companyModules').JarvisModule[]
    includesDigitalCertificate: boolean
    includesRadian: boolean
  } | null
  id: string
  name: string
  code: string
  provider: IntegrationProvider
  documentLimit: number | null
  includedDocumentTypes: ElectronicDocumentType[]
}

export interface CreateAdminPlanRequest {
  name: string
  product: 'JARVIS' | 'SIIGO' | 'PURCHASE_DOWNLOADS'
  documentLimit: number | null
  salePriceCop: number
  commissionClass: 'BASIC' | 'PLUS' | 'PRO' | 'CUSTOM'
  commissionPercentage?: number | null
  includedDocumentTypes?: ElectronicDocumentType[]
  jarvis?: Omit<NonNullable<AdminPlan['commercialTerms']>, 'priceCop'>
}

export interface AdminIntegrationItem {
  jarvisDocumentCycle?: { id: string; startedAt: string } | null
  jarvisCertificateTerm?: { startsAt: string; endsAt: string; checkedAt: string } | null
  pendingInitialDocuments?: number
  topUpOperations?: AdminJarvisTopUpOperation[]
  commercialTopUps?: AdminJarvisTopUp[]
  documentQuota?: {
    documentLimit: number | null
    documentsUsed: number
    remaining: number | null
  }
  id: string
  provider: IntegrationProvider
  active: boolean
  subscriptionStatus: SubscriptionStatus | null
  subscriptionStartedAt: string | null
  includedDocumentTypes: ElectronicDocumentType[]
  plan: AdminPlan | null
}

export interface AdminJarvisTopUp {
  commissionClass?: 'BASIC' | 'PLUS' | 'PRO'
  code: string
  name: string
  kind: 'DOCUMENTS' | 'PAYROLL_EMPLOYEES'
  units: number
  priceCop: number
}

export interface AdminJarvisTopUpOperation {
  cycleId?: string
  id: string
  periodStart: string
  createdAt: string
  status: 'PROCESSING' | 'APPLIED' | 'FAILED' | 'UNCERTAIN'
  topUps: AdminJarvisTopUp[]
}

export interface AdminCommercialActivity {
  id: string
  kind: 'PAYMENT' | 'COMMENT'
  createdAt: string
  text?: string
  amountCop?: number | null
  planName?: string
  provider?: string
}

export interface AdminCompanyDetails { company: AdminCompanyListItem; activity: AdminCommercialActivity[] }

export interface ApplyAdminJarvisTopUpResponse extends UpdateIntegrationSubscriptionResponse {
  operation: AdminJarvisTopUpOperation
}

export interface AdminCompanyListItem {
  isDemo?: boolean
  clientStatus?: import('../utils/clientLifecycle').ClientStatus | null
  advisorId?: string | null
  registrationEmail?: string | null
  jarvisModules?: import('./companyModules').JarvisModule[] | null
  email?: string | null
  commercial?: string | null
  billingCycle?: 'MONTHLY' | 'ANNUAL' | null
  billingMonths?: number | null
  subscriptionDueDate?: string | null
  trackingPeriodStart?: string | null
  trackingLastPaidAt?: string | null
  id: string
  nit: string
  name: string
  description: string | null
  aiRules?: string[]
  personType: CompanyPersonType | null
  responsible: AdminCompanyResponsible | null
  createdAt: string
  inviteCode: string
  nextPymeToken: string | null
  technicalKey: string | null
  idSoftware?: string | null
  cityCode: string | null
  cityName: string | null
  integrations: AdminIntegrationItem[]
}

export interface AdminAdvisor {
  id: string
  name: string
  email: string
  commissionType: 'FIXED' | 'PERCENT'
  commissionValue: number | null
  registered: boolean
  active: boolean
  lastDeliveryStatus: 'SENT' | 'FAILED' | null
  lastInvitedAt: string | null
  clients: Array<{ id: string; name: string; nit: string }>
}
export interface AdminAdvisorInput { name: string; email?: string; commissionType: AdminAdvisor['commissionType']; commissionValue: number | null }
export interface AdvisorConversionUser {
  id: string
  name: string
  email: string
  role: 'user' | 'admin' | 'advisor'
  active: boolean
  advisorId: string | null
  canConvert: boolean
  reason: string | null
}
export interface AdvisorAccessDelivery { status: 'SENT' | 'FAILED'; message: string }

export interface AdminCityOption {
  code: string
  name: string
}

export interface ListAdminCitiesResponse {
  items: AdminCityOption[]
}

export interface LookupAdminCompanyNameResponse {
  name: string | null
}

export interface ListAdminCompaniesResponse {
  items: AdminCompanyListItem[]
}

export interface ListAdminPlansResponse {
  items: AdminPlan[]
}

export interface CreateAdminCompanyRequest {
  addonCodes?: string[]
  registrationEmail?: string
  jarvisModules?: import('./companyModules').JarvisModule[]
  commercial?: string
  billingCycle?: 'MONTHLY' | 'ANNUAL'
  billingMonths?: number
  nit: string
  name: string
  description?: string
  personType: CompanyPersonType
  responsible?: AdminCompanyResponsible
  integrations: IntegrationProvider[]
  siigoPlanId?: string
  jarvisPlanId?: string
  jarvisTopUpCodes?: string[]
  includedDocumentTypes?: ElectronicDocumentType[]
  jarvisCredentials?: JarvisCredentialsSeed
  cityCode?: string
  cityName?: string
  /** Token Bearer propio de la empresa para NextPyme (independiente de
   * jarvisCredentials.tokenNextPyme) — si se omite, la consulta de factura
   * de compra por CUFE usa el token global. */
  nextPymeToken?: string
  technicalKey?: string
}

export interface JarvisCredentialsSeed {
  business_name?: string
  trade_name?: string
  tax_regime?: string
  vat_regime?: string
  tax_responsibility?: string
  economic_activity?: string
  country?: string
  department?: string
  municipality?: string
  city?: string
  email?: string
  address?: string
  phone?: string
  idSoftware?: string
  technicalKey?: string
  tokenNextPyme?: string
}

export interface CreateAdminCompanyResponse {
  company: AdminCompanyListItem
  welcome?: { status: 'SENT' | 'FAILED'; message: string }
}

export interface RegenerateCompanyInviteCodeResponse {
  company: AdminCompanyListItem
}

export interface UpdateIntegrationSubscriptionRequest {
  topUpCodes?: string[]
  planId?: string
  subscriptionStatus?: SubscriptionStatus
  includedDocumentTypes?: ElectronicDocumentType[]
  restartSubscription?: boolean
}

export interface UpdateIntegrationSubscriptionResponse {
  company?: AdminCompanyListItem
  integration: AdminIntegrationItem
}

export interface UpdateCompanyNextPymeTokenRequest {
  nextPymeToken: string | null
}

export interface UpdateCompanyNextPymeTokenResponse {
  company: AdminCompanyListItem
}

export interface UpdateCompanyTechnicalKeyRequest {
  technicalKey: string | null
}

export interface UpdateCompanyTechnicalKeyResponse {
  company: AdminCompanyListItem
}

export interface UpdateCompanyCityRequest {
  cityCode: string | null
  cityName: string | null
}

export interface UpdateCompanyCityResponse {
  company: AdminCompanyListItem
}

export interface UpdateCompanyDescriptionRequest {
  aiRules?: string[]
  description: string | null
}

export interface UpdateCompanyDescriptionResponse {
  company: AdminCompanyListItem
}

export interface ParsedRutJarvisCredentials {
  person_type?: CompanyPersonType
  given_names?: string | null
  surnames?: string | null
  business_name: string | null
  trade_name: string | null
  tax_regime: string | null
  vat_regime: string | null
  tax_responsibility: string | null
  economic_activity: string | null
  country: string | null
  department: string | null
  municipality: string | null
  city: string | null
  email: string | null
  address: string | null
  phone: string | null
}

export interface ParsedRutData {
  nit: string
  verificationDigit: string | null
  name: string
  personType: CompanyPersonType
  address: string | null
  email: string | null
  phone: string | null
  responsibleName: string | null
  jarvisCredentials: ParsedRutJarvisCredentials
  warnings: string[]
}

export interface ParseRutResponse {
  data: ParsedRutData
}

/** Forma tal cual la devuelve GET /payments/binded-terminals de Bold. */
export interface BoldTerminal {
  terminal_model: string
  terminal_serial: string
  status: string
  name: string
}

export interface BoldBindedTerminalsResponse {
  payload: {
    available_terminals: BoldTerminal[]
  }
  errors: unknown[]
}

/** Caja SIIGO ya mapeada a un datáfono Bold — mismo registro que después
 * usará la extensión de Chrome, ver SiigoBoldCashRegister en el backend. */
export interface BoldCashRegister {
  id: string
  cashRegisterName: string
  boldTerminalId: string
}

export interface ListBoldCashRegistersResponse {
  items: BoldCashRegister[]
}

export interface UpsertBoldCashRegisterRequest {
  id?: string
  companyId: string
  cashRegisterName: string
  boldTerminalId: string
}

export interface UpsertBoldCashRegisterResponse {
  item: BoldCashRegister
}


export interface AdminBoldCredentialsStatus {
  identityKey: string
  hasSecretKey: boolean
}
export interface SaveAdminBoldCredentialsRequest {
  identityKey: string
  secretKey?: string
}
