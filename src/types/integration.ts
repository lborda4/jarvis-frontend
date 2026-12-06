export const INTEGRATION_PROVIDER = {
  SIIGO: 'SIIGO',
  JARVIS: 'JARVIS',
} as const

export type IntegrationProvider =
  (typeof INTEGRATION_PROVIDER)[keyof typeof INTEGRATION_PROVIDER]

export type IntegrationMode = 'siigo' | 'jarvis' | 'purchases' | 'unknown'

export function resolveIntegrationMode(
  providers: IntegrationProvider[],
  siigoPlanCode?: string | null,
): IntegrationMode {
  if (providers.includes(INTEGRATION_PROVIDER.SIIGO)) {
    return siigoPlanCode === 'PURCHASE_DOWNLOADS' ? 'purchases' : 'siigo'
  }

  if (providers.includes(INTEGRATION_PROVIDER.JARVIS)) {
    return 'jarvis'
  }

  return 'unknown'
}
