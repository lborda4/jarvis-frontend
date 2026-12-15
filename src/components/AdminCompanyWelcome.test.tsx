import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ButtonHTMLAttributes } from 'react'
import AdminCompanyWelcome from './AdminCompanyWelcome'

const harness = vi.hoisted(() => ({ click: undefined as undefined | (() => void) }))
vi.mock('./Button', () => ({ default: (props: ButtonHTMLAttributes<HTMLButtonElement>) => {
  harness.click = props.onClick as () => void
  return <button type="button" disabled={props.disabled}>{props.children}</button>
} }))
beforeEach(() => { harness.click = undefined })
it('reenvía al correo escrito y bloquea clics repetidos durante el envío', async () => {
  const send = vi.fn().mockResolvedValue({ status: 'SENT', message: 'Correo enviado' })
  const change = vi.fn(), sent = vi.fn(), busy = vi.fn()
  const html = renderToStaticMarkup(<AdminCompanyWelcome companyId="client" email=" NUEVO@empresa.com " onEmailChange={change} onSent={sent} onBusyChange={busy} sendWelcome={send} />)
  expect(html).toContain('Correo de bienvenida')
  expect(send).not.toHaveBeenCalled()
  harness.click!(); harness.click!()
  await vi.waitFor(() => expect(sent).toHaveBeenCalledWith('nuevo@empresa.com'))
  expect(send).toHaveBeenCalledExactlyOnceWith('client', 'nuevo@empresa.com')
  expect(change).toHaveBeenCalledWith('nuevo@empresa.com')
  expect(busy.mock.calls).toEqual([[true], [false]])
})
it('no envía un correo inválido ni presenta un fallo del proveedor como exitoso', async () => {
  const send = vi.fn().mockResolvedValue({ status: 'FAILED', message: 'No enviado' }), sent = vi.fn()
  renderToStaticMarkup(<AdminCompanyWelcome companyId="client" email="inválido" onEmailChange={() => {}} sendWelcome={send} onSent={sent} />)
  harness.click!()
  expect(send).not.toHaveBeenCalled()
  renderToStaticMarkup(<AdminCompanyWelcome companyId="client" email="nuevo@empresa.com" onEmailChange={() => {}} sendWelcome={send} onSent={sent} />)
  harness.click!()
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))
  expect(sent).not.toHaveBeenCalled()
})
