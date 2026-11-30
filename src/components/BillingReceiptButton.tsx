import { useRef, useState } from 'react'
import type { BillingReceipt } from '../types/billing'
import { fetchBillingReceipt } from '../services/billingService'
import { getApiErrorMessage } from '../services/apiClient'
import Button from './Button'
import ErrorMessage from './ErrorMessage'

export default function BillingReceiptButton({ orderId, receipt, admin = false }: { orderId: string; receipt?: BillingReceipt; admin?: boolean }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const busyRef = useRef(false)
  if (!receipt) return null
  const download = async () => {
    if (busyRef.current) return
    busyRef.current = true; setBusy(true); setError('')
    try {
      const blob = await fetchBillingReceipt(orderId, admin)
      const url = URL.createObjectURL(blob), anchor = document.createElement('a')
      anchor.href = url; anchor.download = receipt.name; anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo descargar el comprobante.')) }
    finally { busyRef.current = false; setBusy(false) }
  }
  return <div><Button size="sm" variant="outline" disabled={busy} onClick={() => void download()}>{busy ? 'Descargando…' : 'Descargar comprobante'}</Button>{error && <ErrorMessage inline message={error} />}</div>
}
