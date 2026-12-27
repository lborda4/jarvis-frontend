import { BILLING_PLANS, COMPLIANCE_COMBOS, PAYROLL_PLAN, SIIGO_PLANS, type Product } from './catalog'

export const BILLING_SOLUTIONS = [
  { title: 'Factura de venta', description: 'Crea tus facturas electrónicas de venta en Jarvis y envíalas directamente a la DIAN.', icon: 'invoice' as const },
  { title: 'Documento soporte', description: 'Crea y emite tus documentos soporte desde Jarvis, directamente con la DIAN.', icon: 'docs' as const },
  { title: 'Nota débito', description: 'Crea notas débito para registrar ajustes a tus facturas de venta.', icon: 'invoice' as const },
  { title: 'Nota crédito', description: 'Gestiona devoluciones y correcciones de tus facturas con notas crédito.', icon: 'docs' as const },
  { title: 'RADIAN', description: 'Gestiona los eventos RADIAN de tus facturas electrónicas desde la misma plataforma.', icon: 'dian' as const },
]

export const MARKETING_FAQS: Record<Product | 'home', { question: string; answer: string }[]> = {
  home: [
    { question: '¿Qué solución Jarvis necesita mi negocio?', answer: 'Puedes elegir facturación electrónica para emitir tus documentos directamente con la DIAN, nómina electrónica para gestionar la nómina de tus empleados o causación automática para agilizar tu operación contable con Siigo. Cada solución tiene sus propios planes y acompañamiento personalizado.' },
    { question: '¿Puedo recibir ayuda para elegir e implementar mi solución?', answer: 'Sí. Escríbenos por WhatsApp para revisar las necesidades de facturación, nómina o causación de tu empresa. Te orientamos sobre los planes y te acompañamos durante la implementación.' },
    { question: '¿Los precios de facturación y nómina son mensuales o anuales?', answer: `Los planes de facturación, nómina y los combos se pagan anualmente. La facturación inicial cuesta ${BILLING_PLANS[0].price} COP al año y la nómina básica ${PAYROLL_PLAN.price} COP al año para hasta 2 empleados. Al elegir Mes ves el equivalente mensual aproximado; el cobro sigue siendo anual. Los planes de cargue masivo a Siigo tienen pago mensual.` },
    { question: '¿Qué incluye el plan inicial para Siigo y necesito una cuenta?', answer: `Necesitas tu propia cuenta de Siigo. El plan inicial de ${SIIGO_PLANS[0].price} COP al mes incluye el cargue masivo de hasta 100 documentos soporte mensuales desde Excel, con revisión antes del envío. Consulta con un asesor el alcance y precio de la preparación de compras y la asistencia con IA.` },
    { question: '¿Puedo contratar facturación y nómina juntas?', answer: `Sí. El combo cumplimiento inicial reúne 50 documentos en la primera inscripción y nómina para 2 empleados por ${COMPLIANCE_COMBOS[0].price} COP al año. El combo cumplimiento ilimitado incluye facturación y nómina ilimitadas por ${COMPLIANCE_COMBOS[1].price} COP al año.` },
    { question: '¿Cómo se contrata Plantilla Mekano?', answer: 'Plantilla Mekano es un plan adicional por empresa para clasificar terceros, configurar referencias y preparar el Excel para Mekano. Puedes contratarlo por separado o adicionarlo a tu plan actual, conservando sus documentos disponibles y su fecha de vencimiento. Escríbenos para conocer el precio y activar el plan.' },
  ],
  siigo: [
    { question: '¿Jarvis reemplaza mi cuenta de Siigo?', answer: 'No. Esta solución se conecta con tu cuenta de Siigo para automatizar tareas. Siigo sigue siendo el sistema contable al que envías los documentos que preparas y revisas en Jarvis.' },
    { question: '¿Qué puedo automatizar con la integración de Siigo?', answer: 'Puedes realizar el cargue masivo de documentos soporte desde Excel, preparar y enviar facturas de compra, gestionar terceros y recibir sugerencias de clasificación contable con IA para revisar antes del envío.' },
    { question: '¿La inteligencia artificial envía las compras sin revisión?', answer: 'Las sugerencias de clasificación contable te ayudan a preparar las compras. Puedes revisar los datos antes de enviar los documentos a Siigo.' },
    { question: '¿Cuánto cuestan los planes de cargue masivo a Siigo?', answer: 'Los planes de documentos soporte comienzan en $35.000 COP al mes por hasta 100 documentos. También hay planes de 500, 1.000 y 5.000 documentos, y una opción corporativa para cotizar. Estos precios corresponden al cargue masivo a Siigo; consulta el alcance y precio de otras funciones con un asesor.' },
    { question: '¿Estos planes incluyen facturación electrónica directa desde Jarvis?', answer: 'Los planes de esta página corresponden al cargue masivo de documentos soporte en Siigo. La emisión directa desde Jarvis con la DIAN es otra solución y tiene sus propios planes.' },
  ],
  billing: [
    { question: '¿Qué documentos y servicios ofrece Facturación Jarvis?', answer: 'Puedes emitir facturas de venta, documentos soporte, notas débito y notas crédito, y gestionar eventos RADIAN desde Jarvis, directamente con la DIAN.' },
    { question: '¿Cuánto cuesta empezar a facturar electrónicamente con Jarvis?', answer: `La inscripción inicial cuesta ${BILLING_PLANS[0].price} COP al año e incluye 50 documentos de obsequio únicamente en la primera inscripción. La inscripción regular tiene el mismo precio anual e incluye 25 documentos. Ambas incluyen RADIAN y permiten recargas.` },
    { question: '¿Cómo funcionan las recargas de documentos?', answer: 'Cuando necesitas más documentos, puedes comprar recargas de 10, 25, 50, 100, 250 o 500 documentos. Cada recarga se compra por separado y puede usarse con el plan por documentos o el combo inicial.' },
    { question: '¿Cuánto cuesta la facturación y nómina ilimitadas?', answer: `El combo cumplimiento ilimitado cuesta ${COMPLIANCE_COMBOS[1].price} COP al año e incluye facturación, nómina electrónica y RADIAN. No requiere recargas. También puedes elegir el combo inicial por ${COMPLIANCE_COMBOS[0].price} COP al año, con 50 documentos en la primera inscripción y nómina para 2 empleados.` },
    { question: '¿Qué información puedo organizar para emitir mis documentos?', answer: 'Además de facturas de venta, documentos soporte, notas débito, notas crédito y eventos RADIAN, en Jarvis puedes gestionar clientes y terceros y configurar productos e impuestos desde la misma plataforma.' },
  ],
}

export const MARKETING_STEPS: Record<Product, { title: string; description: string }[]> = {
  siigo: [
    { title: 'Conecta tu Siigo', description: 'Configura la integración de tu cuenta para trabajar con los datos de tu operación contable.' },
    { title: 'Carga y revisa', description: 'Carga documentos soporte desde Excel o prepara tus compras. Revisa los datos y las sugerencias contables antes del envío.' },
    { title: 'Envía a Siigo', description: 'Envía los documentos revisados y consulta su estado desde Jarvis.' },
  ],
  billing: [
    { title: 'Elige tu modalidad', description: 'Elige un plan anual por documentos o un combo de facturación y nómina según lo que necesita tu empresa.' },
    { title: 'Organiza tus datos', description: 'Configura la información de tus clientes, productos e impuestos para preparar tus facturas.' },
    { title: 'Crea y emite', description: 'Revisa tu factura electrónica y envíala desde Jarvis directamente con la DIAN.' },
  ],
}
