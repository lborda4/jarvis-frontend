export function jarvisBranchError(value: number): string | null {
  return Number.isInteger(value) && value >= 0 && value <= 2147483647 ? null : 'La sucursal debe ser un número entero entre 0 y 2147483647.'
}
export function jarvisTerceroKey(type: string, number: string, branch = 0): string {
  return `${type.trim().toUpperCase()}:${number.replace(/[^a-z0-9]/gi, '').toUpperCase()}:${branch}`
}
export function jarvisCustomerLabel(item: { document_number: string; name: string; branch_code?: number }): string {
  return `${item.document_number} — ${item.name}${item.branch_code ? ` · Sucursal ${item.branch_code}` : ''}`
}
