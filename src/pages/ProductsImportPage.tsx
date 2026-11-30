import { useRef, useState } from 'react'
import useImportSelection from '../hooks/useImportSelection'
import ImportSelectionCheckbox from '../components/ImportSelectionCheckbox'
import { useNavigate } from 'react-router-dom'
import Button from '../components/Button'
import ErrorMessage from '../components/ErrorMessage'
import SuccessMessage from '../components/SuccessMessage'
import ExcelImportLayout from '../components/ExcelImportLayout'
import { getApiErrorMessage } from '../services/apiClient'
import { fetchProducts } from '../services/productService'
import { downloadProductsTemplate, fetchProductsImportCatalogs, saveImportedProducts } from '../services/productsImportService'
import { getActiveCompanyId } from '../services/queryCache'
import { readProductsWorkbook, PRODUCTS_IMPORT_MAX_BYTES, type ProductImportRow } from '../utils/productsExcel'
import { shouldShowTablePagination } from '../utils/tablePagination'
import './ProductsImportPage.css'

const PAGE_SIZE = 10
const statusLabels: Record<ProductImportRow['status'], string> = {
  ready: 'Listo para guardar', invalid: 'Revisar', duplicate: 'Omitido', saved: 'Guardado', failed: 'No guardado',
}

export default function ProductsImportPage() {
  const navigate = useNavigate()
  const [success, setSuccess] = useState('')
  const [rows, setRows] = useState<ProductImportRow[]>([])
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [isReading, setIsReading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [page, setPage] = useState(1)
  const busyRef = useRef(false)
  const previewCompanyRef = useRef<string | null>(null)
  const busy = isReading || isSaving || isDownloading
  const selection = useImportSelection(rows, row => !row.errors.length && (row.status === 'ready' || row.status === 'failed'))
  const selectedCount = selection.selectedRows.length
  const invalid = rows.filter(row => row.status === 'invalid').length
  const pending = rows.filter(row => row.status === 'ready' || row.status === 'failed').length
  const saved = rows.filter(row => row.status === 'saved').length
  const failed = rows.filter(row => row.status === 'failed').length
  const duplicates = rows.filter(row => row.status === 'duplicate').length
  const summary = [`Productos: ${rows.length}`, ...[
    ['Pendientes', pending], ['Guardados', saved], ['Omitidos', duplicates], ['Con errores', invalid], ['No guardados', failed],
  ].filter(([, count]) => Number(count) > 0).map(([label, count]) => `${label}: ${count}`)].join(' · ')
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const showPagination = shouldShowTablePagination(rows.length, PAGE_SIZE)
  const visible = showPagination ? rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) : rows

  const download = async () => {
    if (busyRef.current) return
    busyRef.current = true
    setIsDownloading(true)
    setError('')
    try { await downloadProductsTemplate() }
    catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo descargar la plantilla. Vuelve a intentarlo.')) }
    finally { busyRef.current = false; setIsDownloading(false) }
  }

  const readFile = async (file: File) => {
    if (busyRef.current) return
    busyRef.current = true
    setIsReading(true)
    setRows([])
    selection.reset()
    setPage(1)
    setFileName(file.name)
    setError('')
    setSuccess('')
    const company = getActiveCompanyId()
    previewCompanyRef.current = company
    try {
      if (!/\.xlsx?$/i.test(file.name)) throw new Error('Selecciona un archivo Excel .xlsx o .xls con el formato de la plantilla.')
      if (file.size > PRODUCTS_IMPORT_MAX_BYTES) throw new Error('El archivo no debe superar 5 MB.')
      const [buffer, catalogs, existing] = await Promise.all([
        file.arrayBuffer(), fetchProductsImportCatalogs(), fetchProducts(undefined, { force: true }),
      ])
      if (company !== getActiveCompanyId()) throw new Error('La empresa activa cambió. Vuelve a cargar el archivo.')
      setRows(readProductsWorkbook(buffer, catalogs, existing.items))
    } catch (failure) {
      setError(getApiErrorMessage(failure, 'No pudimos leer el archivo. Revisa que use el formato de la plantilla.'))
    } finally { busyRef.current = false; setIsReading(false) }
  }

  const save = async () => {
    if (busyRef.current || !selectedCount) return
    busyRef.current = true
    setIsSaving(true)
    setError('')
    try {
      if (previewCompanyRef.current !== getActiveCompanyId()) throw new Error('La empresa activa cambió. Vuelve a cargar el archivo antes de guardar.')
      const result = await saveImportedProducts(selection.selectedRows, updated => {
        setRows(current => current.map(row => row.row === updated.row ? updated : row))
      })
      const byRow = new Map(result.map(row => [row.row, row]))
      setRows(current => current.map(row => byRow.get(row.row) ?? row))
      const newSaved = result.filter(row => row.status === 'saved').length
      if (newSaved > 0) setSuccess(`Productos guardados: ${newSaved}.`)
    } catch (failure) {
      setError(getApiErrorMessage(failure, 'No se pudo guardar la carga. Puedes reintentar.'))
    } finally { busyRef.current = false; setIsSaving(false) }
  }

  return <ExcelImportLayout
    presentation="page"
    title="Importar productos"
    reviewTitle="Productos"
    className="productos-import" fileName={fileName} hasPreview={rows.length > 0}
    busy={busy} downloading={isDownloading}
    status={isReading ? 'Leyendo y validando el Excel…' : isSaving ? `Importando productos… (${saved} guardados)` : undefined}
    notice={<>{error && <ErrorMessage inline message={error} />}{success && <SuccessMessage message={success} />}</>}
    importLabel={failed > 0 ? `Reintentar (${selectedCount})` : pending ? `Guardar productos (${selectedCount})` : 'Guardar productos'}
    importDisabled={selectedCount === 0} finished={pending === 0 && invalid === 0}
    onDownload={() => void download()} onFile={file => void readFile(file)} onImport={() => void save()} onClose={() => navigate('/productos/listar')}
  >
    {rows.length > 0 && <>
      <p role="status" className="productos-import__summary">{summary}</p>
      {invalid > 0 && <p role="alert">Puedes guardar los registros válidos seleccionados. Corrige los demás y vuelve a subir el Excel.</p>}
      <p role="status">Seleccionados: {selectedCount} de {pending} pendientes válidos.</p>
      <div className="productos-import__table-wrap" tabIndex={0} aria-label="Revisión de productos del Excel">
        <table className="integration-table">
          <thead><tr><th scope="col"><ImportSelectionCheckbox label="Seleccionar todos los registros válidos" checked={selection.allSelected} indeterminate={selection.someSelected} disabled={busy || selection.noneAvailable} onChange={selection.toggleAll} /></th><th>Fila</th><th>Código</th><th>Nombre</th><th>Precio 1</th><th>Precio 2</th><th>Precio 3</th><th>Resultado</th></tr></thead>
          <tbody>{visible.map(row => <tr key={row.row}>
            <td><ImportSelectionCheckbox label={`Seleccionar fila ${row.row}`} checked={selection.isSelected(row)} disabled={busy || !selection.isEligible(row)} onChange={() => selection.toggle(row)} /></td>
            <td>{row.row}</td><td>{row.sku}</td><td>{row.name || '—'}</td>
            {[1, 2, 3].map(position => <td key={position}>{row.payload?.priceLists.find(price => price.position === position)?.price.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? '—'}</td>)}
            <td><strong className={`productos-import__status productos-import__status--${row.status}`}>{statusLabels[row.status]}</strong>
              {row.errors.length > 0 ? <ul>{row.errors.map(message => <li key={message}>{message}</li>)}</ul> : row.message && <span>{row.message}</span>}
            </td>
          </tr>)}</tbody>
        </table>
      </div>
      {showPagination && <nav className="productos-import__pagination" aria-label="Páginas de la revisión de productos">
        <Button variant="outline" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Anterior</Button>
        <span>Página {currentPage} de {totalPages}</span>
        <Button variant="outline" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>Siguiente</Button>
      </nav>}
    </>}
  </ExcelImportLayout>
}
