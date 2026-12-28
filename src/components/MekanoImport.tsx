import { useEffect, useRef, useState } from 'react'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import { getApiErrorMessage } from '../services/apiClient'
import { importMekanoFile, mekanoImports, retryMekanoImport, type MekanoImportJob } from '../services/mekanoService'

export default function MekanoImport({ disabled, onDocumentsChanged }: { disabled: boolean; onDocumentsChanged: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [jobs, setJobs] = useState<MekanoImportJob[]>([])
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const callback = useRef(onDocumentsChanged)
  const signature = useRef('')
  const mounted = useRef(true)
  const running = useRef(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => { callback.current = onDocumentsChanged }, [onDocumentsChanged])
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      try {
        const result = await mekanoImports()
        if (!active) return
        setJobs(result)
        setError('')
        const next = JSON.stringify(result.map(job => [job.id, job.rows.filter(row => row.status === 'IMPORTED' || row.status === 'REUSED').length]))
        if (signature.current && signature.current !== next) callback.current()
        signature.current = next
        timer = setTimeout(poll, result.some(job => job.status !== 'DONE') ? 2000 : 15000)
      } catch (e) {
        if (!active) return
        setError(getApiErrorMessage(e, 'No se pudo consultar el avance de la carga de Mekano.'))
        timer = setTimeout(poll, 10000)
      } finally { if (active) setLoading(false) }
    }
    void poll()
    return () => { active = false; clearTimeout(timer) }
  }, [revision])
  const pending = jobs.some(job => job.status !== 'DONE')
  const run = async (work: () => Promise<unknown>) => {
    if (running.current) return
    running.current = true
    setBusy(true); setError('')
    try { await work(); if (mounted.current) { setRevision(value => value + 1); callback.current() } }
    catch (e) { if (mounted.current) setError(getApiErrorMessage(e, 'No se pudo iniciar la carga de Mekano.')) }
    finally { running.current = false; if (mounted.current) setBusy(false) }
  }
  return <section className="mekano-card" aria-label="Cargar archivo de la DIAN">
    <div className="mekano-heading"><div><h2>Sube tu archivo de la DIAN</h2><p>Carga el Excel del token DIAN (.xls o .xlsx, máximo 5 MB). Buscaremos automáticamente cada CUFE y prepararemos tus documentos para Mekano.</p></div>
      <Button disabled={disabled || loading || busy || pending} onClick={() => input.current?.click()}>{busy ? 'Iniciando carga…' : pending ? 'Consultando CUFEs…' : 'Subir Excel de la DIAN'}</Button>
    </div>
    <input ref={input} type="file" accept=".xls,.xlsx" hidden onChange={event => {
      const file = event.target.files?.[0]; event.target.value = ''
      if (!file) return
      if (!/\.xlsx?$/i.test(file.name) || file.size > 5 * 1024 * 1024) { setError('Selecciona un archivo .xls o .xlsx de máximo 5 MB.'); return }
      void run(() => importMekanoFile(file))
    }} />
    {error && <ErrorMessage message={error} />}
    {jobs.map((job, index) => {
      const done = job.rows.filter(row => row.status).length
      const failures = job.rows.filter(row => row.status === 'ERROR')
      const content = <><p role="status">{job.fileName}: {done} de {job.rows.length} consultados · {job.rows.filter(row => row.status === 'IMPORTED').length} nuevos · {job.rows.filter(row => row.status === 'REUSED').length} ya cargados · {failures.length} por revisar{job.status !== 'DONE' ? ' · En proceso' : ' · Finalizado'}</p>
        {job.status !== 'DONE' && <progress aria-label={`Avance de ${job.fileName}`} max={Math.max(1, job.rows.length)} value={done} />}
        {failures.length > 0 && <><Button variant="outline" disabled={disabled || busy || pending} onClick={() => void run(() => retryMekanoImport(job.id))}>Reintentar CUFEs con error</Button><details><summary>Ver errores ({failures.length})</summary>{failures.map(row => <p key={row.rowIndex}>Fila {row.rowIndex}: {row.error}</p>)}</details></>}
      </>
      return index === 0 ? <div key={job.id}>{content}</div> : <details key={job.id}><summary>{job.fileName}</summary>{content}</details>
    })}
  </section>
}
