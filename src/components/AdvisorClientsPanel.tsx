import { useState } from 'react'
import type { AdvisorClient, AdvisorSale } from '../types/advisor'
import type { AdminCompanyListItem } from '../types/admin'
import AdminTracking from './AdminTracking'
import AdvisorClientActions from './AdvisorClientActions'
import Banner from './Banner'

export default function AdvisorClientsPanel({ clients, onCreate = () => {}, onRefresh = () => {}, advisorId, pendingRenewals = [] }: {
  clients: AdvisorClient[]; onCreate?: () => void; onRefresh?: () => void; advisorId?: string; pendingRenewals?: string[]; pendingSales?: AdvisorSale[]
}) {
  const [editing, setEditing] = useState<AdminCompanyListItem | null>(null)
  const [notice, setNotice] = useState('')
  const companies = clients.flatMap(client => client.tracking ? [client.tracking] : [])
  return <>
    {notice && <Banner variant="success" message={notice} />}
    <AdminTracking companies={companies} loading={false} advisor onUpdated={onRefresh} onCreate={onCreate} onEdit={setEditing}
      clientHref={company => advisorId ? '/admin/asesores/' + encodeURIComponent(advisorId) + '/clientes/' + encodeURIComponent(company.id) : '/asesor/clientes/' + encodeURIComponent(company.id)} />
    {editing && <AdvisorClientActions key={editing.id} company={editing} advisorId={advisorId} pending={pendingRenewals.includes(editing.id)}
      onClose={() => setEditing(null)} onSaved={message => { setNotice(message); setEditing(null); onRefresh() }} />}
  </>
}
