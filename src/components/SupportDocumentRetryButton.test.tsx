import { Children, isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import SupportDocumentRetryButton from './SupportDocumentRetryButton'

const harness = vi.hoisted(() => ({
  cursor: 0, state: new Map<number, unknown>(), confirm: vi.fn(),
  buttons: new Map<string, { onClick: () => void; disabled?: boolean }>(),
  checkbox: undefined as undefined | ((event: { target: { checked: boolean } }) => void),
  busy: false,
}))
vi.mock('react', async original => {
  const actual = await original<typeof import('react')>()
  return { ...actual, useState: <T,>(initial: T) => {
    const index = harness.cursor++
    const value = (harness.state.has(index) ? harness.state.get(index) : initial) as T
    return [value, (next: T) => harness.state.set(index, next)]
  } }
})
vi.mock('../services/invoiceDraftService', () => ({ confirmSupportDocumentNotSent: harness.confirm }))
vi.mock('./Button', () => ({ default: ({ children, onClick, disabled }: { children: string; onClick: () => void; disabled?: boolean }) => {
  harness.buttons.set(children, { onClick, disabled })
  return <button disabled={disabled}>{children}</button>
} }))
vi.mock('./Modal', () => ({ default: ({ isOpen, busy, children }: { isOpen: boolean; busy: boolean; children: ReactNode }) => {
  if (!isOpen) return null
  harness.busy = busy
  const scan = (nodes: ReactNode) => Children.forEach(nodes, node => {
    if (!isValidElement<{ type?: string; onChange?: typeof harness.checkbox; children?: ReactNode }>(node)) return
    if (node.props.type === 'checkbox') harness.checkbox = node.props.onChange
    scan(node.props.children)
  })
  scan(children)
  return <div role="dialog">{children}</div>
} }))
vi.mock('./ErrorMessage', () => ({ default: ({ message }: { message: string }) => <p role="alert">{message}</p> }))

beforeEach(() => { harness.cursor = 0; harness.state.clear(); harness.buttons.clear(); harness.checkbox = undefined; harness.busy = false; harness.confirm.mockReset() })
const reopened = vi.fn()
const render = () => {
  harness.cursor = 0
  return renderToStaticMarkup(<SupportDocumentRetryButton draftId="draft-1" onReopened={reopened} />)
}

it('exige la confirmación antes de habilitar y no realiza el envío del documento', async () => {
  reopened.mockReset()
  harness.confirm.mockResolvedValue(undefined)
  render(); harness.buttons.get('Reintentar')!.onClick()
  expect(render()).toContain('He verificado que este documento no fue emitido ni aceptado por la DIAN.')
  expect(harness.buttons.get('Confirmar y editar')!.disabled).toBe(true)
  harness.buttons.get('Confirmar y editar')!.onClick()
  expect(harness.confirm).not.toHaveBeenCalled()
  harness.checkbox!({ target: { checked: true } }); render()
  expect(harness.buttons.get('Confirmar y editar')!.disabled).toBe(false)
  harness.buttons.get('Confirmar y editar')!.onClick()
  await vi.waitFor(() => expect(reopened).toHaveBeenCalledOnce())
  expect(harness.confirm).toHaveBeenCalledExactlyOnceWith('draft-1')
})

it('mantiene el modal bloqueado durante la petición y muestra los errores sin continuar', async () => {
  reopened.mockReset()
  let reject!: (error: Error) => void
  harness.confirm.mockImplementation(() => new Promise((_resolve, fail) => { reject = fail }))
  render(); harness.buttons.get('Reintentar')!.onClick(); render()
  harness.checkbox!({ target: { checked: true } }); render()
  harness.buttons.get('Confirmar y editar')!.onClick(); render()
  expect(harness.busy).toBe(true)
  expect(harness.buttons.get('Habilitando…')!.disabled).toBe(true)
  reject(new Error('No disponible'))
  await vi.waitFor(() => expect(render()).toContain('role="alert"'))
  expect(reopened).not.toHaveBeenCalled()
  expect(harness.busy).toBe(false)
})
