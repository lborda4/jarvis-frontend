export function selectDateRange(current: { dateFrom: string | null; dateTo: string | null }, day: string) {
  if (!current.dateFrom || current.dateTo) return { dateFrom: day, dateTo: null }
  return day < current.dateFrom ? { dateFrom: day, dateTo: current.dateFrom } : { dateFrom: current.dateFrom, dateTo: day }
}
