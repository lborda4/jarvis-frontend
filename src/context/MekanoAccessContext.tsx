import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { mekanoStatus, type MekanoStatus } from '../services/mekanoService'
import { getApiErrorMessage } from '../services/apiClient'
import { isMekanoPlanEnabled } from '../utils/mekanoAccess'

interface Access {
  status: MekanoStatus | null
  loading: boolean
  enabled: boolean
  standalone: boolean
  error: string
  refresh: () => Promise<void>
}
const Context = createContext<Access>({ status: null, loading: false, enabled: false, standalone: false, error: '', refresh: async () => {} })

export function MekanoAccessProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  return <CompanyMekanoAccess key={`${user?.id}:${user?.company?.id}`} companyId={user?.company?.id}>{children}</CompanyMekanoAccess>
}

function CompanyMekanoAccess({ companyId, children }: { companyId?: string; children: ReactNode }) {
  const [result, setResult] = useState<{ status: MekanoStatus | null; error: string } | null>(null)
  const [now, setNow] = useState(Date.now)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!companyId) return
    let active = true
    let request = 0
    const load = (force = false) => {
      const current = ++request
      void mekanoStatus({ force }).then(status => { if (active && current === request) setResult({ status, error: '' }) })
        .catch(failure => { if (active && current === request) setResult({ status: null, error: getApiErrorMessage(failure, 'No se pudo consultar el plan adicional de Mekano.') }) })
    }
    load(revision > 0)
    const focus = () => { setNow(Date.now()); load(true) }
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    window.addEventListener('focus', focus)
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', focus) }
  }, [companyId, revision])
  const refresh = useCallback(async () => { setRevision(current => current + 1) }, [])
  const status = result?.status ?? null
  const enabled = isMekanoPlanEnabled(status, now)
  return <Context.Provider value={{ status, loading: Boolean(companyId && !result), enabled, standalone: Boolean(status?.canRead && status.standalone), error: result?.error ?? '', refresh }}>{children}</Context.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useMekanoAccess = () => useContext(Context)
