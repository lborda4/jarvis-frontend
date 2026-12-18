import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { PurchaseImportHistoryTable } from './PurchaseImportHistory'
import type { PurchaseImportSummary } from '../services/purchasesService'

vi.mock('./Button', () => ({ default: ({ variant: _variant, size: _size, ...props }: Record<string, unknown>) => <button {...props} /> }))

const item: PurchaseImportSummary = { id: 'batch', fileName: 'compras.xlsx', createdAt: '2026-12-17T02:30:00Z', status: 'DONE', totalRows: 6, importedRows: 2, reusedRows: 3, errorRows: 1 }
const render = (total = 1, items = [item]) => renderToStaticMarkup(<PurchaseImportHistoryTable items={items} page={1} total={total} disabled={false} onOpen={vi.fn()} onPage={vi.fn()} />)

it('identifica cada archivo con fecha y hora de Colombia y distingue nuevos, reutilizados y errores', () => {
  const html = render()
  expect(html).toContain('compras.xlsx')
  expect(html).toContain('16/12/2026')
  expect(html).toContain('9:30:00')
  expect(html).toContain('2 nuevos')
  expect(html).toContain('3 ya guardados')
  expect(html).toContain('1 por revisar')
  expect(html).toContain('Ver documentos')
  expect(html).toContain('Finalizada')
})

it('conserva el acceso a las cargas antiguas sin nombre y al historial vacío', () => {
  expect(render(1, [{ ...item, fileName: null }])).toContain('Importación anterior (sin nombre de archivo)')
  expect(render(0, [])).toContain('Todavía no hay importaciones')
})

it.each([0, 1, 9, 10, 20])('oculta la paginación cuando %i importaciones caben en una página', total => {
  expect(render(total)).not.toContain('Siguiente')
})

it('permite navegar por las cargas que exceden una página', () => {
  expect(render(21)).toContain('Siguiente')
  expect(render(21)).toContain('1 / 2')
})
