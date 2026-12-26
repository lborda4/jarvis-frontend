import { expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { InvoiceAdjustmentLabels } from './InvoiceAdjustmentBadges'
import type { JarvisInvoiceAdjustments } from '../services/jarvisService'

const notes = { relatedCreditNotes: [{ id: 'nc', prefix: 'NC', number: '1' }], relatedDebitNotes: [{ id: 'nd', prefix: 'ND', number: '2' }] }

it.each([
  ['NONE', false, false], ['CREDIT_NOTE', true, false], ['DEBIT_NOTE', false, true], ['CREDIT_AND_DEBIT', true, true],
] as const)('indica únicamente las notas confirmadas por el servidor: %s', (adjustmentStatus, credit, debit) => {
  const html = renderToStaticMarkup(<InvoiceAdjustmentLabels adjustments={{ ...notes, adjustmentStatus }} />)
  expect(html.includes('>Nota crédito</span>')).toBe(credit)
  expect(html.includes('>Nota débito</span>')).toBe(debit)
  if (!credit && !debit) expect(html).toBe('')
  else expect(html).toContain('invoice-pdf__adjustment-badge')
})

it('incluye los números asociados en la ayuda y conserva una etiqueta pequeña por tipo', () => {
  const adjustments: JarvisInvoiceAdjustments = { ...notes, adjustmentStatus: 'CREDIT_NOTE', relatedCreditNotes: [...notes.relatedCreditNotes, { id: 'nc2', prefix: 'NC', number: '2' }] }
  const html = renderToStaticMarkup(<InvoiceAdjustmentLabels adjustments={adjustments} />)
  expect(html.match(/>Nota crédito</g)).toHaveLength(1)
  expect(html).toContain('title="NC-1, NC-2"')
})
