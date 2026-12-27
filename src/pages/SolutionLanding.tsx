import { Link } from 'react-router-dom'
import InvoiceApiDocumentation from '../components/InvoiceApiDocumentation'
import { useState } from 'react'
import { MarketingHeader, MarketingFooter } from '../components/MarketingShell'
import { buildWhatsappHref, WHATSAPP_DEMO_HREF, CONTACT_PHONE, CONTACT_PHONE_LABEL } from '../constants/contact'
import { MARKETING_FAQS } from '../marketing/content'
import { BILLING_PLANS, PAYROLL_PLAN, SIIGO_PLANS } from '../marketing/catalog'
import { ComplianceCombos } from '../components/PortfolioPricing'
import './SolutionLanding.css'
import './HomeLanding.css'
import PricingPeriodToggle from '../components/PricingPeriodToggle'
import { periodicPrice, type PricingPeriod } from '../marketing/pricingPeriod'

type IconName = 'invoice' | 'people' | 'gear' | 'shield' | 'support' | 'bolt' | 'growth' | 'download'
function SolutionIcon({ name }: { name: IconName }) {
  return <svg className={`solution-icon solution-icon--${name}`} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'invoice' && <><path d="M29 5H11a3 3 0 0 0-3 3v32a3 3 0 0 0 3 3h16M29 5l9 9H29V5Zm9 9v12M16 17h13M16 24h13M16 31h8" /><circle cx="35" cy="36" r="9" className="solution-icon__fill" /><path d="m31 36 3 3 5-6" className="solution-icon__check" /></>}
    {name === 'people' && <><circle cx="17" cy="13" r="7" /><circle cx="36" cy="17" r="5" /><path d="M4 42V35c0-12 26-12 26 0v7H4Zm30-15c8 0 11 4 11 9v6H35" /></>}
    {name === 'gear' && <><path d="m19 5-1 5-5 2-5-2-5 8 4 4v5l-4 4 5 8 5-2 5 2 1 5h10l1-5 5-2 5 2 5-8-4-4v-5l4-4-5-8-5 2-5-2-1-5H19Z" /><circle cx="24" cy="25" r="9" className="solution-icon__accent" /></>}
    {name === 'shield' && <><path d="m24 4 17 7v12c0 10-7 17-17 22C14 40 7 33 7 23V11l17-7Z" /><path d="m16 24 6 6 11-13" /></>}
    {name === 'support' && <><path d="M7 27v-6a17 17 0 0 1 34 0v6M41 35c0 7-9 9-15 9" /><rect x="3" y="23" width="8" height="14" rx="4" /><rect x="37" y="23" width="8" height="14" rx="4" /><rect x="20" y="40" width="9" height="6" rx="3" /></>}
    {name === 'bolt' && <path d="m27 3-19 25h14l-2 17 20-26H26l1-16Z" />}
    {name === 'growth' && <><rect x="5" y="30" width="7" height="13" rx="1" /><rect x="21" y="20" width="7" height="23" rx="1" /><rect x="37" y="7" width="7" height="36" rx="1" /></>}
    {name === 'download' && <><path d="M24 5v25m-9-9 9 9 9-9M8 31v10h32V31" /></>}
  </svg>
}

const benefits: { icon: IconName; title: string; description: string }[] = [
  { icon: 'shield', title: 'Revisa antes de enviar', description: 'Validaciones para tus documentos' },
  { icon: 'support', title: 'Acompañamiento cercano', description: 'Desde la configuración inicial' },
  { icon: 'bolt', title: 'Menos tareas repetitivas', description: 'Cargues desde Excel y automatización' },
  { icon: 'growth', title: 'Crece a tu ritmo', description: 'Planes y recargas según tu operación' },
]

const steps = [
  { title: 'Encuentra tu solución', description: 'Revisamos qué necesitas: emitir documentos, gestionar la nómina o agilizar el trabajo en Siigo.' },
  { title: 'Ponla en marcha con ayuda', description: 'Te acompañamos a configurar tu empresa y preparar los datos para empezar a trabajar.' },
  { title: 'Prepara, revisa y envía', description: 'Trabaja en Jarvis, valida la información antes de enviarla y consulta tus documentos cuando los necesites.' },
]

function WorkflowPreview() {
  return <div className="home-preview" aria-label="Ejemplo ilustrativo de preparación de documentos en Jarvis">
    <div className="home-preview__bar"><span className="home-preview__brand">Jarvis <span>/ Tu espacio de trabajo</span></span><span className="home-preview__avatar" aria-hidden="true">J</span></div>
    <div className="home-preview__body">
      <p className="home-preview__eyebrow">MENOS PASOS MANUALES</p>
      <h2>Todo empieza con tus datos.</h2>
      <p>Un flujo para preparar, revisar y seguir.</p>
      <ol className="home-preview__flow">
        <li><span className="home-preview__icon"><SolutionIcon name="invoice" /></span><div><strong>Prepara la información</strong><span>Tus documentos y archivos de Excel</span></div><span className="home-preview__step">01</span></li>
        <li><span className="home-preview__icon"><SolutionIcon name="shield" /></span><div><strong>Revisa con tranquilidad</strong><span>Datos organizados antes del envío</span></div><span className="home-preview__step">02</span></li>
        <li><span className="home-preview__icon"><SolutionIcon name="bolt" /></span><div><strong>Continúa tu operación</strong><span>Emisión DIAN o integración con Siigo</span></div><span className="home-preview__step">03</span></li>
      </ol>
      <div className="home-preview__destinations"><span>Facturación</span><span>Nómina</span><span>Siigo</span></div>
    </div>
    <p className="home-preview__caption">Vista ilustrativa · Funciones según la solución contratada</p>
  </div>
}

export default function SolutionLanding() {
  const [period, setPeriod] = useState<PricingPeriod>('month')
  const billingPrice = periodicPrice(BILLING_PLANS[0].amount, period)
  const payrollPrice = periodicPrice(PAYROLL_PLAN.amount, period)
  const automationPrice = periodicPrice(SIIGO_PLANS[0].amount!, period, 'month')
  return <div className="solution-landing solution-home">
    <MarketingHeader home links={[
      { href: '#precios', label: 'Planes y precios' },
      { href: '#como-funciona', label: 'Cómo funciona' },
      { href: '#preguntas-frecuentes', label: 'Preguntas frecuentes' },
    ]} />

    <main id="contenido">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-container home-hero__grid">
          <div className="home-hero__copy">
            <p className="home-eyebrow">PARA EMPRESAS Y CONTADORES EN COLOMBIA</p>
            <h1 id="home-title">Facturación y nómina.<span>Más simples con Jarvis.</span></h1>
            <p className="home-hero__lead">Emite tus documentos electrónicos, envía la nómina de tu equipo o agiliza tus compras en Siigo. Elige lo que necesitas y cuenta con ayuda para ponerlo en marcha.</p>
            <div className="home-actions"><a className="solution-button" href="#soluciones">Encuentra tu solución <span aria-hidden="true">↗</span></a><a className="home-hero__demo" href={WHATSAPP_DEMO_HREF} target="_blank" rel="noopener noreferrer">Solicitar una demo <span aria-hidden="true">↗</span></a></div>
            <p className="home-hero__note"><SolutionIcon name="support" /> Acompañamiento desde la configuración inicial.</p>
          </div>
          <WorkflowPreview />
        </div>
        <div className="home-container home-hero__foot"><span>ELIGE TU PUNTO DE PARTIDA</span><a href="/facturacion-electronica">Emitir ante la DIAN</a><a href="/nomina-electronica">Gestionar mi nómina</a><a href="/siigo">Automatizar con Siigo</a></div>
      </section>

      <section className="solution-benefits home-benefits" id="acompanamiento" aria-label="Beneficios de Jarvis">{benefits.map(benefit => <div key={benefit.title}><SolutionIcon name={benefit.icon} /><p><strong>{benefit.title}</strong><span>{benefit.description}</span></p></div>)}</section>

      <section className="solution-plans home-plans" id="soluciones" aria-labelledby="solution-title">
        <div className="home-section-heading"><div><span className="solution-eyebrow">Cada negocio tiene su forma de avanzar</span><h2 id="solution-title">Elige tu solución Jarvis</h2></div><p>Empieza por lo que tu empresa necesita hoy. Conoce qué incluye cada solución y encuentra el plan que se ajusta a tu operación.</p></div>
        <div className="home-pricing-heading" id="precios"><p>Planes y precios <span>· Valores en COP</span></p><PricingPeriodToggle period={period} onChange={setPeriod} /></div>
        <div className="solution-cards">
          <article className="solution-card solution-card--featured" aria-labelledby="billing-title">
            <header className="solution-card__heading"><SolutionIcon name="invoice" /><h2 id="billing-title">Facturación<br />Electrónica</h2></header>
            <p className="solution-card__description">Para emitir tus facturas y documentos electrónicos ante la DIAN.</p>
            <div className="solution-card__body">
              <p className="solution-card__integration">{billingPrice.label}</p>
              <p className="solution-price">{billingPrice.price}<span>{billingPrice.suffix}</span></p>
              <p className="solution-card__terms">{billingPrice.terms}</p>
              <ul className="solution-features">
                <li><strong className="solution-highlight">50 documentos en tu primera inscripción</strong></li>
                <li>Emisión y envío de facturas</li><li><strong>Certificado digital incluido</strong></li><li>Acompañamiento personalizado</li>
                <li><strong>Documento soporte, RADIAN y notas débito y crédito</strong></li>
              </ul>
              <Link className="solution-button solution-card__cta" to="/facturacion-electronica" aria-label="Conocer más sobre facturación electrónica">Conocer más</Link>
            </div>
          </article>
          <article className="solution-card" id="nomina" aria-labelledby="payroll-title">
            <header className="solution-card__heading"><SolutionIcon name="people" /><h2 id="payroll-title">Nómina<br />Electrónica</h2></header>
            <p className="solution-card__description">Para generar y enviar la nómina electrónica de tus empleados a la DIAN.</p>
            <div className="solution-card__body">
              <p className="solution-card__integration">{payrollPrice.label}</p>
              <p className="solution-price">{payrollPrice.price}<span>{payrollPrice.suffix}</span></p>
              <p className="solution-card__terms">{payrollPrice.terms}</p>
              <ul className="solution-features"><li><strong>Hasta 2 empleados</strong></li><li>Generación y envío a la DIAN</li><li><strong>Certificado digital incluido</strong></li><li>Recargas de empleados disponibles</li><li>Acompañamiento personalizado</li></ul>
              <Link className="solution-button solution-card__cta" to="/nomina-electronica" aria-label="Conocer más sobre nómina electrónica">Conocer más</Link>
            </div>
          </article>
          <article className="solution-card solution-card--automation" aria-labelledby="automation-title">
            <header className="solution-card__heading"><SolutionIcon name="gear" /><h2 id="automation-title">Causación<br />automática</h2></header>
            <p className="solution-card__description">Para preparar compras y documentos soporte y agilizar tu trabajo en Siigo con ayuda de IA.</p>
            <div className="solution-card__body">
              <p className="solution-card__integration">Desde · Integración con Siigo</p>
              <p className="solution-price">{automationPrice.price}<span>{automationPrice.suffix}</span></p>
              <p className="solution-card__terms">{automationPrice.terms}</p>
              <ul className="solution-features"><li><strong>Hasta 100 documentos soporte al mes en el plan inicial</strong></li><li>Cargue masivo desde Excel</li><li>Validaciones antes del envío</li><li>Consulta el alcance de compras e IA con un asesor</li></ul>
              <Link className="solution-button solution-button--outline solution-card__cta" to="/siigo" aria-label="Conocer más sobre causación automática">Conocer más</Link>
            </div>
          </article>
        </div>
        <p className="solution-price-note">Facturación, nómina y combos se pagan por año. La vista mensual muestra su equivalente aproximado. Siigo se paga por mes; requiere tu cuenta de Siigo. Los 50 documentos de obsequio aplican solo en la primera inscripción; la inscripción regular incluye 25. <Link to="/facturacion-electronica#precios">Ver todos los planes de facturación.</Link></p>
        <ComplianceCombos period={period} />
      </section>

      <section className="home-workflow" id="como-funciona" aria-labelledby="home-workflow-title"><div className="home-container">
        <div className="home-section-heading"><div><span className="solution-eyebrow">Así empiezas con Jarvis</span><h2 id="home-workflow-title">De la primera pregunta<br />al primer documento.</h2></div><p>No tienes que resolverlo todo a solas. Te orientamos para elegir y configurar tu solución.</p></div>
        <ol className="home-steps">{steps.map((step, index) => <li key={step.title}><span className="home-steps__number">0{index + 1}</span><h3>{step.title}</h3><p>{step.description}</p></li>)}</ol>
        <a href={buildWhatsappHref('Hola, quiero ayuda para elegir y poner en marcha mi solución Jarvis')} className="home-text-link" target="_blank" rel="noopener noreferrer">Quiero que me orienten <span aria-hidden="true">↗</span></a>
      </div></section>

      <section className="home-container home-extensions" id="integraciones" aria-labelledby="home-extensions-title">
        <div className="home-section-heading"><div><span className="solution-eyebrow">Herramientas para conectar tu trabajo</span><h2 id="home-extensions-title">Tu operación tiene más posibilidades.</h2></div><p>Organiza la información de tus facturas y prepara tus archivos contables con herramientas que simplifican tu trabajo.</p></div>
        <div className="home-extensions__grid">
          <article className="home-extension"><span className="home-extension__tag">Plan adicional por empresa</span><SolutionIcon name="invoice" /><h3>Plantilla Mekano</h3><p>Clasifica terceros, configura tus referencias y prepara el Excel para Mekano. Puedes elegir este plan por separado o adicionarlo a tu plan actual de Jarvis.</p><a href={buildWhatsappHref('Hola, quiero información sobre el plan adicional Plantilla Mekano para mi empresa')} className="home-text-link" target="_blank" rel="noopener noreferrer">Consultar Plantilla Mekano <span aria-hidden="true">↗</span></a></article>
          <article className="home-extension"><span className="home-extension__tag">Tu token · Descargas DIAN</span><SolutionIcon name="download" /><h3>La información de tu token DIAN, en un Excel</h3><p>Con Tu token, descarga en un solo Excel toda la información de las facturas disponibles en tu token de la DIAN. Consulta tus documentos y trabaja con su detalle organizado para revisar y llevar tus registros contables.</p><a href={buildWhatsappHref('Hola, quiero información sobre Tu token para descargar la información de mi token DIAN en Excel')} className="home-text-link" target="_blank" rel="noopener noreferrer">Consultar Tu token <span aria-hidden="true">↗</span></a></article>
        </div>
      </section>

      <section className="home-faq-section" id="preguntas-frecuentes" aria-labelledby="solution-faq-title"><div className="home-container home-faq-grid"><div><span className="solution-eyebrow">Resuelve tus dudas</span><h2 id="solution-faq-title">El siguiente paso,<br />con las cosas claras.</h2><p>Esto es lo que conviene saber antes de elegir tu solución.</p><a href={WHATSAPP_DEMO_HREF} className="home-text-link" target="_blank" rel="noopener noreferrer">Hablar con un asesor <span aria-hidden="true">↗</span></a></div><div className="solution-faq">{MARKETING_FAQS.home.map(faq => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div></div></section>

      <section className="home-container home-contact" id="contacto" aria-labelledby="home-contact-title"><div><p className="home-eyebrow">HABLEMOS DE TU EMPRESA</p><h2 id="home-contact-title">Menos pendientes.<br />Más tiempo para avanzar.</h2><p>Cuéntanos cómo trabajas y te ayudamos a encontrar tu solución Jarvis.</p></div><div className="home-contact__actions"><a href={WHATSAPP_DEMO_HREF} className="solution-button" target="_blank" rel="noopener noreferrer">Solicitar una demo <span aria-hidden="true">↗</span></a><a href={`tel:${CONTACT_PHONE}`}>O llámanos al {CONTACT_PHONE_LABEL}</a></div></section>
      <InvoiceApiDocumentation />
    </main>
    <MarketingFooter />
  </div>
}
