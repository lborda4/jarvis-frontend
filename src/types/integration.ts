export const INTEGRATION_PROVIDER = {
  SIIGO: 'SIIGO',
  JARVIS: 'JARVIS',
} as const

export type IntegrationProvider =
  (typeof INTEGRATION_PROVIDER)[keyof typeof INTEGRATION_PROVIDER]

export type IntegrationMode = 'siigo' | 'jarvis' | 'purchases' | 'unknown'

export function isSiigoTokenPlanCode(code?: string | null): boolean {
  return code === 'PURCHASE_DOWNLOADS' || Boolean(code?.startsWith('PURCHASE_DOWNLOADS_'))
}

export function resolveIntegrationMode(
  providers: IntegrationProvider[],
  siigoPlanCode?: string | null,
): IntegrationMode {
  if (providers.includes(INTEGRATION_PROVIDER.SIIGO)) {
    return isSiigoTokenPlanCode(siigoPlanCode) ? 'purchases' : 'siigo'
  }

  if (providers.includes(INTEGRATION_PROVIDER.JARVIS)) {
    return 'jarvis'
  }

  return 'unknown'
}
