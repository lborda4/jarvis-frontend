import { expect, it } from 'vitest'
import { selectDateRange } from './dateRangeSelection'

it('selects start and end with two clicks, including a range across months', () => {
  const start = selectDateRange({ dateFrom: null, dateTo: null }, '2026-11-29')
  expect(start).toEqual({ dateFrom: '2026-11-29', dateTo: null })
  expect(selectDateRange(start, '2026-12-03')).toEqual({ dateFrom: '2026-11-29', dateTo: '2026-12-03' })
})
it('orders reversed clicks and allows a single-day range', () => {
  const start = { dateFrom: '2026-11-09', dateTo: null }
  expect(selectDateRange(start, '2026-11-02')).toEqual({ dateFrom: '2026-11-02', dateTo: '2026-11-09' })
  expect(selectDateRange(start, '2026-11-09')).toEqual({ dateFrom: '2026-11-09', dateTo: '2026-11-09' })
})
it('starts a new selection instead of changing only one edge of a saved range', () => {
  expect(selectDateRange({ dateFrom: '2026-11-01', dateTo: '2026-11-15' }, '2026-11-20')).toEqual({ dateFrom: '2026-11-20', dateTo: null })
})
