import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSubscriptionAccess } from '../context/SubscriptionAccessContext'
import { sessionBillingNotices } from '../utils/sessionBillingStatus'
import DocumentNotice from './DocumentNotice'

export default function SessionBillingNotices() {
  const { billingStatus } = useSubscriptionAccess()
  const [dismissed, setDismissed] = useState<string[]>([])
  const notice = sessionBillingNotices(billingStatus).find(item => !dismissed.includes(item.id))
  if (!notice) return null
  return <DocumentNotice key={notice.id} variant={notice.variant} title={notice.title} message={notice.message}
    durationMs={40_000} onDismiss={() => setDismissed(current => [...current, notice.id])}
    action={<Link className="btn btn--outline btn--sm" to={notice.href}>{notice.action}</Link>} />
}
