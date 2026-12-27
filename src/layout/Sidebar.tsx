import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import CompanySelector from '../components/CompanySelector'
import SidebarBrand from '../components/SidebarBrand'
import IntegrationPolicyModal from '../components/IntegrationPolicyModal'
import { getIntegrationPolicy } from '../constants/integrationPolicies'
import { useAuth } from '../context/AuthContext'
import { useIntegrationSetup } from '../context/IntegrationSetupContext'
import { useMekanoAccess } from '../context/MekanoAccessContext'
import { WHATSAPP_SUPPORT_HREF } from '../constants/contact'
import {
  AdminIcon,
  HomeIcon,
  ChevronDownIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  DocumentIcon,
  HelpIcon,
  PackageIcon,
  SuppliersIcon,
  TaxIcon,
  PaymentCardIcon,
  // PulseIcon,
  SettingsIcon,
} from '../components/icons/SidebarIcons'
import { isAdminRole, isAdvisorRole } from '../constants/userRole'
import { companyJarvisModules } from '../types/companyModules'

// const BANK_STATEMENTS_ROOT = '/extractos-bancarios'
// const BANK_STATEMENT_CHILDREN = [
//   { label: 'Cargar extracto', to: '/extractos-bancarios/cargar' },
//   { label: 'Historial de cierres', to: '/extractos-bancarios/historial' },
// ]

const PRODUCTS_ROOT = '/productos'

interface NavItem {
  label: string
  to: string
  icon?: (props: { className?: string }) => React.JSX.Element
  featureEnabled?: boolean
  children?: NavItem[]
}

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
  onOpen: () => void
}

function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)

  if (parts.length === 0) {
    return 'U'
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }

  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
}

function Sidebar({ isOpen, onClose, onOpen }: SidebarProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const [expandedBranch, setExpandedBranch] = useState<{ route: string; groups: string[] } | null>(null)
  const [policyOpen, setPolicyOpen] = useState(false)
  const { user, companies, isLoading, logout } =
    useAuth()
  const {
    isSupportDocumentEnabled,
    isPurchaseInvoiceEnabled,
    isSalesInvoiceEnabled,
    isCreditNoteEnabled,
    hasSupportDocumentAccess,
    hasPurchaseInvoiceAccess,
    requiresSetup,
    setupPath,
    isJarvisCompany,
    isJarvisCompanyConfigured,
    isElectronicInvoiceResolutionConfigured,
    isSupportDocumentResolutionConfigured,
    integrationMode,
    isConfigured,
    isSubscriptionActive,
    documentQuotas,
    documentLimit: totalDocumentLimit,
    documentsUsed: totalDocumentsUsed,
    documentsRemaining: totalDocumentsRemaining,
  } = useIntegrationSetup()
  const { enabled: hasMekanoPlan, standalone: mekanoOnly } = useMekanoAccess()
  const activePolicy = getIntegrationPolicy(integrationMode)
  const modules = companyJarvisModules(user?.company?.jarvisModules)
  const hasBilling = modules.includes('BILLING')
  const hasPayroll = modules.includes('PAYROLL')
  const companyName = user?.company?.name ?? 'Mi Empresa'
  const userName = user?.name?.trim() || 'Usuario'
  const userEmail = user?.email?.trim() || ''
  const settingsItem: NavItem = { label: 'Configuración', to: 'configuracion', icon: SettingsIcon, children: [
    ...(integrationMode !== 'purchases' ? [{ label: 'Configuración inicial', to: setupPath, icon: SettingsIcon }] : []),
    { label: 'Mi plan y pagos', to: '/configuracion/mi-plan-y-pagos', icon: PaymentCardIcon },
  ] }
  const showUsageIndicator = !mekanoOnly && isConfigured && isSubscriptionActive && !isJarvisCompany && integrationMode !== 'purchases'
  const activeQuota = !isJarvisCompany ? documentQuotas[location.pathname.startsWith('/factura-compra') ? 'PURCHASE_INVOICE' : 'SUPPORT_DOCUMENT'] : undefined
  const documentLimit = activeQuota ? activeQuota.documentLimit : totalDocumentLimit
  const documentsUsed = activeQuota ? activeQuota.documentsUsed : totalDocumentsUsed
  const documentsRemaining = activeQuota ? activeQuota.remaining : totalDocumentsRemaining
  const quotaLabel = activeQuota ? (location.pathname.startsWith('/factura-compra') ? 'facturas de compra' : 'documentos soporte') : 'documentos'
  const isUnlimited = documentLimit == null
  const limit = documentLimit ?? 0
  const remaining = documentsRemaining ?? (isUnlimited ? null : Math.max(0, limit - documentsUsed))
  const usagePercent = isUnlimited || limit <= 0
    ? 0
    : Math.min(100, Math.round((documentsUsed / limit) * 100))
  const usageTone: 'normal' | 'warning' | 'danger' = isUnlimited
    ? 'normal'
    : remaining === 0
      ? 'danger'
      : remaining !== null && limit > 0 && (remaining <= 5 || remaining / limit <= 0.1)
        ? 'warning'
        : 'normal'

  let navItems: NavItem[] = [
    ...(hasMekanoPlan ? [{ label: 'Plantilla Mekano', to: '/plantilla-mekano', icon: DocumentIcon }] : []),
    ...(integrationMode === 'purchases' ? [{ label: 'Tu token', to: '/tu-token', icon: DocumentIcon }] : []),
    ...(isJarvisCompany ? [{ label: 'Inicio', to: '/inicio', icon: HomeIcon }] : []),
    ...(isJarvisCompany && hasBilling ? [{ label: 'Reportes', to: '/reportes', icon: DocumentIcon }] : []),
    ...(isJarvisCompany
      ? (hasBilling ? [
          {
            label: 'Documentos electrónicos',
            to: 'documentos-electronicos',
            icon: DocumentIcon,
            children: [
              {
                label: 'Factura de venta',
                to: 'factura-venta-grupo',
                icon: DocumentIcon,
                children: [
                  { label: 'Facturas de venta', to: '/factura-venta', icon: DocumentIcon, featureEnabled: isSalesInvoiceEnabled },
                  { label: 'Notas crédito', to: '/nota-credito', icon: DocumentIcon, featureEnabled: isCreditNoteEnabled },
                  { label: 'Notas débito', to: '/nota-debito', icon: DocumentIcon, featureEnabled: isSalesInvoiceEnabled },
                ],
              },
              ...(hasSupportDocumentAccess
                ? [
                    {
                      label: 'Documento soporte',
                      to: 'documento-soporte-grupo',
                      icon: DocumentIcon,
                      children: [
                        { label: 'Documentos soporte', to: '/documento-soporte', icon: DocumentIcon, featureEnabled: isSupportDocumentEnabled },
                        { label: 'Notas de ajuste', to: '/nota-ajuste', icon: DocumentIcon, featureEnabled: isSupportDocumentEnabled },
                      ],
                    },
                  ]
                : []),
              { label: 'Eventos RADIAN', to: '/eventos-radian', icon: DocumentIcon, featureEnabled: isJarvisCompanyConfigured },
            ],
          },
        ] : [])
      : [
          ...(hasSupportDocumentAccess
            ? [
                {
                  label: 'Documento soporte',
                  to: '/documento-soporte',
                  icon: DocumentIcon,
                  featureEnabled: isSupportDocumentEnabled,
                },
              ]
            : []),
          ...(hasPurchaseInvoiceAccess
            ? [
                {
                  label: 'Factura de compra',
                  to: '/factura-compra',
                  icon: DocumentIcon,
                  featureEnabled: isPurchaseInvoiceEnabled,
                },
              ]
            : []),
        ]),
    ...(isJarvisCompany && hasPayroll ? [{
      label: 'Nómina electrónica',
      to: 'nomina-electronica',
      icon: DocumentIcon,
      children: [
        {label: 'Nóminas', to: '/nomina', icon: DocumentIcon},
        {label: 'Empleados', to: '/nomina/empleados', icon: SuppliersIcon},
      ],
    }] : []),
    ...(isJarvisCompany && hasBilling
      ? [{
          label: 'Categorías',
          to: 'categorias',
          icon: PackageIcon,
          children: [
            { label: 'Productos', to: '/productos/listar', icon: PackageIcon },
            { label: 'Impuestos y retenciones', to: '/impuestos-retenciones', icon: TaxIcon },
            { label: 'Formas de pago', to: '/formas-de-pago', icon: PaymentCardIcon },
            { label: 'Terceros', to: '/terceros', icon: SuppliersIcon },
          ],
        }]
      : []),
    // Extractos bancarios oculto temporalmente a pedido explícito — la ruta y
    // la página siguen intactas, solo se saca el ítem del menú (ver las
    // constantes comentadas arriba para volver a habilitarlo).
    ...(isAdvisorRole(user?.role)
      ? [{ label: 'Panel comercial', to: '/asesor', icon: AdminIcon }]
      : []),
    ...(isAdminRole(user?.role)
      ? [
          {
            label: 'Administración',
            to: '/admin',
            icon: AdminIcon,
          },
        ]
      : []),
  ]

  if (mekanoOnly) navItems = navItems.filter(item => ['/plantilla-mekano', '/admin', '/asesor'].includes(item.to))
  else navItems.push(settingsItem)

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const isActive = (to: string) => {
    if (to === '/nomina') return location.pathname === '/nomina' || location.pathname.startsWith('/nomina/nueva')
    if (to === '/documento-soporte') return location.pathname.startsWith('/documento-soporte')
    if (to === '/factura-compra') return location.pathname.startsWith('/factura-compra')
    if (to === '/factura-venta') return location.pathname === '/factura-venta' || location.pathname.startsWith('/factura-venta/')
    if (to === '/nota-credito') return location.pathname.startsWith('/nota-credito')
    if (to === '/nota-debito') return location.pathname.startsWith('/nota-debito')
    if (to === '/nota-ajuste') return location.pathname.startsWith('/nota-ajuste')
    if (to === '/terceros') return location.pathname.startsWith('/terceros')
    if (to === '/productos/listar') return location.pathname.startsWith(PRODUCTS_ROOT)
    return location.pathname === to
  }

  const isItemDisabled = (item: NavItem) => item.featureEnabled === false

  const isBranchActive = (item: NavItem): boolean =>
    item.children?.some(isBranchActive) || (!item.children && !isItemDisabled(item) && isActive(item.to))

  const activeGroups = (items: NavItem[]): string[] => {
    const group = items.find(item => item.children && isBranchActive(item))
    return group ? [group.to, ...activeGroups(group.children!)] : []
  }
  // Manual expansion belongs to this company and page. Navigation opens the
  // current branch again without preserving unrelated groups from other pages.
  const route = `${user?.company?.id ?? ''}:${location.key}:${location.pathname}`
  const openGroups = expandedBranch?.route === route ? expandedBranch.groups : activeGroups(navItems)
  const expandGroup = (item: NavItem, parents: string[]) => {
    setExpandedBranch({ route, groups: [...parents, item.to, ...activeGroups(item.children ?? [])] })
  }

  const renderNavItem = (item: NavItem, iconOnly: boolean, parents: string[] = []) => {
    const nested = parents.length > 0
    const Icon = item.icon ?? DocumentIcon

    if (item.children) {
      const groupActive = isBranchActive(item)
      const isExpanded = openGroups.includes(item.to)
      const groupId = 'sidebar-group-' + item.to

      if (iconOnly) {
        return (
          <button
            key={item.to}
            type="button"
            className={`app-sidebar__link app-sidebar__link--icon-only app-sidebar__group-toggle${groupActive ? ' app-sidebar__link--active' : ''}`}
            title={item.label}
            aria-label={`Abrir ${item.label}`}
            aria-expanded={false}
            onClick={() => {
              expandGroup(item, parents)
              onOpen()
            }}
          >
            <Icon className="app-sidebar__link-icon" />
          </button>
        )
      }

      return (
        <div key={item.to} className={`app-sidebar__group${nested ? ' app-sidebar__group--nested' : ''}`}>
          <button
            type="button"
            className={[
              'app-sidebar__link',
              'app-sidebar__group-toggle',
              groupActive ? 'app-sidebar__group-toggle--active' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => isExpanded ? setExpandedBranch({ route, groups: parents }) : expandGroup(item, parents)}
            aria-controls={isExpanded ? groupId : undefined}
            aria-expanded={isExpanded}
          >
            <Icon className="app-sidebar__link-icon" />
            <span>{item.label}</span>
            <ChevronDownIcon
              className={[
                'app-sidebar__group-chevron',
                isExpanded ? 'app-sidebar__group-chevron--open' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            />
          </button>

          {isExpanded && (
            <div id={groupId} className="app-sidebar__group-children">
              {item.children.map((child) => renderNavItem(child, false, [...parents, item.to]))}
            </div>
          )}
        </div>
      )
    }

    const isDisabled = isItemDisabled(item)
    const active = !isDisabled && isActive(item.to)
    const linkClass = [
      nested ? 'app-sidebar__child-link' : 'app-sidebar__link',
      iconOnly ? 'app-sidebar__link--icon-only' : '',
      active ? (nested ? 'app-sidebar__child-link--active' : 'app-sidebar__link--active') : '',
      isDisabled ? 'app-sidebar__link--disabled' : '',
    ]
      .filter(Boolean)
      .join(' ')
    const disabledTitle = isJarvisCompany
      ? 'Requiere plan activo y configuración completa de Jarvis'
      : 'Requiere plan activo, credenciales SIIGO y cuentas sincronizadas'

    if (isDisabled) {
      return (
        <span
          key={item.label}
          className={linkClass}
          aria-disabled="true"
          title={disabledTitle}
        >
          {nested && !item.icon ? <span className="app-sidebar__child-dot" aria-hidden="true" /> : <Icon className="app-sidebar__link-icon" />}
          {!iconOnly && <span>{item.label}</span>}
        </span>
      )
    }

    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/nomina'}
        className={linkClass}
        title={iconOnly ? item.label : undefined}
        aria-label={iconOnly ? item.label : undefined}
      >
        {nested && !item.icon ? <span className="app-sidebar__child-dot" aria-hidden="true" /> : <Icon className="app-sidebar__link-icon" />}
        {!iconOnly && <span>{item.label}</span>}
      </NavLink>
    )
  }

  const renderNavItems = (iconOnly: boolean) => navItems.map((item) => renderNavItem(item, iconOnly))

  return (
    <aside
      className={`app-sidebar${isOpen ? '' : ' app-sidebar--collapsed'}`}
      aria-label="Menú principal"
    >
      <SidebarBrand collapsed={!isOpen} onExpand={onOpen}>
            {companies.length > 0 || isAdvisorRole(user?.role) ? (
              <CompanySelector location="company" />
            ) : (
              <span className="app-sidebar__brand-title" title={companyName}>
                {isLoading ? 'Cargando...' : companyName}
              </span>
            )}
            <button
              type="button"
              className="app-sidebar__collapse-btn"
              onClick={onClose}
              aria-label="Ocultar menú lateral"
              title="Ocultar menú"
            >
              {/* Doble flecha hacia la izquierda: apunta hacia donde se va el
                  panel al esconderse. El icono anterior (un rectángulo con
                  una división) no dejaba claro qué hacía el botón. */}
              <ChevronsLeftIcon className="app-sidebar__collapse-icon" />
            </button>
      </SidebarBrand>

      <nav
        className={`app-sidebar__nav${isOpen ? '' : ' app-sidebar__nav--rail'}`}
        aria-label="Navegación principal"
      >
        {renderNavItems(!isOpen)}
      </nav>

      {isOpen ? (
        <>
          {showUsageIndicator && (
            <div className={`app-sidebar__usage app-sidebar__usage--${usageTone}`}>
              <div className="app-sidebar__usage-header">
                <DocumentIcon className="app-sidebar__usage-icon" />
                <span className="app-sidebar__usage-label">
                  {isUnlimited
                    ? `${quotaLabel.charAt(0).toUpperCase() + quotaLabel.slice(1)} ilimitados`
                    : `${remaining} de ${limit} ${quotaLabel} disponibles`}
                </span>
              </div>
              <NavLink to="/configuracion/mi-plan-y-pagos?tab=topups" className="app-sidebar__help-link">Ver mi plan y recargas</NavLink>
              {!isUnlimited && (
                <div
                  className="app-sidebar__usage-bar"
                  role="progressbar"
                  aria-valuenow={usagePercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Documentos usados del plan"
                >
                  <div
                    className="app-sidebar__usage-bar-fill"
                    style={{ width: `${usagePercent}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {requiresSetup && (!isJarvisCompany || !(isElectronicInvoiceResolutionConfigured || isSupportDocumentResolutionConfigured)) && (
            <p className="app-sidebar__setup-hint">
              {isJarvisCompany
                ? 'Configura tu empresa y las resoluciones de facturación para habilitar todas las funcionalidades de JARVIS.'
                : 'Configure las credenciales de SIIGO y un plan con documento soporte para habilitar Documento soporte.'}
            </p>
          )}

          <div className="app-sidebar__footer">
            {isJarvisCompany ? (
              <button
                type="button"
                onClick={() => setPolicyOpen(true)}
                className="app-sidebar__help-link"
              >
                Política de datos
              </button>
            ) : (
              <div className="app-sidebar__help">
                <HelpIcon className="app-sidebar__help-icon" />
                <div>
                  <p className="app-sidebar__help-title">¿Necesitas ayuda?</p>
                  <a
                    href={WHATSAPP_SUPPORT_HREF}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="app-sidebar__help-link"
                  >
                    Escríbenos por WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => setPolicyOpen(true)}
                    disabled={!activePolicy}
                    className="app-sidebar__help-link"
                  >
                    Política de datos
                  </button>
                </div>
              </div>
            )}

            <div className="app-sidebar__profile">
              <span className="app-sidebar__avatar" aria-hidden="true">
                {getUserInitials(userName)}
              </span>
              <span className="app-sidebar__profile-info">
                <span className="app-sidebar__profile-name" title={userName}>
                  {isLoading ? 'Cargando...' : userName}
                </span>
                {userEmail && (
                  <span className="app-sidebar__profile-role" title={userEmail}>{userEmail}</span>
                )}
              </span>
            </div>

            <button
              type="button"
              className="app-sidebar__logout-btn"
              onClick={handleLogout}
              disabled={isLoading}
            >
              Cerrar sesión
            </button>
          </div>
        </>
      ) : (
        <div className="app-sidebar__rail-footer">
          <button
            type="button"
            className="app-sidebar__rail-expand"
            onClick={onOpen}
            aria-label="Mostrar menú lateral"
            title="Mostrar menú"
          >
            {/* Espejo del botón de ocultar: apunta hacia la derecha, que es
                hacia donde se despliega el panel. */}
            <ChevronsRightIcon className="app-sidebar__rail-tab-icon" />
          </button>
        </div>
      )}
      {policyOpen && activePolicy && createPortal(<IntegrationPolicyModal key={activePolicy.id} policy={activePolicy} onClose={() => setPolicyOpen(false)} />, document.body)}
    </aside>
  )
}

export default Sidebar
