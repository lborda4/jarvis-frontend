import { useEffect, useState } from 'react'
import { fetchJarvisInvoiceAdjustments, type JarvisInvoiceAdjustments } from '../services/jarvisService'
import { formatJarvisDocumentNumber } from '../utils/jarvisDocumentNumber'

export function InvoiceAdjustmentLabels({ adjustments }: { adjustments: JarvisInvoiceAdjustments }) {
  const credit = adjustments.adjustmentStatus === 'CREDIT_NOTE' || adjustments.adjustmentStatus === 'CREDIT_AND_DEBIT'
  const debit = adjustments.adjustmentStatus === 'DEBIT_NOTE' || adjustments.adjustmentStatus === 'CREDIT_AND_DEBIT'
  if (!credit && !debit) return null
  const numberList = (notes: JarvisInvoiceAdjustments['relatedCreditNotes']) =>
    notes.map(note => formatJarvisDocumentNumber(note.prefix, note.number)).join(', ')
  return <span className="invoice-pdf__adjustments" aria-label="Notas asociadas al documento">
    {credit && <span className="invoice-pdf__adjustment-badge" title={numberList(adjustments.relatedCreditNotes) || undefined}>Nota crédito</span>}
    {debit && <span className="invoice-pdf__adjustment-badge" title={numberList(adjustments.relatedDebitNotes) || undefined}>Nota débito</span>}
  </span>
}

export default function InvoiceAdjustmentBadges({ id }: { id: string }) {
  const [attempt, setAttempt] = useState(0)
  const key = `${id}:${attempt}`
  const [result, setResult] = useState<{ key: string; adjustments?: JarvisInvoiceAdjustments; error?: boolean } | null>(null)
  useEffect(() => {
    let active = true
    void fetchJarvisInvoiceAdjustments(id)
      .then(adjustments => { if (active) setResult({ key, adjustments }) })
      .catch(() => { if (active) setResult({ key, error: true }) })
    return () => { active = false }
  }, [id, key])
  if (result?.key !== key) return null
  if (result.error) return <span className="invoice-pdf__adjustment-error" role="status">No se pudieron consultar las notas. <button type="button" onClick={() => setAttempt(value => value + 1)}>Reintentar</button></span>
  return result.adjustments ? <InvoiceAdjustmentLabels adjustments={result.adjustments} /> : null
}
