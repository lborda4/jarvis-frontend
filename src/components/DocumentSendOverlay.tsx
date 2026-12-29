import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Button from './Button'
import './DocumentSendOverlay.css'

const EXIT_MS = 180

export type DocumentSendPhase = 'preparing' | 'dian' | 'email' | 'complete'
export type DocumentEmailResult = 'sent' | 'pending' | 'unknown'

export function DocumentSendSteps({ phase, emailResult }: { phase: DocumentSendPhase; emailResult?: DocumentEmailResult }) {
  const dianDone = phase === 'email' || phase === 'complete'
  const steps = [
    { label: dianDone ? 'Enviado a DIAN' : phase === 'dian' ? 'Enviando a DIAN' : 'DIAN', state: dianDone ? 'done' : phase === 'dian' ? 'active' : 'waiting' },
    { label: phase === 'complete' ? emailResult === 'sent' ? 'Correo enviado' : emailResult === 'pending' ? 'Correo pendiente' : 'Correo sin confirmar' : phase === 'email' ? 'Enviando correo' : phase === 'dian' ? 'Enviando correo' : 'Correo', state: phase === 'complete' ? emailResult === 'sent' ? 'done' : 'warning' : phase === 'email' ? 'active' : 'waiting' },
  ]
  return <ol className="document-send-overlay__steps">
    {steps.map(({ label, state }, index) => <li key={index} data-state={state} aria-current={state === 'active' ? 'step' : undefined}>
      <span className="document-send-overlay__step-icon" aria-hidden="true">{state === 'done' ? '✓' : state === 'warning' ? '!' : state === 'active' ? '' : index + 1}</span>
      <span>{label}</span>
    </li>)}
  </ol>
}

function DocumentSendOverlay({
  open,
  documentTitle,
  detail = 'Transmitiendo el documento a DIAN',
  phase,
  emailResult,
  onContinue,
  continueLabel = 'Ver factura',
}: {
  open: boolean
  documentTitle: string
  detail?: string
  phase?: DocumentSendPhase
  emailResult?: DocumentEmailResult
  onContinue?: () => void
  continueLabel?: string
}) {
  const [mounted, setMounted] = useState(open)
  const overlayRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      setMounted(true)
      return
    }

    const timer = window.setTimeout(() => setMounted(false), EXIT_MS)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!mounted) return

    const previous = document.body.style.overflow
    const previousFocus = document.activeElement
    document.body.style.overflow = 'hidden'
    overlayRef.current?.focus()
    return () => {
      document.body.style.overflow = previous
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [mounted])

  if (!mounted) return null

  return createPortal(
    <div
      className="document-send-overlay"
      data-closing={!open || undefined}
      role="dialog"
      aria-modal="true"
      aria-labelledby="document-send-title"
      ref={overlayRef}
      tabIndex={-1}
      onKeyDown={event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation() }
        if (event.key === 'Tab') {
          event.preventDefault()
          overlayRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
        }
      }}
    >
      <div className="document-send-overlay__card">
        <div className="document-send-overlay__mark" data-complete={phase === 'complete' || undefined} aria-hidden="true">
          <span className="document-send-overlay__halo" />
          <span className="document-send-overlay__ring document-send-overlay__ring--outer" />
          <span className="document-send-overlay__ring document-send-overlay__ring--inner" />
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" width="22" height="22">
            {phase === 'complete' ? <polyline points="5 12 10 17 20 7" strokeLinecap="round" strokeLinejoin="round" /> : <>
              <line x1="22" y1="2" x2="11" y2="13" strokeLinecap="round" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" strokeLinejoin="round" />
            </>}
          </svg>
        </div>
        <div role="status" aria-live="polite" aria-atomic="true">
          <strong id="document-send-title" className="document-send-overlay__title">
            {phase === 'complete' ? emailResult === 'sent' ? '¡Todo listo!' : 'Documento enviado' : phase === 'preparing' ? 'Preparando tu documento' : `Enviando ${documentTitle.toLowerCase()}`}
          </strong>
          {phase ? <DocumentSendSteps phase={phase} emailResult={emailResult} /> : <p className="document-send-overlay__copy">{detail}</p>}
        </div>
        {phase === 'complete' ? <>
          {emailResult !== 'sent' && <p className="document-send-overlay__hint">Puedes revisar el correo desde la factura.</p>}
          <Button className="document-send-overlay__continue" onClick={onContinue} autoFocus>{continueLabel}</Button>
        </> : <p className="document-send-overlay__hint">Mantén esta pestaña abierta.</p>}
      </div>
    </div>,
    document.body,
  )
}

export default DocumentSendOverlay
