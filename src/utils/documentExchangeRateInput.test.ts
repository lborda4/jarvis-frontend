import { expect, it } from 'vitest'
import { documentExchangeRateForRequest } from './documentExchangeRateInput'

const value = { currency: 'USD', documentDate: '2026-12-25', rate: '3678.15', date: '2026-12-24' }
it('conserva la tasa aplicada y su fecha real', () => {
  expect(documentExchangeRateForRequest(value, 'USD', '2026-12-25')).toEqual({ currency: 'USD', rate: 3678.15, date: '2026-12-24' })
})
it.each([null, { ...value, currency: 'EUR' }, { ...value, documentDate: '2026-12-24' }, { ...value, rate: '' }, { ...value, rate: '0' }, { ...value, rate: '-3' }, { ...value, rate: 'Infinity' }, { ...value, date: '2026-02-30' }])('rechaza una tasa incompleta o perteneciente a otra moneda o fecha', input => {
  expect(() => documentExchangeRateForRequest(input, 'USD', '2026-12-25')).toThrow('tasa de cambio')
})
