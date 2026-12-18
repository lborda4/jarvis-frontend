import { useRef, useState } from 'react'
import type { AdminPlan } from '../types/admin'
import { deleteAdminPlan } from '../services/adminService'
import { getApiErrorMessage } from '../services/apiClient'
import Modal from './Modal'
import Button from './Button'
import ErrorMessage from './ErrorMessage'

export default function DeleteAdminPlanModal({ plan, onClose, onDeleted }: {
  plan: AdminPlan; onClose: () => void; onDeleted: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  async function remove() {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      await deleteAdminPlan(plan.id)
      onDeleted(plan.id)
    } catch (failure) {
      setError(getApiErrorMessage(failure, 'No se pudo eliminar el plan.'))
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return <Modal isOpen labelledBy="delete-admin-plan-title" busy={busy} onClose={() => { if (!pending.current) onClose() }}>
    <h2 id="delete-admin-plan-title">Eliminar plan</h2>
    <p>¿Quieres eliminar el plan «{plan.name}» del catálogo?</p>
    <p>Se conservará el historial de ventas y comisiones. Los planes con clientes vinculados o pagos en curso no se pueden eliminar.</p>
    {error && <ErrorMessage message={error} />}
    <div className="admin-plan-editor__actions">
      <Button variant="danger" disabled={busy} onClick={() => void remove()}>{busy ? 'Eliminando…' : 'Eliminar plan'}</Button>
      <Button variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
    </div>
  </Modal>
}
