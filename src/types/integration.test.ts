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
  it('reconoce los nuevos planes de Tu token sin confundir otros planes', () => {
    expect(resolveIntegrationMode(['SIIGO'], 'PURCHASE_DOWNLOADS_CUSTOM_123')).toBe('purchases')
    expect(resolveIntegrationMode(['SIIGO'], 'SIIGO_CUSTOM_123')).toBe('siigo')
    expect(resolveIntegrationMode(['SIIGO'], 'PURCHASE_DOWNLOADSINVALID')).toBe('siigo')
  })
})
