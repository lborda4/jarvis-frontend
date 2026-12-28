import { expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import DateRangePicker from './DateRangePicker'

it('keeps the existing manual apply behavior for date filters', () => {
  const html = renderToStaticMarkup(<DateRangePicker dateFrom="2026-11-09" dateTo="2026-11-25" onApply={() => {}} />)
  expect(html).toContain('Listo')
  expect(html).toContain('Meses anteriores')
  expect(html).toContain('Meses siguientes')
})
it('supports payroll bounds and guides start/end selection without another apply button', () => {
  const html = renderToStaticMarkup(<DateRangePicker dateFrom="2026-11-09" dateTo={null} min="2026-11-01" max="2026-11-30" autoApply onApply={() => {}} />)
  expect(html).toContain('Selecciona la fecha fin')
  expect(html).not.toContain('Listo')
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="01\/12\/2026"/)
  expect(html).toMatch(/<button(?![^>]*disabled)[^>]*aria-label="09\/11\/2026"/)
  expect(html).toContain('Meses anteriores')
})
