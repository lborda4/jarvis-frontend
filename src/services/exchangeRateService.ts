import { apiClient } from './apiClient'

export interface DocumentExchangeRate {
  currency: string
  quoteCurrency: 'COP'
  rate: number
  requestedDate: string
  validFrom: string
  validTo: string
  kind: 'TRM' | 'REFERENCE' | 'IDENTITY'
  source: string
  sourceUrl: string
}

export async function fetchDocumentExchangeRate(currency: string, date: string, signal: AbortSignal): Promise<DocumentExchangeRate> {
  const { data } = await apiClient.get<DocumentExchangeRate>('/integrations/jarvis/exchange-rate', {
    params: { currency, date }, signal,
  })
  return data
}
