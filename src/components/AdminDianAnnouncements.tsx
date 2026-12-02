import { useEffect, useState, type FormEvent } from 'react'
import Button from './Button'
import Banner from './Banner'
import LoadingIndicator from './LoadingIndicator'
import ErrorMessage from './ErrorMessage'
import { DianAnnouncementBanner } from './DianServiceNotice'
import { DIAN_NOTICE_PRESETS, fetchAdminDianAnnouncement, saveDianAnnouncement, type DianAnnouncement } from '../services/dianAnnouncementService'
import { getApiErrorMessage } from '../services/apiClient'
import './AdminDianAnnouncements.css'

export default function AdminDianAnnouncements() {
  const [config, setConfig] = useState<DianAnnouncement | null>(null)
  const [severity, setSeverity] = useState<DianAnnouncement['severity']>('warning')
  const [title, setTitle] = useState<string>(DIAN_NOTICE_PRESETS.warning.title)
  const [message, setMessage] = useState<string>(DIAN_NOTICE_PRESETS.warning.message)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchAdminDianAnnouncement(controller.signal).then(next => {
      if (controller.signal.aborted) return
      setConfig(next); setSeverity(next.severity); setTitle(next.title); setMessage(next.message); setError('')
    }).catch(failure => {
      if (!controller.signal.aborted) setError(getApiErrorMessage(failure, 'No se pudo consultar el aviso DIAN.'))
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [retry])

  const save = async (mode: 'publish' | 'draft' | 'withdraw') => {
    if (!config || saving) return
    const fields = mode === 'withdraw' ? config : { severity, title: title.trim(), message: message.trim() }
    if (!fields.title || !fields.message) { setError('Completa el título y el mensaje del aviso.'); return }
    setSaving(true); setError(''); setSuccess('')
    try {
      const next = await saveDianAnnouncement({ ...fields, active: mode === 'publish', expectedVersion: config.version })
      setConfig(next); setSeverity(next.severity); setTitle(next.title); setMessage(next.message)
      setSuccess(mode === 'publish' ? 'Aviso publicado. Los clientes lo verán al ingresar y las sesiones abiertas se actualizarán en aproximadamente 30 segundos.' : mode === 'withdraw' ? 'Aviso retirado. Las sesiones abiertas se actualizarán en aproximadamente 30 segundos.' : 'Borrador guardado. No se muestra a los clientes.')
    } catch (failure) { setError(getApiErrorMessage(failure, 'No se pudo guardar el aviso DIAN.')) }
    finally { setSaving(false) }
  }
  const submit = (event: FormEvent) => { event.preventDefault(); void save('publish') }

  return <section className="admin-dian">
    <p>Publica un aviso para informar a los clientes cuando la DIAN presente intermitencias o sus servicios no estén disponibles. Se mostrará en Jarvis y Siigo hasta que lo retires.</p>
    {loading ? <LoadingIndicator message="Consultando aviso DIAN…" /> : <>
      {config && <p role="status">Estado del aviso: <strong>{config.active ? 'Publicado' : 'Sin publicar'}</strong></p>}
      {error && <ErrorMessage inline message={error} />}
      {success && <Banner variant="success" message={success} />}
      <form className="admin-dian__form integration-card" onSubmit={submit}>
        <fieldset disabled={saving || !config}>
          <label>Tipo de aviso<select value={severity} onChange={event => {
            const next = event.target.value as DianAnnouncement['severity']
            if (title === DIAN_NOTICE_PRESETS[severity].title && message === DIAN_NOTICE_PRESETS[severity].message) {
              setTitle(DIAN_NOTICE_PRESETS[next].title); setMessage(DIAN_NOTICE_PRESETS[next].message)
            }
            setSeverity(next)
          }}>
            <option value="warning">Intermitencia en servicios DIAN</option><option value="error">Servicios DIAN no disponibles</option>
          </select></label>
          <Button variant="ghost" onClick={() => { setTitle(DIAN_NOTICE_PRESETS[severity].title); setMessage(DIAN_NOTICE_PRESETS[severity].message) }}>Usar mensaje sugerido</Button>
          <label>Título del aviso<input required maxLength={120} value={title} onChange={event => setTitle(event.target.value)} /></label>
          <label>Mensaje para los clientes<textarea required maxLength={1500} rows={7} value={message} onChange={event => setMessage(event.target.value)} /></label>
          <small>Identifica a la DIAN como el servicio afectado y publica únicamente información que hayas confirmado.</small>
          <div className="admin-dian__preview"><h2>Vista previa del aviso</h2><DianAnnouncementBanner preview announcement={{ active: true, severity, title, message, version: config?.version ?? 0, updatedAt: config?.updatedAt ?? '' }} /></div>
          <footer className="admin-dian__actions">
            {config?.active ? <Button variant="outline" onClick={() => void save('withdraw')}>Retirar aviso</Button> : <Button variant="outline" onClick={() => void save('draft')}>Guardar borrador</Button>}
            <Button type="submit">{saving ? 'Guardando…' : config?.active ? 'Actualizar aviso publicado' : 'Publicar aviso'}</Button>
          </footer>
        </fieldset>
      </form>
      {error && <Button variant="outline" disabled={saving} onClick={() => { setLoading(true); setRetry(value => value + 1) }}>Recargar configuración</Button>}
    </>}
  </section>
}
