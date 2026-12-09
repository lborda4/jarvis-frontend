export interface ResolutionConsecutiveChoice {
  consecutiveMode: 'automatic' | 'manual'
  nextConsecutive: string
  manualConsecutive: string
}

/** Vacío en modo manual conserva el próximo consecutivo consultado. */
export function resolutionConsecutiveValue(choice: ResolutionConsecutiveChoice): string {
  return choice.consecutiveMode === 'manual' && choice.manualConsecutive.trim()
    ? choice.manualConsecutive
    : choice.nextConsecutive
}

/** Valida el próximo número sin confundirlo con el inicio del rango autorizado. */
export function resolutionConsecutiveError(value: string, fromNumber: number, toNumber: number): string | null {
  if (!value.trim()) return 'Ingresa el consecutivo con el que empezará la resolución.'
  const consecutive = Number(value)
  if (!/^\d+$/.test(value.trim()) || !Number.isSafeInteger(consecutive) || consecutive < 1) {
    return 'El consecutivo debe ser un número entero mayor que cero.'
  }
  if (!Number.isSafeInteger(fromNumber) || !Number.isSafeInteger(toNumber) || fromNumber < 1 || toNumber < fromNumber) {
    return 'La resolución no tiene un rango de numeración válido.'
  }
  if (consecutive < fromNumber || consecutive > toNumber) {
    return `El consecutivo debe estar entre ${fromNumber} y ${toNumber}.`
  }
  return null
}
