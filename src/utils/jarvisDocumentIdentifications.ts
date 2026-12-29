export interface JarvisDocumentIdentification { id: number; code?: string | null; name: string }
const aliases: Record<string, string> = { '31': 'NIT', '13': 'CC', '22': 'CE', '41': 'PA', NIT: 'NIT', CC: 'CC', CE: 'CE', PA: 'PA', PP: 'PA' }
export function documentIdentificationValue(row: JarvisDocumentIdentification): string {
  const code = String(row.code ?? '').trim().toUpperCase()
  return aliases[code] ?? (code || `NEXT:${row.id}`)
}
export function documentIdentificationOptions(rows: JarvisDocumentIdentification[]) {
  return rows.map(row => ({ ...row, value: documentIdentificationValue(row), label: `${row.code ? `${row.code} — ` : ''}${row.name}` }))
    .sort((a, b) => Number(b.value === 'NIT') - Number(a.value === 'NIT'))
}

export function documentIdentificationName(
  tercero: { document_type: string; type_document_identification_id?: number | null },
  rows: JarvisDocumentIdentification[],
): string {
  const row = tercero.type_document_identification_id != null
    ? rows.find(row => row.id === tercero.type_document_identification_id)
    : rows.find(row => documentIdentificationValue(row) === documentIdentificationValue({ id: 0, code: tercero.document_type, name: '' }))
  if (row?.name?.trim()) return row.name.trim()
  if (tercero.type_document_identification_id != null) return 'Tipo de documento no disponible'
  const names: Record<string, string> = { NIT: 'NIT', CC: 'Cédula de ciudadanía', CE: 'Cédula de extranjería', PA: 'Pasaporte' }
  return names[documentIdentificationValue({ id: 0, code: tercero.document_type, name: '' })] ?? 'Tipo de documento no disponible'
}
