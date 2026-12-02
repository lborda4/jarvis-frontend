import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import SupportDocumentsImportPage from './SupportDocumentsImportPage'
import ExcelImportLayout from '../components/ExcelImportLayout'

const access = vi.hoisted(() => ({ items: [] as Array<Record<string, unknown>> }))
vi.mock('../context/SubscriptionAccessContext', () => ({ useSubscriptionAccess: () => ({ items: access.items, readOnly: false }) }))
vi.mock('../components/DocumentNotice', () => ({ default: ({ durationMs, message }: { durationMs: number; message: string }) => <aside data-duration={durationMs}>{message}</aside> }))
beforeEach(() => { access.items = [] })

it.each(['sales', 'support'] as const)('blocks file selection and sending on the expired %s import screen and shows the 40 second notice', kind => {
  access.items = [{ provider: 'JARVIS', expired: true, expiresAt: null }]
  const html = renderToStaticMarkup(<MemoryRouter><SupportDocumentsImportPage kind={kind} /></MemoryRouter>)
  expect(html).toContain('La empresa está vencida')
  expect(html).toContain('data-duration="40000"')
  expect(html).toContain('Volver al listado')
  expect(html).not.toContain('type="file"')
  expect(html).not.toContain('Subir Excel')
  expect(html).not.toContain('Enviar a DIAN')
})

it('abre la importación como página con plantilla y carga del Excel disponibles desde el inicio', () => {
  const html = renderToStaticMarkup(<MemoryRouter><SupportDocumentsImportPage /></MemoryRouter>)
  expect(html).toContain('<main')
  expect(html).toContain('<h1>Importar documentos soporte</h1>')
  expect(html).toContain('Descargar plantilla')
  expect(html).toContain('type="file"')
  expect(html).toContain('Sube un Excel para comenzar.')
  expect(html).not.toContain('role="dialog"')
  expect(html).not.toContain('Continuar')
  expect(html).not.toContain('Cancelar')
})

it.each([false, true])('mantiene plantilla, carga y tabla visibles juntas al revisar el Excel (busy: %s)', busy => {
  const noop = () => {}
  const html = renderToStaticMarkup(<ExcelImportLayout presentation="page" title="Importar documentos soporte" description="Importación"
    templateDescription="Completa la plantilla" reviewDescription="Revisa los registros" className="support-import"
    fileName="soportes.xlsx" hasPreview busy={busy} importLabel="Enviar 1 documento a DIAN" importDisabled={false} finished={false}
    onDownload={noop} onFile={noop} onImport={noop} onClose={noop}>
    <table><tbody><tr><td>900123456</td><td>Mi empresa</td></tr></tbody></table>
  </ExcelImportLayout>)
  expect(html).toContain('Descargar plantilla')
  expect(html).toContain('type="file"')
  expect(html).toContain('<table>')
  expect(html).toContain('Mi empresa')
  expect(html).not.toContain('role="dialog"')
  const sendButton = html.match(/<button[^>]*>Enviar 1 documento a DIAN<\/button>/)?.[0]
  expect(sendButton).toBeDefined()
  expect(sendButton?.includes('disabled=""')).toBe(busy)
})
