import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../context/AuthContext'
import { markCreationTutorialSeen, type CreationTutorialKind } from '../utils/creationTutorial'
import { claimCreationTutorial } from '../services/creationTutorialService'
import Button from './Button'
import Modal from './Modal'
import tutorialVideo from '../assets/tutorials/creacion-factura-venta.mp4'
import creditNoteVideo from '../assets/tutorials/creacion-nota-credito.mp4'
import productVideo from '../assets/tutorials/creacion-producto.mp4'
import './CreationTutorial.css'

const tutorials = {
  sales: { video: tutorialVideo, title: 'Cómo crear una factura de venta', label: 'factura de venta' },
  credit: { video: creditNoteVideo, title: 'Cómo crear una nota crédito', label: 'nota crédito' },
  product: { video: productVideo, title: 'Cómo crear un producto', label: 'producto' },
}

export default function CreationTutorial({ kind = 'sales' }: { kind?: CreationTutorialKind }) {
  const { user } = useAuth()
  return user?.id ? <UserTutorial key={`${user.id}:${kind}`} userId={user.id} kind={kind} /> : null
}

function UserTutorial({ userId, kind }: { userId: string; kind: CreationTutorialKind }) {
  const { video, title, label } = tutorials[kind]
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const interacted = useRef(false)
  useEffect(() => {
    let active = true
    void claimCreationTutorial(userId, kind).then(show => {
      if (active && !interacted.current && show) setOpen(true)
    })
    return () => { active = false }
  }, [userId, kind])
  const close = () => { interacted.current = true; markCreationTutorialSeen(userId, kind); setOpen(false) }
  return <>
    <Button variant="outline" onClick={() => { interacted.current = true; markCreationTutorialSeen(userId, kind); setFailed(false); setOpen(true) }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m10 8 6 4-6 4V8Z" strokeLinejoin="round" /></svg>
      Ver tutorial
    </Button>
    {open && createPortal(<Modal isOpen onClose={close} labelledBy="creation-tutorial-title" className="creation-tutorial">
      <h2 id="creation-tutorial-title">{title}</h2>
      <p>Puedes cerrar este tutorial con la X y continuar. Siempre podrás volver a verlo desde «Ver tutorial».</p>
      <video controls autoPlay playsInline preload="metadata" aria-label={`Tutorial de creación de ${label}`} onError={() => setFailed(true)}>
        <source src={video} type="video/mp4" />
        Tu navegador no permite reproducir este video.
      </video>
      {failed && <p role="alert">No se pudo cargar el video. <a href={video} target="_blank" rel="noopener noreferrer">Abrir tutorial en otra pestaña</a>.</p>}
    </Modal>, document.body)}
  </>
}
