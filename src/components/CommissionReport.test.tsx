import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { CommissionReportTotals } from './CommissionReport'
import type { AdvisorSale } from '../types/advisor'

const paid = [{ priceCop: 139900, commissionCop: 13990 }] as AdvisorSale[]
const pending = [{ priceCop: 200000, commissionCop: 20000 }] as AdvisorSale[]

it.each([25000, 0])('muestra el saldo pendiente de liquidación al comercial: %s', pendingCommissionCop => {
  const html = renderToStaticMarkup(<CommissionReportTotals commercial paid={paid} pending={pending} pendingCommissionCop={pendingCommissionCop} />)
  expect(html).toContain('Comisión disponible por cobrar')
  expect(html).toContain(pendingCommissionCop ? '$25.000 COP' : '$0 COP')
  expect(html).toContain('$13.990 COP')
  expect(html).not.toContain('Ventas pagadas')
  expect(html).not.toContain('$200.000 COP')
  expect(html).toContain('Comisión pendiente de pago del cliente')
  expect(html).toContain('$20.000 COP')
  expect(html.match(/<strong>/g)).toHaveLength(3)
})

it('conserva los totales de ventas del reporte general de admin', () => {
  const html = renderToStaticMarkup(<CommissionReportTotals paid={paid} pending={pending} />)
  expect(html).toContain('Ventas pagadas')
  expect(html).toContain('$139.900 COP')
  expect(html).toContain('Pendiente de cobro')
  expect(html).toContain('$200.000 COP')
})
