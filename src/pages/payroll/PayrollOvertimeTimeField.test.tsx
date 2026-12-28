import { expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import PayrollOvertimeTimeField from './PayrollOvertimeTimeField'

const props = { label: 'Inicio', value: '2026-11-12T20:41:00', defaultDate: '2026-11-01', min: '2026-11-01T00:00:00', max: '2026-11-30T23:59:59', disabled: false, onChange: () => {} }
it('separates date, hour and minute and provides a readable time without seconds', () => {
  const html = renderToStaticMarkup(<PayrollOvertimeTimeField {...props} />)
  expect(html).toContain('8:41 p. m.')
  expect(html).toContain('type="date"')
  expect(html).toContain('Hora (24 h)')
  expect(html).toContain('Minutos')
  expect(html.match(/<select/g)).toHaveLength(2)
  expect(html).not.toContain('datetime-local')
  expect(html).not.toContain('Segundos')
})
it('requires an hour and preserves the form lock and allowed dates', () => {
  const html = renderToStaticMarkup(<PayrollOvertimeTimeField {...props} value="" disabled />)
  expect(html).toMatch(/<fieldset[^>]*disabled=""/)
  expect(html).toContain('min="2026-11-01"')
  expect(html).toContain('max="2026-11-30"')
  expect(html).toContain('required=""')
  expect(html).toContain('Selecciona la hora y los minutos')
})
it('makes existing sub-minute precision explicit until the user changes that time', () => {
  const html = renderToStaticMarkup(<PayrollOvertimeTimeField {...props} value="2026-11-12T20:41:21" />)
  expect(html).toContain('Se conserva la precisión del horario original hasta que lo cambies.')
})
it('works with the shared range calendar without showing a second date picker', () => {
  const html = renderToStaticMarkup(<PayrollOvertimeTimeField {...props} showDate={false} />)
  expect(html).not.toContain('type="date"')
  expect(html).toContain('12/11/2026')
  expect(html.match(/<select/g)).toHaveLength(2)
})
