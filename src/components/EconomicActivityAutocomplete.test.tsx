import { beforeEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import Autocomplete, { type AutocompleteProps } from './Autocomplete'
import EconomicActivityAutocomplete from './EconomicActivityAutocomplete'
import { ECONOMIC_ACTIVITIES, type EconomicActivity } from '../constants/economicActivities'

vi.mock('./Autocomplete', () => ({ default: vi.fn(() => null) }))
beforeEach(() => vi.clearAllMocks())

function render(value: string, onChange = vi.fn(), disabled = false) {
  renderToStaticMarkup(<EconomicActivityAutocomplete id="activity" value={value} onChange={onChange} disabled={disabled} ariaDescribedBy="activity-hint" />)
  return vi.mocked(Autocomplete).mock.calls[0][0] as AutocompleteProps<EconomicActivity>
}

it('ofrece el catálogo completo y selecciona la descripción oficial de un código existente', () => {
  const props = render('6201')
  expect(props.options).toBe(ECONOMIC_ACTIVITIES)
  expect(props.value?.code).toBe('6201')
  expect(props.getOptionLabel(props.value!)).toContain('6201 - Actividades de desarrollo de sistemas informáticos')
  expect(props.isOptionMatch!(props.value!, 'programacion')).toBe(true)
})

it('guarda el código con su descripción y permite borrar la actividad', () => {
  const onChange = vi.fn()
  const props = render('', onChange)
  const activity = ECONOMIC_ACTIVITIES.find(item => item.code === '0111')!
  props.onChange(activity)
  expect(onChange).toHaveBeenLastCalledWith(`0111 - ${activity.name}`)
  props.onChange(null)
  expect(onChange).toHaveBeenLastCalledWith('')
})

it('conserva los valores anteriores y respeta el bloqueo del formulario y la ayuda accesible', () => {
  const props = render('Actividad anterior', vi.fn(), true)
  expect(props.getOptionLabel(props.value!)).toBe('Actividad anterior')
  expect(props.required).toBe(true)
  expect(props.disabled).toBe(true)
  expect(props.ariaDescribedBy).toBe('activity-hint')
})
