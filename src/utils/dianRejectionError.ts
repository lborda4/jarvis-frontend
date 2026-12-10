/** Translate only known DIAN rules; never display the raw gateway response. */
export function dianRejectionError(data: unknown): string | null {
  if (!data || typeof data !== 'object' || !('message' in data)) return null
  const messages = Array.isArray(data.message) ? data.message : [data.message]
  const invalidCheckDigit = messages.some(message =>
    typeof message === 'string' && /\bRegla:\s*FAK24a?\b/i.test(message),
  )
  return invalidCheckDigit
    ? 'El tercero con NIT debe tener un dígito de verificación (DV) válido. Revisa y completa o corrige el DV en los datos del tercero y vuelve a enviar la factura.'
    : null
}
