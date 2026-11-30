import { useState } from 'react'

// Keep deselections across pages and progress updates. Eligibility always comes
// from the current validation/delivery state, so completed rows cannot be resent.
export default function useImportSelection<T extends { row: number }>(rows: T[], eligible: (row: T) => boolean) {
  const [excluded, setExcluded] = useState<Set<number>>(new Set())
  const selectable = rows.filter(eligible)
  const selectedRows = selectable.filter(row => !excluded.has(row.row))
  const isSelected = (row: T) => eligible(row) && !excluded.has(row.row)
  return {
    selectedRows,
    isSelected,
    isEligible: eligible,
    allSelected: selectable.length > 0 && selectedRows.length === selectable.length,
    someSelected: selectedRows.length > 0 && selectedRows.length < selectable.length,
    noneAvailable: selectable.length === 0,
    toggle: (row: T) => {
      if (!eligible(row)) return
      setExcluded(current => {
        const next = new Set(current)
        if (next.has(row.row)) next.delete(row.row)
        else next.add(row.row)
        return next
      })
    },
    toggleAll: () => setExcluded(selectedRows.length === selectable.length ? new Set(selectable.map(row => row.row)) : new Set()),
    reset: () => setExcluded(new Set()),
  }
}
