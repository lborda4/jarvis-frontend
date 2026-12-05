import Button from './Button'
import './BusinessDashboard.css'

export default function PanelWelcome({ onSummary, onClients, onCreate }: {
  onSummary: () => void; onClients: () => void; onCreate: () => void
}) {
  return <section className="business-action-bar">
    <div><h2>Gestiona tu negocio</h2><p>Consulta tu resumen o continúa con la gestión de clientes.</p></div>
    <div className="business-actions">
      <Button variant="outline" onClick={onSummary}>Ver resumen</Button>
      <Button variant="outline" onClick={onClients}>Clientes</Button>
      <Button onClick={onCreate}>Crear empresa</Button>
    </div>
  </section>
}
