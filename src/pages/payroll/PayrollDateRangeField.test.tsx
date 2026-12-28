import { expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import PayrollDateRangeField from './PayrollDateRangeField'

it('offers a single range trigger and preserves the saved dates', () => {
  const html = renderToStaticMarkup(<PayrollDateRangeField startDate="2026-11-09" endDate="2026-11-25" min="2026-11-01" max="2026-11-30" disabled={false} onChange={() => {}} />)
  expect(html.match(/<button/g)).toHaveLength(1)
  expect(html).toContain('09/11/2026 – 25/11/2026')
  expect(html).not.toContain('type="date"')
})
it('prevents changing dates while the payroll form is locked', () => {
  const html = renderToStaticMarkup(<PayrollDateRangeField startDate="2026-11-09" endDate="2026-11-25" min="2026-11-01" max="2026-11-30" disabled onChange={() => {}} />)
  expect(html).toMatch(/<button[^>]*disabled=""/)
})
