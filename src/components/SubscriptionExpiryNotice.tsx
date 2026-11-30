import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSubscriptionAccess } from '../context/SubscriptionAccessContext'
import { subscriptionNotice } from '../utils/subscriptionNotice'
import Banner from './Banner'
import DocumentNotice from './DocumentNotice'

export default function SubscriptionExpiryNotice() {
  const { items, readOnly } = useSubscriptionAccess()
  const [dismissed, setDismissed] = useState('')
  const { pathname } = useLocation()
  const access = items.find(item => item.provider === 'SIIGO') ?? items.find(item => item.provider === 'JARVIS')
  const notice = access ? subscriptionNotice(access) : null
  const key = access && notice ? `${access.provider}:${access.expiresAt}:${notice.variant}` : ''
  if (pathname === '/configuracion/mi-plan-y-pagos') return null
  return <>
    {notice && dismissed !== key && <DocumentNotice key={key} {...notice} action={<Link className="btn btn--outline btn--sm" to="/configuracion/mi-plan-y-pagos?tab=renewal">Renovar plan</Link>} durationMs={6_000} onDismiss={() => setDismissed(key)} />}
    {readOnly && <Banner variant="error" message={notice?.variant === 'error' ? notice.message : 'Suscripción inactiva. Solo puedes consultar documentos.'} action={<Link className="btn btn--outline btn--sm" to="/configuracion/mi-plan-y-pagos?tab=renewal">Renovar plan</Link>} />}
  </>
}
