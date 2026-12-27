import { useEffect, useRef, useState } from 'react'
import { activateMekano, adminCompanyMekanoStatus, type MekanoStatus } from '../services/mekanoService'
import { getApiErrorMessage } from '../services/apiClient'
import { formatCop } from '../utils/adminPlan'
import { isMekanoPlanEnabled } from '../utils/mekanoAccess'
import Button from './Button'
import LoadingIndicator from './LoadingIndicator'
import ErrorMessage from './ErrorMessage'

export default function CompanyMekanoPlanEditor({ companyId, onSaved, onBusyChange }: {
  companyId: string; onSaved: (message: string) => void; onBusyChange: (busy: boolean) => void
}) {
  const [status, setStatus] = useState<MekanoStatus | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const request = useRef<string | null>(null)
  useEffect(() => {
    let active = true
    void adminCompanyMekanoStatus(companyId).then(value => { if (active) setStatus(value) })
      .catch(failure => { if (active) setError(getApiErrorMessage(failure, 'No se pudo consultar el plan de Mekano.')) })
    return () => { active = false }
  }, [companyId])
  const save = async () => {
    if (lock.current || !status?.product.active) return
    lock.current = true; setBusy(true); onBusyChange(true); setError('')
    try {
      request.current ??= crypto.randomUUID()
      await activateMekano(companyId, true, false, request.current)
      onSaved('Plan Plantilla Mekano añadido. Los cupos y el vencimiento del plan principal se conservan.')
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo añadir el plan de Mekano.')) }
    finally { lock.current = false; setBusy(false); onBusyChange(false) }
  }
  const enabled = isMekanoPlanEnabled(status)
  return <div className="admin-form">
    <h3>Plantilla Mekano</h3>
    <p>Se añade como plan independiente. No cambia tus planes actuales, los documentos disponibles ni sus fechas de vencimiento.</p>
    {error && <ErrorMessage inline message={error} />}
    {!status && !error && <LoadingIndicator message="Consultando plan adicional…" />}
    {status && <><p>{formatCop(status.product.priceCop)} / año por empresa</p>
      {enabled ? <p>Esta empresa ya tiene el plan de Mekano activo hasta {new Date(status.expiresAt!).toLocaleDateString('es-CO', { timeZone: 'America/Bogota' })}.</p> :
        <Button disabled={busy || !status.product.active} onClick={() => void save()}>{busy ? 'Añadiendo plan…' : 'Añadir plan Mekano'}</Button>}
    </>}
  </div>
}
