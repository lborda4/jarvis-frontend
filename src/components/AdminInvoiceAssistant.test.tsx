import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { AssistantInvoiceSummary } from './AdminInvoiceAssistant'
import type { AssistantSummary } from '../services/invoiceAssistantService'

const summary: AssistantSummary = { company: { id: 'company', name: 'Empresa demo', isDemo: true }, customer: { id: 'customer', name: 'Laura', document: 'NIT 123' },
  lines: [{ code: 'ASE-01', name: 'Asesoría', quantity: 2, unitValue: 100000, taxRate: 19, taxAmount: 38000, total: 238000 }], subtotal: 200000, taxes: 38000, total: 238000, payment: 'Efectivo', dueDate: '2026-12-03', observations: 'Entregar el viernes.' }

it('requires an unchecked explicit confirmation and shows the company, customer, IVA and payable total', () => {
  const html = renderToStaticMarkup(<AssistantInvoiceSummary summary={summary} busy={false} onConfirm={() => {}} />)
  expect(html).toContain('Empresa demo')
  expect(html).toContain('Laura')
  expect(html).toContain('IVA 19%')
  expect(html).toContain('238.000')
  expect(html).toContain('Entregar el viernes.')
  expect(html).toContain('disabled=""')
  expect(html).not.toContain('checked=""')
  expect(html).toContain('sin envío real a la DIAN')
})
it('clearly distinguishes real issuance from a demo confirmation', () => {
  const html = renderToStaticMarkup(<AssistantInvoiceSummary summary={{ ...summary, company: { ...summary.company, isDemo: false } }} busy={false} onConfirm={() => {}} />)
  expect(html).toContain('Confirmar y emitir factura')
  expect(html).toContain('enviarla a la DIAN')
  expect(html).not.toContain('Confirmar factura de prueba')
})
it('escapes product and customer text instead of rendering external markup', () => {
  const html = renderToStaticMarkup(<AssistantInvoiceSummary summary={{ ...summary, customer: { ...summary.customer, name: '<script>execute()</script>' } }} busy={false} onConfirm={() => {}} />)
  expect(html).toContain('&lt;script&gt;')
  expect(html).not.toContain('<script>')
})
