import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSubscriptionAccess } from '../context/SubscriptionAccessContext'
import { subscriptionNotice } from '../utils/subscriptionNotice'
import { subscriptionIsReadOnly } from '../services/subscriptionAccessStore'
import Banner from './Banner'
import DocumentNotice from './DocumentNotice'

export default function SubscriptionExpiryNotice({ provider, showNotice = true }: { provider: 'JARVIS' | 'SIIGO'; showNotice?: boolean }) {
  const { items } = useSubscriptionAccess()
  const [dismissed, setDismissed] = useState('')
  const { pathname } = useLocation()
  const access = items.find(item => item.provider === provider)
  const notice = access ? subscriptionNotice(access) : null
  const key = access && notice ? `${access.provider}:${access.expiresAt}:${notice.variant}:${notice.message}` : ''
  return <>
    {showNotice && notice && dismissed !== key && <DocumentNotice key={key} {...notice} action={<Link className="btn btn--outline btn--sm" to="/configuracion/mi-plan-y-pagos?tab=renewal">Renovar plan</Link>} durationMs={40_000} onDismiss={() => setDismissed(key)} />}
    {access && subscriptionIsReadOnly(access) && pathname !== '/configuracion/mi-plan-y-pagos' && <Banner variant="error" message={notice?.variant === 'error' ? notice.message : 'Suscripción inactiva. Solo puedes consultar documentos.'} action={<Link className="btn btn--outline btn--sm" to="/configuracion/mi-plan-y-pagos?tab=renewal">Renovar plan</Link>} />}
  </>
}
