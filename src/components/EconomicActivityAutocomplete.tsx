import Autocomplete from './Autocomplete'
import { ECONOMIC_ACTIVITIES } from '../constants/economicActivities'
import { economicActivityMatches, economicActivitySelection, formatEconomicActivity } from '../utils/economicActivity'

interface EconomicActivityAutocompleteProps {
  id: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  ariaDescribedBy?: string
}

export default function EconomicActivityAutocomplete({ id, value, onChange, disabled, ariaDescribedBy }: EconomicActivityAutocompleteProps) {
  return <Autocomplete
    id={id}
    value={economicActivitySelection(value)}
    onChange={activity => onChange(activity ? formatEconomicActivity(activity) : '')}
    options={ECONOMIC_ACTIVITIES}
    getOptionKey={activity => activity.code || `saved:${activity.name}`}
    getOptionLabel={formatEconomicActivity}
    isOptionMatch={economicActivityMatches}
    placeholder="Busca por código CIIU o nombre de la actividad"
    emptyMessage="No se encontraron actividades económicas. Prueba otro código o nombre."
    clearLabel="Borrar actividad económica"
    ariaDescribedBy={ariaDescribedBy}
    disabled={disabled}
    selectOnFocus
    required
  />
}
