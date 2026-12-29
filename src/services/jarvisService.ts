import type {
  CreateJarvisTaxRequest,
  CreateJarvisTaxResponse,
  CreateJarvisTerceroRequest,
  CreateJarvisTerceroResponse,
  CreateJarvisTercerosBulkRequestItem,
  CreateJarvisTercerosBulkResponse,
  DeleteJarvisTaxResponse,
  JarvisCredentialsStatusResponse,
  JarvisSubscriptionStatus,
  JarvisDianResolution,
  JarvisDocumentType,
  JarvisTaxesListResponse,
  JarvisTercerosListResponse,
  JarvisTerceroPaymentMethod,
  ListJarvisAvailableResolutionsResponse,
  ListJarvisMunicipalitiesResponse,
  ListJarvisTypeLiabilitiesResponse,
  ListJarvisTypeRegimesResponse,
  ListPendingJarvisSuppliersResponse,
  LookupJarvisTerceroNitResponse,
  SaveJarvisCredentialsRequest,
  SaveJarvisCredentialsResponse,
  UpdateJarvisTaxRequest,
  UpdateJarvisTaxResponse,
} from '../types/jarvis'
import { apiClient } from './apiClient'
import { isDefaultProductIva } from '../utils/productTaxes'
import {
  cachedQuery,
  companyQueryKey,
  getActiveCompanyId,
  invalidateQueryCache,
  QUERY_STALE_MS,
  updateCachedQuery,
} from './queryCache'

const JARVIS_CREDENTIALS_STATUS_ENDPOINT =
  '/integrations/jarvis/credentials/status'
const JARVIS_CREDENTIALS_ENDPOINT = '/integrations/jarvis/credentials'
const JARVIS_RESOLUTIONS_ENDPOINT = '/integrations/jarvis/resolutions'
const JARVIS_RESOLUTIONS_PARSE_ENDPOINT =
  '/integrations/jarvis/resolutions/parse'
const JARVIS_TERCEROS_ENDPOINT = '/integrations/jarvis/terceros'

export async function updateJarvisTercero(id: string, request: CreateJarvisTerceroRequest): Promise<CreateJarvisTerceroResponse> {
  const { data } = await apiClient.patch<CreateJarvisTerceroResponse>(`${JARVIS_TERCEROS_ENDPOINT}/${encodeURIComponent(id)}`, request)
  invalidateQueryCache(companyQueryKey(['jarvis', 'terceros']))
  return data
}

export async function deleteJarvisTercero(id: string): Promise<void> {
  await apiClient.delete(`${JARVIS_TERCEROS_ENDPOINT}/${encodeURIComponent(id)}`)
  invalidateQueryCache(companyQueryKey(['jarvis', 'terceros']))
}
const JARVIS_TAXES_ENDPOINT = '/integrations/jarvis/taxes'
const JARVIS_CATALOGS_ENDPOINT = '/integrations/jarvis/catalogs'
const JARVIS_SUPPORT_DOCUMENTS_ENDPOINT =
  '/integrations/jarvis/support-documents'
const JARVIS_INVOICES_ENDPOINT = '/integrations/jarvis/invoices'

export interface JarvisCatalogItem {
  id: number
  name: string
  code?: string | null
  type?: string | null
  percentage?: number | null
}

export interface JarvisCatalogsResponse {
  taxes: JarvisCatalogItem[]
  paymentMethods: JarvisCatalogItem[]
  paymentForms: JarvisCatalogItem[]
  currencies: JarvisCatalogItem[]
}

export interface CreateJarvisSupportDocumentRequest {
  exchangeRate?: import('../utils/documentExchangeRateInput').AppliedDocumentExchangeRate
  documentId: string
  date: string
  observations?: string
  retentions?: Array<{ id: number; type?: string; percentage?: number }>
  payment?: {
    id: number
    payment_form_id?: number
    due_date?: string
  }
}

export interface CreateManualJarvisSupportDocumentItem {
  description: string
  quantity: number
  unitValue: number
  discount?: number
  taxAmount?: number
  code?: string
}

export interface CreateManualJarvisSupportDocumentRequest {
  exchangeRate?: import('../utils/documentExchangeRateInput').AppliedDocumentExchangeRate
  issueDate: string
  supplierDocumentType: string
  supplierIdentification: string
  supplierName?: string
  currency?: string
  documentPrefix: string
  documentNumber: string
  observations?: string
  items: CreateManualJarvisSupportDocumentItem[]
  retentions?: Array<{ id: number; type?: string; percentage?: number }>
  payment?: {
    id: number
    payment_form_id?: number
    due_date?: string
  }
  send?: boolean
}

export interface CreateManualJarvisSupportDocumentResponse {
  documentId: string
  sent: boolean
  document: unknown
  supportDocument?: {
    id: string
    number?: number | string
    consecutive?: string
    prefix?: string
    date: string
    cude?: string | null
  }
}

export interface CreateJarvisInvoiceItem {
  retention?: { id: number; type?: string; percentage?: number }
  description: string
  quantity: number
  unitValue: number
  discount?: number
  taxAmount?: number
  taxId?: number
  code?: string
  notes?: string
}

export interface CreateJarvisInvoiceRequest {
  exchangeRate?: import('../utils/documentExchangeRateInput').AppliedDocumentExchangeRate
  supportNonResident?: boolean
  recipientEmail?: string
  draftId?: string
  customerBranchCode?: number
  includeAttachmentInEmail?: boolean
  attachmentDraftId?: string
  attachment?: import('./invoiceAttachmentService').InvoiceAttachment
  paymentBreakdown?: import('../utils/paymentNegotiation').InvoicePaymentAllocation[]
  sellerIds?: string[]
  number?: number
  prefix?: string
  billingReference?: { number: string; uuid: string; issueDate: string }
  purchaseOrder?: import('../utils/purchaseOrder').PurchaseOrder
  discrepancyResponseCode?: number
  discrepancyResponseDescription?: string
  seze?: string
  sendmail?: boolean
  sendmailtome?: boolean

  issueDate: string
  customerDocumentType: string
  customerIdentification: string
  customerName?: string
  currency?: string
  observations?: string
  headNote?: string
  footNote?: string
  items: CreateJarvisInvoiceItem[]
  discountAmount?: number
  retentions?: Array<{ id: number; type?: string; percentage?: number }>
  payment?: {
    id: number
    payment_form_id?: number
    due_date?: string
  }
}

export interface CreateJarvisInvoiceResponse {
  emailSent?: boolean
  success: boolean
  emailWarning?: string
  noteDocumentCredit?: 'APPLIED' | 'PROCESSING' | 'FAILED' | 'UNCERTAIN' | 'SKIPPED'
  invoice: {
    historyId?: string
    id: string
    number?: number | string
    consecutive?: string
    prefix?: string
    date: string
    cufe?: string | null
  }
}

export interface JarvisInvoiceDetail extends JarvisSalesInvoice {
  sourceRequest: CreateJarvisInvoiceRequest | null
}

export interface JarvisInvoiceAdjustments {
  adjustmentStatus: 'NONE' | 'CREDIT_NOTE' | 'DEBIT_NOTE' | 'CREDIT_AND_DEBIT'
  relatedCreditNotes: Array<{ id: string; prefix: string; number: string }>
  relatedDebitNotes: Array<{ id: string; prefix: string; number: string }>
}

export async function fetchJarvisInvoiceAdjustments(id: string): Promise<JarvisInvoiceAdjustments> {
  const { data } = await apiClient.get<JarvisInvoiceAdjustments>(`${JARVIS_INVOICES_ENDPOINT}/${encodeURIComponent(id)}/adjustments`)
  return data
}

export async function fetchJarvisInvoicePdfData(id: string): Promise<import('../types/electronicDocument').PurchaseInvoiceDownload> {
  const { data } = await apiClient.get<import('../types/electronicDocument').PurchaseInvoiceDownload>(`${JARVIS_INVOICES_ENDPOINT}/${encodeURIComponent(id)}/pdf-data`)
  return data
}

export async function fetchJarvisInvoiceXml(id: string): Promise<Blob> {
  const { data } = await apiClient.get<Blob>(`${JARVIS_INVOICES_ENDPOINT}/${encodeURIComponent(id)}/xml`, { responseType: 'blob', timeout: 90000 })
  return data
}

export async function sendJarvisDocumentEmail(id: string, request: { recipientEmail?: string; recipientCopyEmails?: string[]; additionalEmails: string[]; message: string; includeAttachment?: boolean }): Promise<{ success: boolean; delivery?: import('../types/electronicDocument').DocumentEmailDelivery }> {
  const { data } = await apiClient.post<{ success: boolean; delivery?: import('../types/electronicDocument').DocumentEmailDelivery }>(`${JARVIS_INVOICES_ENDPOINT}/${encodeURIComponent(id)}/send-email`, request, { timeout: 90000 })
  return data
}

export async function fetchJarvisInvoiceDetail(id: string): Promise<JarvisInvoiceDetail> {
  const { data } = await apiClient.get<JarvisInvoiceDetail>(`${JARVIS_INVOICES_ENDPOINT}/${encodeURIComponent(id)}`)
  return data
}

export interface JarvisSalesInvoice {
  reservationStatus?: import('./invoiceDraftService').InvoiceDraftNumbering['status'] | null
  id: string
  providerId: string
  prefix: string
  number: string
  issueDate: string
  customerName: string
  customerIdentification: string
  currency: string
  total: string
  netPayable?: string
  cufe: string | null
  sentAt: string
  status: 'SENT' | 'SAVED'
  adjustmentStatus?: 'NONE' | 'CREDIT_NOTE' | 'DEBIT_NOTE' | 'CREDIT_AND_DEBIT'
  relatedCreditNotes?: Array<{ id: string; prefix: string; number: string }>
  relatedDebitNotes?: Array<{ id: string; prefix: string; number: string }>
}

export interface JarvisSalesInvoiceList {
  items: JarvisSalesInvoice[]
  total: number
  page: number
  pageSize: number
}

export interface JarvisHistoryFilters { search?: string; number?: string; from?: string; to?: string; page?: number }

export function jarvisHistoryQueryKey(supportDocument: boolean | 'credit' | 'debit' | 'adjustment', filters: JarvisHistoryFilters = {}): string {
  return companyQueryKey(['jarvis', 'history', supportDocument === 'debit' ? 'debit' : supportDocument === 'credit' ? 'credit' : supportDocument === 'adjustment' ? 'adjustment' : supportDocument ? 'support' : 'sales', 'net-payable-v1', JSON.stringify([filters.search?.trim() || '', filters.from || '', filters.to || '', filters.page ?? 1, filters.number?.trim() || ''])])
}

function fetchJarvisHistory(supportDocument: boolean | 'credit' | 'debit' | 'adjustment', filters: JarvisHistoryFilters, options?: { force?: boolean }): Promise<JarvisSalesInvoiceList> {
  return cachedQuery(jarvisHistoryQueryKey(supportDocument, filters), QUERY_STALE_MS.jarvisHistory, async () => {
    const { data } = await apiClient.get<JarvisSalesInvoiceList>(supportDocument === 'debit' ? '/integrations/jarvis/debit-notes' : supportDocument === 'credit' ? '/integrations/jarvis/credit-notes' : supportDocument === 'adjustment' ? '/integrations/jarvis/support-credit-notes' : supportDocument ? JARVIS_SUPPORT_DOCUMENTS_ENDPOINT : JARVIS_INVOICES_ENDPOINT, { params: filters })
    return data
  }, options)
}

export function fetchJarvisSalesInvoices(filters: JarvisHistoryFilters, options?: { force?: boolean }): Promise<JarvisSalesInvoiceList> {
  return fetchJarvisHistory(false, filters, options)
}

export async function fetchJarvisCredentialsStatus(): Promise<JarvisCredentialsStatusResponse> {
  return cachedQuery(
    companyQueryKey(['jarvis', 'credentials-status']),
    QUERY_STALE_MS.jarvisConfiguration,
    async () => {
      const response = await apiClient.get<JarvisCredentialsStatusResponse>(
        JARVIS_CREDENTIALS_STATUS_ENDPOINT,
      )
      return response.data
    },
  )
}

export async function fetchJarvisSubscriptionStatus(options?: { force?: boolean }): Promise<JarvisSubscriptionStatus> {
  const companyId = getActiveCompanyId()
  const credentialsKey = companyQueryKey(['jarvis', 'credentials-status'])
  const subscription = await cachedQuery(
    companyQueryKey(['jarvis', 'subscription-status']),
    options?.force ? 0 : QUERY_STALE_MS.jarvisQuota,
    async () => (await apiClient.get<JarvisSubscriptionStatus>('/integrations/jarvis/subscription/status')).data,
  )
  if (getActiveCompanyId() === companyId) {
    updateCachedQuery<JarvisCredentialsStatusResponse>(credentialsKey, value => ({ ...value, subscription }))
  }
  return subscription
}

export async function fetchJarvisCredentialsConfigured(): Promise<boolean> {
  const status = await fetchJarvisCredentialsStatus()
  return status.configured
}

export async function saveJarvisCredentials(
  request: SaveJarvisCredentialsRequest,
): Promise<SaveJarvisCredentialsResponse> {
  const credentialsKey = companyQueryKey(['jarvis', 'credentials-status'])
  const subscriptionKey = companyQueryKey(['jarvis', 'subscription-status'])
  try {
    const response = await apiClient.post<SaveJarvisCredentialsResponse>(JARVIS_CREDENTIALS_ENDPOINT, request)
    return response.data
  } finally {
    // Setup can persist locally even when external package confirmation fails.
    invalidateQueryCache(credentialsKey)
    invalidateQueryCache(subscriptionKey)
  }
}

export interface ParseJarvisResolutionResponse {
  resolution: JarvisDianResolution
  warnings: string[]
}

export type SaveJarvisResolutionRequest = Omit<
  JarvisDianResolution,
  'configuredAt'
> & {
  formNumber: string
  /** Opcional: solo factura electrónica lleva clave técnica. */
  technicalKey?: string
  dateFrom: string
  dateTo: string
  /** type_document_id que NextPyme reportó para ESTA resolución puntual (ver
   * JarvisAvailableResolution.typeDocumentId) — si se omite, el backend cae
   * a un id fijo por kind que puede no coincidir con el real (bug real
   * reportado: NextPyme rechazaba la clave técnica de una resolución de
   * factura de venta porque ese id fijo no era el que tenía registrado). */
  typeDocumentId?: number | null
}

export interface SaveJarvisResolutionResponse {
  success: boolean
  resolution: JarvisDianResolution
}

export async function parseJarvisResolution(
  file: File,
): Promise<ParseJarvisResolutionResponse> {
  const formData = new FormData()
  formData.append('file', file)

  const response = await apiClient.post<ParseJarvisResolutionResponse>(
    JARVIS_RESOLUTIONS_PARSE_ENDPOINT,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    },
  )

  return response.data
}

export async function saveJarvisResolution(
  request: SaveJarvisResolutionRequest,
): Promise<SaveJarvisResolutionResponse> {
  const response = await apiClient.post<SaveJarvisResolutionResponse>(
    JARVIS_RESOLUTIONS_ENDPOINT,
    request,
  )

  invalidateQueryCache(companyQueryKey(['jarvis', 'credentials-status']))

  return response.data
}

/** Resoluciones vigentes en la DIAN (GET /reports/resolutions de NextPyme).
 * Sin caché: son pocas, cambian cuando el contador habilita una nueva, y
 * mostrar una lista vieja acá lleva a configurar una resolución que ya no
 * está autorizada. */
export async function fetchJarvisAvailableResolutions(): Promise<ListJarvisAvailableResolutionsResponse> {
  const response = await apiClient.get<ListJarvisAvailableResolutionsResponse>(
    `${JARVIS_RESOLUTIONS_ENDPOINT}/available`,
  )

  return response.data
}

export async function fetchJarvisTerceros(
  search?: string,
  options?: { force?: boolean },
): Promise<JarvisTercerosListResponse> {
  const trimmedSearch = search?.trim()

  // Búsquedas tipadas no se cachean; la lista completa sí.
  if (trimmedSearch) {
    const response = await apiClient.get<JarvisTercerosListResponse>(
      JARVIS_TERCEROS_ENDPOINT,
      {
        params: { search: trimmedSearch },
      },
    )
    return response.data
  }

  return cachedQuery(
    companyQueryKey(['jarvis', 'terceros']),
    QUERY_STALE_MS.terceros,
    async () => {
      const response = await apiClient.get<JarvisTercerosListResponse>(
        JARVIS_TERCEROS_ENDPOINT,
      )
      return response.data
    },
    options,
  )
}

export async function fetchJarvisTypeLiabilities(options?: { force?: boolean }): Promise<ListJarvisTypeLiabilitiesResponse> {
  return cachedQuery(
    companyQueryKey(['jarvis', 'type-liabilities']),
      options?.force ? 0 : QUERY_STALE_MS.jarvisConfiguration,
    async () => {
      const response = await apiClient.get<ListJarvisTypeLiabilitiesResponse>(
        `${JARVIS_TERCEROS_ENDPOINT}/type-liabilities`,
      )
      return response.data
    },
  )
}

export async function fetchJarvisMunicipalities(): Promise<ListJarvisMunicipalitiesResponse> {
  return cachedQuery(
    companyQueryKey(['jarvis', 'municipalities']),
    QUERY_STALE_MS.jarvisConfiguration,
    async () => {
      const response = await apiClient.get<ListJarvisMunicipalitiesResponse>(
        `${JARVIS_TERCEROS_ENDPOINT}/municipalities`,
      )
      return response.data
    },
  )
}

export function fetchJarvisTerceroPaymentMethods(options?: { force?: boolean }) {
  return cachedQuery(
    companyQueryKey(['jarvis', 'tercero-payment-methods']),
    QUERY_STALE_MS.jarvisConfiguration,
    async () => (await apiClient.get<{ items: JarvisTerceroPaymentMethod[] }>(`${JARVIS_TERCEROS_ENDPOINT}/payment-methods`)).data,
    options,
  )
}

export function fetchJarvisDocumentIdentifications() {
  return cachedQuery(companyQueryKey(['jarvis', 'document-identifications']), QUERY_STALE_MS.jarvisConfiguration,
    async () => (await apiClient.get<{ items: import('../utils/jarvisDocumentIdentifications').JarvisDocumentIdentification[] }>(`${JARVIS_TERCEROS_ENDPOINT}/document-identifications`)).data)
}

export async function fetchJarvisTypeRegimes(options?: { force?: boolean }): Promise<ListJarvisTypeRegimesResponse> {
  return cachedQuery(
      companyQueryKey(['jarvis', 'type-regimes', 'master-codes-v2']),
      options?.force ? 0 : QUERY_STALE_MS.jarvisConfiguration,
    async () => {
      const response = await apiClient.get<ListJarvisTypeRegimesResponse>(
        `${JARVIS_TERCEROS_ENDPOINT}/type-regimes`,
      )
      return response.data
    },
  )
}

export async function createJarvisTercero(
  request: CreateJarvisTerceroRequest,
): Promise<CreateJarvisTerceroResponse> {
  const response = await apiClient.post<CreateJarvisTerceroResponse>(
    JARVIS_TERCEROS_ENDPOINT,
    request,
  )

  invalidateQueryCache(companyQueryKey(['jarvis', 'terceros']))

  return response.data
}

export async function lookupJarvisTerceroByNit(
  identificationNumber: string,
  documentType: JarvisDocumentType,
  documentIdentificationId?: number,
): Promise<LookupJarvisTerceroNitResponse> {
  const response = await apiClient.post<LookupJarvisTerceroNitResponse>(
    `${JARVIS_TERCEROS_ENDPOINT}/lookup-nit`,
    {
      document_type: documentType,
      identification_number: identificationNumber,
      ...(documentIdentificationId != null ? { type_document_identification_id: documentIdentificationId } : {}),
    },
  )

  return response.data
}

/** Proveedores distintos que aparecen en documentos "Requiere proveedor" y no
 * existen todavía como tercero Jarvis — ya vienen enriquecidos con la
 * consulta a NextPyme del lado del backend (mismo autocompletado que el
 * modal uno por uno), para el modal de creación masiva. */
export async function fetchPendingJarvisTerceros(): Promise<ListPendingJarvisSuppliersResponse> {
  const response = await apiClient.get<ListPendingJarvisSuppliersResponse>(
    `${JARVIS_TERCEROS_ENDPOINT}/pending`,
  )

  return response.data
}

export async function createJarvisTercerosBulk(
  suppliers: CreateJarvisTercerosBulkRequestItem[],
): Promise<CreateJarvisTercerosBulkResponse> {
  const response = await apiClient.post<CreateJarvisTercerosBulkResponse>(
    `${JARVIS_TERCEROS_ENDPOINT}/bulk`,
    { suppliers },
  )

  invalidateQueryCache(companyQueryKey(['jarvis', 'terceros']))

  return response.data
}

/** Se trae SIEMPRE la lista completa (sin filtros) y se cachea — los
 * filtros de categoría/búsqueda/estado de la pantalla se aplican del lado
 * cliente sobre este mismo resultado (catálogo chico, no vale la pena un
 * roundtrip por cada cambio de filtro). */
export async function fetchJarvisTaxes(): Promise<JarvisTaxesListResponse> {
  return cachedQuery(
    companyQueryKey(['jarvis', 'taxes']),
    QUERY_STALE_MS.taxes,
    async () => {
      const response = await apiClient.get<JarvisTaxesListResponse>(
        JARVIS_TAXES_ENDPOINT,
      )
      return response.data
    },
  )
}

export async function createJarvisTax(
  request: CreateJarvisTaxRequest,
): Promise<CreateJarvisTaxResponse> {
  const response = await apiClient.post<CreateJarvisTaxResponse>(
    JARVIS_TAXES_ENDPOINT,
    request,
  )

  invalidateQueryCache(companyQueryKey(['jarvis', 'taxes']))

  return response.data
}

const pendingDefaultProductTaxes = new Map<string, Promise<import('../types/jarvis').JarvisTax>>()

/** Materialize the selected default as a company-owned tax before linking a product. */
export function ensureDefaultProductIva(): Promise<import('../types/jarvis').JarvisTax> {
  const key = companyQueryKey(['jarvis', 'default-product-iva'])
  const pending = pendingDefaultProductTaxes.get(key)
  if (pending) return pending
  const request = (async () => {
    // Read fresh data so another product saved since opening the modal can be reused.
    const { data } = await apiClient.get<JarvisTaxesListResponse>(JARVIS_TAXES_ENDPOINT)
    if (key !== companyQueryKey(['jarvis', 'default-product-iva'])) throw new Error('La empresa activa cambió. Vuelve a intentar el guardado.')
    const existing = data.items.find(tax => tax.is_active && isDefaultProductIva(tax))
    if (existing) return existing
    const response = await createJarvisTax({ category: 'IMPUESTO', name: 'IVA', tax_type: 'IVA', rate: 19 })
    return response.tax
  })().finally(() => pendingDefaultProductTaxes.delete(key))
  pendingDefaultProductTaxes.set(key, request)
  return request
}

export async function updateJarvisTax(
  id: string,
  request: UpdateJarvisTaxRequest,
): Promise<UpdateJarvisTaxResponse> {
  const response = await apiClient.patch<UpdateJarvisTaxResponse>(
    `${JARVIS_TAXES_ENDPOINT}/${id}`,
    request,
  )

  invalidateQueryCache(companyQueryKey(['jarvis', 'taxes']))

  return response.data
}

export async function deleteJarvisTax(
  id: string,
): Promise<DeleteJarvisTaxResponse> {
  const response = await apiClient.delete<DeleteJarvisTaxResponse>(
    `${JARVIS_TAXES_ENDPOINT}/${id}`,
  )

  invalidateQueryCache(companyQueryKey(['jarvis', 'taxes']))

  return response.data
}

export async function fetchJarvisCatalogs(): Promise<JarvisCatalogsResponse> {
  return cachedQuery(
    companyQueryKey(['jarvis', 'catalogs']),
    QUERY_STALE_MS.jarvisConfiguration,
    async () => {
      const response = await apiClient.get<JarvisCatalogsResponse>(
        JARVIS_CATALOGS_ENDPOINT,
      )
      return response.data
    },
  )
}

export async function fetchJarvisTypeRejections(): Promise<JarvisCatalogItem[]> {
  return cachedQuery(companyQueryKey(['jarvis', 'type-rejections']), QUERY_STALE_MS.jarvisConfiguration,
    async () => (await apiClient.get<JarvisCatalogItem[]>(`${JARVIS_CATALOGS_ENDPOINT}/type-rejections`)).data)
}

export async function fetchJarvisNoteReasons(kind: 'credit' | 'debit'): Promise<JarvisCatalogItem[]> {
  return cachedQuery(companyQueryKey(['jarvis', 'note-reasons', kind]), QUERY_STALE_MS.jarvisConfiguration,
    async () => (await apiClient.get<JarvisCatalogItem[]>(`${JARVIS_CATALOGS_ENDPOINT}/${kind}-note-discrepancy-responses`)).data)
}

export async function createJarvisSupportDocument(
  request: CreateJarvisSupportDocumentRequest,
): Promise<unknown> {
  const response = await apiClient.post(
    JARVIS_SUPPORT_DOCUMENTS_ENDPOINT,
    request,
  )

  // Sin esto, la lista y el filtro de Estado de Factura de compra/Documento
  // soporte seguían sirviendo la respuesta cacheada con el estado de ANTES
  // de enviar (bug real reportado: "LISTA" aparecía como opción del filtro,
  // o marcado, sin que quedara ningún documento así) hasta que venciera la
  // caché por su cuenta.
  invalidateQueryCache(companyQueryKey(['electronic-documents']))

  return response.data
}

export async function createManualJarvisSupportDocument(
  request: CreateManualJarvisSupportDocumentRequest,
): Promise<CreateManualJarvisSupportDocumentResponse> {
  const response = await apiClient.post<CreateManualJarvisSupportDocumentResponse>(
    `${JARVIS_SUPPORT_DOCUMENTS_ENDPOINT}/manual`,
    request,
  )

  return response.data
}

export async function createJarvisInvoice(
  request: CreateJarvisInvoiceRequest,
): Promise<CreateJarvisInvoiceResponse> {
  return postIssuedDocument(JARVIS_INVOICES_ENDPOINT, request, 'sales')
}

export async function createJarvisSupportInvoice(request: CreateJarvisInvoiceRequest): Promise<CreateJarvisInvoiceResponse> {
  return postIssuedDocument(`${JARVIS_SUPPORT_DOCUMENTS_ENDPOINT}/issue`, request, 'support')
}

async function postIssuedDocument(endpoint: string, request: CreateJarvisInvoiceRequest, historyKind?: 'sales' | 'support'): Promise<CreateJarvisInvoiceResponse> {
  const historyKey = companyQueryKey(['jarvis', 'history', ...(historyKind ? [historyKind] : [])])
  const credentialsKey = companyQueryKey(['jarvis', 'credentials-status'])
  try {
    // Issuance alone can take 60 seconds; the response also waits for history and email.
    const { data } = await apiClient.post<CreateJarvisInvoiceResponse>(endpoint, request, { timeout: 120_000 })
    return data
  } finally {
    // A failed HTTP response can still leave an accepted document or a pending reservation.
    invalidateQueryCache(historyKey)
    invalidateQueryCache(credentialsKey)
  }
}

export function fetchJarvisSupportInvoices(filters: JarvisHistoryFilters, options?: { force?: boolean }): Promise<JarvisSalesInvoiceList> {
  return fetchJarvisHistory(true, filters, options)
}

export async function createJarvisCreditNote(request: CreateJarvisInvoiceRequest): Promise<CreateJarvisInvoiceResponse> {
  return postIssuedDocument('/integrations/jarvis/credit-notes', request)
}
export function fetchJarvisCreditNotes(filters: JarvisHistoryFilters, options?: { force?: boolean }) {
  return fetchJarvisHistory('credit', filters, options)
}

export async function createJarvisDebitNote(request: CreateJarvisInvoiceRequest): Promise<CreateJarvisInvoiceResponse> {
  return postIssuedDocument('/integrations/jarvis/debit-notes', request)
}
export function fetchJarvisDebitNotes(filters: JarvisHistoryFilters, options?: { force?: boolean }) {
  return fetchJarvisHistory('debit', filters, options)
}

export async function fetchJarvisSupportDocumentDetail(id: string): Promise<JarvisInvoiceDetail> {
  const { data } = await apiClient.get<JarvisInvoiceDetail>(`${JARVIS_SUPPORT_DOCUMENTS_ENDPOINT}/${encodeURIComponent(id)}`)
  return data
}

export async function createJarvisSupportCreditNote(request: CreateJarvisInvoiceRequest): Promise<CreateJarvisInvoiceResponse> {
  return postIssuedDocument('/integrations/jarvis/support-credit-notes', request)
}

export function fetchJarvisSupportCreditNotes(filters: JarvisHistoryFilters, options?: { force?: boolean }) {
  return fetchJarvisHistory('adjustment', filters, options)
}
