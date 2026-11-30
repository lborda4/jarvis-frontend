import { useEffect, useRef, useState } from 'react'
import type { AdminCompanyListItem } from '../types/admin'
import { fetchAdminCompanies } from '../services/adminService'
import { assignAdvisorClient } from '../services/adminAdvisorsService'
import { getApiErrorMessage } from '../services/apiClient'
import { shouldShowTablePagination } from '../utils/tablePagination'
import Button from './Button'
import Modal from './Modal'
import ErrorMessage from './ErrorMessage'
import LoadingIndicator from './LoadingIndicator'
import './AdminAdvisors.css'

export default function AdvisorCompanyLinker({ advisorId, advisorName, onClose, onLinked }: {
  advisorId: string; advisorName?: string; onClose: () => void; onLinked: () => void
}) {
  const [companies, setCompanies] = useState<AdminCompanyListItem[]>([])
  const [loading, setLoading] = useState(true), [error, setError] = useState('')
  const [revision, setRevision] = useState(0), [search, setSearch] = useState(''), [page, setPage] = useState(1)
  const [busyId, setBusyId] = useState<string | null>(null)
  const busyRef = useRef(false)
  useEffect(() => {
    let active = true
    void fetchAdminCompanies().then(result => { if (active) setCompanies(result.items) })
      .catch(failure => { if (active) setError(getApiErrorMessage(failure, 'No se pudieron consultar las empresas.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [revision])
  const filtered = companies.filter(company => !company.isDemo && company.advisorId !== advisorId && `${company.name} ${company.nit} ${company.commercial ?? ''}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name))
  const pages = Math.max(1, Math.ceil(filtered.length / 10)), current = Math.min(page, pages)
  const link = async (company: AdminCompanyListItem) => {
    if (busyRef.current) return
    busyRef.current = true; setBusyId(company.id); setError('')
    try { await assignAdvisorClient(advisorId, company.id, false, company.advisorId ?? null); onLinked() }
    catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo vincular la empresa.')) }
    finally { busyRef.current = false; setBusyId(null) }
  }
  return <Modal isOpen size="lg" busy={Boolean(busyId)} onClose={onClose} labelledBy="company-linker-title">
    <section className="advisors">
      <h2 id="company-linker-title">Vincular empresa existente{advisorName ? ` a ${advisorName}` : ''}</h2>
      <p>Selecciona una empresa. Si tiene otro comercial, se reasignará a este asesor.</p>
      <label className="admin-form__field">Buscar empresa<input type="search" placeholder="Nombre, NIT o comercial actual" value={search} disabled={Boolean(busyId)} onChange={event => { setSearch(event.target.value); setPage(1) }} /></label>
      {error && <ErrorMessage inline message={error} />}
      <Button variant="outline" disabled={loading || Boolean(busyId)} onClick={() => { setLoading(true); setError(''); setRevision(value => value + 1) }}>Actualizar empresas</Button>
      {loading ? <LoadingIndicator message="Consultando empresas…" /> : <div className="advisors__table-wrap"><table className="advisors__table"><thead><tr><th>Empresa</th><th>Comercial actual</th><th>Acciones</th></tr></thead><tbody>
        {filtered.slice((current - 1) * 10, current * 10).map(company => <tr key={company.id}><td data-label="Empresa">{company.name}<small>NIT {company.nit}</small></td><td data-label="Comercial actual">{company.commercial || (company.advisorId ? 'Comercial asignado' : 'Sin asignar')}</td><td data-label="Acciones"><Button size="sm" variant="outline" disabled={Boolean(busyId)} onClick={() => void link(company)} aria-label={`${company.advisorId ? 'Reasignar' : 'Vincular'} ${company.name}`}>{busyId === company.id ? 'Guardando…' : company.advisorId ? 'Reasignar' : 'Vincular'}</Button></td></tr>)}
        {!filtered.length && <tr><td colSpan={3}>No hay empresas disponibles que coincidan con la búsqueda.</td></tr>}
      </tbody></table></div>}
      {!loading && shouldShowTablePagination(filtered.length) && <div className="advisors__pagination"><Button variant="outline" disabled={current === 1 || Boolean(busyId)} onClick={() => setPage(current - 1)}>Anterior</Button><span>{current} / {pages}</span><Button variant="outline" disabled={current === pages || Boolean(busyId)} onClick={() => setPage(current + 1)}>Siguiente</Button></div>}
    </section>
  </Modal>
}
