import type { ReactNode } from 'react'
import './SidebarBrand.css'

export default function SidebarBrand({ children, collapsed = false, onExpand }: {
  children?: ReactNode
  collapsed?: boolean
  onExpand?: () => void
}) {
  return <div className="app-sidebar__brand">
    <button type="button" className="app-sidebar__brand-logo-btn" disabled={!collapsed}
      onClick={collapsed ? onExpand : undefined}
      aria-label={collapsed ? 'Mostrar menú lateral' : undefined}
      title={collapsed ? 'Mostrar menú' : undefined}>
      <img src="/logo5.png" alt="Jarvis" className="app-sidebar__brand-logo" />
    </button>
    {!collapsed && children && <div className="app-sidebar__brand-row">{children}</div>}
  </div>
}
