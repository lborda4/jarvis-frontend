import { JARVIS_TAX_REGIME, JARVIS_VAT_REGIME } from '../types/jarvis'

/** Los códigos se conservan; al leer configuraciones antiguas prevalece su IVA. */
export function jarvisRegimeCode(regime?: string | null, vat?: string | null) {
  if (regime === '48' || regime === '49') return regime
  return vat === JARVIS_VAT_REGIME.NON_RESPONSIBLE || (!vat && regime === JARVIS_TAX_REGIME.SIMPLIFIED) ? '49' : '48'
}
