import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { DianAnnouncementBanner } from './DianServiceNotice'
import { DIAN_NOTICE_PRESETS, type DianAnnouncement } from '../services/dianAnnouncementService'

const notice: DianAnnouncement = { active: true, severity: 'warning', ...DIAN_NOTICE_PRESETS.warning, version: 1, updatedAt: '2026-12-01T15:00:00Z' }

it('clearly identifies DIAN, preserves the message, and shows the last update', () => {
  const html = renderToStaticMarkup(<DianAnnouncementBanner announcement={notice} />)
  expect(html).toContain('Intermitencia en servicios DIAN')
  expect(html).toContain('la DIAN presenta intermitencias')
  expect(html).toContain('Última actualización:')
  expect(html).toContain('dateTime="2026-12-01T15:00:00Z"')
  expect(html).not.toContain('Cerrar aviso')
})

it('shows the outage as an alert and renders editable text safely', () => {
  const html = renderToStaticMarkup(<DianAnnouncementBanner announcement={{ ...notice, severity: 'error', title: 'DIAN <script>', message: '<img src=x onerror=alert(1)>' }} />)
  expect(html).toContain('role="alert"')
  expect(html).toContain('&lt;script&gt;')
  expect(html).toContain('&lt;img')
  expect(html).not.toContain('<img')
})

it('omits the published timestamp when showing an unsaved preview', () => {
  expect(renderToStaticMarkup(<DianAnnouncementBanner preview announcement={notice} />)).not.toContain('Última actualización:')
})
