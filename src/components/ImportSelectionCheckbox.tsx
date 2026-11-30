import { useEffect, useRef } from 'react'
import './ImportSelectionCheckbox.css'

interface Props {
  checked: boolean
  indeterminate?: boolean
  disabled?: boolean
  label: string
  onChange: () => void
}

export default function ImportSelectionCheckbox({ checked, indeterminate = false, disabled, label, onChange }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { if (ref.current) ref.current.indeterminate = indeterminate }, [indeterminate])
  return <input ref={ref} className="import-selection-checkbox" type="checkbox" checked={checked}
    disabled={disabled} aria-label={label} title={label} onChange={onChange} />
}
