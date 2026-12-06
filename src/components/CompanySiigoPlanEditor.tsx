import { useEffect, useState } from 'react'
import type { AdminCompanyListItem, AdminPlan } from '../types/admin'
import { fetchAdminPlans, updateIntegrationSubscription } from '../services/adminService'
import { getApiErrorMessage } from '../services/apiClient'
import { formatAdminPlanOption, isSiigoTokenPlan } from '../utils/adminPlan'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import SuccessMessage from './SuccessMessage'
import { useAuth } from '../context/AuthContext'
import { useIntegrationSetup } from '../context/IntegrationSetupContext'

export default function CompanySiigoPlanEditor({ company, onSaved }: { company: AdminCompanyListItem; onSaved: () => void }) {
  const { user } = useAuth()
  const { refreshSetupStatus } = useIntegrationSetup()
  const integration = company.integrations.find(item => item.provider === 'SIIGO')
  const integrationId = integration?.id
  const [plans, setPlans] = useState<AdminPlan[]>([])
  const [draftPlanId, setDraftPlanId] = useState<string | null>(null)
  const planId = draftPlanId ?? integration?.plan?.id ?? ''
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    if (!integrationId) return
    let alive = true
    fetchAdminPlans().then(catalog => { if (alive) setPlans(catalog.items.filter(plan => plan.provider === 'SIIGO')) })
      .catch(failure => { if (alive) setError(getApiErrorMessage(failure, 'No se pudieron consultar los planes de Siigo.')) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [integrationId])
  if (!integration) return null
  const selected = plans.find(plan => plan.id === planId)
  return <section className="admin-card"><h2>Plan Siigo</h2>
    <p>Elige Tu token para descargar compras en Excel y PDF/XML, o un plan de causación para trabajar con Siigo.</p>
    {error && <ErrorMessage message={error} />}{saved && <SuccessMessage message="Plan Siigo actualizado." />}
    <form className="admin-form" onSubmit={event => {
      event.preventDefault()
      if (busy || loading || !planId) return
      setBusy(true); setError(''); setSaved(false)
      void updateIntegrationSubscription(company.id, 'SIIGO', { planId })
        .then(async () => {
          setSaved(true); setDraftPlanId(null); onSaved()
          if (user?.company?.id === company.id) await refreshSetupStatus({ force: true })
        })
        .catch(failure => setError(getApiErrorMessage(failure, 'No se pudo guardar el plan Siigo.')))
        .finally(() => setBusy(false))
    }}><label className="admin-form__field">Plan Siigo<select value={planId} onChange={event => { setDraftPlanId(event.target.value); setSaved(false) }} disabled={loading || busy} required>
      <option value="">Selecciona un plan</option>{plans.map(plan => <option key={plan.id} value={plan.id}>{formatAdminPlanOption(plan)}</option>)}
    </select></label>
      {isSiigoTokenPlan(selected) && <p>Tu token incluye descargas. No requiere credenciales de Siigo y no realiza causación ni envíos contables.</p>}
      <Button type="submit" disabled={loading || busy || !planId || planId === integration.plan?.id}>{busy ? 'Guardando…' : 'Guardar plan Siigo'}</Button>
    </form>
  </section>
}
