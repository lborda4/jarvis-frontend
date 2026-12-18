export interface PurchaseSelection { all: boolean; ids: Set<string> }
export const emptyPurchaseSelection = (): PurchaseSelection => ({ all: false, ids: new Set() })
// En modo «todas», solo guardamos las excepciones desmarcadas.
export const isPurchaseSelected = (selection: PurchaseSelection, id: string) => selection.all !== selection.ids.has(id)
export const purchaseSelectionCount = (selection: PurchaseSelection, total: number) => selection.all ? Math.max(0, total - selection.ids.size) : selection.ids.size
export function changePurchaseSelection(selection: PurchaseSelection, ids: string[], checked: boolean): PurchaseSelection {
  const next = new Set(selection.ids)
  ids.forEach(id => checked !== selection.all ? next.add(id) : next.delete(id))
  return { ...selection, ids: next }
}
