import { JARVIS_PLAN_PRICES, JARVIS_DOCUMENT_PRICES, JARVIS_PAYROLL_PRICES } from '../constants/jarvisPortfolioPrices.js'
const priceLabel = (amount: number) => '$' + amount.toLocaleString('es-CO')

export type Product = 'siigo' | 'billing'
export type MarketingProduct = Product | 'payroll'

export const PUBLIC_PATHS = ['/', '/siigo', '/facturacion-electronica', '/nomina-electronica'] as const
export type PublicPath = typeof PUBLIC_PATHS[number]

export function isPublicPath(path: string): path is PublicPath {
  return PUBLIC_PATHS.some(publicPath => publicPath === path)
}

export function productForPath(path: PublicPath): MarketingProduct | undefined {
  return path === '/siigo' ? 'siigo' : path === '/facturacion-electronica' ? 'billing' : path === '/nomina-electronica' ? 'payroll' : undefined
}

export const SIIGO_PLANS = [
  { name: 'Inicial', price: '$35.000', amount: 35000, period: '/mes', limit: 'Hasta 100 documentos', tone: 'teal' },
  { name: 'Profesional', price: '$75.000', amount: 75000, period: '/mes', limit: 'Hasta 500 documentos', tone: 'blue' },
  { name: 'Avanzado', price: '$120.000', amount: 120000, period: '/mes', limit: 'Hasta 1.000 documentos', tone: 'green' },
  { name: 'Empresarial', price: '$250.000', amount: 250000, period: '/mes', limit: 'Hasta 5.000 documentos', tone: 'purple' },
  { name: 'Corporativo', price: 'Cotizar', amount: null, period: '', limit: 'Más de 5.000 documentos', tone: 'dark' },
]

export const BILLING_TOP_UPS = JARVIS_DOCUMENT_PRICES.filter(([documents]) => [10, 25, 50, 100, 250, 500].includes(documents)).map(([documents, amount]) => ({ documents, amount, price: priceLabel(amount) }))

// PORTAFOLIO INICIAL.xlsx, Resumen C7:C11. Facturación, nómina y combos se cobran anualmente.
export const BILLING_PLANS = [
  { name: 'Inscripción inicial de facturación', price: priceLabel(JARVIS_PLAN_PRICES.jarvis_billing_initial_annual), amount: JARVIS_PLAN_PRICES.jarvis_billing_initial_annual, documents: 50, capacity: '50 documentos de obsequio', description: 'El obsequio de 50 documentos aplica únicamente en la primera inscripción.', action: 'Quiero empezar a facturar' },
  { name: 'Inscripción regular de facturación', price: priceLabel(JARVIS_PLAN_PRICES.jarvis_billing_regular_annual), amount: JARVIS_PLAN_PRICES.jarvis_billing_regular_annual, documents: 25, capacity: '25 documentos incluidos', description: 'Para quienes ya realizaron su primera inscripción.', action: 'Consultar inscripción regular' },
] as const

export const PAYROLL_PLAN = { name: 'Nómina electrónica básica', price: priceLabel(JARVIS_PLAN_PRICES.jarvis_payroll_basic_annual), amount: JARVIS_PLAN_PRICES.jarvis_payroll_basic_annual, employees: 2, capacity: 'Hasta 2 empleados' } as const

export const COMPLIANCE_COMBOS = [
  { name: 'Combo cumplimiento inicial', price: priceLabel(JARVIS_PLAN_PRICES.jarvis_compliance_initial_annual), amount: JARVIS_PLAN_PRICES.jarvis_compliance_initial_annual, capacity: '50 documentos + nómina para 2 empleados', description: 'Combina la inscripción inicial de facturación con nómina electrónica básica.', features: ['50 documentos en la primera inscripción', 'Nómina para hasta 2 empleados', 'RADIAN incluido', 'Permite recargas de documentos y empleados'] },
  { name: 'Combo cumplimiento ilimitado', price: priceLabel(JARVIS_PLAN_PRICES.jarvis_compliance_unlimited_annual), amount: JARVIS_PLAN_PRICES.jarvis_compliance_unlimited_annual, capacity: 'Facturación y nómina ilimitadas', description: 'Una solución para facturar y enviar la nómina de todo tu equipo.', features: ['Facturación electrónica ilimitada', 'Nómina electrónica ilimitada', 'RADIAN incluido', 'Sin necesidad de recargas'] },
] as const

export const PAYROLL_TOP_UPS = JARVIS_PAYROLL_PRICES.map(([employees, amount]) => ({ employees, amount, price: priceLabel(amount) }))
