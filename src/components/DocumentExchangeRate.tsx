import { useEffect, useState } from 'react'
import { fetchDocumentExchangeRate, type DocumentExchangeRate as ExchangeRate } from '../services/exchangeRateService'
import { getApiErrorMessage } from '../services/apiClient'
import Button from './Button'
import './DocumentExchangeRate.css'

interface RateState { key: string; quote?: ExchangeRate; error?: string }
const formatDate = (value: string) => value.split('-').reverse().join('/')

export default function DocumentExchangeRate({ currency, date, onQuote }: { currency: string; date: string; onQuote?: (quote: ExchangeRate) => void }) {
  const [state, setState] = useState<RateState | null>(null)
  const [retry, setRetry] = useState(0)
  const key = `${currency}:${date}:${retry}`

  useEffect(() => {
    if (currency === 'COP' || !date) return
    const controller = new AbortController()
    fetchDocumentExchangeRate(currency, date, controller.signal)
      .then(quote => {
        if (controller.signal.aborted) return
        if (quote.currency !== currency || quote.requestedDate !== date || quote.quoteCurrency !== 'COP' || !Number.isFinite(quote.rate) || quote.rate <= 0)
          throw new Error('No fue posible verificar la tasa de cambio.')
        setState({ key, quote })
        onQuote?.(quote)
      })
      .catch(error => {
        if (!controller.signal.aborted) setState({ key, error: getApiErrorMessage(error, 'No fue posible consultar la tasa de cambio.') })
      })
    return () => controller.abort()
  }, [currency, date, key, onQuote])

  if (currency === 'COP') return null
  const current = state?.key === key ? state : null
  const quote = current?.quote
  const loading = Boolean(date && !current)

  return <div className="document-exchange-rate" aria-live="polite" aria-busy={loading}>
    <strong>{currency === 'USD' ? 'TRM oficial' : 'Tasa de cambio de referencia'}</strong>
    {!date ? <span>Selecciona la fecha del documento para consultar la tasa.</span>
      : loading ? <span>Consultando tasa de cambio…</span>
      : current?.error ? <>
        <span className="document-exchange-rate__error">{current.error}</span>
        <Button variant="ghost" size="sm" onClick={() => setRetry(value => value + 1)}>Reintentar consulta</Button>
      </> : quote ? <>
        <span className="document-exchange-rate__value">1 {quote.currency} = {quote.rate.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 6 })} COP</span>
        <span>{quote.kind === 'TRM'
          ? quote.validFrom === quote.validTo ? `Vigente el ${formatDate(quote.validFrom)}` : `Vigente del ${formatDate(quote.validFrom)} al ${formatDate(quote.validTo)}`
          : `Referencia del ${formatDate(quote.validFrom)}`}</span>
        <a href={quote.sourceUrl} target="_blank" rel="noreferrer">{quote.source}</a>
      </> : null}
  </div>
}
