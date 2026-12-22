import { useState } from 'react'
import { WHATSAPP_DEMO_HREF } from '../constants/contact'
import './InvoiceApiDocumentation.css'

const BASE_URL = 'https://jarvis-backend-y77r.onrender.com'
const FORMATS = {
  json: { label: 'JSON', path: '/api/v1/invoices/lookup', demoPath: '/api/v1/demo/invoices/lookup', title: 'Datos listos para tu aplicación', description: 'Consulta emisor, adquirente, productos, impuestos y totales en una respuesta estructurada.' },
  xml: { label: 'XML', path: '/api/v1/invoices/xml', demoPath: '/api/v1/demo/invoices/xml', title: 'El documento original', description: 'Descarga el XML de la factura para tu archivo documental o tu proceso de integración.' },
} as const

const JSON_EXAMPLE = JSON.stringify({ success: true, data: { cufe: '<CUFE>', invoiceNumber: 'FE123', currency: 'COP', issuer: { name: 'Empresa de ejemplo' }, buyer: { name: 'Cliente de ejemplo' }, subtotal: 100000, iva: 19000, total: 119000 }, requestId: '<ID_DE_CONSULTA>' }, null, 2)
const XML_EXAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ID>FE123</cbc:ID>
  <cbc:UUID schemeName="CUFE-SHA384">CUFE</cbc:UUID>
  <!-- Contenido original de la factura -->
</Invoice>`

export default function InvoiceApiDocumentation() {
  const [format, setFormat] = useState<keyof typeof FORMATS>('json')
  const [access, setAccess] = useState<'demo' | 'integration'>('demo')
  const [feedback, setFeedback] = useState('')
  const selected = FORMATS[format]
  const demo = access === 'demo'
  const path = demo ? selected.demoPath : selected.path
  const command = `curl --request POST '${BASE_URL}${path}' \\\n${demo ? '' : "  --header 'X-API-Key: TU_API_KEY' \\\n"}  --header 'Content-Type: application/json' \\\n  --data '{"cufe":"REEMPLAZA_CON_EL_CUFE"}'${format === 'xml' ? " \\\n  --output factura.xml" : ''}`
  const copy = async () => {
    try { await navigator.clipboard.writeText(command); setFeedback('Ejemplo copiado') }
    catch { setFeedback('Selecciona el ejemplo para copiarlo manualmente.') }
  }

  return <section className="invoice-api-docs" id="documentacion" aria-labelledby="invoice-api-title">
    <div className="invoice-api-docs__intro">
      <span className="solution-eyebrow">Documentación · Jarvis API</span>
      <h2 id="invoice-api-title">Una factura. Un CUFE.<br /><span>Conecta la información.</span></h2>
      <p>Lleva los datos de una factura electrónica a tu software con una consulta. Elige la respuesta que necesita tu integración.</p>
      <div className="invoice-api-docs__pills"><span>Solo consulta</span><span>JSON y XML</span><span>Por CUFE</span><span>Demo · Sin API key</span></div>
    </div>
    <div className="invoice-api-docs__workspace">
      <div className="invoice-api-docs__access" role="group" aria-label="Modo de acceso">
        <button type="button" aria-pressed={demo} onClick={() => { setAccess('demo'); setFeedback('') }}>Demo · Sin API key</button>
        <button type="button" aria-pressed={!demo} onClick={() => { setAccess('integration'); setFeedback('') }}>Mi integración · API key</button>
      </div>
      <div className="invoice-api-docs__formats" role="group" aria-label="Formato de la consulta">
        {Object.entries(FORMATS).map(([key, value]) => <button key={key} type="button" aria-pressed={format === key} onClick={() => { setFormat(key as keyof typeof FORMATS); setFeedback('') }}>
          <span className="invoice-api-docs__format">{value.label === 'JSON' ? '{ }' : '</>'}</span>
          <strong>{value.title}</strong><span>{value.description}</span>
          <code><b>POST</b> {demo ? value.demoPath : value.path}</code>
        </button>)}
      </div>
      <div className="invoice-api-docs__example" aria-label={`Documentación de consulta ${selected.label}`}>
        <div className="invoice-api-docs__example-heading"><div><span className="invoice-api-docs__method">POST</span><strong>Consulta en {selected.label}</strong></div><span>{demo ? 'Demo · Sin API key' : 'Mi integración · API key'}</span></div>
        <p>{demo
          ? 'Prueba desde tu propio cliente con el CUFE de una factura disponible en Jarvis. Este sitio solo muestra el ejemplo; la solicitud va al endpoint de demo y no requiere API key.'
          : 'Reemplaza el CUFE por sus 96 caracteres hexadecimales y usa la API key de tu integración. Consulta facturas donde la empresa asociada a esa clave sea emisor o adquirente.'}</p>
        <div className="invoice-api-docs__code-heading"><h3>Solicitud · cURL</h3><button type="button" onClick={() => void copy()}>Copiar cURL</button></div>
        <pre tabIndex={0} aria-label={`Solicitud cURL ${selected.label}`}><code>{command}</code></pre>
        <p className="invoice-api-docs__copy-feedback" role="status">{feedback}</p>
        <details><summary>Ver ejemplo de respuesta {selected.label}</summary><p>Ejemplo ilustrativo y abreviado. {format === 'json' ? 'La respuesta completa también incluye productos, impuestos y retenciones.' : 'El servicio entrega el XML original completo, sin reconstruirlo ni modificarlo.'}</p><pre tabIndex={0}><code>{format === 'json' ? JSON_EXAMPLE : XML_EXAMPLE}</code></pre></details>
      </div>
    </div>
    <div className="invoice-api-docs__notes"><p><strong>Consulta, sin emitir documentos.</strong> Envía únicamente el CUFE en el cuerpo. JSON responde con <code>application/json</code>; XML descarga un archivo <code>application/xml</code>. Los errores se entregan en JSON.</p>{demo
      ? <p><strong>Demo de Jarvis, sin API key.</strong> Solo permite consultar facturas disponibles en Jarvis; no admite cambiar la empresa ni enviar credenciales.</p>
      : <p><strong>Una integración para tu empresa.</strong> Solicita el acceso para la empresa que necesitas consultar. Recibirás una API key asociada a esa empresa para usar en la cabecera <code>X-API-Key</code> de las consultas JSON y XML.</p>}</div>
    <details className="invoice-api-docs__errors"><summary>Respuestas y errores frecuentes</summary><dl><div><dt>200 · Consulta exitosa</dt><dd>Datos JSON o archivo XML, según la ruta.</dd></div><div><dt>400 · Revisa el CUFE</dt><dd>Envía 96 caracteres hexadecimales y únicamente el campo cufe.</dd></div><div><dt>404 · Factura no disponible</dt><dd>No se encontró una factura autorizada para esta empresa.</dd></div><div><dt>429 · Espera antes de consultar</dt><dd>Respeta los segundos indicados en la cabecera Retry-After.</dd></div><div><dt>502 / 503 · Consulta no disponible</dt><dd>Intenta más tarde; conserva el requestId para soporte.</dd></div></dl></details>
    <a className="solution-button solution-button--outline" href={WHATSAPP_DEMO_HREF} target="_blank" rel="noopener noreferrer">Hablemos de tu integración <span aria-hidden="true">↗</span></a>
  </section>
}
