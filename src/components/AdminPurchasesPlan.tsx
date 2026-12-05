import { useEffect, useState } from 'react'
import { fetchAdminPlans } from '../services/adminService'
import { adminPurchaseAccount, saveAdminPurchaseAccount } from '../services/purchasesService'
import { getApiErrorMessage } from '../services/apiClient'
import type { AdminPlan } from '../types/admin'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import SuccessMessage from './SuccessMessage'

export default function AdminPurchasesPlan({ companyId, onSaved }: { companyId: string; onSaved: () => void }) {
  const [plans, setPlans] = useState<AdminPlan[]>([]), [planId, setPlanId] = useState('')
  const [active, setActive] = useState(false), [expires, setExpires] = useState('')
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [saved, setSaved] = useState(false)
  useEffect(() => {
    let alive = true
    Promise.all([fetchAdminPlans(), adminPurchaseAccount(companyId)]).then(([catalog, account]) => {
      if (!alive) return
      const options = catalog.items.filter(plan => plan.provider === 'PURCHASES'); setPlans(options)
      setPlanId(account?.plan_id ?? options[0]?.id ?? ''); setActive(account?.active ?? false)
      setExpires(account?.expires_at ? new Date(account.expires_at).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }) : '')
    }).catch(failure => { if (alive) setError(getApiErrorMessage(failure, 'No se pudo consultar el plan Mis compras.')) }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [companyId])
  return <section className="admin-card"><h2>Mis compras</h2><p>Excel detallado y descargas de PDF/XML. Sin IA ni envío a Siigo. El precio se configura en Planes.</p>
    {error && <ErrorMessage message={error} />}{saved && <SuccessMessage message="Plan Mis compras actualizado." />}
    <form className="admin-form" onSubmit={event => { event.preventDefault(); if (busy || loading) return; setBusy(true); setError(''); setSaved(false)
      void saveAdminPurchaseAccount(companyId, { planId, active, expiresAt: expires || null }).then(() => { setSaved(true); onSaved() }).catch(failure => setError(getApiErrorMessage(failure, 'No se pudo guardar el plan.'))).finally(() => setBusy(false))
    }}><label className="admin-form__checkbox"><input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)} disabled={loading || busy} />Habilitar Mis compras para esta empresa</label>
      <label className="admin-form__field">Plan<select value={planId} onChange={event => setPlanId(event.target.value)} disabled={loading || busy} required><option value="">Selecciona un plan</option>{plans.map(plan => <option value={plan.id} key={plan.id}>{plan.name}</option>)}</select></label>
      <label className="admin-form__field">Vencimiento del acceso (opcional)<input type="date" value={expires} onChange={event => setExpires(event.target.value)} disabled={loading || busy} /></label>
      <Button type="submit" disabled={!planId || loading || busy}>{busy ? 'Guardando…' : 'Guardar Mis compras'}</Button>
    </form>
  </section>
}
