import type {
  CreateAdminPlanRequest,
  AdminPlan,
  AdminJarvisTopUp,
  AdminBoldCredentialsStatus,
  SaveAdminBoldCredentialsRequest,
  BoldBindedTerminalsResponse,
  CreateAdminCompanyRequest,
  CreateAdminCompanyResponse,
  ListAdminCitiesResponse,
  ListAdminCompaniesResponse,
  ListAdminPlansResponse,
  ListBoldCashRegistersResponse,
  LookupAdminCompanyNameResponse,
  ParseRutResponse,
  RegenerateCompanyInviteCodeResponse,
  UpdateCompanyCityRequest,
  UpdateCompanyCityResponse,
  UpdateCompanyDescriptionRequest,
  UpdateCompanyDescriptionResponse,
  UpdateCompanyNextPymeTokenRequest,
  UpdateCompanyNextPymeTokenResponse,
  UpdateCompanyTechnicalKeyRequest,
  UpdateCompanyTechnicalKeyResponse,
  UpdateIntegrationSubscriptionRequest,
  UpdateIntegrationSubscriptionResponse,
  UpsertBoldCashRegisterRequest,
  UpsertBoldCashRegisterResponse,
} from '../types/admin'
import type { IntegrationProvider } from '../types/admin'
import { isAxiosError } from 'axios'
import { apiClient } from './apiClient'
import { cachedQuery, companyQueryKey, invalidateQueryCache, QUERY_STALE_MS } from './queryCache'

const ADMIN_COMPANIES_ENDPOINT = '/admin/companies'

export async function deleteAdminCompany(companyId: string, confirmationNit: string): Promise<{ deletedCompanyId: string; message: string }> {
  const { data } = await apiClient.delete<{ deletedCompanyId: string; message: string }>(
    `${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}`, { data: { confirmationNit } },
  )
  for (const prefix of ['auth:companies', 'admin:companies', 'admin:company-details', 'admin:advisors', 'advisor:dashboard', 'advisor:commissions', `company:${companyId}`]) invalidateQueryCache(prefix)
  return data
}

export interface CompanyWelcomeResponse {
  status: 'SENT' | 'FAILED'
  message: string
}

export interface AdminPayrollNumberingStatus {
  complete: boolean
  registered?: string[]
  applied?: string[]
  ranges: Array<{ typeDocumentId: 9 | 10; prefix: 'NI' | 'NA'; from: number; to: number; configured: boolean; nextConsecutive: number; issue: string | null }>
}

export async function fetchAdminPayrollNumbering(companyId: string): Promise<AdminPayrollNumberingStatus> {
  return (await apiClient.get<AdminPayrollNumberingStatus>(`${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/jarvis/payroll-numbering`)).data
}

export async function configureAdminPayrollNumbering(companyId: string): Promise<AdminPayrollNumberingStatus> {
  return (await apiClient.put<AdminPayrollNumberingStatus>(`${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/jarvis/payroll-numbering`, {})).data
}

export interface AdminBillingEnvironmentStatus {
  environment: 1 | 2 | null
  pending: boolean
  canRestoreProduction: boolean
  resolution: { prefix: string; nextConsecutive: number; formNumber: string } | null
}

export async function fetchAdminBillingEnvironment(companyId: string): Promise<AdminBillingEnvironmentStatus> {
  return (await apiClient.get<AdminBillingEnvironmentStatus>(`${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/jarvis/billing-environment`)).data
}

export async function configureAdminBillingEnvironment(companyId: string, environment: 1 | 2): Promise<AdminBillingEnvironmentStatus> {
  const result = (await apiClient.put<AdminBillingEnvironmentStatus>(`${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/jarvis/billing-environment`, { environment })).data
  invalidateQueryCache(companyQueryKey(['jarvis', 'credentials-status']))
  return result
}
export async function sendCompanyWelcome(companyId: string, email: string): Promise<CompanyWelcomeResponse> {
  const { data } = await apiClient.post<CompanyWelcomeResponse>(`${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/welcome`, { email })
  for (const prefix of ['admin:companies', 'admin:company-details', 'advisor:dashboard']) invalidateQueryCache(prefix)
  return data
}

export async function updateCompanyJarvisModules(companyId: string, jarvisModules: import('../types/companyModules').JarvisModule[]): Promise<CreateAdminCompanyResponse> {
  return (await apiClient.patch<CreateAdminCompanyResponse>(`${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/jarvis-modules`, { jarvisModules })).data
}

export async function fetchAdminDocumentPackage(companyId: string): Promise<{ data: unknown }> {
  return (await apiClient.get<{ data: unknown }>(`${ADMIN_COMPANIES_ENDPOINT}/${companyId}/nextpyme/package`)).data
}

export async function assignAdminDocumentPackage(companyId: string, request: { documents: number }): Promise<{ data: unknown }> {
  return (await apiClient.put<{ data: unknown }>(`${ADMIN_COMPANIES_ENDPOINT}/${companyId}/nextpyme/package`, request)).data
}

export async function refreshAdminCompanyCertificate(companyId: string): Promise<CreateAdminCompanyResponse> {
  try {
    const { data } = await apiClient.post<CreateAdminCompanyResponse>(
      `${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/nextpyme/certificate/refresh`, {},
    )
    for (const prefix of ['admin:companies', 'admin:company-details', 'advisor:dashboard']) invalidateQueryCache(prefix)
    return data
  } catch (failure) {
    if (isAxiosError(failure)) {
      // Only translate our explicit error codes; never expose remote bodies, tokens or database errors.
      const code = failure.response?.data?.code
      if (code === 'CERTIFICATE_LOOKUP_FAILED') {
        const reasons: Record<string, string> = {
          AUTHORIZATION: 'La consulta de certificados fue rechazada por autorización. Revisa los permisos del token de NextPyme de JARVIS COLOMBIA para esa consulta.',
          NOT_FOUND: 'La consulta de certificados devolvió HTTP 404. Revisa la ruta configurada del servicio.',
          INVALID_RESPONSE: 'El servicio respondió, pero no devolvió una fecha de certificado en el formato esperado. Revisa el diagnóstico del backend.',
          NETWORK_ERROR: 'No se recibió respuesta al consultar el certificado. Revisa la conexión y la disponibilidad del servicio.',
          INVALID_NIT: 'El NIT guardado de esta empresa no tiene un formato válido para consultar el certificado.',
          PROVIDER_REJECTED: 'El servicio respondió HTTP 200, pero rechazó la consulta (success: false) y no entregó un certificado válido. Revisa el motivo de rechazo en el diagnóstico del backend.',
          CERTIFICATE_NOT_FOUND: 'El servicio informa que no encuentra el certificado para el NIT consultado. Revisa el registro del certificado de esta empresa en el servicio.',
          COMPANY_NOT_FOUND: 'El servicio informa que no encuentra la empresa de la consulta. Revisa el NIT registrado en el servicio.',
          RATE_LIMIT: 'El servicio indicó que se alcanzó el límite de consultas. Espera antes de volver a intentar.',
        }
        const reason = failure.response?.data?.certificateReason
        const status = failure.response?.data?.upstreamStatus
        const httpStatus = typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599 ? status : null
        const message = reason === 'HTTP_ERROR'
          ? `La consulta de certificados devolvió un error HTTP${httpStatus ? ` ${httpStatus}` : ''}. Revisa la disponibilidad del servicio.`
          : typeof reason === 'string' && Object.hasOwn(reasons, reason) ? reasons[reason] : 'No se pudo consultar el certificado. Intenta nuevamente o revisa los registros del backend.'
        throw new Error(message, { cause: failure })
      }
      if (code === 'CERTIFICATE_SAVE_FAILED') throw new Error('No se pudo confirmar el guardado del vencimiento. Revisa el backend y sus migraciones antes de volver a consultar.', { cause: failure })
    }
    throw failure
  }
}

export async function updateCompanyIdSoftware(companyId: string, request: { idSoftware: string | null }): Promise<CreateAdminCompanyResponse> {
  return (await apiClient.patch<CreateAdminCompanyResponse>(`${ADMIN_COMPANIES_ENDPOINT}/${companyId}/id-software`, request)).data
}

export async function selectAdminCompanyIntegration(companyId: string, provider: IntegrationProvider): Promise<CreateAdminCompanyResponse> {
  return (await apiClient.patch<CreateAdminCompanyResponse>(
    `${ADMIN_COMPANIES_ENDPOINT}/${companyId}/integrations/${provider}/select`,
  )).data
}

export async function addAdminCompanyIntegration(companyId: string, provider: IntegrationProvider): Promise<CreateAdminCompanyResponse> {
  return (await apiClient.post<CreateAdminCompanyResponse>(
    `${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/integrations/${provider}`,
  )).data
}

export async function fetchAdminCompanyDetails(companyId: string): Promise<import('../types/admin').AdminCompanyDetails> {
  return cachedQuery('admin:company-details:' + companyId, 60_000, async () => (await apiClient.get<import('../types/admin').AdminCompanyDetails>(`${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/details`)).data)
}

export async function addAdminCompanyComment(companyId: string, text: string): Promise<import('../types/admin').AdminCompanyDetails> {
  return (await apiClient.post<import('../types/admin').AdminCompanyDetails>(`${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/comments`, { text })).data
}

export async function updateAdminCompanyProfile(companyId: string, request: { name: string; responsible: import('../types/admin').AdminCompanyResponsible | null; commercial?: string | null; advisorId?: string | null; expectedAdvisorId?: string | null; registrationEmail?: string }): Promise<import('../types/admin').AdminCompanyDetails> {
  const response = await apiClient.patch<import('../types/admin').AdminCompanyDetails>(`${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/profile`, request)
  for (const prefix of ['admin:advisors', 'admin:companies', 'admin:company-details', 'advisor:dashboard', 'advisor:commissions']) invalidateQueryCache(prefix)
  return response.data
}

export async function updateCompanyTracking(companyId: string, request: { commercial: string | null; billingMonths: number; paymentReceived?: boolean; expectedDueDate?: string | null; expectedJarvisCycleId?: string | null; expectedLastPaidAt?: string | null }) {
  const { data } = await apiClient.patch<CreateAdminCompanyResponse>(`${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/tracking`, request)
  return data.company
}
const ADMIN_PLANS_ENDPOINT = '/admin/plans'

export async function deleteAdminPlan(planId: string): Promise<void> {
  await apiClient.delete(`${ADMIN_PLANS_ENDPOINT}/${encodeURIComponent(planId)}`)
  invalidateQueryCache('admin:plans')
  invalidateQueryCache('advisor:catalog')
}

export async function createAdminPlan(request: CreateAdminPlanRequest): Promise<AdminPlan> {
  const { data } = await apiClient.post<{ plan: AdminPlan }>(ADMIN_PLANS_ENDPOINT, request)
  return data.plan
}
export async function fetchAdminJarvisTopUps(): Promise<{ items: AdminJarvisTopUp[] }> {
  return cachedQuery('admin:top-ups', QUERY_STALE_MS.sessionCatalogs,
    async () => (await apiClient.get<{ items: AdminJarvisTopUp[] }>('/admin/jarvis/top-ups')).data)
}
export async function updateAdminPlan(planId: string, request: { name: string; documentLimit: number | null; commissionClass?: AdminPlan['commissionClass']; commissionPercentage?: number | null; salePriceCop?: number | null }): Promise<AdminPlan> {
  const { data } = await apiClient.patch<{ plan: AdminPlan }>(`${ADMIN_PLANS_ENDPOINT}/${encodeURIComponent(planId)}`, request)
  return data.plan
}
const ADMIN_CITIES_ENDPOINT = '/admin/cities'
const ADMIN_RUT_PARSE_ENDPOINT = '/admin/companies/rut/parse'
const BOLD_BINDED_TERMINALS_ENDPOINT = '/bold/payments/binded-terminals'
const BOLD_CASH_REGISTERS_ENDPOINT = '/bold/cash-registers'

export async function fetchAdminPlans(): Promise<ListAdminPlansResponse> {
  return cachedQuery('admin:plans', QUERY_STALE_MS.sessionCatalogs,
    async () => (await apiClient.get<ListAdminPlansResponse>(ADMIN_PLANS_ENDPOINT)).data)
}

export async function fetchAdminCompanies(): Promise<ListAdminCompaniesResponse> {
  return cachedQuery('admin:companies', QUERY_STALE_MS.companyDirectory,
    async () => (await apiClient.get<ListAdminCompaniesResponse>(ADMIN_COMPANIES_ENDPOINT)).data)
}

export async function createAdminCompany(
  request: CreateAdminCompanyRequest,
): Promise<CreateAdminCompanyResponse> {
  const response = await apiClient.post<CreateAdminCompanyResponse>(
    ADMIN_COMPANIES_ENDPOINT,
    request,
  )

  for (const prefix of ['auth:companies', 'admin:companies', 'admin:advisors', 'advisor:dashboard']) invalidateQueryCache(prefix)
  return response.data
}

export async function parseAdminCompanyRut(file: File): Promise<ParseRutResponse> {
  const formData = new FormData()
  formData.append('file', file)

  const response = await apiClient.post<ParseRutResponse>(
    ADMIN_RUT_PARSE_ENDPOINT,
    formData,
  )

  return response.data
}

export async function regenerateCompanyInviteCode(
  companyId: string,
): Promise<RegenerateCompanyInviteCodeResponse> {
  const response = await apiClient.post<RegenerateCompanyInviteCodeResponse>(
    `${ADMIN_COMPANIES_ENDPOINT}/${companyId}/invite-code/regenerate`,
  )

  return response.data
}

export async function updateCompanyNextPymeToken(
  companyId: string,
  request: UpdateCompanyNextPymeTokenRequest,
): Promise<UpdateCompanyNextPymeTokenResponse> {
  const response = await apiClient.patch<UpdateCompanyNextPymeTokenResponse>(
    `${ADMIN_COMPANIES_ENDPOINT}/${companyId}/nextpyme-token`,
    request,
  )

  return response.data
}

export async function updateCompanyTechnicalKey(
  companyId: string,
  request: UpdateCompanyTechnicalKeyRequest,
): Promise<UpdateCompanyTechnicalKeyResponse> {
  const response = await apiClient.patch<UpdateCompanyTechnicalKeyResponse>(
    `${ADMIN_COMPANIES_ENDPOINT}/${companyId}/technical-key`,
    request,
  )

  return response.data
}

export async function lookupAdminCompanyName(
  nit: string,
): Promise<LookupAdminCompanyNameResponse> {
  const response = await apiClient.get<LookupAdminCompanyNameResponse>(
    `${ADMIN_COMPANIES_ENDPOINT}/lookup-name`,
    { params: { nit } },
  )

  return response.data
}

export async function fetchAdminCities(): Promise<ListAdminCitiesResponse> {
  return cachedQuery('admin:cities', QUERY_STALE_MS.sessionCatalogs,
    async () => (await apiClient.get<ListAdminCitiesResponse>(ADMIN_CITIES_ENDPOINT)).data)
}

export async function updateCompanyDescription(
  companyId: string,
  request: UpdateCompanyDescriptionRequest,
): Promise<UpdateCompanyDescriptionResponse> {
  const response = await apiClient.patch<UpdateCompanyDescriptionResponse>(
    `${ADMIN_COMPANIES_ENDPOINT}/${companyId}/description`,
    request,
  )

  return response.data
}

export async function updateCompanyCity(
  companyId: string,
  request: UpdateCompanyCityRequest,
): Promise<UpdateCompanyCityResponse> {
  const response = await apiClient.patch<UpdateCompanyCityResponse>(
    `${ADMIN_COMPANIES_ENDPOINT}/${companyId}/city`,
    request,
  )

  return response.data
}

/** Consulta los datáfonos usando las credenciales guardadas en el servidor. */
export async function fetchBoldBindedTerminals(
  companyId: string,
): Promise<BoldBindedTerminalsResponse> {
  const response = await apiClient.get<BoldBindedTerminalsResponse>(
    BOLD_BINDED_TERMINALS_ENDPOINT,
    { params: { companyId }, boldAdministration: true },
  )

  return response.data
}

export async function fetchBoldCashRegisters(
  companyId: string,
): Promise<ListBoldCashRegistersResponse> {
  const response = await apiClient.get<ListBoldCashRegistersResponse>(
    `${BOLD_CASH_REGISTERS_ENDPOINT}/${companyId}`,
    { boldAdministration: true },
  )

  return response.data
}

export async function saveBoldCashRegister(
  request: UpsertBoldCashRegisterRequest,
): Promise<UpsertBoldCashRegisterResponse> {
  const response = await apiClient.post<UpsertBoldCashRegisterResponse>(
    BOLD_CASH_REGISTERS_ENDPOINT,
    request,
    { boldAdministration: true },
  )

  return response.data
}

export async function applyAdminJarvisTopUp(companyId: string, request: { operationId: string; topUpCodes: string[] }): Promise<import('../types/admin').ApplyAdminJarvisTopUpResponse> {
  return (await apiClient.post<import('../types/admin').ApplyAdminJarvisTopUpResponse>(
    `${ADMIN_COMPANIES_ENDPOINT}/${encodeURIComponent(companyId)}/jarvis/top-ups`, request,
  )).data
}

export async function updateIntegrationSubscription(
  companyId: string,
  provider: IntegrationProvider,
  request: UpdateIntegrationSubscriptionRequest,
): Promise<UpdateIntegrationSubscriptionResponse> {
  const response =
    await apiClient.patch<UpdateIntegrationSubscriptionResponse>(
      `${ADMIN_COMPANIES_ENDPOINT}/${companyId}/integrations/${provider}/subscription`,
      request,
    )

  invalidateQueryCache(['company', companyId, 'integrations'].join(':'))
  invalidateQueryCache(['company', companyId, 'subscription-access'].join(':'))
  return response.data
}


export async function fetchAdminBoldCredentials(companyId: string): Promise<AdminBoldCredentialsStatus> {
  return (await apiClient.get<AdminBoldCredentialsStatus>(
    ADMIN_COMPANIES_ENDPOINT + '/' + encodeURIComponent(companyId) + '/bold/credentials',
  )).data
}

export async function saveAdminBoldCredentials(
  companyId: string,
  request: SaveAdminBoldCredentialsRequest,
): Promise<AdminBoldCredentialsStatus> {
  return (await apiClient.patch<AdminBoldCredentialsStatus>(
    ADMIN_COMPANIES_ENDPOINT + '/' + encodeURIComponent(companyId) + '/bold/credentials',
    request,
  )).data
}
