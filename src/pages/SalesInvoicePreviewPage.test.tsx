import type { ReactNode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import SalesInvoicePreviewPage from './SalesInvoicePreviewPage'

const mocks = vi.hoisted(() => ({
  cursor: 0, navigate: vi.fn(), send: undefined as (() => void) | undefined,
  draft: true, sendBlockReason: '', kind: 'ELECTRONIC_INVOICE', isDemo: false, reservationStatus: '',
}))
vi.mock('react', async importOriginal => {
  const actual = await importOriginal<typeof import('react')>()
  return { ...actual, useState: <T,>(initial: T | (() => T)) => {
    const state = actual.useState(initial)
    if (mocks.cursor++ !== 1) return state
    return [{ key: `company:draft-1:${mocks.draft}:0`, url: 'blob:pdf', number: 'FE-5', displayNumber: 'FE-5', documentLabel: 'Factura', listPath: '/factura-venta', kind: mocks.kind, isDemo: mocks.isDemo, code: '', codeLabel: 'CUFE', emailDeliveries: [], sendBlockReason: mocks.sendBlockReason, reservationStatus: mocks.reservationStatus }, state[1]]
  } }
})
vi.mock('react-router-dom', async importOriginal => ({
  ...await importOriginal<typeof import('react-router-dom')>(),
  useParams: () => ({ id: 'draft-1' }),
  useSearchParams: () => [new URLSearchParams(mocks.draft ? 'borrador=1' : '')],
  useNavigate: () => mocks.navigate,
}))
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { company: { id: 'company' } } }) }))
vi.mock('../components/InvoicePdfPreview', () => ({ default: ({ actions, titleBadge }: { actions: ReactNode; titleBadge: ReactNode }) => <div>{titleBadge}{actions}</div> }))
vi.mock('../components/InvoiceAdjustmentBadges', () => ({ default: ({ id }: { id: string }) => <span>Notas asociadas a {id}</span> }))
vi.mock('../components/DocumentPreviewActions', () => ({ default: () => <span>Acciones del documento enviado</span> }))
vi.mock('../components/Button', () => ({ default: ({ children, onClick }: { children: ReactNode; onClick: () => void }) => {
  mocks.send = onClick
  return <button onClick={onClick}>{children}</button>
} }))
beforeEach(() => { mocks.cursor = 0; mocks.draft = true; mocks.send = undefined; mocks.sendBlockReason = ''; mocks.kind = 'ELECTRONIC_INVOICE'; mocks.isDemo = false; mocks.reservationStatus = ''; mocks.navigate.mockReset() })

it.each(['UNCERTAIN', 'SENDING', 'SENT', 'RESERVED'])('ofrece confirmar el reintento del soporte solo cuando el envio es incierto: %s', status => {
  mocks.kind = 'SUPPORT_DOCUMENT'
  mocks.reservationStatus = status
  mocks.sendBlockReason = 'Envio por confirmar'
  const html = renderToStaticMarkup(<MemoryRouter><SalesInvoicePreviewPage /></MemoryRouter>)
  expect(html.includes('Reintentar')).toBe(status === 'UNCERTAIN')
  expect(html).not.toContain('Enviar a la DIAN')
})

it('muestra Enviar a la DIAN junto a Editar y solicita enviar el mismo borrador', () => {
  const html = renderToStaticMarkup(<MemoryRouter><SalesInvoicePreviewPage /></MemoryRouter>)
  expect(html).toContain('>Editar</a><button>Enviar a la DIAN</button>')
  expect(html).toContain('/factura-venta/nueva?borrador=draft-1')
  mocks.send!()
  expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith('/factura-venta/nueva?borrador=draft-1', { state: { sendDraftToDian: 'draft-1' } })
})

it('no ofrece enviar de nuevo un documento emitido', () => {
  mocks.draft = false
  const html = renderToStaticMarkup(<MemoryRouter><SalesInvoicePreviewPage /></MemoryRouter>)
  expect(html).not.toContain('Enviar a la DIAN')
  expect(html).toContain('Acciones del documento enviado')
})

it('permite visualizar un envío pendiente sin ofrecer editar ni reenviar', () => {
  mocks.sendBlockReason = 'El documento puede estar emitido en la DIAN.'
  const html = renderToStaticMarkup(<MemoryRouter><SalesInvoicePreviewPage /></MemoryRouter>)
  expect(html).toContain(mocks.sendBlockReason)
  expect(html).not.toContain('Enviar a la DIAN')
  expect(html).not.toContain('>Editar</a>')
  expect(mocks.send).toBeUndefined()
})

it.each(['ELECTRONIC_INVOICE', 'SUPPORT_DOCUMENT'])('consulta notas asociadas al visualizar un documento emitido %s', kind => {
  mocks.kind = kind; mocks.draft = false
  const html = renderToStaticMarkup(<MemoryRouter><SalesInvoicePreviewPage /></MemoryRouter>)
  expect(html).toContain('Notas asociadas a draft-1')
})

it.each(['CREDIT_NOTE', 'DEBIT_NOTE', 'SUPPORT_CREDIT_NOTE'])('no muestra el indicador de notas sobre una nota %s', kind => {
  mocks.kind = kind; mocks.draft = false
  expect(renderToStaticMarkup(<MemoryRouter><SalesInvoicePreviewPage /></MemoryRouter>)).not.toContain('Notas asociadas a')
})

it('no consulta notas de borradores ni de documentos de demostración', () => {
  expect(renderToStaticMarkup(<MemoryRouter><SalesInvoicePreviewPage /></MemoryRouter>)).not.toContain('Notas asociadas a')
  mocks.cursor = 0; mocks.draft = false; mocks.isDemo = true
  expect(renderToStaticMarkup(<MemoryRouter><SalesInvoicePreviewPage /></MemoryRouter>)).not.toContain('Notas asociadas a')
})
