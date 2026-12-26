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
import { hydrateFromStorage } from '../services/realtime/purchaseInvoiceImportJobsStore'
import './AppLayout.css'

function AppLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const contentRef = useRef<HTMLDivElement>(null)
  const { isJarvisCompany, integrationMode } = useIntegrationSetup()
  const { user } = useAuth()
  const { readOnly } = useSubscriptionAccess()
  const location = useLocation()
  const modules = companyJarvisModules(user?.company?.jarvisModules)
  const requiredModule = jarvisModuleForPath(location.pathname)
  const moduleUnavailable = isJarvisCompany && requiredModule && !modules.includes(requiredModule)
  const tokenRouteUnavailable = integrationMode === 'purchases' && !['/', '/tu-token', '/mis-compras', '/plantilla-mekano', '/configuracion/mi-plan-y-pagos'].includes(location.pathname)

  useEffect(() => {
    void hydrateFromStorage()
  }, [])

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
        {integrationMode !== 'purchases' && <GlobalSearch />}
        <DianServiceNotice key={user?.id} />
        <SessionBillingNotices key={`billing:${user?.id}:${user?.company?.id}`} />
        {integrationMode !== 'purchases' && <SubscriptionExpiryNotice key={`${user?.id}:${user?.company?.id}`} provider={isJarvisCompany ? 'JARVIS' : 'SIIGO'} showNotice={false} />}
        <JarvisDocumentQuotaNotice />
        <JarvisBackNavigation key={user?.company?.id} enabled={isJarvisCompany}>
          {tokenRouteUnavailable ? <Navigate to="/tu-token" replace /> : moduleUnavailable ? <Navigate to="/inicio" replace /> : <Outlet />}
        </JarvisBackNavigation>
      </div>

      <ScrollToTopButton scrollContainerRef={contentRef} />
      {isJarvisCompany && !readOnly && <DashboardCreateMenu key={`${user?.company?.id}:${location.key}`} variant="floating" />}

      <PurchaseInvoiceImportBadge />
    </div>
  )
}

export default AppLayout
