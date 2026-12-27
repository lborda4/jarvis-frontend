import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { companyJarvisModules } from '../types/companyModules'
import LoadingIndicator from './LoadingIndicator'
import JarvisDashboardPage from '../pages/JarvisDashboardPage'
import { useIntegrationSetup } from '../context/IntegrationSetupContext'
import { useMekanoAccess } from '../context/MekanoAccessContext'
import '../pages/AuthPages.css'

function DefaultAppRedirect() {
  const { user } = useAuth()
  const {
    isCheckingSetup,
    requiresSetup,
    setupPath,
    isJarvisCompany,
    isSupportDocumentEnabled,
    integrationMode,
  } = useIntegrationSetup()
  const { standalone: mekanoOnly, enabled: mekanoEnabled, loading: checkingMekano } = useMekanoAccess()

  if (mekanoOnly) return <Navigate to={mekanoEnabled ? '/plantilla-mekano' : '/configuracion/mi-plan-y-pagos?tab=addons'} replace />

  if (isCheckingSetup || checkingMekano || integrationMode === 'unknown') {
    return (
      <div className="auth-loading-screen">
        <LoadingIndicator message="Cargando..." />
      </div>
    )
  }

  if (integrationMode === 'purchases') return <Navigate to="/tu-token" replace />
  if (isJarvisCompany) return companyJarvisModules(user?.company?.jarvisModules).includes('BILLING')
    ? <JarvisDashboardPage /> : <Navigate to="/nomina" replace />

  if (requiresSetup) {
    return (
      <Navigate
        to={setupPath}
        replace
        state={{ integrationSetupRequired: true }}
      />
    )
  }

  if (isSupportDocumentEnabled) {
    return <Navigate to="/documento-soporte" replace />
  }

  return <Navigate to="/documento-soporte" replace />
}

export default DefaultAppRedirect
