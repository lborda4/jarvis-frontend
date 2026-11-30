import { NavLink } from 'react-router-dom'
import { BILLING_PATH } from '../types/billing'
import './ConfigurationTabs.css'
export default function ConfigurationTabs({ setupPath }: { setupPath: string }) {
  return <nav className="configuration-tabs" aria-label="Secciones de configuración">
    <NavLink to={setupPath} end>Configuración inicial</NavLink>
    <NavLink to={BILLING_PATH}>Mi plan y pagos</NavLink>
  </nav>
}

