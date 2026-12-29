export interface AppliedDocumentExchangeRate {
  currency: string
  rate: number
  date: string
}

export interface DocumentExchangeRateForm {
  currency: string
  documentDate: string
  rate: string
  date: string
}

export function documentExchangeRateForRequest(value: DocumentExchangeRateForm | null, currency: string, documentDate: string): AppliedDocumentExchangeRate {
  const date = value?.date ?? ''
  if (!value || value.currency !== currency || value.documentDate !== documentDate || !value.rate.trim() || !Number.isFinite(Number(value.rate)) || Number(value.rate) <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
    throw new Error('Indica una tasa de cambio positiva y su fecha para la moneda del documento.')
  }
  return { currency, rate: Number(value.rate), date }
}
