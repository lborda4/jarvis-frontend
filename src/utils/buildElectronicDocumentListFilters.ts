import type { ElectronicDocumentType } from '../types/electronicDocument'
import type { SupportDocumentColumnFilters } from '../types/supportDocumentTableFilters'

export function hasUiElectronicDocumentFilters(
  columnFilters: SupportDocumentColumnFilters,
  selectedSupplierNits: string[],
): boolean {
  return (
    Boolean(columnFilters.referenceSearch?.trim()) ||
    selectedSupplierNits.length > 0 ||
    columnFilters.statuses.length > 0 ||
    columnFilters.siigoNumbers.length > 0 ||
    columnFilters.dates.length > 0 ||
    Boolean(columnFilters.dateFrom?.trim()) ||
    Boolean(columnFilters.dateTo?.trim())
  )
}

export interface BuildElectronicDocumentListFiltersParams {
  provider?: 'SIIGO' | 'JARVIS'
  electronicDocumentType: ElectronicDocumentType
  columnFilters: SupportDocumentColumnFilters
  selectedSupplierNits: string[]
  page?: number
  limit?: number
}

export interface BuiltElectronicDocumentListFilters {
  provider?: 'SIIGO' | 'JARVIS'
  search?: string
  electronicDocumentType: ElectronicDocumentType
  page?: number
  limit?: number
  supplierNits?: string[]
  issueDates?: string[]
  issueDateFrom?: string
  issueDateTo?: string
  siigoDocumentNumbers?: string[]
  importStatuses?: string[]
}

/** Mismos criterios para el listado y el resumen, sin filtros de fecha ocultos. */
export function buildElectronicDocumentListFilters(
  params: BuildElectronicDocumentListFiltersParams,
): BuiltElectronicDocumentListFilters {
  const {
    electronicDocumentType,
    columnFilters,
    selectedSupplierNits,
    page,
    limit,
  } = params

  const issueDateFrom = columnFilters.dateFrom?.trim() || undefined
  const issueDateTo = columnFilters.dateTo?.trim() || undefined

  return {
    electronicDocumentType,
    ...(params.provider ? { provider: params.provider } : {}),
    ...(columnFilters.referenceSearch?.trim() ? { search: columnFilters.referenceSearch.trim() } : {}),
    ...(page !== undefined ? { page } : {}),
    ...(limit !== undefined ? { limit } : {}),
    supplierNits:
      selectedSupplierNits.length > 0 ? selectedSupplierNits : undefined,
    issueDates:
      columnFilters.dates.length > 0 ? columnFilters.dates : undefined,
    issueDateFrom,
    issueDateTo,
    siigoDocumentNumbers:
      columnFilters.siigoNumbers.length > 0
        ? columnFilters.siigoNumbers
        : undefined,
    importStatuses:
      columnFilters.statuses.length > 0 ? columnFilters.statuses : undefined,
  }
}
