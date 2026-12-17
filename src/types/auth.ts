export interface AuthCompany {
  isDemo?: boolean
  jarvisModules?: import('./companyModules').JarvisModule[] | null
  id: string
  name: string
  nit: string
}

export interface AuthUser {
  billingStatus?: import('./sessionBillingStatus').SessionBillingStatus | null
  id: string
  name: string
  email: string
  role?: string
  company?: AuthCompany | null
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
}

export interface AuthSession {
  tokens: AuthTokens
  user: AuthUser | null
  companies: AuthCompany[]
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  advisorRegistration?: boolean
  registrationToken: string
  email?: string
  password: string
  acceptPrivacyPolicy: boolean
  acceptedIntegrationPolicyId?: string
}

export interface RegistrationLinkInfo {
  companyId: string
  companyName: string
  email: string
  existingAccount: boolean
  policyId: string
  version: string
}

export interface RefreshTokenRequest {
  context?: 'panel'
  refreshToken: string
}
