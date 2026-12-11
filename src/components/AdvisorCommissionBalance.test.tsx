import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CommissionBalanceDetails } from './AdvisorCommissionBalance'
import type { AdvisorCommissionBalance } from '../types/advisor'

const data: AdvisorCommissionBalance = { advisorId: 'a', month: '2026-12', totalCommissionCop: 80000, monthCommissionCop: 25000, paidCommissionCop: 55000, pendingCommissionCop: 25000, snapshot: 'snapshot', history: [] }
describe('saldo del comercial', () => {
  it('distingue comisiones acumuladas, del mes, pagadas y pendientes', () => {
    const html = renderToStaticMarkup(<CommissionBalanceDetails data={data} />)
    for (const text of ['Comisión total', 'Comisión del mes', 'Comisión pagada', 'Comisión por pagar', '80.000', '55.000', '25.000', '2026-12']) expect(html).toContain(text)
    expect(html).toContain('Aún no hay pagos registrados'); expect(html).not.toContain('Siguiente')
  })
  it('muestra el historial y pagina usando su total', () => {
    const history = Array.from({ length: 11 }, (_, index) => ({ id: String(index), amountCop: 5000, paidAt: '2026-12-10T12:00:00Z', paidByName: 'Administradora', salesCount: 2 }))
    const html = renderToStaticMarkup(<CommissionBalanceDetails data={{ ...data, pendingCommissionCop: 0, history }} />)
    expect(html).toContain('1 / 2'); expect((html.match(/Administradora/g) ?? []).length).toBe(10)
    expect(renderToStaticMarkup(<CommissionBalanceDetails data={{ ...data, history: history.slice(0, 10) }} />)).not.toContain('Siguiente')
  })
})
