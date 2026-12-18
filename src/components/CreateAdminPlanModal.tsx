import { useRef, useState, type FormEvent } from 'react'
import type { AdminPlan } from '../types/admin'
import { createAdminPlan } from '../services/adminService'
import { getApiErrorMessage } from '../services/apiClient'
import { buildCreateAdminPlanRequest, initialAdminPlanDraft, type AdminPlanDraft } from '../utils/adminPlanCreation'
import PlanCommissionSelect from './PlanCommissionSelect'
import Button from './Button'
import Modal from './Modal'
import ErrorMessage from './ErrorMessage'

export default function CreateAdminPlanModal({ onClose, onCreated }: { onClose: () => void; onCreated: (plan: AdminPlan) => void }) {
  const [draft, setDraft] = useState(initialAdminPlanDraft)
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const saving = useRef(false)
  const update = <K extends keyof AdminPlanDraft>(key: K, value: AdminPlanDraft[K]) => setDraft(current => ({ ...current, [key]: value }))
  const isJarvis = draft.product === 'JARVIS', billing = draft.modules.includes('BILLING'), payroll = draft.modules.includes('PAYROLL')
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    setError('')
    try {
      const request = buildCreateAdminPlanRequest(draft)
      saving.current = true; setBusy(true)
      onCreated(await createAdminPlan(request))
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo crear el plan.')) }
    finally { saving.current = false; setBusy(false) }
  }
  return <Modal isOpen onClose={() => { if (!saving.current) onClose() }} busy={busy} labelledBy="create-admin-plan-title" size="lg" className="admin-plan-create">
    <h2 id="create-admin-plan-title">Crear nuevo plan</h2>
    <form className="admin-form" onSubmit={event => void submit(event)} aria-label="Crear nuevo plan">
      <fieldset disabled={busy} className="admin-plan-create__fields">
        <label className="admin-form__field">Producto<select value={draft.product} onChange={event => update('product', event.target.value as AdminPlanDraft['product'])}><option value="JARVIS">Jarvis</option><option value="SIIGO">Siigo · Contabilidad</option><option value="PURCHASE_DOWNLOADS">Tu token · Descargas</option></select></label>
        <label className="admin-form__field">Nombre del plan<input required maxLength={255} value={draft.name} onChange={event => update('name', event.target.value)} /></label>
        <div className="admin-form__grid">
          <label className="admin-form__field">Precio de venta (COP)<input required type="number" min="0" max="999999999999.99" step="0.01" value={draft.price} onChange={event => update('price', event.target.value)} /></label>
          <PlanCommissionSelect value={draft.commissionClass} percentage={draft.commissionPercentage} onChange={value => { if (value) update('commissionClass', value) }} onPercentageChange={value => update('commissionPercentage', value)} />
        </div>
        {isJarvis && <fieldset className="admin-plan-create__options"><legend>Módulos incluidos</legend>{(['BILLING', 'PAYROLL'] as const).map(module => <label className="admin-form__checkbox" key={module}><input type="checkbox" checked={draft.modules.includes(module)} onChange={event => update('modules', event.target.checked ? [...draft.modules, module] : draft.modules.filter(value => value !== module))} />{module === 'BILLING' ? 'Facturación' : 'Nómina'}</label>)}</fieldset>}
        {(!isJarvis || billing) && <>
          <label className="admin-form__checkbox"><input type="checkbox" checked={draft.unlimitedDocuments} onChange={event => update('unlimitedDocuments', event.target.checked)} />Sin límite de documentos</label>
          {!draft.unlimitedDocuments && <label className="admin-form__field">Documentos incluidos<input required type="number" min="1" max="2147483647" step="1" value={draft.documentLimit} onChange={event => update('documentLimit', event.target.value)} /></label>}
        </>}
        {isJarvis && payroll && <>
          <label className="admin-form__checkbox"><input type="checkbox" checked={draft.unlimitedEmployees} onChange={event => update('unlimitedEmployees', event.target.checked)} />Sin límite de empleados</label>
          {!draft.unlimitedEmployees && <label className="admin-form__field">Empleados incluidos<input required type="number" min="1" max="2147483647" step="1" value={draft.employeeLimit} onChange={event => update('employeeLimit', event.target.value)} /></label>}
        </>}
        {isJarvis && <>
          <label className="admin-form__field">Periodicidad (meses)<input required type="number" min="1" max="1200" step="1" value={draft.billingMonths} onChange={event => update('billingMonths', event.target.value)} /></label>
          <label className="admin-form__checkbox"><input type="checkbox" checked={draft.includesDigitalCertificate} onChange={event => update('includesDigitalCertificate', event.target.checked)} />Incluye certificado digital</label>
          {billing && <label className="admin-form__checkbox"><input type="checkbox" checked={draft.includesRadian} onChange={event => update('includesRadian', event.target.checked)} />Incluye Radian</label>}
        </>}
        {draft.product === 'SIIGO' && <fieldset className="admin-plan-create__options"><legend>Documentos incluidos en Siigo</legend>{(['PURCHASE_INVOICE', 'SUPPORT_DOCUMENT'] as const).map(type => <label className="admin-form__checkbox" key={type}><input type="checkbox" checked={draft.includedDocumentTypes.includes(type)} onChange={event => update('includedDocumentTypes', event.target.checked ? [...draft.includedDocumentTypes, type] : draft.includedDocumentTypes.filter(value => value !== type))} />{type === 'PURCHASE_INVOICE' ? 'Facturas de compra' : 'Documentos soporte'}</label>)}</fieldset>}
        {draft.product === 'PURCHASE_DOWNLOADS' && <p className="admin-form__hint">Incluye consultas y descargas en Excel, PDF y XML.</p>}
      </fieldset>
      {error && <ErrorMessage message={error} />}
      <div className="admin-plan-editor__actions"><Button type="submit" disabled={busy}>{busy ? 'Creando…' : 'Crear plan'}</Button><Button variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button></div>
    </form>
  </Modal>
}
