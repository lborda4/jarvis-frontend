import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import CommercialQuotation from './CommercialQuotation'

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'commercial', name: 'Asesor de prueba' } }) }))
it('ofrece los campos del cotizador, vista previa, descarga y envío de correo para el panel comercial', () => {
  const html = renderToStaticMarkup(<CommercialQuotation />)
  for (const label of ['Datos del cliente', 'Productos y beneficios', 'Ajustes de la oferta', 'Medios de pago', 'Cliente o razón social', 'NIT / identificación', 'Número de cotización', 'Asesor de prueba', 'Facturación electrónica', 'Combo Cumplimiento Inicial', 'Descuento', 'Documentos de obsequio', 'Descargar PDF', 'Enviar al correo', 'Ver PDF', 'Cotizaciones guardadas']) expect(html).toContain(label)
  expect(html).not.toContain('<iframe')
})
