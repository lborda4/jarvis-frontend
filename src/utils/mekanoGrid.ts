import type { MekanoDocument, MekanoSettings } from '../services/mekanoService'

export const mekanoGridHeaders = ['TIPO', 'PREFIJO', 'NUMERO', 'FECHA', 'FECHA VENCIMIENTO', 'CODIGO BANCO', 'TERCERO', 'REFERENCIA', 'CANTIDAD ENTRADA', 'UNITARIO', 'VALOR DESCUENTO PIE DE FACTURA', 'NOTA']

/** Same grouped values as the workbook; internal numbers are only reserved on export. */
export function mekanoGridRows(doc: MekanoDocument, settings: MekanoSettings) {
  return (doc.rows.length ? doc.rows : [null]).map(row => [
    doc.exported?.document_type ?? doc.documentType,
    doc.exported?.prefix ?? settings.prefix,
    doc.exported?.number ?? 'Al exportar',
    doc.issueDate ?? '', doc.dueDate ?? doc.issueDate ?? '', settings.bankCode, doc.partyNit,
    row?.reference ?? '', row?.quantityIn ?? '', row?.value ?? '', 0, doc.invoiceNumber ?? '',
  ])
}
