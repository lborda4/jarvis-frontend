import { beforeEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import DocumentExchangeRate from './DocumentExchangeRate'

const harness = vi.hoisted(() => ({
  states: [] as unknown[], index: 0,
  effects: [] as Array<() => void | (() => void)>,
  fetch: vi.fn(),
}))
vi.mock('react', async importOriginal => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useState: (initial: unknown) => {
      const index = harness.index++
      if (!(index in harness.states)) harness.states[index] = initial
      return [harness.states[index], (next: unknown) => {
        harness.states[index] = typeof next === 'function' ? next(harness.states[index]) : next
      }]
    },
    useEffect: (effect: () => void | (() => void)) => { harness.effects.push(effect) },
  }
})
vi.mock('../services/exchangeRateService', () => ({ fetchDocumentExchangeRate: harness.fetch }))
vi.mock('../services/apiClient', () => ({ getApiErrorMessage: (error: Error) => error.message }))
vi.mock('./Button', () => ({ default: ({ children }: { children: string }) => <button type="button">{children}</button> }))

const trm = {
  currency: 'USD', quoteCurrency: 'COP', rate: 4050.25, requestedDate: '2026-09-06',
  validFrom: '2026-09-05', validTo: '2026-09-07', kind: 'TRM',
  source: 'Superintendencia Financiera · Datos Abiertos', sourceUrl: 'https://www.datos.gov.co/',
}
function render(currency = 'USD', date = '2026-09-06', onQuote?: (quote: import('../services/exchangeRateService').DocumentExchangeRate) => void) {
  harness.index = 0
  harness.effects = []
  return renderToStaticMarkup(<DocumentExchangeRate currency={currency} date={date} onQuote={onQuote} />)
}

it('propone al formulario únicamente una cotización que corresponde a la moneda y fecha consultadas', async () => {
  const receive = vi.fn()
  harness.fetch.mockResolvedValue(trm)
  render('USD', '2026-09-06', receive); harness.effects[0](); await settle()
  expect(receive).toHaveBeenCalledWith(trm)
  receive.mockClear()
  harness.fetch.mockResolvedValue({ ...trm, currency: 'EUR' })
  render('USD', '2026-09-06', receive); harness.effects[0](); await settle()
  expect(receive).not.toHaveBeenCalled()
})
const settle = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve() }
beforeEach(() => { harness.states = []; harness.fetch.mockReset() })

it('oculta el aviso y no consulta una tasa para COP', () => {
  expect(render('COP')).toBe('')
  harness.effects[0]()
  expect(harness.fetch).not.toHaveBeenCalled()
})

it('consulta automáticamente y muestra valor, unidad, fuente y vigencia oficial', async () => {
  harness.fetch.mockResolvedValue(trm)
  expect(render()).toContain('Consultando tasa de cambio')
  harness.effects[0]()
  await settle()
  const html = render()
  expect(harness.fetch).toHaveBeenCalledWith('USD', '2026-09-06', expect.any(AbortSignal))
  expect(html).toContain('1 USD = 4.050,25 COP')
  expect(html).toContain('Vigente del 05/09/2026 al 07/09/2026')
  expect(html).toContain('Superintendencia Financiera')
})

it('muestra las otras monedas como referencia con la fecha real de la cotización', async () => {
  harness.fetch.mockResolvedValue({ ...trm, currency: 'EUR', kind: 'REFERENCE', validFrom: '2026-09-04', source: 'Frankfurter' })
  render('EUR'); harness.effects[0](); await settle()
  const html = render('EUR')
  expect(html).toContain('Tasa de cambio de referencia')
  expect(html).toContain('1 EUR =')
  expect(html).toContain('Referencia del 04/09/2026')
  expect(html).not.toContain('TRM oficial')
})

it('cancela e ignora la respuesta anterior al cambiar de moneda', async () => {
  let resolveUsd!: (quote: typeof trm) => void
  harness.fetch.mockImplementationOnce(() => new Promise(resolve => { resolveUsd = resolve }))
  render(); const cleanup = harness.effects[0]()
  if (typeof cleanup === 'function') cleanup()
  expect(harness.fetch.mock.calls[0][2].aborted).toBe(true)
  harness.fetch.mockResolvedValue({ ...trm, currency: 'EUR', kind: 'REFERENCE' })
  render('EUR'); harness.effects[0](); await settle()
  resolveUsd(trm); await settle()
  const html = render('EUR')
  expect(html).toContain('1 EUR =')
  expect(html).not.toContain('1 USD =')
})

it('oculta la tasa de la fecha anterior mientras se consulta la nueva fecha', async () => {
  harness.fetch.mockResolvedValue(trm)
  render(); harness.effects[0](); await settle()
  const html = render('USD', '2026-09-08')
  expect(html).toContain('Consultando tasa de cambio')
  expect(html).not.toContain('4.050,25')
  harness.effects[0]()
  expect(harness.fetch).toHaveBeenLastCalledWith('USD', '2026-09-08', expect.any(AbortSignal))
  await settle()
  expect(render('USD', '2026-09-08')).not.toContain('4.050,25')
})

it('informa la falla y permite reintentar sin mostrar valores inventados', async () => {
  harness.fetch.mockRejectedValue(new Error('No hay una TRM publicada.'))
  render(); harness.effects[0](); await settle()
  const html = render()
  expect(html).toContain('No hay una TRM publicada.')
  expect(html).toContain('Reintentar consulta')
  expect(html).not.toContain('1 USD =')
})

it('espera una fecha antes de consultar', () => {
  expect(render('USD', '')).toContain('Selecciona la fecha del documento')
  harness.effects[0]()
  expect(harness.fetch).not.toHaveBeenCalled()
})
