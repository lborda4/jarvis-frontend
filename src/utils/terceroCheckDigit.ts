export const NIT_CHECK_DIGIT_REQUIRED = 'El tercero con NIT debe tener un dígito de verificación (DV). Completa o corrige el DV en sus datos antes de enviar la factura.'

export function terceroCheckDigitError(documentType: string, checkDigit?: string | null, defaultIfMissing?: 0): string | null {
  if (defaultIfMissing === 0 && !String(checkDigit ?? '').trim()) return null
  return documentType.trim().toUpperCase() === 'NIT' && !/^[0-9]$/.test(String(checkDigit ?? '').trim())
    ? NIT_CHECK_DIGIT_REQUIRED
    : null
}
