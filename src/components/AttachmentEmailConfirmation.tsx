import Modal from './Modal'
import Button from './Button'
import './DocumentEmailModal.css'

export default function AttachmentEmailConfirmation({ name, busy = false, onClose, onChoose }: {
  name: string; busy?: boolean; onClose: () => void; onChoose: (include: boolean) => void
}) {
  return <Modal isOpen onClose={onClose} busy={busy} labelledBy="attachment-email-title" className="document-email">
    <h2 id="attachment-email-title">¿Enviar también el archivo adjunto?</h2>
    <p>El correo incluirá el documento electrónico. Puedes añadir también <strong className="document-email__filename">{name}</strong>.</p>
    <p>El archivo seguirá guardado en Jarvis aunque elijas enviarlo sin adjunto.</p>
    <footer className="document-email__footer">
      <Button variant="outline" disabled={busy} onClick={() => onChoose(false)}>Enviar sin adjunto</Button>
      <Button disabled={busy} onClick={() => onChoose(true)}>Enviar con adjunto</Button>
    </footer>
  </Modal>
}
