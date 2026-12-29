import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import DocumentSendOverlay, { DocumentSendSteps } from './DocumentSendOverlay'

vi.mock('react-dom', () => ({ createPortal: (children: ReactNode) => children }))
vi.mock('./Button', () => ({ default: ({ children, ...props }: { children: ReactNode }) => <button {...props}>{children}</button> }))
afterEach(() => vi.unstubAllGlobals())

it('distingue la espera de DIAN del envío de correo, sin adelantar confirmaciones', () => {
  const dian = renderToStaticMarkup(<DocumentSendSteps phase="dian" />)
  expect(dian).toContain('Enviando a DIAN')
  expect(dian).toContain('Enviando correo')
  expect(dian).toContain('data-state="waiting"')
  expect(dian).not.toContain('Enviado a DIAN')
  expect(dian).not.toContain('Correo enviado')
  const email = renderToStaticMarkup(<DocumentSendSteps phase="email" />)
  expect(email).toContain('Enviado a DIAN')
  expect(email).toContain('Enviando correo')
  expect(email).not.toContain('Correo enviado')
})

it.each([
  ['sent', 'Correo enviado'],
  ['pending', 'Correo pendiente'],
  ['unknown', 'Correo sin confirmar'],
] as const)('mantiene visible el resultado %s con una acción para continuar', (emailResult, label) => {
  vi.stubGlobal('document', { body: {} })
  const html = renderToStaticMarkup(<DocumentSendOverlay open documentTitle="Factura" phase="complete" emailResult={emailResult} onContinue={() => {}} />)
  expect(html).toContain('Enviado a DIAN')
  expect(html).toContain(label)
  expect(html).toContain('Ver factura')
  expect(html).not.toContain('Enviando correo')
  if (emailResult !== 'sent') expect(html).not.toContain('Correo enviado')
})
