import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { purchasesStatus, type PurchaseAccount } from '../services/purchasesService'
import { getApiErrorMessage } from '../services/apiClient'
import PageHeader from './PageHeader'
import ErrorMessage from './ErrorMessage'
import { buildWhatsappHref } from '../constants/contact'
import { formatCop } from '../utils/adminPlan'
import '../pages/MyPurchasesPage.css'
export default function PurchasesPlanPanel() {
  const [account, setAccount] = useState<PurchaseAccount | null>(null), [error, setError] = useState('')
  useEffect(() => { let active = true; purchasesStatus().then(data => { if (active) setAccount(data) }).catch(failure => { if (active) setError(getApiErrorMessage(failure, 'No se pudo consultar el plan.')) }); return () => { active = false } }, [])
  return <main className="my-purchases"><PageHeader eyebrow="Configuración" title="Mi plan y pagos" description="Mis compras: Excel detallado y archivos PDF/XML." />{error && <ErrorMessage message={error} />}
    {account && <section className="my-purchases__account"><div><strong>{account.name}</strong><span>{account.expired ? 'Vencido' : 'Activo'}</span><span>{account.remaining == null ? 'Facturas sin límite' : `${account.remaining} facturas disponibles de ${account.documentLimit}`}</span></div><div><span>{account.priceCop == null ? 'Precio por definir' : formatCop(account.priceCop)}</span><span>{account.expiresAt ? `Vencimiento: ${new Date(account.expiresAt).toLocaleDateString('es-CO')}` : 'Sin vencimiento configurado'}</span></div></section>}
    <Link to="/mis-compras">Ir a Mis compras</Link><a href={buildWhatsappHref('Quiero información sobre mi plan Mis compras.')} target="_blank" rel="noopener noreferrer">Consultar pagos y renovación con un asesor</a>
  </main>
}
