import { useState, type ChangeEvent } from 'react'
import { fetchAvailableCompanies } from '../services/authService'
import type { AuthCompany } from '../types/auth'
import { useLocation, useNavigate } from 'react-router-dom'
import { isAdminRole, isAdvisorRole } from '../constants/userRole'
import { useAuth } from '../context/AuthContext'
import { getApiErrorMessage } from '../services/apiClient'
import { ADVISOR_DEMO_SELECTION, selectCompany } from '../utils/selectCompany'
import { SIIGO_DEMO_PATH, SIIGO_DEMO_SELECTION } from '../constants/siigoDemo'
import './CompanySelector.css'

export default function CompanySelector({ location, demoName, disabled = false }: {
  location: 'company' | 'demo' | 'panel'
  demoName?: string
  disabled?: boolean
}) {
  const { user, companies, isLoading, isSwitchingCompany, switchCompany } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const siigoDemo = pathname === SIIGO_DEMO_PATH
  const [error, setError] = useState('')
  const [available, setAvailable] = useState<AuthCompany[] | null>(null)
  const options = available ?? companies
  const loadCompanies = () => {
    if (location !== 'panel') return
    void fetchAvailableCompanies().then(next => { setAvailable(next); setError('') }).catch(failure => setError(getApiErrorMessage(failure, 'No se pudieron cargar las empresas.')))
  }
  const advisor = isAdvisorRole(user?.role)
  const canOpenSiigoDemo = advisor || isAdminRole(user?.role)
  const demo = location === 'demo' || user?.company?.isDemo === true
  const realCompanies = options.filter(company => !company.isDemo || isAdminRole(user?.role))
  const value = siigoDemo ? SIIGO_DEMO_SELECTION : location === 'panel' ? '' : demo && advisor ? ADVISOR_DEMO_SELECTION : user?.company?.id ?? ''

  const handleChange = async (event: ChangeEvent<HTMLSelectElement>) => {
    const selection = event.target.value
    setError('')
    try {
      await selectCompany({ selection, companies: options, activeCompanyId: user?.company?.id, advisor, canOpenSiigoDemo, fromSiigoDemo: siigoDemo, switchCompany, navigate })
      if (location === 'panel' && selection !== ADVISOR_DEMO_SELECTION && selection !== SIIGO_DEMO_SELECTION) navigate('/inicio')
    } catch (failure) {
      setError(getApiErrorMessage(failure, 'No se pudo cambiar de empresa. Intenta nuevamente.'))
    }
  }

  if (!realCompanies.length && !canOpenSiigoDemo && location !== 'panel') return null
  return <>
    <select
      className="app-sidebar__company-select"
      value={value}
      onChange={event => void handleChange(event)}
      onFocus={loadCompanies}
      onPointerDown={loadCompanies}
      disabled={disabled || isLoading || isSwitchingCompany}
      aria-label="Empresa activa"
      title={siigoDemo ? 'Empresa demo Siigo' : demo ? demoName ?? 'Empresa demo Jarvis' : user?.company?.name}
    >
      {location === 'panel' && <option value="" disabled>Elegir empresa</option>}
      {advisor && <option value={ADVISOR_DEMO_SELECTION}>{demoName ?? 'Empresa demo Jarvis'}</option>}
      {canOpenSiigoDemo && <option value={SIIGO_DEMO_SELECTION}>Empresa demo Siigo</option>}
      {realCompanies.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}
    </select>
    {error && <span className="company-selector__error" role="alert">{error}</span>}
  </>
}
