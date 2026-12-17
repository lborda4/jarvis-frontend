import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import type { SessionBillingStatus } from '../types/sessionBillingStatus'
import { clearSubscriptionAccess, saveSubscriptionAccess, subscriptionIsReadOnly, type SubscriptionAccess } from '../services/subscriptionAccessStore'

const EMPTY_ACCESS: SubscriptionAccess[] = []
const AccessContext = createContext<{ items: SubscriptionAccess[]; readOnly: boolean; billingStatus: SessionBillingStatus | null }>({ items: [], readOnly: false, billingStatus: null })

export function SubscriptionAccessProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth()
  const { pathname } = useLocation()
  const companyId = isAuthenticated ? user?.company?.id : undefined
  const billingStatus = companyId && user?.billingStatus?.companyId === companyId ? user.billingStatus : null
  return <CompanyAccess key={`${user?.id}:${companyId}`} companyId={companyId} billingStatus={billingStatus} admin={pathname.startsWith('/admin')}>
    {children}
  </CompanyAccess>
}

function CompanyAccess({ companyId, billingStatus, admin, children }: { companyId?: string; billingStatus: SessionBillingStatus | null; admin: boolean; children: ReactNode }) {
  const [now, setNow] = useState(Date.now)
  const items = admin ? EMPTY_ACCESS : billingStatus?.access ?? EMPTY_ACCESS
  useEffect(() => {
    if (!companyId || admin) return
    saveSubscriptionAccess(companyId, items)
    return () => clearSubscriptionAccess(companyId)
  }, [companyId, admin, items])
  useEffect(() => {
    // Local clock only; login and the existing /auth/me restoration supply all alert data.
    const clock = window.setInterval(() => setNow(Date.now()), 60_000)
    const visible = () => { if (!document.hidden) setNow(Date.now()) }
    document.addEventListener('visibilitychange', visible)
    return () => { window.clearInterval(clock); document.removeEventListener('visibilitychange', visible) }
  }, [])
  const current = items.find(item => item.provider === 'SIIGO') ?? items.find(item => item.provider === 'JARVIS')
  return <AccessContext.Provider value={{ items, billingStatus: admin ? null : billingStatus, readOnly: !admin && Boolean(current && subscriptionIsReadOnly(current, now)) }}>{children}</AccessContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSubscriptionAccess() { return useContext(AccessContext) }
