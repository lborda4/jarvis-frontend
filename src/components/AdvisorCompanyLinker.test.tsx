import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import AdvisorClientsPanel from './AdvisorClientsPanel'
import { ProfileEditor } from '../pages/AdminClientDetailPage'
import type { AdminCompanyListItem } from '../types/admin'

it('allows linking existing companies only from the administrative advisor view', () => {
  const render = (advisorId?: string) => renderToStaticMarkup(<MemoryRouter><AdvisorClientsPanel clients={[]} advisorId={advisorId} /></MemoryRouter>)
  expect(render('advisor')).toContain('Vincular empresa existente')
  expect(render()).not.toContain('Vincular empresa existente')
})
it('edits the linked commercial through a selector while retaining the current assignment during loading', () => {
  const company = { id: 'client', name: 'Empresa', advisorId: 'advisor', commercial: 'Laura', integrations: [] } as unknown as AdminCompanyListItem
  const html = renderToStaticMarkup(<ProfileEditor company={company} onSaved={() => {}} onCancel={() => {}} />)
  expect(html).toContain('Comercial vinculado<select')
  expect(html).toContain('value="advisor" selected="">Laura')
  expect(html).toContain('Sin comercial asignado')
  expect(html).toContain('Cargando comerciales')
})
