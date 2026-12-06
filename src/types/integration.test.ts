import { describe, expect, it } from 'vitest'
import { resolveIntegrationMode } from './integration'

describe('modalidades de Siigo', () => {
  it('abre las descargas para Tu token dentro de SIIGO, incluso si también existe Jarvis', () => {
    expect(resolveIntegrationMode(['SIIGO'], 'PURCHASE_DOWNLOADS')).toBe('purchases')
    expect(resolveIntegrationMode(['JARVIS', 'SIIGO'], 'PURCHASE_DOWNLOADS')).toBe('purchases')
  })
  it('conserva la causación y configuración para los demás planes de Siigo', () => {
    expect(resolveIntegrationMode(['SIIGO'], 'SIIGO_UNLIMITED')).toBe('siigo')
    expect(resolveIntegrationMode(['SIIGO'])).toBe('siigo')
    expect(resolveIntegrationMode(['JARVIS'])).toBe('jarvis')
  })
})
