import type {
  AuthSession,
  AuthTokens,
  AuthUser,
  LoginRequest,
  RefreshTokenRequest,
  RegisterRequest,
} from '../types/auth'
import {
  AUTH_FORGOT_PASSWORD_ENDPOINT,
  AUTH_LOGIN_ENDPOINT,
  AUTH_ME_ENDPOINT,
  AUTH_RESET_PASSWORD_ENDPOINT,
  AUTH_REFRESH_ENDPOINT,
  AUTH_REGISTER_ENDPOINT,
  AUTH_REGISTRATION_POLICY_ENDPOINT,
  AUTH_RUT_PARSE_ENDPOINT,
  AUTH_SWITCH_COMPANY_ENDPOINT,
} from '../constants/authEndpoints'
import type { ParseRutResponse } from '../types/admin'
import {
  extractAuthSession,
  extractAuthTokens,
  extractAuthUser,
  extractAuthCompanies,
} from '../utils/authTokens'
import { apiClient } from './apiClient'
import { cachedQuery } from './queryCache'
import { isPanelPath } from '../utils/panelScope'
import { AUTH_ADVISOR_REGISTER_ENDPOINT } from '../constants/authEndpoints'
import { clearTokens, getRefreshToken, setTokens } from './authStorage'

function toAuthSession(data: unknown): AuthSession {
  const session = extractAuthSession(data)

  if (!session) {
    throw new Error('La respuesta de autenticación no incluyó tokens válidos.')
  }

  return session
}

export async function login(request: LoginRequest): Promise<AuthSession> {
  const response = await apiClient.post(AUTH_LOGIN_ENDPOINT, request)
  const session = toAuthSession(response.data)

  setTokens(session.tokens)

  return session
}

export async function requestPasswordReset(email: string): Promise<void> {
  await apiClient.post(AUTH_FORGOT_PASSWORD_ENDPOINT, { email })
}

export async function resetPassword(token: string, password: string): Promise<void> {
  await apiClient.post(AUTH_RESET_PASSWORD_ENDPOINT, { token, password })
}

export async function register(request: RegisterRequest): Promise<AuthSession> {
  const { advisorRegistration, ...payload } = request
  const response = await apiClient.post(advisorRegistration ? AUTH_ADVISOR_REGISTER_ENDPOINT : AUTH_REGISTER_ENDPOINT, payload)
  const session = toAuthSession(response.data)

  setTokens(session.tokens)

  return session
}

export async function fetchAdvisorRegistration(registrationToken: string): Promise<{ name: string; email: string }> {
  return (await apiClient.post(`${AUTH_ADVISOR_REGISTER_ENDPOINT}/preview`, { registrationToken })).data
}

export async function fetchRegistrationPolicy(registrationToken: string): Promise<import('../types/auth').RegistrationLinkInfo> {
  return (await apiClient.post<import('../types/auth').RegistrationLinkInfo>(AUTH_REGISTRATION_POLICY_ENDPOINT, { registrationToken })).data
}

export interface AccountantInvitations { limit: number; emails: string[]; remaining: number }
export async function fetchAccountantInvitations(signal?: AbortSignal): Promise<AccountantInvitations> {
  return (await apiClient.get<AccountantInvitations>('/auth/company/accountant-invitations', { signal })).data
}
export async function inviteAccountant(email: string): Promise<{ status: 'SENT' | 'FAILED'; message: string }> {
  return (await apiClient.post<{ status: 'SENT' | 'FAILED'; message: string }>('/auth/company/invite-accountant', { email })).data
}

export async function parseRegistrationRut(
  file: File,
): Promise<ParseRutResponse> {
  const formData = new FormData()
  formData.append('file', file)

  const response = await apiClient.post<ParseRutResponse>(
    AUTH_RUT_PARSE_ENDPOINT,
    formData,
  )

  return response.data
}

export async function switchCompany(companyId: string): Promise<AuthSession> {
  const response = await apiClient.post(AUTH_SWITCH_COMPANY_ENDPOINT, {
    companyId,
  })
  const session = toAuthSession(response.data)

  setTokens(session.tokens)

  return session
}

export async function refreshSession(
  refreshTokenOverride?: string,
): Promise<AuthTokens> {
  const refreshToken = refreshTokenOverride ?? getRefreshToken()

  if (!refreshToken) {
    throw new Error('No hay refresh token disponible.')
  }

  const payload: RefreshTokenRequest = { refreshToken, ...(isPanelPath() ? { context: 'panel' as const } : {}) }
  const response = await apiClient.post(AUTH_REFRESH_ENDPOINT, payload)
  const tokens = extractAuthTokens(response.data)

  if (!tokens) {
    clearTokens()
    throw new Error('No se pudo renovar la sesión.')
  }

  setTokens(tokens)
  return tokens
}

export async function fetchCurrentUser(): Promise<{
  user: AuthUser
  companies: AuthSession['companies']
}> {
  const response = await apiClient.get(isPanelPath() ? AUTH_ME_ENDPOINT + '?context=panel' : AUTH_ME_ENDPOINT)

  const user = extractAuthUser(response.data)

  if (!user) {
    throw new Error('No se pudo obtener la información del usuario.')
  }

  return {
    user,
    companies: extractAuthCompanies(response.data),
  }
}

export function logout(): void {
  clearTokens()
}

/** Se consulta al abrir el selector, nunca al iniciar la sesión del panel. */
export function fetchAvailableCompanies(options?: { force?: boolean }): Promise<AuthSession['companies']> {
  return cachedQuery('auth:companies', options?.force ? 0 : 60_000, async () =>
    (await apiClient.get<{ companies: AuthSession['companies'] }>('/auth/companies')).data.companies)
}
