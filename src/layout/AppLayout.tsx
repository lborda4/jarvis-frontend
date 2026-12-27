import { useEffect, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { companyJarvisModules, jarvisModuleForPath } from '../types/companyModules'
import Sidebar from './Sidebar'
import GlobalSearch from '../components/GlobalSearch'
import ScrollToTopButton from '../components/ScrollToTopButton'
import DashboardCreateMenu from '../components/DashboardCreateMenu'
import PurchaseInvoiceImportBadge from '../components/supportDocument/PurchaseInvoiceImportBadge'
import JarvisDocumentQuotaNotice from '../components/JarvisDocumentQuotaNotice'
import SubscriptionExpiryNotice from '../components/SubscriptionExpiryNotice'
import SessionBillingNotices from '../components/SessionBillingNotices'
import DianServiceNotice from '../components/DianServiceNotice'
import { useSubscriptionAccess } from '../context/SubscriptionAccessContext'
import JarvisBackNavigation from '../components/JarvisBackNavigation'
import { useAuth } from '../context/AuthContext'
import { useIntegrationSetup } from '../context/IntegrationSetupContext'
import { useMekanoAccess } from '../context/MekanoAccessContext'
import LoadingIndicator from '../components/LoadingIndicator'
import { hydrateFromStorage } from '../services/realtime/purchaseInvoiceImportJobsStore'
import { companyNeedsDianNotice } from '../utils/panelDataNeeds'
import './AppLayout.css'

function AppLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const contentRef = useRef<HTMLDivElement>(null)
  const { isJarvisCompany, integrationMode } = useIntegrationSetup()
  const { user } = useAuth()
  const { readOnly } = useSubscriptionAccess()
  const { standalone: mekanoOnly, enabled: mekanoEnabled, loading: checkingMekano } = useMekanoAccess()
  const location = useLocation()
  const modules = companyJarvisModules(user?.company?.jarvisModules)
  const requiredModule = jarvisModuleForPath(location.pathname)
  const moduleUnavailable = isJarvisCompany && requiredModule && !modules.includes(requiredModule)
  const tokenRouteUnavailable = integrationMode === 'purchases' && !['/', '/tu-token', '/mis-compras', '/plantilla-mekano', '/configuracion/mi-plan-y-pagos'].includes(location.pathname)

  useEffect(() => {
    void hydrateFromStorage()
  }, [])

  if (checkingMekano && integrationMode === 'unknown') return <LoadingIndicator message="Cargando planes de la empresa…" />

  return (
    <div
      className={`app-layout${isSidebarOpen ? '' : ' app-layout--sidebar-collapsed'}${isJarvisCompany ? ' app-layout--jarvis' : ''}`}
    >
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onOpen={() => setIsSidebarOpen(true)}
      />

      <div className="app-layout__content" ref={contentRef}>
        {!mekanoOnly && integrationMode !== 'purchases' && <GlobalSearch />}
        {!mekanoOnly && companyNeedsDianNotice(location.pathname) && <DianServiceNotice key={user?.id} />}
        {!mekanoOnly && <SessionBillingNotices key={`billing:${user?.id}:${user?.company?.id}`} />}
        {!mekanoOnly && integrationMode !== 'purchases' && <SubscriptionExpiryNotice key={`${user?.id}:${user?.company?.id}`} provider={isJarvisCompany ? 'JARVIS' : 'SIIGO'} showNotice={false} />}
        {!mekanoOnly && <JarvisDocumentQuotaNotice />}
        <JarvisBackNavigation key={user?.company?.id} enabled={isJarvisCompany}>
          {mekanoOnly && !['/plantilla-mekano', '/configuracion/mi-plan-y-pagos'].includes(location.pathname) ? <Navigate to={mekanoEnabled ? '/plantilla-mekano' : '/configuracion/mi-plan-y-pagos?tab=addons'} replace /> : tokenRouteUnavailable ? <Navigate to="/tu-token" replace /> : moduleUnavailable ? <Navigate to="/inicio" replace /> : <Outlet />}
        </JarvisBackNavigation>
      </div>

      <ScrollToTopButton scrollContainerRef={contentRef} />
      {!mekanoOnly && isJarvisCompany && !readOnly && <DashboardCreateMenu key={`${user?.company?.id}:${location.key}`} variant="floating" />}

      {!mekanoOnly && <PurchaseInvoiceImportBadge />}
    </div>
  )
}

export default AppLayout
