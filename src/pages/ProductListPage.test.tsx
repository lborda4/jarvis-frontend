import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import ProductListPage from './ProductListPage'

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'products-tutorial-test' } }) }))
vi.mock('../components/CreateProductModal', () => ({ default: () => null }))
vi.mock('../services/queryCache', () => ({ companyQueryKey: () => 'products-test', peekCachedQuery: () => ({ items: [], total: 0 }) }))

it('offers the tutorial alongside product creation and importing', () => {
  const html = renderToStaticMarkup(<MemoryRouter><ProductListPage /></MemoryRouter>)
  expect(html).toContain('Ver tutorial')
  expect(html).toContain('Crear producto')
  expect(html).toContain('href="/productos/importar"')
})
