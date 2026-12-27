import { useEffect, useRef, useState } from 'react'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import SuccessMessage from './SuccessMessage'
import LoadingIndicator from './LoadingIndicator'
import { getApiErrorMessage } from '../services/apiClient'
import {
  activateMekano,
  adminMekanoCompanies,
  type MekanoCompany,
  type MekanoProduct,
} from '../services/mekanoService'
import { shouldShowTablePagination } from '../utils/tablePagination'
import '../pages/MekanoTemplatePage.css'

export default function AdminMekano() {
  const [product, setProduct] = useState<MekanoProduct | null>(null)
  const [companies, setCompanies] = useState<MekanoCompany[]>([])
  const [now, setNow] = useState(Date.now)
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState('ALL'),
    [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState('')
  const [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  const mounted = useRef(true),
    saving = useRef(false)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    mounted.current = true
    void adminMekanoCompanies()
      .then((data) => {
        if (mounted.current) {
          setProduct(data.product)
          setCompanies(data.items)
        }
      })
      .catch((e) => {
        if (mounted.current)
          setError(getApiErrorMessage(e, 'No se pudo cargar el producto.'))
      })
      .finally(() => {
        if (mounted.current) setLoading(false)
      })
    return () => {
      mounted.current = false
    }
  }, [])
  const active = (c: MekanoCompany) =>
    c.active && Boolean(c.expires_at && Date.parse(c.expires_at) > now)
  const visible = companies.filter(
    (c) =>
      `${c.name} ${c.nit}`.toLowerCase().includes(search.toLowerCase()) &&
      (filter === 'ALL' || (filter === 'ACTIVE' ? active(c) : !active(c))),
  )
  const pages = Math.max(1, Math.ceil(visible.length / 20)),
    current = Math.min(page, pages)
  const change = async (c: MekanoCompany, enabled: boolean, renew = false) => {
    if (saving.current) return
    saving.current = true
    setBusy(c.id)
    setError('')
    setNotice('')
    try {
      await activateMekano(c.id, enabled, renew)
      const data = await adminMekanoCompanies()
      if (mounted.current) {
        setCompanies(data.items)
        setNotice(
          `${c.name}: producto ${!enabled ? 'desactivado' : renew ? 'renovado por un año' : 'activado'}.`,
        )
      }
    } catch (e) {
      if (mounted.current)
        setError(getApiErrorMessage(e, 'No se pudo actualizar la activación.'))
    } finally {
      saving.current = false
      if (mounted.current) setBusy('')
    }
  }
  return (
    <div className="mekano-page">
      {error && <ErrorMessage message={error} />}
      {notice && <SuccessMessage message={notice} />}
      <section className="mekano-card">
        <h2>Plantilla Mekano</h2>
        <p>
          Plan adicional opcional ·{' '}
          {new Intl.NumberFormat('es-CO', {
            style: 'currency',
            currency: 'COP',
            maximumFractionDigits: 0,
          }).format(product?.priceCop ?? 105000)}{' '}
          al año por empresa.
        </p>
        <p>
          Incluye clasificación de terceros, cuentas de gastos, referencias por
          impuestos y exportación. Utiliza los documentos descargados por el
          cliente. Selecciona las empresas que contratan este plan y actívalo
          después de verificar el pago. Solo las empresas con el plan activo
          verán la pestaña Plantilla Mekano. Cada operación queda registrada.
        </p>
      </section>
      <section className="mekano-card">
        <h2>Elegir plan por empresa</h2>
        <div className="mekano-form mekano-grid">
          <label>
            Buscar empresa
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </label>
          <label>
            Estado
            <select
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="ALL">Todas</option>
              <option value="ACTIVE">Activas</option>
              <option value="INACTIVE">Sin activar o vencidas</option>
            </select>
          </label>
        </div>
        {loading ? (
          <LoadingIndicator message="Cargando empresas…" />
        ) : (
          <>
            <p>{visible.length} empresas</p>
            <div className="mekano-table-wrap">
              <table className="mekano-table">
                <thead>
                  <tr>
                    <th>Empresa</th>
                    <th>NIT</th>
                    <th>Estado</th>
                    <th>Vencimiento</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.slice((current - 1) * 20, current * 20).map((c) => (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td>{c.nit}</td>
                      <td>
                        {active(c)
                          ? 'Activa'
                          : c.expires_at
                            ? 'Inactiva o vencida'
                            : 'Sin activar'}
                      </td>
                      <td>
                        {c.expires_at
                          ? new Date(c.expires_at).toLocaleDateString('es-CO')
                          : '—'}
                      </td>
                      <td>
                        <div className="mekano-actions">
                          {!active(c) && (
                            <Button
                              size="sm"
                              disabled={Boolean(busy)}
                              onClick={() => void change(c, true)}
                            >
                              {busy === c.id
                                ? 'Guardando…'
                                : c.expires_at && Date.parse(c.expires_at) > now
                                  ? 'Reactivar'
                                  : 'Activar un año'}
                            </Button>
                          )}
                          {active(c) && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={Boolean(busy)}
                                onClick={() => void change(c, true, true)}
                              >
                                Renovar un año
                              </Button>
                              <Button
                                size="sm"
                                variant="outline-danger"
                                disabled={Boolean(busy)}
                                onClick={() => void change(c, false)}
                              >
                                Desactivar
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {shouldShowTablePagination(visible.length, 20) && (
              <div className="mekano-actions">
                <Button
                  variant="outline"
                  disabled={current <= 1}
                  onClick={() => setPage(current - 1)}
                >
                  Anterior
                </Button>
                <span>
                  {current} / {pages}
                </span>
                <Button
                  variant="outline"
                  disabled={current >= pages}
                  onClick={() => setPage(current + 1)}
                >
                  Siguiente
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
