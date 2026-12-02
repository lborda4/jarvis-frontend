import { useEffect, useState } from 'react'
import Banner from './Banner'
import { fetchDianAnnouncement, type DianAnnouncement } from '../services/dianAnnouncementService'
import './DianServiceNotice.css'

export function DianAnnouncementBanner({ announcement, preview = false }: { announcement: DianAnnouncement; preview?: boolean }) {
  const date = new Date(announcement.updatedAt)
  const updatedAt = Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' }).format(date) : null
  return <Banner variant={announcement.severity} className="dian-service-notice" message={<>
    <strong className="dian-service-notice__title">{announcement.title}</strong>
    <span className="dian-service-notice__message">{announcement.message}</span>
    {!preview && updatedAt && <small className="dian-service-notice__updated">Última actualización: <time dateTime={announcement.updatedAt}>{updatedAt}</time></small>}
  </>} />
}

export default function DianServiceNotice() {
  const [announcement, setAnnouncement] = useState<DianAnnouncement | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    let pending = false
    const refresh = async () => {
      if (pending || controller.signal.aborted) return
      pending = true
      try {
        const next = await fetchDianAnnouncement(controller.signal)
        if (!controller.signal.aborted) setAnnouncement(next?.active ? next : null)
      } catch { /* Keep the last published notice during a temporary connection failure. */ }
      finally { pending = false }
    }
    void refresh()
    const timer = window.setInterval(() => { if (!document.hidden) void refresh() }, 30_000)
    const visible = () => { if (!document.hidden) void refresh() }
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('focus', visible)
    return () => { controller.abort(); window.clearInterval(timer); document.removeEventListener('visibilitychange', visible); window.removeEventListener('focus', visible) }
  }, [])
  return announcement ? <DianAnnouncementBanner announcement={announcement} /> : null
}
