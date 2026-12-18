import { useEffect, useRef, useState } from 'react'
import { listPurchaseImports, purchaseImportDetails, type PurchaseImportDetail, type PurchaseImportSummary } from '../services/purchasesService'
import { getApiErrorMessage } from '../services/apiClient'
import { shouldShowTablePagination } from '../utils/tablePagination'
import { purchaseImportDate, purchaseImportName } from '../utils/purchaseImport'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import LoadingIndicator from './LoadingIndicator'

const statusLabels = { PENDING: 'En cola', RUNNING: 'En proceso', DONE: 'Finalizada' }
export function PurchaseImportHistoryTable({ items, page, total, disabled, onOpen, onPage }: {
  items: PurchaseImportSummary[]; page: number; total: number; disabled: boolean;
  onOpen: (item: PurchaseImportSummary) => void; onPage: (page: number) => void
}) {
  return <>
    <div className="my-purchases__table"><table><thead><tr><th>Archivo</th><th>Fecha y hora de carga</th><th>Registros</th><th>Resultado</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
      {items.map(item => <tr key={item.id}>
        <td>{purchaseImportName(item.fileName)}</td><td>{purchaseImportDate(item.createdAt)}</td><td>{item.totalRows}</td>
        <td>{item.importedRows} nuevos · {item.reusedRows} ya guardados{item.errorRows > 0 && <small>{item.errorRows} por revisar</small>}</td>
        <td>{statusLabels[item.status]}</td><td><Button size="sm" variant="outline" disabled={disabled} onClick={() => onOpen(item)}>Ver documentos</Button></td>
      </tr>)}
      {!items.length && <tr><td colSpan={6}>Todavía no hay importaciones. Carga un Excel para empezar.</td></tr>}
    </tbody></table></div>
    {shouldShowTablePagination(total, 20) && <div className="my-purchases__pagination"><Button variant="outline" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>Anterior</Button><span>{page} / {Math.ceil(total / 20)}</span><Button variant="outline" disabled={disabled || page * 20 >= total} onClick={() => onPage(page + 1)}>Siguiente</Button></div>}
  </>
}

export default function PurchaseImportHistory({ revision, onOpen }: { revision: number; onOpen: (item: PurchaseImportDetail) => void }) {
  const [page, setPage] = useState(1), [reload, setReload] = useState(0)
  const [data, setData] = useState<{ items: PurchaseImportSummary[]; total: number; page: number } | null>(null)
  const [loading, setLoading] = useState(true), [opening, setOpening] = useState(false), [error, setError] = useState('')
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    let active = true
    setLoading(true); setError('')
    void listPurchaseImports(page).then(result => { if (active) { setData(result); setPage(result.page) } })
      .catch(failure => { if (active) setError(getApiErrorMessage(failure, 'No se pudieron cargar las importaciones.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [page, revision, reload])
  const open = async (item: PurchaseImportSummary) => {
    if (opening) return
    setOpening(true); setError('')
    try { const detail = await purchaseImportDetails(item.id); if (mounted.current) onOpen(detail) }
    catch (failure) { if (mounted.current) setError(getApiErrorMessage(failure, 'No se pudo abrir esta importación.')) }
    finally { if (mounted.current) setOpening(false) }
  }
  return <section className="my-purchases__card">
    <div className="my-purchases__actions"><h2>Importaciones</h2><Button variant="outline" disabled={loading || opening} onClick={() => setReload(value => value + 1)}>Actualizar</Button></div>
    <p className="my-purchases__help">Cada carga conserva su grupo de documentos, incluidos los que ya estaban guardados. Las fechas se muestran en hora de Colombia.</p>
    {error && <ErrorMessage inline message={error} />}
    {opening && <LoadingIndicator message="Abriendo importación…" />}
    {loading ? <LoadingIndicator message="Cargando importaciones…" /> : data && <PurchaseImportHistoryTable items={data.items} total={data.total} page={data.page} disabled={opening} onOpen={item => void open(item)} onPage={setPage} />}
  </section>
}
