import { useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { deleteAdminCompany } from '../services/adminService'
import { getApiErrorMessage } from '../services/apiClient'
import type { AdminCompanyListItem } from '../types/admin'
import Button from './Button'
import Modal from './Modal'
import ErrorMessage from './ErrorMessage'

export default function AdminCompanyDelete({ company, onDeleted }: { company: AdminCompanyListItem; onDeleted: () => void }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [nit, setNit] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [error, setError] = useState('')
  if (user?.role !== 'admin') return null
  const protectedCompany = company.nit.replace(/[.\s-]/g, '') === '902086460'

  async function remove() {
    if (busyRef.current || nit.trim() !== company.nit || protectedCompany) return
    busyRef.current = true; setBusy(true); setError('')
    try {
      await deleteAdminCompany(company.id, nit.trim())
      onDeleted()
    } catch (failure) {
      setError(getApiErrorMessage(failure, 'No se pudo eliminar la empresa. Intenta nuevamente.'))
    } finally { busyRef.current = false; setBusy(false) }
  }

  return <section className="admin-card">
    <h2>Eliminar empresa</h2>
    <p>Elimina permanentemente esta empresa y sus documentos, nómina, configuraciones, planes, pagos y demás datos asociados guardados en Jarvis.</p>
    {protectedCompany ? <p>La empresa principal de Jarvis no se puede eliminar.</p> : <Button variant="outline-danger" onClick={() => { setNit(''); setError(''); setOpen(true) }}>Eliminar empresa</Button>}
    <Modal isOpen={open} onClose={() => { if (!busyRef.current) setOpen(false) }} busy={busy} labelledBy="delete-company-title">
      <h2 id="delete-company-title">Eliminar {company.name}</h2>
      <p>Esta acción es permanente. Se eliminarán los datos de la empresa y sus accesos vinculados en Jarvis. Las cuentas de usuario y los datos de otras empresas se conservan.</p>
      <p>No anula documentos emitidos ni elimina información de DIAN, Siigo o NextPyme.</p>
      <form className="admin-form" onSubmit={event => { event.preventDefault(); void remove() }}>
        <label className="admin-form__field" htmlFor="delete-company-nit">Escribe el NIT {company.nit} para confirmar
          <input id="delete-company-nit" value={nit} onChange={event => setNit(event.target.value)} autoComplete="off" required disabled={busy} />
        </label>
        {error && <ErrorMessage inline message={error} />}
        <div className="client-detail__actions"><Button variant="outline" disabled={busy} onClick={() => { if (!busyRef.current) setOpen(false) }}>Cancelar</Button><Button type="submit" variant="danger" disabled={busy || nit.trim() !== company.nit} aria-busy={busy}>{busy ? 'Eliminando…' : 'Eliminar definitivamente'}</Button></div>
      </form>
    </Modal>
  </section>
}
