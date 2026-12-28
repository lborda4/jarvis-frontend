import type { MekanoDocument, MekanoSettings } from '../services/mekanoService'
import { MEKANO_FIXED_FIELDS as fixed, mekanoDueDate, mekanoPartyNit } from './mekanoFixedFields'

export const mekanoGridHeaders = ['TIPO', 'PREFIJO', 'NUMERO', 'FECHA', 'FECHA VENCIMIENTO', '% CONDICIONADO', 'VALOR CONDICIONADO', 'CODIGO BANCO', 'TERCERO', 'VENDEDOR', 'CENTRO', 'REFERENCIA', 'CANTIDAD ENTRADA', 'CANTIDAD SALIDA', 'BRUTO', 'UNITARIO', 'VALOR DESCUENTO PIE DE FACTURA', 'NOTA', 'USUARIO']

/** Same grouped values as the workbook; internal numbers are only reserved on export. */
export function mekanoGridRows(doc: MekanoDocument, settings: MekanoSettings) {
  return (doc.rows.length ? doc.rows : [null]).map(row => [
    doc.exported?.document_type ?? doc.documentType,
    doc.exported?.prefix ?? settings.prefix,
    doc.exported?.number ?? 'Al exportar',
    doc.issueDate ?? '', mekanoDueDate(doc.issueDate) ?? '', fixed.conditionedPercentage, fixed.conditionedValue,
    settings.bankCode, mekanoPartyNit(doc.partyNit), fixed.seller, fixed.costCenter, row?.reference ?? '',
    fixed.quantityIn, fixed.quantityOut, fixed.gross, row?.value ?? '', 0, doc.invoiceNumber ?? '', fixed.userCode,
  ])
}
