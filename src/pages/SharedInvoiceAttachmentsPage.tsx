import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import ErrorMessage from '../components/ErrorMessage'
import LoadingIndicator from '../components/LoadingIndicator'
import { fetchSharedInvoiceAttachment, sharedInvoiceAttachmentUrl, type SharedInvoiceAttachment } from '../services/publicInvoiceAttachments'
import '../components/Button.css'
import './SharedInvoiceAttachmentsPage.css'

function SharedAttachment({ token }: { token: string }) {
  const [attachment, setAttachment] = useState<SharedInvoiceAttachment | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    fetchSharedInvoiceAttachment(token, controller.signal).then(data => {
      if (!controller.signal.aborted) setAttachment(data)
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'No se pudo consultar el archivo.')
    })
    return () => controller.abort()
  }, [token])
  return <section className="integration-card shared-attachments__card" aria-label="Archivos compartidos">
    {error ? <ErrorMessage inline message={error} /> : !attachment ? <LoadingIndicator message="Consultando archivos adjuntos…" /> : <>
      <div className="shared-attachments__file">
        <div><h2>{attachment.name}</h2><p>{new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 }).format(attachment.size / 1024)} KB</p></div>
        <a className="btn btn--primary btn--md" href={sharedInvoiceAttachmentUrl(token)} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Ver archivo</a>
      </div>
      <p className="shared-attachments__expiry">Disponible hasta el {new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeZone: 'America/Bogota' }).format(new Date(attachment.expiresAt))}.</p>
    </>}
  </section>
}

export default function SharedInvoiceAttachmentsPage() {
  const { token = '' } = useParams<{ token: string }>()
  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Archivos adjuntos | Jarvis'
    const robots = document.createElement('meta')
    robots.name = 'robots'; robots.content = 'noindex, nofollow, noarchive'
    const referrer = document.createElement('meta')
    referrer.name = 'referrer'; referrer.content = 'no-referrer'
    document.head.append(robots, referrer)
    return () => { robots.remove(); referrer.remove(); document.title = previousTitle }
  }, [])
  return <main className="integration-page shared-attachments">
    <img className="shared-attachments__logo" src="/logo5.png" alt="Jarvis" width="48" height="48" />
    <PageHeader title="Ver archivos adjuntos" description="Archivos compartidos por el emisor del documento." />
    <SharedAttachment key={token} token={token} />
  </main>
}
