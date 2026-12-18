/** Tabla 13.2.2 Tributos, caja de herramientas DIAN FE 1.9 (v2026-2).
 * https://www.dian.gov.co/impuestos/factura-electronica/Documents/Caja-de-herramientas-FE_V19_v2026.zip
 * El reporte solicita únicamente los códigos numéricos; omite el genérico ZZ.
 */
const NUMERIC_DIAN_TAX_CODES = new Set([
  '01', '02', '03', '04', '05', '06', '07', '08',
  '20', '21', '22', '23', '24', '25', '26', '30', '32', '33', '34', '35', '36',
])

export function isNumericDianTaxCode(code?: string | null): boolean {
  return typeof code === 'string' && NUMERIC_DIAN_TAX_CODES.has(code.trim())
}
