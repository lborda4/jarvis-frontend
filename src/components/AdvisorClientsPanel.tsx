import { useState } from 'react'
import type { AdvisorClient, AdvisorSale } from '../types/advisor'
import AdminTracking from './AdminTracking'
import Banner from './Banner'
import AdvisorCompanyLinker from './AdvisorCompanyLinker'
import { sendAdvisorCompanyWelcome } from '../services/advisorService'

export default function AdvisorClientsPanel({ clients, onCreate = () => {}, onRefresh = () => {}, advisorId }: {
  clients: AdvisorClient[]; onCreate?: () => void; onRefresh?: () => void; advisorId?: string; pendingRenewals?: string[]; pendingSales?: AdvisorSale[]
}) {
  const [notice, setNotice] = useState('')
  const [linking, setLinking] = useState(false)
  const companies = clients.flatMap(client => client.tracking ? [client.tracking] : [])
  return <>
    {notice && <Banner variant="success" message={notice} />}
    <AdminTracking companies={companies} loading={false} advisor onUpdated={() => onRefresh()} onCreate={onCreate} onLink={advisorId ? () => setLinking(true) : undefined}
      welcomeSender={(companyId, email) => sendAdvisorCompanyWelcome(companyId, email, advisorId)}
      clientHref={company => advisorId ? '/admin/asesores/' + encodeURIComponent(advisorId) + '/clientes/' + encodeURIComponent(company.id) : '/asesor/clientes/' + encodeURIComponent(company.id)} />
    {linking && advisorId && <AdvisorCompanyLinker advisorId={advisorId} onClose={() => setLinking(false)} onLinked={() => { setLinking(false); setNotice('Empresa vinculada al comercial.'); onRefresh() }} />}
  </>
}
