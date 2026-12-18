export type PlanCommissionClass = 'BASIC' | 'PLUS' | 'PRO' | 'CUSTOM'
export function customCommissionPercentage(value: string): number {
  const number = Number(value.trim().replace(',', '.'))
  if (!value.trim() || !Number.isFinite(number) || number < 0 || number > 100 || Math.abs(number * 100 - Math.round(number * 100)) > 0.000001) {
    throw new Error('Indica una comisión entre 0 y 100 %, con máximo dos decimales.')
  }
  return number
}
export function planCommissionLabel(tier?: PlanCommissionClass | null, percentage?: number | null): string {
  if (tier === 'CUSTOM') return percentage == null ? 'Sin configurar' : `Personalizada · ${percentage.toLocaleString('es-CO')} %`
  return tier === 'BASIC' ? 'Básica · 10 %' : tier === 'PLUS' ? 'Plus · 15 %' : tier === 'PRO' ? 'Pro · 20 %' : 'Sin configurar'
}
