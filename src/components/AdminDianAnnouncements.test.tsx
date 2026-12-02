import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import AdminSidebar from './AdminSidebar'
import AdminDianAnnouncements from './AdminDianAnnouncements'
import { MemoryRouter } from 'react-router-dom'

it('offers Avisos DIAN as an admin section', () => {
  const html = renderToStaticMarkup(<MemoryRouter><AdminSidebar active="dian-notices" onChange={() => {}} onLogout={() => {}} /></MemoryRouter>)
  expect(html).toContain('Avisos DIAN')
  expect(html).toMatch(/id="admin-tab-dian-notices"[^>]*aria-selected="true"/)
})

it('does not enable publication before the current configuration is loaded', () => {
  const html = renderToStaticMarkup(<AdminDianAnnouncements />)
  expect(html).toContain('Consultando aviso DIAN')
  expect(html).not.toContain('Publicar aviso')
})
