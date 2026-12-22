import { ECONOMIC_ACTIVITIES, type EconomicActivity } from '../constants/economicActivities'

const catalogByCode = new Map(ECONOMIC_ACTIVITIES.map(activity => [activity.code, activity]))
const normalized = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export function formatEconomicActivity(activity: EconomicActivity): string {
  return activity.code ? `${activity.code} - ${activity.name}` : activity.name
}

export function economicActivityMatches(activity: EconomicActivity, query: string): boolean {
  const label = normalized(formatEconomicActivity(activity))
  return normalized(query).split(/\s+/).every(word => label.includes(word))
}

export function economicActivitySelection(value: string): EconomicActivity | null {
  const current = value.trim()
  if (!current) return null
  const code = current.match(/^(\d{4})(?=$|[\s\-–—])/)?.[1]
  // Keep saved free text visible until the user chooses a catalog entry.
  return (code ? catalogByCode.get(code) : undefined) ?? { code: '', name: current }
}
