import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useMekanoAccess } from '../context/MekanoAccessContext'
import { buildWhatsappHref } from '../constants/contact'
import { formatCop } from '../utils/adminPlan'
import Button from './Button'
import LoadingIndicator from './LoadingIndicator'
import ErrorMessage from './ErrorMessage'

export default function MekanoAdditionalPlan() {
  const { user } = useAuth()
  const { status, enabled, loading, error, refresh } = useMekanoAccess()
  if (loading) return <LoadingIndicator message="Consultando planes adicionales…" />
  if (error) return <section className="integration-card"><h2>Planes adicionales</h2><ErrorMessage inline message={error} /><Button variant="outline" onClick={() => void refresh()}>Reintentar</Button></section>
  if (!status?.product.active) return null
  return <section className="integration-card" aria-label="Planes adicionales">
    <h2>Planes adicionales</h2><h3>{status.product.name}</h3>
    <p>{formatCop(status.product.priceCop)} / año por empresa</p>
    <p>Clasificación de terceros, cuentas contables, referencias por impuestos y exportación a Mekano. Se contrata por separado de tu plan principal.</p>
    <p>{enabled ? 'Plan adicional activo. La pestaña Plantilla Mekano está disponible en el menú.' : 'Opcional. La pestaña aparece cuando se activa este plan para tu empresa.'}</p>
    {enabled ? <Link className="btn btn--outline btn--md" to="/plantilla-mekano">Abrir Plantilla Mekano</Link> :
      user?.company?.isDemo ? <p>Las compras no están habilitadas en la empresa demo.</p> :
      <a className="btn btn--primary btn--md" href={buildWhatsappHref(`Quiero ${status.canRead ? 'renovar' : 'contratar'} el plan adicional Plantilla Mekano para ${user?.company?.name ?? 'mi empresa'} (NIT ${user?.company?.nit ?? ''}).`)} target="_blank" rel="noopener noreferrer">{status.canRead ? 'Solicitar renovación del plan' : 'Elegir este plan con mi asesor'}</a>}
  </section>
}
