import { expect, it } from 'vitest'
import { changePurchaseSelection, emptyPurchaseSelection, isPurchaseSelected, purchaseSelectionCount } from './purchaseSelection'

it('selecciona todos sin cargar los IDs y mantiene la selección al cambiar de página', () => {
  const selection = { all: true, ids: new Set<string>() }
  expect(purchaseSelectionCount(selection, 249)).toBe(249)
  expect(isPurchaseSelected(selection, 'pagina-1')).toBe(true)
  expect(isPurchaseSelected(selection, 'pagina-13')).toBe(true)
  expect(selection.ids.size).toBe(0)
})
it('permite desmarcar y volver a marcar una página dentro de todas', () => {
  const all = { all: true, ids: new Set<string>() }
  const selection = changePurchaseSelection(all, ['a', 'b'], false)
  expect(purchaseSelectionCount(selection, 249)).toBe(247)
  expect(isPurchaseSelected(selection, 'a')).toBe(false)
  expect(isPurchaseSelected(selection, 'c')).toBe(true)
  expect(purchaseSelectionCount(changePurchaseSelection(selection, ['a', 'b'], true), 249)).toBe(249)
  expect(all.ids.size).toBe(0)
})
it('conserva la selección manual de registros de distintas páginas y permite limpiarla', () => {
  const selection = changePurchaseSelection(emptyPurchaseSelection(), ['a', 'z'], true)
  expect(purchaseSelectionCount(selection, 249)).toBe(2)
  expect(isPurchaseSelected(selection, 'a')).toBe(true)
  expect(isPurchaseSelected(selection, 'b')).toBe(false)
  expect(purchaseSelectionCount(changePurchaseSelection(selection, ['a'], false), 249)).toBe(1)
  expect(purchaseSelectionCount(emptyPurchaseSelection(), 249)).toBe(0)
})
