import DocumentExchangeRate from '../components/DocumentExchangeRate'
import { documentExchangeRateForRequest, type DocumentExchangeRateForm } from '../utils/documentExchangeRateInput'
import type { DocumentExchangeRate as ExchangeRateQuote } from '../services/exchangeRateService'
import { calculateJarvisRetention } from '../utils/jarvisTaxTechnical'
import { noteDocumentCreditNeedsReview } from '../utils/noteDocumentCredit'
import { invoiceDraftSendBlockReason } from '../utils/invoiceDraftStatus'
import { inspectInvoiceSubmissionFailure } from '../services/invoiceSubmissionFailure'
import MoneyInput from '../components/MoneyInput'
import InvoiceSellerSelect from '../components/InvoiceSellerSelect'
import InvoiceAttachmentAction from '../components/InvoiceAttachmentAction'
import { uploadInvoiceAttachment, deleteInvoiceAttachment, fetchInvoiceAttachment, type InvoiceAttachment } from '../services/invoiceAttachmentService'
import { fetchJarvisSellers, type JarvisSeller } from '../services/jarvisSellerService'
import { duplicateInvoicePrefill } from '../utils/documentDuplication'
import { isValidPurchaseOrder } from '../utils/purchaseOrder'
import { formatJarvisDocumentNumber } from '../utils/jarvisDocumentNumber'
import { saveInvoiceDraft, fetchInvoiceDraft, deleteInvoiceDraft, type InvoiceDraftKind, type InvoiceDraftNumbering } from '../services/invoiceDraftService'
import { readActiveSupportDraft, rememberActiveSupportDraft, clearActiveSupportDraft } from '../services/activeSupportDraft'
import { balancePayments, type PaymentEntry } from '../utils/paymentBalance'
import { alignPaymentMethods, paymentMethodsForNegotiation, isCreditPaymentMethod, buildPaymentBreakdown, primaryPaymentForNegotiation } from '../utils/paymentNegotiation'
import { fetchJarvisPaymentMethods, resolveJarvisPaymentMethodId, type JarvisPaymentMethod } from '../services/jarvisPaymentMethodService'
import {
  type DragEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { creditNotePrefill, resolveInvoicePaymentPrefill } from '../utils/creditNotePrefill'
import CreateJarvisTerceroModal from '../components/CreateJarvisTerceroModal'
import CreateProductModal from '../components/CreateProductModal'
import DatePicker from '../components/DatePicker'
import InvoiceReferenceSearch from '../components/InvoiceReferenceSearch'
import Button from '../components/Button'
import { invoiceNoteBlockReasonByCufe } from '../services/invoiceNoteEligibility'
import { getColombiaToday } from '../utils/colombiaDate'
import DocumentNotice from '../components/DocumentNotice'
import Banner from '../components/Banner'
import DocumentSendOverlay, { type DocumentSendPhase, type DocumentEmailResult } from '../components/DocumentSendOverlay'
import { observeInvoiceSendProgress } from '../services/invoiceSendProgress'
import JarvisProductSearch from '../components/JarvisProductSearch'
import { getApiErrorMessage } from '../services/apiClient'
import {
  createJarvisInvoice,
  createJarvisCreditNote,
  createJarvisDebitNote,
  createJarvisSupportCreditNote,
  createJarvisSupportInvoice,
  fetchJarvisCatalogs,
  fetchJarvisNoteReasons,
  fetchJarvisInvoiceDetail,
  fetchJarvisSupportDocumentDetail,
  fetchJarvisCredentialsStatus,
  fetchJarvisTerceros,
  fetchJarvisTaxes,
  type JarvisCatalogItem,
  type JarvisSalesInvoice,
} from '../services/jarvisService'
import { fetchSiigoCredentialsStatus } from '../services/siigoService'
import { useIntegrationSetup } from '../context/IntegrationSetupContext'
import { fetchProducts, type ProductResponse } from '../services/productService'
import { getSalesInvoicePrices } from '../utils/salesInvoicePrices'
import type { InvoiceDraftState, InvoiceDraftLine as LineItem, InvoiceDraftCustomer as InvoiceCustomer } from '../types/invoiceDraft'
import { jarvisCustomerLabel } from '../utils/jarvisBranch'
import { jarvisTerceroKey } from '../utils/jarvisBranch'
import { terceroCheckDigitError } from '../utils/terceroCheckDigit'
import type { JarvisTercero } from '../types/jarvis'
import {
  buildSalesInvoiceTaxOptions,
  calculateSalesInvoiceTax,
  formatSalesInvoiceTaxLabel,
  requireSalesInvoiceTaxCatalogId,
  type SalesInvoiceTaxOption,
} from '../utils/salesInvoiceTaxes'
import {
  findProductIvaTax,
  findProductRetefuenteTax,
} from '../utils/productTaxes'
import {
  addDaysToLocalDate,
  daysBetweenLocalDates,
} from '../utils/supportDocumentDate'
import './SupportDocumentIndividualPage.css'

const DEFAULT_IVA_PERCENT = 19

const COMMON_CURRENCY_CODES = [
  'COP', 'USD', 'EUR', 'GBP', 'MXN', 'BRL', 'ARS', 'CLP', 'PEN', 'CAD', 'CHF', 'JPY', 'CNY', 'AUD',
] as const

const CURRENCY_LABELS: Record<string, string> = {
  COP: 'Peso colombiano', USD: 'Dólar estadounidense', EUR: 'Euro', GBP: 'Libra esterlina',
  MXN: 'Peso mexicano', BRL: 'Real brasileño', ARS: 'Peso argentino', CLP: 'Peso chileno',
  PEN: 'Sol peruano', CAD: 'Dólar canadiense', CHF: 'Franco suizo',
  JPY: 'Yen japonés', CNY: 'Yuan chino', AUD: 'Dólar australiano',
}

function todayLocalDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function createEmptyLine(): LineItem {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    productSearch: '',
    code: '',
    description: '',
    quantity: '1',
    unitValue: '0',
    priceOptions: [],
    selectedPriceId: '',
    discount: '0',
    taxChargeId: '',
    taxRetentionId: '',
    taxPercent: String(DEFAULT_IVA_PERCENT),
  }
}

function createEmptyPayment(): PaymentEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    methodId: '',
    amount: '0.00',
    automatic: true,
  }
}

function parseAmount(value: string): number {
  const normalized = value.replace(/\s/g, '').replace(',', '.')
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}

function formatMoney(value: number): string {
  return value.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function isIvaTax(tax: SalesInvoiceTaxOption | undefined): boolean {
  if (!tax) return false
  const label = `${tax.name ?? ''} ${tax.type ?? ''}`.toUpperCase()
  return label.includes('IVA') && !label.includes('RETE')
}

function lineGross(line: LineItem): number {
  return Math.max(0, parseAmount(line.quantity)) * Math.max(0, parseAmount(line.unitValue))
}

function lineDiscountAmount(line: LineItem, discountIsPercent: boolean): number {
  const gross = lineGross(line)
  const raw = Math.max(0, parseAmount(line.discount))
  return discountIsPercent ? (gross * raw) / 100 : raw
}

function lineBaseTotal(line: LineItem, discountIsPercent: boolean): number {
  return Math.round((Math.max(0, lineGross(line) - lineDiscountAmount(line, discountIsPercent)) + Number.EPSILON) * 100) / 100
}

function lineTaxAmount(line: LineItem, discountIsPercent: boolean): number {
  return calculateSalesInvoiceTax(lineBaseTotal(line, discountIsPercent), line.taxChargeId, line.taxPercent)
}

function lineTotal(line: LineItem, discountIsPercent: boolean): number {
  return lineBaseTotal(line, discountIsPercent) + lineTaxAmount(line, discountIsPercent)
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

type SubmitMode = 'save' | 'send'

function SalesInvoicePage({ supportDocument = false, creditNote = false, debitNote = false, adjustmentNote = false }: { supportDocument?: boolean; creditNote?: boolean; debitNote?: boolean; adjustmentNote?: boolean }) {
  const isNote = creditNote || debitNote || adjustmentNote
  const automaticIssueDate = !supportDocument && !adjustmentNote
  const { isSiigoCompany } = useIntegrationSetup()
  const documentTitle = debitNote ? 'Nota débito' : adjustmentNote ? 'Nota de ajuste' : isNote ? 'Nota crédito' : supportDocument ? 'Documento soporte' : 'Factura de venta'
  const newTitle = debitNote ? 'Nueva nota débito' : adjustmentNote ? 'Nueva nota de ajuste' : isNote ? 'Nueva nota crédito' : supportDocument ? 'Nuevo documento soporte' : 'Nueva factura de venta'
  const listPath = debitNote ? '/nota-debito' : adjustmentNote ? '/nota-ajuste' : isNote ? '/nota-credito' : supportDocument ? '/documento-soporte' : '/factura-venta'
  const partyLabel = supportDocument || adjustmentNote ? 'Proveedor' : 'Cliente'
  const affectedDocumentLabel = adjustmentNote ? 'documento soporte' : 'factura'
  const affectedCodeLabel = adjustmentNote ? 'CUDS' : 'CUFE'
  const navigate = useNavigate()
  const location = useLocation()
  const sendButtonRef = useRef<HTMLButtonElement>(null)
  const consumedSendIntentRef = useRef<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [resumedSupportDraftId, setResumedSupportDraftId] = useState(() => supportDocument && !searchParams.has('borrador') && !searchParams.has('duplicar') && searchParams.get('nuevo') !== '1' ? readActiveSupportDraft() : null)
  const draftId = searchParams.get('borrador') ?? resumedSupportDraftId
  const duplicateId = !isNote && !draftId ? searchParams.get('duplicar') : null
  const [duplicateLoaded, setDuplicateLoaded] = useState(false)
  const documentKind: InvoiceDraftKind = debitNote ? 'DEBIT_NOTE' : adjustmentNote ? 'SUPPORT_CREDIT_NOTE' : isNote ? 'CREDIT_NOTE' : supportDocument ? 'SUPPORT_DOCUMENT' : 'ELECTRONIC_INVOICE'
  const sourceInvoiceId = isNote ? searchParams.get('factura') || searchParams.get('documento') : null
  const [draftSourceInvoiceId, setDraftSourceInvoiceId] = useState<string | null>(null)
  const isBillingReferenceLocked = isNote && Boolean(sourceInvoiceId || draftSourceInvoiceId)
  const [sourceLoading, setSourceLoading] = useState(Boolean(sourceInvoiceId || draftId || duplicateId))
  const [draftLoaded, setDraftLoaded] = useState(!draftId)
  const draftIdRef = useRef(draftId ?? crypto.randomUUID())
  const [draftNumbering, setDraftNumbering] = useState<InvoiceDraftNumbering>()
  const [draftEditingError, setDraftEditingError] = useState('')
  const hydratedDraftRef = useRef<string | null>(null)
  const [sourceWarning, setSourceWarning] = useState('')
  const [billingNumber, setBillingNumber] = useState('')
  const [billingUuid, setBillingUuid] = useState('')
  const [billingDate, setBillingDate] = useState('')
  const [reasonCode, setReasonCode] = useState('')
  const [rejectionTypes, setRejectionTypes] = useState<JarvisCatalogItem[]>([])
  const [rejectionsLoading, setRejectionsLoading] = useState(true)
  const [rejectionsError, setRejectionsError] = useState('')
  const [rejectionsAttempt, setRejectionsAttempt] = useState(0)
  const [reasonDescription, setReasonDescription] = useState('')

  useEffect(() => {
    if (!isNote) return
    let active = true
    void Promise.resolve().then(() => {
      if (!active) return
      setRejectionsLoading(true)
      setRejectionsError('')
      setRejectionTypes([])
      return fetchJarvisNoteReasons(debitNote ? 'debit' : 'credit')
    }).then(rows => {
      if (!active || !rows) return
      const options = rows.filter(row => row.name && row.code && Number.isSafeInteger(Number(row.code)) && Number(row.code) > 0)
      setRejectionTypes(options)
      setRejectionsError(options.length ? '' : 'No hay motivos disponibles en el catálogo de Jarvis.')
    }).catch(error => {
      if (active) setRejectionsError(getApiErrorMessage(error, 'No se pudieron cargar los motivos.'))
    }).finally(() => { if (active) setRejectionsLoading(false) })
    return () => { active = false }
  }, [isNote, debitNote, rejectionsAttempt])
  const [seze, setSeze] = useState('')
  const [editableIssueDate, setIssueDate] = useState(todayLocalDate)
  const [currentDate, setCurrentDate] = useState(getColombiaToday)
  const issueDate = automaticIssueDate ? currentDate : editableIssueDate
  useEffect(() => {
    if (!automaticIssueDate) return
    const refresh = () => setCurrentDate(getColombiaToday())
    const timer = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [automaticIssueDate])
  const [dueDate, setDueDate] = useState(todayLocalDate)
  const [purchaseOrder, setPurchaseOrder] = useState({ prefix: '', consecutive: '', issueDate: '' })
  const [currency, setCurrency] = useState('COP')
  const [exchangeRate, setExchangeRate] = useState<DocumentExchangeRateForm | null>(null)
  const needsExchangeRate = (supportDocument || adjustmentNote) && !isSiigoCompany && currency !== 'COP'
  const activeExchangeRate = exchangeRate?.currency === currency && exchangeRate.documentDate === issueDate ? exchangeRate : null
  const handleExchangeRateQuote = useCallback((quote: ExchangeRateQuote) => {
    setExchangeRate(current => current?.currency === quote.currency && current.documentDate === quote.requestedDate
      ? current
      : { currency: quote.currency, documentDate: quote.requestedDate, rate: String(quote.rate), date: quote.validFrom })
  }, [])
  const [notes, setNotes] = useState('')
  const [serviceInvoice, setServiceInvoice] = useState<{ adminServiceInvoice?: boolean; recipientEmail?: string }>({})
  const [headNote, setHeadNote] = useState('')
  const [supportNonResident, setSupportNonResident] = useState(false)
  const [footNote, setFootNote] = useState('')
  const [discountIsPercent, setDiscountIsPercent] = useState(false)
  const [generalDiscount, setGeneralDiscount] = useState('0')

  const [customerQuery, setCustomerQuery] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<InvoiceCustomer | null>(null)
  const [selectedSellers, setSelectedSellers] = useState<JarvisSeller[]>([])
  const [allCustomers, setAllCustomers] = useState<JarvisTercero[]>([])
  const currentCustomer = selectedCustomer && (allCustomers.find(customer =>
    jarvisTerceroKey(customer.document_type, customer.document_number, customer.branch_code) ===
      jarvisTerceroKey(selectedCustomer.document_type, selectedCustomer.document_number, selectedCustomer.branch_code),
  ) ?? selectedCustomer)
  const customerCheckDigitError = currentCustomer ? terceroCheckDigitError(supportDocument || adjustmentNote ? 'NIT' : currentCustomer.document_type, currentCustomer.check_digit) : null
  const [isCustomerMenuOpen, setIsCustomerMenuOpen] = useState(false)
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(false)
  const [isCreateCustomerOpen, setIsCreateCustomerOpen] = useState(false)
  const customerBlurTimeoutRef = useRef<number | null>(null)

  const [allProducts, setAllProducts] = useState<ProductResponse[]>([])
  const [productCreationLineId, setProductCreationLineId] = useState<string | null>(null)
  const [isLoadingProducts, setIsLoadingProducts] = useState(false)
  const [lines, setLines] = useState<LineItem[]>([createEmptyLine()])
  const [taxes, setTaxes] = useState<SalesInvoiceTaxOption[]>([])
  const [paymentMethods, setPaymentMethods] = useState<JarvisPaymentMethod[]>([])
  const [paymentForms, setPaymentForms] = useState<JarvisCatalogItem[]>([])
  const [currencies, setCurrencies] = useState<JarvisCatalogItem[]>([])

  const [paymentFormId, setPaymentFormId] = useState('1')
  const [paymentEntries, setPayments] = useState<PaymentEntry[]>([createEmptyPayment()])
  const [reteIcaId, setReteIcaId] = useState('')
  const [reteIvaId, setReteIvaId] = useState('')

  const [nextConsecutive, setNextConsecutive] = useState<number | null>(
    isNote ? 1 : null,
  )
  const [resolutionPrefix, setResolutionPrefix] = useState(
    debitNote ? 'ND' : adjustmentNote ? 'NDS' : creditNote ? 'NC' : '',
  )

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitMode, setSubmitMode] = useState<SubmitMode | null>(null)
  const [sendPhase, setSendPhase] = useState<DocumentSendPhase>('preparing')
  const [sendCompletion, setSendCompletion] = useState<{ email: DocumentEmailResult } | null>(null)
  const stopSendProgressRef = useRef<(() => void) | undefined>(undefined)
  useEffect(() => () => stopSendProgressRef.current?.(), [])
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [warningMessage, setWarningMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const [attachedFile, setAttachedFile] = useState<File | null>(null)
  const [storedAttachment, setStoredAttachment] = useState<InvoiceAttachment | null>(null)
  const [storedAttachmentDraftId, setStoredAttachmentDraftId] = useState(draftId ?? '')
  const [attachmentRemoved, setAttachmentRemoved] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const chargeTaxes = taxes.filter((tax) => tax.category === 'IMPUESTO')
  const retentionTaxes = taxes.filter((tax) => tax.category === 'RETENCION')

  const isMixedPayment = paymentFormId === 'MIXED' && !isNote && !supportDocument
  const isCreditPayment = isMixedPayment || (() => {
    if (paymentForms.length > 0) {
      const form = paymentForms.find((f) => String(f.id) === paymentFormId)
      return form?.name?.toLowerCase().includes('cr') ?? paymentFormId === '2'
    }
    return paymentFormId === '2'
  })()

  const plazoDays = Math.max(0, daysBetweenLocalDates(issueDate, dueDate))
  const availablePaymentMethods = useMemo(() => paymentMethodsForNegotiation(paymentMethods, isCreditPayment, isMixedPayment), [paymentMethods, isCreditPayment, isMixedPayment])

  const currencyOptions = (() => {
    const matched = COMMON_CURRENCY_CODES.map((code) => {
      const master = currencies.find((item) => (item.code ?? '').trim().toUpperCase() === code)
      return { code, id: master?.id ?? null, label: `${code} - ${CURRENCY_LABELS[code] ?? master?.name ?? code}`, available: Boolean(master) }
    }).filter((o) => o.available)
    if (matched.length > 0) return matched
    if (currencies.length > 0) return currencies.slice(0, 20).map((item) => {
      const code = (item.code ?? item.name ?? String(item.id)).toUpperCase()
      return { code, id: item.id, label: item.code ? `${item.code} - ${item.name}` : item.name || code, available: true }
    })
    return [{ code: 'COP', id: null as number | null, label: 'COP - Peso colombiano', available: false }]
  })()

  const documentGross = lines.reduce((sum, line) => sum + lineGross(line), 0)
  const documentDiscounts = lines.reduce((sum, line) => sum + lineDiscountAmount(line, discountIsPercent), 0)
  const documentSubtotal = lines.reduce((sum, line) => sum + lineBaseTotal(line, discountIsPercent), 0)
  const documentTax = lines.reduce((sum, line) => sum + lineTaxAmount(line, discountIsPercent), 0)
  const reteIcaTax = (() => {
    if (!reteIcaId) return 0
    const tax = taxes.find((t) => String(t.id) === reteIcaId)
    const rate = tax?.percentage ?? 0
    return calculateJarvisRetention(tax?.type ?? 'ReteICA', rate, documentSubtotal, documentTax)
  })()
  const reteIvaTax = (() => {
    const tax = taxes.find(t => String(t.id) === reteIvaId)
    return tax ? calculateJarvisRetention('ReteIVA', tax.percentage ?? 0, documentSubtotal, documentTax) : 0
  })()
  const lineRetentionAmount = (line: LineItem) => {
    const tax = taxes.find(t => t.id === line.taxRetentionId)
    return tax ? calculateJarvisRetention(tax.type, tax.percentage ?? 0, lineBaseTotal(line, discountIsPercent), lineTaxAmount(line, discountIsPercent)) : 0
  }
  const itemRetentionsTotal = lines.reduce((sum, line) => sum + lineRetentionAmount(line), 0)
  const documentTotal = documentSubtotal + documentTax - reteIcaTax - reteIvaTax - itemRetentionsTotal - (debitNote ? parseAmount(generalDiscount) : 0)
  const payments = useMemo(() => alignPaymentMethods(balancePayments(paymentEntries, documentTotal), availablePaymentMethods), [paymentEntries, documentTotal, availablePaymentMethods])

  const filteredCustomers = (() => {
    const query = customerQuery.trim().toLowerCase()
    if (!query) return allCustomers
    if (selectedCustomer && jarvisCustomerLabel(selectedCustomer).toLowerCase() === query) return [selectedCustomer]
    return allCustomers.filter((item) => item.name.toLowerCase().includes(query) || item.document_number.toLowerCase().includes(query))
  })()

  useEffect(() => {
    let cancelled = false
    async function loadCustomers() {
      setIsLoadingCustomers(true)
      try {
        const response = await fetchJarvisTerceros()
        if (!cancelled) setAllCustomers(response.items ?? [])
      } catch { if (!cancelled) setAllCustomers([]) }
      finally { if (!cancelled) setIsLoadingCustomers(false) }
    }
    void loadCustomers()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadProducts() {
      setIsLoadingProducts(true)
      try {
        const response = await fetchProducts()
        if (!cancelled) setAllProducts(response.items ?? [])
      } catch {
        if (!cancelled) setAllProducts([])
      } finally {
        if (!cancelled) setIsLoadingProducts(false)
      }
    }
    void loadProducts()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (draftId && hydratedDraftRef.current === `${documentKind}:${draftId}`) return
    let cancelled = false
    async function loadCatalogs() {
      if (duplicateId) { setSourceLoading(true); setDuplicateLoaded(false) }
      if (draftId) { setDraftLoaded(false); setSourceLoading(true) }
      try {
        const [catalogs, jarvisStatus, savedTaxes, savedPaymentMethods, source, siigoStatus, draft] = await Promise.all([
          fetchJarvisCatalogs(),
          isSiigoCompany && creditNote
            ? Promise.resolve(null)
            : fetchJarvisCredentialsStatus().catch(() => null),
          fetchJarvisTaxes().catch(() => ({ items: [] as never[] })),
          isNote ? Promise.resolve({ items: [] as JarvisPaymentMethod[] }) : fetchJarvisPaymentMethods().catch(() => ({ items: [] as never[] })),
          sourceInvoiceId || duplicateId
            ? (adjustmentNote || supportDocument ? fetchJarvisSupportDocumentDetail((sourceInvoiceId || duplicateId)!) : fetchJarvisInvoiceDetail((sourceInvoiceId || duplicateId)!))
            : Promise.resolve(null),
          isSiigoCompany && creditNote
            ? fetchSiigoCredentialsStatus().catch(() => null)
            : Promise.resolve(null),
          draftId ? fetchInvoiceDraft<InvoiceDraftState>(draftId) : Promise.resolve(null),
        ])
        if (cancelled) return
        const mergedTaxes = buildSalesInvoiceTaxOptions(savedTaxes.items, catalogs.taxes ?? [])
        setTaxes(mergedTaxes)
        setPaymentMethods(savedPaymentMethods.items)
        setPaymentForms(catalogs.paymentForms ?? [])
        setCurrencies(catalogs.currencies ?? [])
        if (catalogs.paymentForms?.[0]) setPaymentFormId(String(catalogs.paymentForms[0].id))
        if (savedPaymentMethods.items[0]) setPayments([{ ...createEmptyPayment(), methodId: savedPaymentMethods.items[0].id }])
        const hasCop = (catalogs.currencies ?? []).some((item) => (item.code ?? '').trim().toUpperCase() === 'COP')
        if (!hasCop) { const fc = catalogs.currencies?.[0]?.code?.trim(); if (fc) setCurrency(fc.toUpperCase()) }
        const defaultIvaPercent = DEFAULT_IVA_PERCENT
        const ivaDefault = mergedTaxes.find((tax) => tax.category === 'IMPUESTO' && isIvaTax(tax) && tax.percentage === defaultIvaPercent)
        if (ivaDefault) setLines((current) => current.map((line) => line.taxChargeId ? line : { ...line, taxChargeId: String(ivaDefault.id), taxPercent: String(defaultIvaPercent) }))
        const resolution = creditNote && siigoStatus?.creditNoteResolution
          ? siigoStatus.creditNoteResolution
          : debitNote
            ? jarvisStatus?.debitNoteResolution
            : adjustmentNote
              ? jarvisStatus?.supportCreditNoteResolution
              : isNote
                ? jarvisStatus?.creditNoteResolution
                : supportDocument
                  ? jarvisStatus?.supportDocumentResolution
                  : jarvisStatus?.electronicInvoiceResolution
        const consecutive = resolution?.nextConsecutive ?? resolution?.fromNumber
        if (consecutive != null) setNextConsecutive(consecutive)
        else if (isNote) setNextConsecutive(1)
        if (resolution?.prefix?.trim()) setResolutionPrefix(resolution.prefix.trim())
        else if (debitNote) setResolutionPrefix('ND')
        else if (adjustmentNote) setResolutionPrefix('NDS')
        else if (creditNote) setResolutionPrefix('NC')
        if (draft && draft.documentKind !== documentKind) throw new Error('El borrador corresponde a otro tipo de documento.')
        if (draft) {
          setDraftNumbering(draft.numbering)
          const state = draft.state
          setDraftEditingError(state.importDelivery ? (state.importDelivery.status === 'sent'
            ? 'Este documento ya fue enviado a la DIAN desde la carga masiva. Consúltalo en el historial.'
            : 'Este documento tiene un envío masivo por confirmar. Revisa el historial antes de realizar otro envío.')
            : invoiceDraftSendBlockReason(draft.numbering?.status))
          setDraftSourceInvoiceId(state.sourceInvoiceId ?? null)
          setStoredAttachment(state.attachment ?? null); setAttachedFile(null); setAttachmentRemoved(false)
          setStoredAttachmentDraftId(draftId!)
          setSelectedSellers(state.selectedSellers ?? [])
          setSelectedCustomer(state.selectedCustomer); setCustomerQuery(state.customerQuery)
          setIssueDate(state.issueDate); setDueDate(state.dueDate); setCurrency(state.currency)
          setPurchaseOrder(state.purchaseOrder ?? { prefix: '', consecutive: '', issueDate: '' })
          setNotes(state.notes); setHeadNote(state.headNote); setFootNote(state.footNote)
          setSupportNonResident(state.supportNonResident === true)
          setExchangeRate(state.exchangeRate ?? null)
          setServiceInvoice({ adminServiceInvoice: state.adminServiceInvoice, recipientEmail: state.recipientEmail })
          setDiscountIsPercent(state.discountIsPercent); setGeneralDiscount(state.generalDiscount)
          setLines(state.lines); setPaymentFormId(state.paymentFormId); setPayments(state.paymentEntries)
          setReteIcaId(state.reteIcaId); setReteIvaId(state.reteIvaId)
          setBillingNumber(state.billingNumber); setBillingUuid(state.billingUuid); setBillingDate(state.billingDate)
          setReasonCode(state.reasonCode); setReasonDescription(state.reasonDescription); setSeze(state.seze)
          draftIdRef.current = draftId!
          if (supportDocument) rememberActiveSupportDraft(draftId!)
          hydratedDraftRef.current = `${documentKind}:${draftId}`
          setDraftLoaded(true)
        } else if (source && duplicateId) {
          const today = todayLocalDate()
          const prefill = duplicateInvoicePrefill(source, mergedTaxes, today)
          const request = prefill.request
          const [sellers, attachmentBlob] = await Promise.all([
            request.sellerIds?.length ? fetchJarvisSellers() : Promise.resolve([]),
            source.sourceRequest?.attachment ? fetchInvoiceAttachment(source.id) : Promise.resolve(null),
          ])
          if (cancelled) return
          if (request.sellerIds?.some(id => !sellers.some(seller => seller.id === id)))
            throw new Error('Uno de los vendedores del documento ya no está disponible. No se pudo completar la copia.')
          setSelectedSellers(sellers.filter(seller => request.sellerIds?.includes(seller.id)))
          if (attachmentBlob && source.sourceRequest?.attachment) {
            setAttachedFile(new File([attachmentBlob], source.sourceRequest.attachment.name, { type: source.sourceRequest.attachment.mimeType }))
          }
          setSelectedCustomer({ id: `invoice:${source.id}`, document_type: request.customerDocumentType, document_number: request.customerIdentification, name: request.customerName || source.customerName, branch_code: request.customerBranchCode ?? 0 })
          setCustomerQuery(jarvisCustomerLabel({ document_number: request.customerIdentification, name: request.customerName || source.customerName, branch_code: request.customerBranchCode }))
          setIssueDate(today); setDueDate(request.payment?.due_date ?? today)
          setCurrency(request.currency || source.currency)
          setTaxes(prefill.taxes)
          setLines(prefill.lines)
          setReteIcaId(prefill.reteIcaId); setReteIvaId(prefill.reteIvaId)
          setDiscountIsPercent(false)
          setExchangeRate(request.exchangeRate ? { ...request.exchangeRate, rate: String(request.exchangeRate.rate), documentDate: request.issueDate } : null); setSupportNonResident(request.supportNonResident === true); setNotes(request.observations ?? ''); setHeadNote(request.headNote ?? ''); setFootNote(request.footNote ?? '')
          const payment = resolveInvoicePaymentPrefill(request.payment, savedPaymentMethods.items, catalogs.paymentForms ?? [])
          if (payment?.paymentFormId) setPaymentFormId(payment.paymentFormId)
          if (request.paymentBreakdown?.length && !supportDocument) {
            if (request.paymentBreakdown.some(entry => !savedPaymentMethods.items.some(method => method.id === entry.methodId)))
              throw new Error('Una forma de pago del documento ya no está disponible. No se pudo completar la copia.')
            const negotiations = new Set(request.paymentBreakdown.map(entry => entry.negotiation))
            if (negotiations.size > 1) setPaymentFormId('MIXED')
            setPayments(request.paymentBreakdown.map(entry => ({ id: crypto.randomUUID(), methodId: entry.methodId, amount: String(entry.amount), automatic: false })))
          } else if (payment?.methodId) {
            setPayments([{ ...createEmptyPayment(), methodId: payment.methodId }])
          } else if (request.payment) {
            throw new Error('El medio de pago del documento ya no está disponible. No se pudo completar la copia.')
          }
          setDuplicateLoaded(true)
          setSourceWarning('Copia lista para revisar. La fecha es la actual y se conserva el plazo de pago; tendrá un consecutivo nuevo al enviarla.')
        } else if (source) {
          const prefill = creditNotePrefill(source, mergedTaxes)
          setBillingNumber(prefill.billingNumber); setBillingUuid(prefill.billingUuid); setBillingDate(prefill.billingDate)
          setCurrency(prefill.request?.currency || source.currency)
          setTaxes(prefill.taxes); setReteIcaId(prefill.reteIcaId); setReteIvaId(prefill.reteIvaId); setDiscountIsPercent(false)
          if (prefill.request) {
            const request = prefill.request
            if (debitNote) setGeneralDiscount(String(request.discountAmount ?? 0))
            setSelectedCustomer({ id: `invoice:${source.id}`, document_type: request.customerDocumentType, document_number: request.customerIdentification, name: request.customerName || source.customerName, branch_code: request.customerBranchCode ?? 0 })
            setCustomerQuery(jarvisCustomerLabel({ document_number: request.customerIdentification, name: request.customerName || source.customerName, branch_code: request.customerBranchCode }))
            setLines(prefill.lines.length ? prefill.lines : [createEmptyLine()])
            setExchangeRate(request.exchangeRate ? { ...request.exchangeRate, rate: String(request.exchangeRate.rate), documentDate: request.issueDate } : null); setSupportNonResident(request.supportNonResident === true); setNotes(request.observations ?? ''); setHeadNote(request.headNote ?? ''); setFootNote(request.footNote ?? '')
            const paymentPrefill = resolveInvoicePaymentPrefill(request.payment, savedPaymentMethods.items, catalogs.paymentForms ?? [])
            if (paymentPrefill?.paymentFormId) setPaymentFormId(paymentPrefill.paymentFormId)
            if (paymentPrefill?.methodId) setPayments([{ ...createEmptyPayment(), methodId: paymentPrefill.methodId }])
            if (paymentPrefill?.dueDate) setDueDate(paymentPrefill.dueDate)
          } else {
            setCustomerQuery(`${source.customerIdentification} — ${source.customerName}`)
            setLines([createEmptyLine()])
            setSourceWarning(`Este ${affectedDocumentLabel} antiguo no tiene el detalle guardado. Se copió su número, ${affectedCodeLabel} y fecha; selecciona el ${partyLabel.toLowerCase()} y completa los productos antes de enviar la nota.`)
          }
        }
      } catch (error) {
        if (!cancelled) setErrorMessage(getApiErrorMessage(error, 'No se pudieron cargar los catálogos del documento.'))
      } finally {
        if (!cancelled) setSourceLoading(false)
      }
    }
    void loadCatalogs()
    return () => { cancelled = true }
  }, [supportDocument, isNote, debitNote, sourceInvoiceId, creditNote, adjustmentNote, isSiigoCompany, affectedDocumentLabel, affectedCodeLabel, partyLabel, draftId, documentKind, duplicateId])

  const selectReferenceInvoice = async (invoice: JarvisSalesInvoice) => {
    if (sourceLoading || isSubmitting) return
    setSourceLoading(true)
    setErrorMessage(null)
    try {
      const source = await fetchJarvisInvoiceDetail(invoice.id)
      const reason = await invoiceNoteBlockReasonByCufe(source.cufe?.trim() ?? '')
      if (reason) { setErrorMessage(reason); return }
      const prefill = creditNotePrefill(source, taxes)
      setBillingNumber(prefill.billingNumber); setBillingUuid(prefill.billingUuid); setBillingDate(prefill.billingDate)
      setCurrency(prefill.request?.currency || source.currency)
      setTaxes(prefill.taxes); setReteIcaId(prefill.reteIcaId); setReteIvaId(prefill.reteIvaId); setDiscountIsPercent(false)
      setLines(prefill.lines.length ? prefill.lines : [createEmptyLine()])
      setDraftSourceInvoiceId(source.id)
      setSourceWarning('')
      if (prefill.request) {
        const request = prefill.request
        if (debitNote) setGeneralDiscount(String(request.discountAmount ?? 0))
        setSelectedCustomer({ id: `invoice:${source.id}`, document_type: request.customerDocumentType, document_number: request.customerIdentification, name: request.customerName || source.customerName, branch_code: request.customerBranchCode ?? 0 })
        setCustomerQuery(jarvisCustomerLabel({ document_number: request.customerIdentification, name: request.customerName || source.customerName, branch_code: request.customerBranchCode }))
        setExchangeRate(request.exchangeRate ? { ...request.exchangeRate, rate: String(request.exchangeRate.rate), documentDate: request.issueDate } : null); setSupportNonResident(request.supportNonResident === true); setNotes(request.observations ?? ''); setHeadNote(request.headNote ?? ''); setFootNote(request.footNote ?? '')
      } else {
        setSelectedCustomer(null)
        setCustomerQuery(`${source.customerIdentification} — ${source.customerName}`)
        setNotes(''); setHeadNote(''); setFootNote('')
        setSourceWarning('Esta factura antigua no tiene el detalle guardado. Se copiaron su número, CUFE y fecha; selecciona el cliente y completa los productos antes de enviar la nota.')
      }
      setFieldErrors(current => { const next = { ...current }; delete next.reference; delete next.customer; return next })
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'No se pudo cargar la factura o verificar su aceptación RADIAN en NextPyme.'))
    } finally { setSourceLoading(false) }
  }

  const resetForm = useCallback(() => {
    setServiceInvoice({})
    setDraftSourceInvoiceId(null)
    setGeneralDiscount('0')
    setSourceWarning('')
    setBillingNumber(''); setBillingUuid(''); setBillingDate(''); setReasonCode(''); setReasonDescription(''); setSeze('')
    setPurchaseOrder({ prefix: '', consecutive: '', issueDate: '' })
    setIssueDate(todayLocalDate())
    setDueDate(todayLocalDate())
    setNotes('')
    setHeadNote('')
    setFootNote('')
    setCustomerQuery('')
    setSelectedCustomer(null)
    setSelectedSellers([])
    setIsCustomerMenuOpen(false)
    setLines([createEmptyLine()])
    setPayments([{ ...createEmptyPayment(), methodId: paymentMethods[0]?.id ?? '' }])
    setReteIcaId('')
    setReteIvaId('')
    setDiscountIsPercent(false)
    setAttachedFile(null)
    setStoredAttachment(null)
    setStoredAttachmentDraftId('')
    setAttachmentRemoved(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
    setFieldErrors({})
    setErrorMessage(null)
    setWarningMessage(null)
  }, [paymentMethods])

  const updateLine = useCallback((lineId: string, patch: Partial<LineItem>) => {
    setLines((current) => current.map((line) => (line.id === lineId ? { ...line, ...patch } : line)))
  }, [])

  const removeLine = useCallback((lineId: string) => {
    setLines((current) => { if (current.length <= 1) return current; return current.filter((line) => line.id !== lineId) })
  }, [])

  const selectCustomer = useCallback((tercero: InvoiceCustomer) => {
    setSelectedCustomer(tercero)
    setSupportNonResident(tercero.is_non_resident === true)
    setCustomerQuery(jarvisCustomerLabel(tercero))
    setIsCustomerMenuOpen(false)
    setFieldErrors((current) => { const next = { ...current }; delete next.customer; return next })
  }, [])

  const handleSelectProduct = useCallback(
    (lineId: string, product: ProductResponse) => {
      const productIvaTax = findProductIvaTax(product)
      const ivaRate = productIvaTax?.rate ?? null
      const productRetefuenteTax = findProductRetefuenteTax(product)

      const priceOptions = getSalesInvoicePrices(product)
      const firstPrice = priceOptions[0]

      let taxChargeId: string | undefined
      let taxPercent: string | undefined
      if (productIvaTax) {
        const matchedIva =
          chargeTaxes.find((tax) => tax.savedId === productIvaTax.id) ??
          chargeTaxes.find(
            (tax) =>
              isIvaTax(tax) && (ivaRate == null || tax.percentage === ivaRate),
          ) ?? chargeTaxes.find((tax) => isIvaTax(tax))
        if (matchedIva) {
          taxChargeId = String(matchedIva.id)
          taxPercent = String(
            ivaRate ?? matchedIva.percentage ?? DEFAULT_IVA_PERCENT,
          )
        }
      } else {
        taxChargeId = ''
        taxPercent = '0'
      }

      let taxRetentionId: string | undefined
      if (productRetefuenteTax) {
        const matchedRete =
          retentionTaxes.find((tax) => tax.savedId === productRetefuenteTax.id) ??
          retentionTaxes.find((tax) => {
            const label = `${tax.name ?? ''} ${tax.type ?? ''}`.toUpperCase()
            return (
              (label.includes('RETE') || label.includes('RENTA')) &&
              (productRetefuenteTax.rate == null ||
                tax.percentage === productRetefuenteTax.rate)
            )
          }) ??
          retentionTaxes.find((tax) => {
            const label = `${tax.name ?? ''} ${tax.type ?? ''}`.toUpperCase()
            return label.includes('RETE') || label.includes('RENTA')
          })
        if (matchedRete) {
          taxRetentionId = String(matchedRete.id)
        }
      }

      setLines((current) =>
        current.map((line) => {
          if (line.id !== lineId) return line
          return {
            ...line,
            productSearch: product.sku
              ? `${product.sku} — ${product.name}`
              : product.name,
            code: product.sku || '',
            description: product.description?.trim() || product.name,
            priceOptions,
            selectedPriceId: firstPrice?.id ?? '',
            unitValue: firstPrice?.unitValue ?? '0',
            ...(taxChargeId !== undefined
              ? {
                  taxChargeId,
                  taxPercent: taxPercent ?? line.taxPercent,
                }
              : {}),
            ...(taxRetentionId !== undefined ? { taxRetentionId } : {}),
          }
        }),
      )

      setFieldErrors((current) => {
        const next = { ...current }
        const lineIndex = lines.findIndex((l) => l.id === lineId)
        if (lineIndex >= 0) {
          delete next[`line-${lineIndex}-description`]
        }
        return next
      })
    },
    [chargeTaxes, lines, retentionTaxes],
  )

  const removePayment = (id: string) => {
    const remaining = payments.filter(payment => payment.id !== id)
    if (!remaining.length) return
    setPayments(remaining.map((payment, index) => index === remaining.length - 1 ? { ...payment, automatic: true } : payment))
  }
  const updatePayment = (id: string, patch: Partial<PaymentEntry>) => {
    setPayments(payments.map(payment => payment.id === id ? { ...payment, ...patch, ...(patch.amount !== undefined ? { automatic: false } : {}) } : payment))
  }

  const handleFileSelect = useCallback((file: File | null) => {
    if (!file || isSubmitting) return
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']
    if (!allowedTypes.includes(file.type)) { setErrorMessage('Solo se aceptan archivos PDF, JPG y PNG.'); return }
    if (file.size > 10 * 1024 * 1024) { setErrorMessage('El archivo no puede superar los 10 MB.'); return }
    setAttachedFile(file)
    setAttachmentRemoved(false)
    setErrorMessage(null)
  }, [isSubmitting])

  const handleDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    handleFileSelect(e.dataTransfer.files[0] ?? null)
  }, [handleFileSelect])

  const validate = useCallback((): boolean => {
    const documentDate = automaticIssueDate ? getColombiaToday() : issueDate
    const nextErrors: Record<string, string> = {}
    if (!selectedCustomer) nextErrors.customer = `Debe seleccionar un ${partyLabel.toLowerCase()}.`
    else if (customerCheckDigitError) nextErrors.customer = customerCheckDigitError
    if (!documentDate.trim()) nextErrors.issueDate = 'La fecha es obligatoria.'
    if (needsExchangeRate) {
      try { documentExchangeRateForRequest(exchangeRate, currency, documentDate) }
      catch (error) { nextErrors.exchangeRate = (error as Error).message }
    }
    if (!isNote && !supportDocument && !isValidPurchaseOrder(purchaseOrder))
      nextErrors.purchaseOrder = 'Completa el prefijo, consecutivo y una fecha válida de la orden de compra.'
    if (!isNote) {
      if (payments.some(payment => !paymentMethods.some(method => method.id === payment.methodId))) nextErrors.payment = 'Selecciona una forma de pago para cada importe. Puedes crearlas en el catálogo de formas de pago.'
      if (payments.some(payment => parseAmount(payment.amount) < 0) || Math.round(payments.reduce((sum, payment) => sum + parseAmount(payment.amount), 0) * 100) !== Math.round(documentTotal * 100)) nextErrors.payment = 'Los importes de las formas de pago deben sumar el total del documento.'
    }
    const hasValidLine = lines.some((line) => line.description.trim() && parseAmount(line.quantity) > 0 && parseAmount(line.unitValue) > 0)
    if (!hasValidLine) nextErrors.lines = 'Agrega al menos un ítem con descripción, cantidad y valor.'
    lines.forEach((line, index) => {
      if (!line.description.trim()) nextErrors[`line-${index}-description`] = 'No puede estar vacío'
      if (parseAmount(line.quantity) <= 0) nextErrors[`line-${index}-quantity`] = 'Cantidad inválida'
    })
    if (!isNote && isCreditPayment && !dueDate.trim()) nextErrors.dueDate = 'La fecha de vencimiento es obligatoria a crédito.'
    if (!isNote && isCreditPayment && dueDate < documentDate) nextErrors.dueDate = 'El vencimiento no puede ser anterior a la fecha del documento.'
    if (isMixedPayment) {
      const positive = payments.filter(payment => parseAmount(payment.amount) > 0)
      const hasCredit = positive.some(payment => paymentMethods.some(method => method.id === payment.methodId && isCreditPaymentMethod(method)))
      const hasCash = positive.some(payment => paymentMethods.some(method => method.id === payment.methodId && !isCreditPaymentMethod(method)))
      if (!hasCash || !hasCredit) nextErrors.payment = 'Distribuye el total entre al menos un medio de contado y uno de crédito.'
    }
    if (debitNote && (parseAmount(generalDiscount) < 0 || parseAmount(generalDiscount) > documentSubtotal + documentTax - reteIcaTax - reteIvaTax - itemRetentionsTotal)) nextErrors.generalDiscount = 'El descuento general no puede superar el valor de la nota.'
    if (isNote) {
      if (!billingNumber.trim() || !/^[a-f0-9]{96}$/i.test(billingUuid.trim()) || !billingDate || billingDate > documentDate) nextErrors.reference = `Indica el número, ${affectedCodeLabel} y fecha del ${affectedDocumentLabel} afectado.`
      if (!rejectionTypes.some(reason => reason.code === reasonCode) || !reasonDescription.trim()) nextErrors.reason = 'Selecciona un motivo del catálogo y completa su descripción.'
    }
    setFieldErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }, [needsExchangeRate, exchangeRate, currency, customerCheckDigitError, automaticIssueDate, dueDate, isCreditPayment, isMixedPayment, issueDate, lines, selectedCustomer, partyLabel, paymentMethods, payments, isNote, supportDocument, purchaseOrder, billingNumber, billingUuid, billingDate, reasonCode, reasonDescription, rejectionTypes, debitNote, generalDiscount, documentSubtotal, documentTax, reteIcaTax, reteIvaTax, itemRetentionsTotal, documentTotal, affectedCodeLabel, affectedDocumentLabel])

  const buildRequest = useCallback((attachmentDraftId?: string) => {
    const documentDate = automaticIssueDate ? getColombiaToday() : issueDate.trim()
    if (!selectedCustomer) throw new Error(`Debe seleccionar un ${partyLabel.toLowerCase()}.`)
    const taxesById = new Map(taxes.map((tax) => [tax.id, tax]))
    const retentions: Array<{ id: number; type: string; percentage?: number }> = []
    for (const retentionId of [reteIvaId, reteIcaId]) {
      const tax = taxesById.get(retentionId)
      if (tax) {
        const id = requireSalesInvoiceTaxCatalogId(tax)
        if (!retentions.some((r) => r.id === id)) retentions.push({ id, type: tax.type, percentage: tax.percentage ?? undefined })
      }
    }
    const uniqueRetentions = Array.from(new Map(retentions.map((item) => [item.id, item])).values())
    const firstPayment = primaryPaymentForNegotiation(payments, paymentMethods, isMixedPayment)
    const methodId = isNote ? undefined : resolveJarvisPaymentMethodId(paymentMethods, firstPayment?.methodId ?? '')
    const formId = isMixedPayment ? Number(paymentForms.find(form => form.name.toLowerCase().includes('cr'))?.id ?? 2) : Number(paymentFormId)
    const paymentDueDate = isCreditPayment ? dueDate.trim() || documentDate : documentDate
    return {
      ...(attachmentDraftId ? { attachmentDraftId } : {}),
      ...(serviceInvoice.recipientEmail ? { recipientEmail: serviceInvoice.recipientEmail } : {}),
      ...(isNote ? {
        billingReference: { number: billingNumber.trim(), uuid: billingUuid.trim(), issueDate: billingDate },
        discrepancyResponseCode: Number(reasonCode), discrepancyResponseDescription: reasonDescription.trim(),
        seze: seze.trim(), sendmail: false, sendmailtome: true,
      } : {}),
      issueDate: documentDate,
      ...(!isNote && !supportDocument && purchaseOrder.prefix.trim() ? { purchaseOrder: {
        prefix: purchaseOrder.prefix.trim(), consecutive: purchaseOrder.consecutive.trim(), issueDate: purchaseOrder.issueDate.trim(),
      } } : {}),
      ...(!isNote && !supportDocument ? { sellerIds: selectedSellers.map(seller => seller.id) } : {}),
      ...(!isNote && !supportDocument ? { paymentBreakdown: buildPaymentBreakdown(payments, paymentMethods) } : {}),
      customerDocumentType: selectedCustomer.document_type,
      customerIdentification: selectedCustomer.document_number,
      customerBranchCode: selectedCustomer.branch_code ?? 0,
      customerName: selectedCustomer.name,
      ...(needsExchangeRate ? { exchangeRate: documentExchangeRateForRequest(exchangeRate, currency, documentDate) } : {}),
      ...((supportDocument || adjustmentNote) ? { supportNonResident: currentCustomer?.is_non_resident ?? supportNonResident } : {}),
      currency,
      ...(debitNote ? { discountAmount: parseAmount(generalDiscount) } : {}),
      ...(notes.trim() ? { observations: notes.trim() } : {}),
      ...(headNote.trim() ? { headNote: headNote.trim() } : {}),
      ...(footNote.trim() ? { footNote: footNote.trim() } : {}),

      items: lines.filter((line) => line.description.trim()).map((line) => ({
        description: line.description.trim(),
        ...(line.notes?.trim() ? { notes: line.notes.trim() } : {}),
        quantity: parseAmount(line.quantity),
        unitValue: parseAmount(line.unitValue),
        discount: lineDiscountAmount(line, discountIsPercent),
        taxAmount: lineTaxAmount(line, discountIsPercent),
        ...(taxesById.has(line.taxRetentionId) ? { retention: {
          id: requireSalesInvoiceTaxCatalogId(taxesById.get(line.taxRetentionId)!),
          type: taxesById.get(line.taxRetentionId)!.type,
          percentage: taxesById.get(line.taxRetentionId)!.percentage ?? 0,
        } } : {}),
        ...(line.taxChargeId && taxesById.has(line.taxChargeId)
          ? { taxId: requireSalesInvoiceTaxCatalogId(taxesById.get(line.taxChargeId)!) }
          : {}),
        ...((line.code?.trim() || line.productSearch.trim())
          ? { code: line.code?.trim() || line.productSearch.trim() }
          : {}),
      })),
      ...(uniqueRetentions.length > 0 ? { retentions: uniqueRetentions } : {}),
      ...(methodId != null && Number.isFinite(methodId) && methodId > 0 ? { payment: { id: methodId, payment_form_id: Number.isFinite(formId) ? formId : 1, due_date: paymentDueDate } } : {}),
    }
  }, [needsExchangeRate, exchangeRate, automaticIssueDate, currency, discountIsPercent, dueDate, footNote, headNote, isCreditPayment, isMixedPayment, paymentForms, issueDate, lines, notes, paymentFormId, payments, reteIcaId, reteIvaId, selectedCustomer, currentCustomer, taxes, partyLabel, paymentMethods, isNote, billingNumber, billingUuid, billingDate, reasonCode, reasonDescription, seze, debitNote, generalDiscount, selectedSellers, supportDocument, adjustmentNote, supportNonResident, purchaseOrder, serviceInvoice])

  const draftState = (): InvoiceDraftState => ({
    ...serviceInvoice,
    sourceInvoiceId: isNote ? sourceInvoiceId || draftSourceInvoiceId : null,
    documentTotal, selectedSellers, selectedCustomer, customerQuery, issueDate, dueDate, currency, notes, headNote, footNote,
    ...((supportDocument || adjustmentNote) ? { supportNonResident: currentCustomer?.is_non_resident ?? supportNonResident } : {}),
    ...((supportDocument || adjustmentNote) ? { exchangeRate } : {}),
    ...(!isNote && !supportDocument ? { purchaseOrder } : {}),
    discountIsPercent, generalDiscount, lines, paymentFormId, paymentEntries, reteIcaId, reteIvaId,
    billingNumber, billingUuid, billingDate, reasonCode, reasonDescription, seze,
  })

  const persistCurrentDraft = async () => {
    const id = draftIdRef.current
    setDraftNumbering(await saveInvoiceDraft(id, documentKind, draftState()))
    if (supportDocument) {
      rememberActiveSupportDraft(id)
      // Bind the saved form to its draft without reloading over unsaved edits.
      hydratedDraftRef.current = `${documentKind}:${id}`
      setDraftLoaded(true)
      setSearchParams(current => {
        const next = new URLSearchParams(current)
        next.set('borrador', id); next.delete('nuevo'); next.delete('duplicar')
        return next
      }, { replace: true })
    }
  }

  const persistAttachment = async (draftSaved = false) => {
    if (attachedFile) {
      if (!draftSaved) await persistCurrentDraft()
      const attachment = await uploadInvoiceAttachment(draftIdRef.current, documentKind, attachedFile)
      setStoredAttachment(attachment)
      setStoredAttachmentDraftId(draftIdRef.current)
      setAttachedFile(null)
      setAttachmentRemoved(false)
      return attachment
    }
    if (attachmentRemoved) {
      await deleteInvoiceAttachment(draftIdRef.current)
      setAttachmentRemoved(false)
      return null
    }
    return storedAttachment
  }

  const handleSubmit = async (mode: SubmitMode) => {
    if (sourceLoading || isSubmitting) return
    if (draftEditingError) { setErrorMessage(draftEditingError); return }
    if (duplicateId && !duplicateLoaded) { setErrorMessage('No se pudo completar la copia. Vuelve a duplicar el documento desde el listado.'); return }
    if (draftId && !draftLoaded) { setErrorMessage('Espera a que se cargue el borrador. Si hubo un error, vuelve a abrirlo desde el listado.'); return }
    setErrorMessage(null)
    setSuccessMessage(null)
    setWarningMessage(null)
    setSendCompletion(null)
    setSendPhase('preparing')
    if (mode === 'save') {
      setIsSubmitting(true)
      setSubmitMode('save')
      try {
        await persistCurrentDraft()
        await persistAttachment(true)
        navigate(`${listPath}/${encodeURIComponent(draftIdRef.current)}/visualizar?borrador=1`)
      } catch (error) {
        setErrorMessage(getApiErrorMessage(error, 'No se pudo guardar el borrador.'))
      } finally { setIsSubmitting(false); setSubmitMode(null) }
      return
    }
    if (!validate()) { setErrorMessage(customerCheckDigitError || 'Revisa los campos marcados antes de continuar.'); return }
    setIsSubmitting(true)
    setSubmitMode(mode)
    let issuanceAttempted = false
    try {
      if (isNote && !adjustmentNote) {
        const reason = await invoiceNoteBlockReasonByCufe(billingUuid.trim())
        if (reason) { setErrorMessage(reason); return }
      }
      await persistCurrentDraft()
      const attachment = await persistAttachment(true)
      const request = { ...buildRequest(attachment ? draftIdRef.current : undefined), draftId: draftIdRef.current, includeAttachmentInEmail: Boolean(attachment) }
      issuanceAttempted = true
      setSendPhase('dian')
      if (!isSiigoCompany) stopSendProgressRef.current = observeInvoiceSendProgress(draftIdRef.current, () => setSendPhase('email'))
      const response = await (debitNote ? createJarvisDebitNote : adjustmentNote ? createJarvisSupportCreditNote : isNote ? createJarvisCreditNote : supportDocument ? createJarvisSupportInvoice : createJarvisInvoice)(request)
      stopSendProgressRef.current?.()
      const consecutive = response.invoice?.consecutive || response.invoice?.number
      setSuccessMessage(`${documentTitle} ${isSiigoCompany && creditNote ? consecutive ?? '' : formatJarvisDocumentNumber(response.invoice?.prefix, consecutive)} ${supportDocument ? "enviado" : "enviada"} a DIAN.`)
      const creditPending = noteDocumentCreditNeedsReview(response.noteDocumentCredit)
      const usedNumber = Number(response.invoice?.number)
      setNextConsecutive(
        Number.isFinite(usedNumber) && usedNumber >= 1
          ? Math.max(usedNumber + 1, nextConsecutive ?? 1)
          : (nextConsecutive ?? 1) + 1,
      )
      if (response.invoice.historyId || !supportDocument) resetForm()
      if (response.emailWarning) setWarningMessage(response.emailWarning)
      if (!response.invoice.historyId) setWarningMessage('El documento fue creado, pero su historial quedó pendiente. Se conserva el borrador con su consecutivo; no lo vuelvas a enviar.')
      if (creditPending) setWarningMessage('La nota fue creada correctamente. El ajuste del cupo está pendiente de revisión. No vuelvas a crearla.')
      if (duplicateId) setSearchParams(current => { const next = new URLSearchParams(current); next.delete('duplicar'); return next }, { replace: true })
      if (response.invoice.historyId) {
        if (supportDocument) { clearActiveSupportDraft(draftIdRef.current); setResumedSupportDraftId(null) }
        try { await deleteInvoiceDraft(draftIdRef.current) }
        catch { setWarningMessage('El documento fue creado, pero no se pudo retirar el borrador del listado. No lo vuelvas a crear.') }
        setSearchParams(current => { const next = new URLSearchParams(current); next.delete('borrador'); return next }, { replace: true })
      }
      if (response.invoice.historyId || !supportDocument) {
        draftIdRef.current = crypto.randomUUID()
        setDraftNumbering(undefined)
      } else {
        setDraftEditingError('El documento fue creado, pero su historial quedó pendiente. Revisa su estado antes de volver a enviarlo.')
      }
      setSendPhase('complete')
      if (response.invoice.historyId && !creditPending) {
        const sendWarning = response.emailWarning || (response.emailSent === false
          ? 'El documento fue enviado a DIAN, pero el correo quedó pendiente. Puedes revisar su estado en el historial de correos.'
          : response.emailSent !== true ? 'El documento fue enviado a DIAN. El envío del correo está sin confirmar; puedes revisar su estado en el historial de correos.' : undefined)
        navigate(`${listPath}/${encodeURIComponent(response.invoice.historyId)}/visualizar`, { state: { sendWarning } })
      } else {
        setSendCompletion({
          email: response.emailWarning || response.emailSent === false ? 'pending' : response.emailSent === true ? 'sent' : 'unknown',
        })
      }
    } catch (error) {
      stopSendProgressRef.current?.()
      if (issuanceAttempted) {
        const result = await inspectInvoiceSubmissionFailure(draftIdRef.current, error)
        if (result.numbering) setDraftNumbering(result.numbering)
        if (result.warning) {
          setDraftEditingError(result.warning)
          setWarningMessage(result.warning)
          return
        }
      }
      setErrorMessage(getApiErrorMessage(error, `No se pudo enviar ${documentTitle.toLowerCase()}.`))
    } finally { stopSendProgressRef.current?.(); stopSendProgressRef.current = undefined; setIsSubmitting(false); setSubmitMode(null) }
  }

  useEffect(() => {
    if (!draftId || location.state?.sendDraftToDian !== draftId || !draftLoaded || sourceLoading || isLoadingCustomers) return
    if (consumedSendIntentRef.current === location.key) return
    consumedSendIntentRef.current = location.key
    // Consume the explicit PDF action before sending so reloads and retries cannot submit twice.
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
    if (!draftEditingError) sendButtonRef.current?.click()
  }, [draftId, location.state, location.key, location.pathname, location.search, draftLoaded, sourceLoading, isLoadingCustomers, draftEditingError, navigate])

  const onFormSubmit = (event: FormEvent) => { event.preventDefault() }

  return (
    <section className={`ds-individual ds-individual--sales integration-page${!supportDocument && !isNote ? ' ds-individual--without-subtitles' : ''}`}>
      <p className="ds-individual__breadcrumb">
        <Link to={listPath}>{documentTitle}</Link>
        <span aria-hidden="true"> › </span>
        <span>{newTitle}</span>
      </p>

      <div className="ds-individual__header">
        <h1 className="ds-individual__title">{newTitle}</h1>
        <Link to="/configuracion/integracion-jarvis" className="ds-individual__config-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" width="16" height="16">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Configuración
        </Link>
      </div>

      {(errorMessage || warningMessage || successMessage) && <DocumentNotice
        variant={errorMessage ? 'error' : warningMessage ? 'warning' : 'success'}
        title={errorMessage ? 'Hay un detalle por revisar' : warningMessage ? (successMessage ? 'Documento creado: hay un detalle pendiente' : 'Revisa el estado del envío') : debitNote ? 'Nota débito enviada correctamente' : adjustmentNote ? 'Nota de ajuste enviada correctamente' : isNote ? 'Nota crédito enviada correctamente' : supportDocument ? 'Documento enviado correctamente' : 'Factura enviada correctamente'}
        message={errorMessage || warningMessage || successMessage!}
        onDismiss={() => { setErrorMessage(null); setWarningMessage(null); setSuccessMessage(null) }}
      />}

      {sourceLoading && <p role="status">Cargando datos del {affectedDocumentLabel}…</p>}
      {draftEditingError && <Banner variant="warning" message={draftEditingError} />}
      {sourceWarning && <p role="status" className="credit-note-source-warning">{sourceWarning}</p>}
      <form className="ds-individual__form" onSubmit={onFormSubmit}>
        <fieldset disabled={sourceLoading || Boolean(draftEditingError) || Boolean(draftId && !draftLoaded)} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        {serviceInvoice.adminServiceInvoice && <section className="ds-individual__section"><h2>Facturación del servicio pagado</h2><label className="ds-individual__field"><span>Correo de envío</span><input type="email" required maxLength={254} value={serviceInvoice.recipientEmail ?? ''} onChange={event => setServiceInvoice(current => ({ ...current, recipientEmail: event.target.value }))} /></label><p>Este correo se usa para la factura y no modifica el tercero.</p></section>}
        {isNote && <section className="ds-individual__section">
          <h2>{adjustmentNote ? 'Documento soporte afectado' : 'Factura afectada'} y motivo de la {documentTitle.toLowerCase()}</h2>
          <div className="ds-individual__info-grid">
            <div className="ds-individual__col">
              <label className={`ds-individual__field${fieldErrors.reference ? ' is-invalid' : ''}`}><span>Número de {affectedDocumentLabel} *</span>{adjustmentNote
                ? <input value={billingNumber} readOnly={isBillingReferenceLocked} onChange={e => setBillingNumber(e.target.value)} placeholder={`Prefijo y número del ${affectedDocumentLabel}`} />
                : <InvoiceReferenceSearch value={billingNumber} readOnly={isBillingReferenceLocked} invalid={Boolean(fieldErrors.reference)} formatNumbers={!(isSiigoCompany && creditNote)} onChange={setBillingNumber} onSelect={invoice => void selectReferenceInvoice(invoice)} />}</label>
              {!adjustmentNote && !sourceInvoiceId && draftSourceInvoiceId && <Button variant="ghost" size="sm" onClick={() => {
                setDraftSourceInvoiceId(null); setBillingNumber(''); setBillingUuid(''); setBillingDate('')
                setSelectedCustomer(null); setCustomerQuery(''); setLines([createEmptyLine()])
                setReteIcaId(''); setReteIvaId(''); setGeneralDiscount('0'); setSourceWarning('')
                setNotes(''); setHeadNote(''); setFootNote('')
              }}>Cambiar factura</Button>}
              <label className={`ds-individual__field${fieldErrors.reference ? ' is-invalid' : ''}`}><span>{affectedCodeLabel} del {affectedDocumentLabel} *</span><input value={billingUuid} readOnly={isBillingReferenceLocked} onChange={e => setBillingUuid(e.target.value)} maxLength={96} placeholder={`${affectedCodeLabel} del ${affectedDocumentLabel} afectado`} /></label>
              <label className={`ds-individual__field${fieldErrors.reference ? ' is-invalid' : ''}`}><span>Fecha del {affectedDocumentLabel} *</span><DatePicker value={billingDate} disabled={isBillingReferenceLocked} onChange={setBillingDate} invalid={Boolean(fieldErrors.reference)} /></label>
              {fieldErrors.reference && <p className="ds-individual__error" role="alert">{fieldErrors.reference}</p>}
            </div>
            <div className="ds-individual__col">
              <label className={`ds-individual__field${fieldErrors.reason ? ' is-invalid' : ''}`}><span>Motivo *</span><select value={reasonCode} disabled={rejectionsLoading || !rejectionTypes.length} onChange={e => {
                setReasonCode(e.target.value)
                setReasonDescription(rejectionTypes.find(reason => reason.code === e.target.value)?.name ?? '')
              }}><option value="">{rejectionsLoading ? 'Cargando motivos…' : 'Selecciona un motivo'}</option>{rejectionTypes.map(reason => <option key={reason.id} value={reason.code!}>{reason.name}</option>)}</select></label>
              {rejectionsError && <div role="alert"><p>{rejectionsError}</p><button type="button" disabled={rejectionsLoading} onClick={() => { setRejectionsLoading(true); setRejectionsError(''); setRejectionsAttempt(value => value + 1) }}>Reintentar motivos</button></div>}
              <label className={`ds-individual__field${fieldErrors.reason ? ' is-invalid' : ''}`}><span>Descripción del motivo *</span><textarea value={reasonDescription} onChange={e => setReasonDescription(e.target.value)} rows={3} /></label>
              {fieldErrors.reason && <p className="ds-individual__error" role="alert">{fieldErrors.reason}</p>}
              <label className="ds-individual__field"><span>Referencia adicional (opcional)</span><input value={seze} onChange={e => setSeze(e.target.value)} /></label>
            </div>
          </div>
        </section>}

        {/* Información general */}
        <section className="ds-individual__section">
          <h2>Información general</h2>
          <div className="ds-individual__info-grid">
            <div className="ds-individual__col">
              <label className={`ds-individual__field ds-individual__field--date${fieldErrors.issueDate ? ' is-invalid' : ''}`}>
                <span>Fecha de elaboración <span className="ds-individual__required">*</span></span>
                <DatePicker value={issueDate} disabled={automaticIssueDate} onChange={(val) => { setIssueDate(val); if (!isCreditPayment) setDueDate(val) }} invalid={Boolean(fieldErrors.issueDate)} />
                {fieldErrors.issueDate && <em className="ds-individual__error">{fieldErrors.issueDate}</em>}
              </label>

              <div className={`ds-individual__field ds-individual__field--customer${fieldErrors.customer ? ' is-invalid' : ''}`}>
                <span>{partyLabel} <span className="ds-individual__required">*</span></span>
                <div className={`ds-individual__search${fieldErrors.customer ? ' is-invalid' : ''}`} onBlur={(event) => {
                  if (event.currentTarget.contains(event.relatedTarget)) return
                  if (customerBlurTimeoutRef.current) window.clearTimeout(customerBlurTimeoutRef.current)
                  customerBlurTimeoutRef.current = window.setTimeout(() => setIsCustomerMenuOpen(false), 150)
                }}>
                  <input
                    type="search" placeholder={`Buscar ${partyLabel.toLowerCase()}...`} value={customerQuery} autoComplete="off"
                    onFocus={() => {
                      if (customerBlurTimeoutRef.current) window.clearTimeout(customerBlurTimeoutRef.current)
                      setIsCustomerMenuOpen(true)
                    }}
                    onChange={(e) => { setCustomerQuery(e.target.value); setSelectedCustomer(null); setIsCustomerMenuOpen(true) }}
                  />
                  <span className="ds-individual__search-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
                    </svg>
                  </span>
                  {isCustomerMenuOpen && (
                    <div className="ds-individual__supplier-list ds-individual__supplier-list--pinned-action">
                      <ul className="ds-individual__supplier-results" role="listbox">
                        {isLoadingCustomers ? (
                          <li className="ds-individual__supplier-empty">Cargando terceros...</li>
                        ) : filteredCustomers.length === 0 ? (
                          <li className="ds-individual__supplier-empty">
                            {allCustomers.length === 0 ? 'No hay terceros creados aún.' : 'No hay coincidencias con esa búsqueda.'}
                          </li>
                        ) : filteredCustomers.slice(0, 50).map((item) => (
                          <li key={item.id}>
                            <button
                              type="button"
                              className={`ds-individual__supplier-option${selectedCustomer?.id === item.id ? ' is-selected' : ''}`}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => selectCustomer(item)}
                            >
                              <strong>{item.name}</strong>
                              <span>{item.document_type} {item.document_number}{item.check_digit ? `-${item.check_digit}` : ''} · Sucursal {item.branch_code ?? 0}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                      <div className="ds-individual__create-option-row">
                        <button type="button" className="ds-individual__supplier-option ds-individual__create-option"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => { setIsCustomerMenuOpen(false); setIsCreateCustomerOpen(true) }}>
                          <span aria-hidden="true">＋</span> Crear tercero
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                {(customerCheckDigitError || fieldErrors.customer) && <em role="alert" className="ds-individual__error">{customerCheckDigitError || fieldErrors.customer}</em>}
              </div>

              {!isNote && !supportDocument && <InvoiceSellerSelect value={selectedSellers} onChange={setSelectedSellers} disabled={isSubmitting} />}
              <label className="ds-individual__field ds-individual__field--checkbox">
                <span>Descuento en porcentaje</span>
                <input type="checkbox" checked={discountIsPercent} onChange={(e) => setDiscountIsPercent(e.target.checked)} />
              </label>
            </div>

            <div className="ds-individual__col">
              <div className="ds-individual__field ds-individual__field--number">
                <span>Número</span>
                <p className="ds-individual__readonly">
                  {draftId && !draftNumbering
                    ? (draftLoaded ? 'Sin consecutivo reservado (se asignará al guardar)' : 'Consultando consecutivo del borrador...')
                    : (draftNumbering?.number ?? nextConsecutive) != null
                    ? `${isSiigoCompany && creditNote ? `${draftNumbering?.prefix ?? resolutionPrefix}${String(draftNumbering?.number ?? nextConsecutive).padStart(3, '0')}` : formatJarvisDocumentNumber(draftNumbering?.prefix ?? resolutionPrefix, draftNumbering?.number ?? nextConsecutive)} (${draftNumbering ? 'Consecutivo reservado' : 'Numeración automática'})`
                    : 'Numeración automática'}
                </p>
              </div>

              <label className="ds-individual__field ds-individual__field--currency">
                <span>Moneda</span>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  {currencyOptions.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
                </select>
              </label>
              <DocumentExchangeRate currency={currency} date={issueDate} onQuote={needsExchangeRate ? handleExchangeRateQuote : undefined} />
              {needsExchangeRate && <>
                <label className={`ds-individual__field${fieldErrors.exchangeRate ? ' is-invalid' : ''}`}>
                  <span>Tasa aplicada (COP por 1 {currency}) *</span>
                  <input type="number" min="0" step="any" value={activeExchangeRate?.rate ?? ''} onChange={event => setExchangeRate({ currency, documentDate: issueDate, date: activeExchangeRate?.date ?? issueDate, rate: event.target.value })} disabled={isSubmitting} />
                </label>
                <div className="ds-individual__field">
                  <span>Fecha de la tasa de cambio *</span>
                  <DatePicker value={activeExchangeRate?.date ?? ''} onChange={date => setExchangeRate({ currency, documentDate: issueDate, rate: activeExchangeRate?.rate ?? '', date })} disabled={isSubmitting} invalid={Boolean(fieldErrors.exchangeRate)} />
                </div>
                <p className="ds-individual__hint">La referencia se propone al consultar. Verifica o ajusta la tasa aplicada a esta operación; los importes permanecen en {currency}.</p>
                {fieldErrors.exchangeRate && <p role="alert" className="ds-individual__error">{fieldErrors.exchangeRate}</p>}
              </>}
            </div>
          </div>
        </section>

        {!isNote && !supportDocument && <section className="ds-individual__section" aria-labelledby="purchase-order-label">
          <div className="ds-individual__info-grid ds-individual__purchase-order">
            <div className="ds-individual__col">
              <div className={`ds-individual__field${fieldErrors.purchaseOrder ? ' is-invalid' : ''}`}>
                <span id="purchase-order-label">Orden de compra (opcional)</span>
                <div className="ds-individual__purchase-order-number" role="group" aria-labelledby="purchase-order-label">
                  <label className="ds-individual__purchase-order-part">
                    <span>Prefijo</span>
                    <input value={purchaseOrder.prefix} placeholder="Prefijo, ej. OC" onChange={e => setPurchaseOrder(current => ({ ...current, prefix: e.target.value }))} />
                  </label>
                  <label className="ds-individual__purchase-order-part">
                    <span>Consecutivo</span>
                    <input value={purchaseOrder.consecutive} placeholder="Consecutivo, ej. 12345" onChange={e => setPurchaseOrder(current => ({ ...current, consecutive: e.target.value }))} />
                  </label>
                </div>
                <p className="ds-individual__purchase-order-hint">Ejemplo: OC- y 12345 forman OC-12345.</p>
                {fieldErrors.purchaseOrder && <p className="ds-individual__error" role="alert">{fieldErrors.purchaseOrder}</p>}
              </div>
            </div>
            <div className="ds-individual__col">
              <label className={`ds-individual__field ds-individual__field--date${fieldErrors.purchaseOrder ? ' is-invalid' : ''}`}>
                <span>Fecha de la orden</span>
                <DatePicker value={purchaseOrder.issueDate} onChange={value => setPurchaseOrder(current => ({ ...current, issueDate: value }))} invalid={Boolean(fieldErrors.purchaseOrder)} />
              </label>
            </div>
          </div>
        </section>}

        {/* Detalle productos/servicios */}
        <section className="ds-individual__section">
          <div className="ds-individual__section-head">
            <h2>Detalle de productos o servicios</h2>
            <button type="button" className="ds-individual__add-line" onClick={() => setLines((current) => [...current, createEmptyLine()])}>
              + Agregar fila
            </button>
          </div>
          {fieldErrors.lines && <em className="ds-individual__error">{fieldErrors.lines}</em>}
          <div className="ds-individual__table-wrap">
            <table className="ds-individual__table">
              <thead>
                <tr>
                  <th className="ds-individual__th-num">#</th>
                  <th className="ds-individual__th-product">Producto / Servicio</th>
                  <th className="ds-individual__th-desc">Descripción</th>
                  <th className="ds-individual__th-qty">Cant.</th>
                  <th className="ds-individual__th-unit-price">Valor unitario</th>
                  <th className="ds-individual__th-discount">Descuento{discountIsPercent ? ' (%)' : ''}</th>
                  <th className="ds-individual__th-tax">Impuesto cargo</th>
                  <th className="ds-individual__th-tax">Impuesto retención</th>
                  <th className="ds-individual__th-total">Valor total</th>
                  <th className="ds-individual__th-actions" aria-label="Eliminar" />
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr key={line.id}>
                    <td className="ds-individual__td-num">{index + 1}</td>
                    <td className="ds-individual__td-product">
                      <JarvisProductSearch
                        value={line.productSearch}
                        placeholder="Buscar..."
                        products={allProducts}
                        isLoading={isLoadingProducts}
                        onChange={(val) =>
                          updateLine(line.id, {
                            productSearch: val,
                            code: val,
                            priceOptions: [],
                            selectedPriceId: '',
                          })
                        }
                        onSelectProduct={(prod) =>
                          handleSelectProduct(line.id, prod)
                        }
                        onCreateProduct={() => setProductCreationLineId(line.id)}
                      />
                    </td>
                    <td className={`ds-individual__td-desc${fieldErrors[`line-${index}-description`] ? ' is-invalid' : ''}`}>
                      {isNote && <input value={line.notes ?? ''} aria-label={`Notas del ítem ${index + 1}`} placeholder="Notas del ítem (opcional)" onChange={e => updateLine(line.id, { notes: e.target.value })} />}
                      <input type="text" value={line.description} placeholder="Descripción" onChange={(e) => updateLine(line.id, { description: e.target.value })} />
                      {fieldErrors[`line-${index}-description`] && <em className="ds-individual__error">{fieldErrors[`line-${index}-description`]}</em>}
                    </td>
                    <td className={`ds-individual__td-qty${fieldErrors[`line-${index}-quantity`] ? ' is-invalid' : ''}`}>
                      <input type="text" inputMode="decimal" value={line.quantity} onChange={(e) => updateLine(line.id, { quantity: e.target.value })} />
                      {fieldErrors[`line-${index}-quantity`] && <em className="ds-individual__error">{fieldErrors[`line-${index}-quantity`]}</em>}
                    </td>
                    <td className="ds-individual__td-unit-price">
                      {line.priceOptions.length > 1 && (
                        <select
                          aria-label={`Precio del ítem ${index + 1}`}
                          value={line.selectedPriceId}
                          onChange={(event) => {
                            const selected = line.priceOptions.find((price) => price.id === event.target.value)
                            updateLine(line.id, {
                              selectedPriceId: event.target.value,
                              ...(selected ? { unitValue: selected.unitValue } : {}),
                            })
                          }}
                        >
                          {line.priceOptions.map((price) => (
                            <option key={price.id} value={price.id}>
                              {price.name}: {formatMoney(Number(price.unitValue))}
                            </option>
                          ))}
                          <option value="">Valor personalizado</option>
                        </select>
                      )}
                      {(line.priceOptions.length <= 1 || !line.selectedPriceId) && (
                        <MoneyInput
                          aria-label={`Valor unitario del ítem ${index + 1}`}
                          value={line.unitValue}
                          onValueChange={(value) => updateLine(line.id, { unitValue: value, selectedPriceId: '' })}
                        />
                      )}
                    </td>
                    <td className="ds-individual__td-discount">{discountIsPercent ? <input type="text" inputMode="decimal" value={line.discount} onChange={(e) => updateLine(line.id, { discount: e.target.value })} /> : <MoneyInput value={line.discount} onValueChange={(value) => updateLine(line.id, { discount: value })} />}</td>
                    <td className="ds-individual__td-tax">
                      <select value={line.taxChargeId} onChange={(e) => updateLine(line.id, { taxChargeId: e.target.value, taxPercent: String(chargeTaxes.find((tax) => tax.id === e.target.value)?.percentage ?? 0) })}>
                        <option value="">Seleccionar</option>
                        {chargeTaxes.map((tax) => <option key={tax.id} value={tax.id}>{formatSalesInvoiceTaxLabel(tax)}</option>)}
                      </select>
                    </td>
                    <td className="ds-individual__td-tax">
                      <select value={line.taxRetentionId} onChange={(e) => updateLine(line.id, { taxRetentionId: e.target.value })}>
                        <option value="">Seleccionar</option>
                        {retentionTaxes.filter(tax => tax.type.toLowerCase() !== 'reteica').map((tax) => <option key={tax.id} value={tax.id}>{formatSalesInvoiceTaxLabel(tax)}</option>)}
                      </select>
                    </td>
                    <td className="ds-individual__td-total ds-individual__total-cell">{formatMoney(lineTotal(line, discountIsPercent) - lineRetentionAmount(line))}</td>
                    <td className="ds-individual__td-actions">
                      <button type="button" className="ds-individual__delete" aria-label="Eliminar línea" disabled={lines.length <= 1} onClick={() => removeLine(line.id)}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Formas de pago + Totales */}
        <section className="ds-individual__section">
          <div className="ds-individual__payment-totals-grid" style={isNote ? { gridTemplateColumns: '1fr' } : undefined}>
            {!isNote && <div className="ds-individual__payment-col">
              <h2>Formas de pago</h2>
              <label className="ds-individual__field">
                <span>Forma de negociación</span>
                <select value={paymentFormId} onChange={(e) => {
                  setPaymentFormId(e.target.value)
                  const mixed = e.target.value === 'MIXED'
                  const isCredit = mixed || (paymentForms.length > 0 ? (paymentForms.find((f) => String(f.id) === e.target.value)?.name?.toLowerCase().includes('cr') ?? e.target.value === '2') : e.target.value === '2')
                  setPayments(alignPaymentMethods(payments, paymentMethodsForNegotiation(paymentMethods, isCredit, mixed)))
                  if (!isCredit) setDueDate(issueDate)
                }}>
                  {paymentForms.length > 0 ? paymentForms.map((form) => <option key={form.id} value={form.id}>{form.name}</option>) : (<><option value="1">Contado</option><option value="2">Crédito</option></>)}
                  {!isNote && !supportDocument && <option value="MIXED">Contado y crédito</option>}
                </select>
              </label>

              {fieldErrors.payment && <p role="alert">{fieldErrors.payment}</p>}
              {!availablePaymentMethods.length && <p>No hay medios de pago para {isCreditPayment ? 'crédito' : 'contado'}. Configúralos en el catálogo de formas de pago.</p>}
              {payments.map((payment, idx) => (
                <div key={payment.id} className={`ds-individual__field ds-individual__field--payment-method${fieldErrors.payment ? ' is-invalid' : ''}`}>
                  <span>{idx === 0 ? 'Selecciona forma de pago' : payment.automatic ? 'Saldo restante' : 'Otra forma de pago'}</span>
                  <div className="ds-individual__payment-controls">
                    <select value={payment.methodId} onChange={(e) => updatePayment(payment.id, { methodId: e.target.value })}>
                      <option value="">Selecciona forma de pago</option>
                      {availablePaymentMethods.map((method) => <option key={method.id} value={method.id}>{method.name}{isMixedPayment ? ` · ${isCreditPaymentMethod(method) ? 'Crédito' : 'Contado'}` : ''}</option>)}
                    </select>
                    <MoneyInput value={payment.amount} onValueChange={(value) => updatePayment(payment.id, { amount: value })} />
                    <button
                      type="button"
                      className="ds-individual__delete ds-individual__delete--payment"
                      aria-label="Eliminar forma de pago"
                      disabled={payments.length === 1}
                      onClick={() => removePayment(payment.id)}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </button>
                  </div>
                </div>
              ))}

              <p className="ds-individual__hint">Si reduces un importe, el saldo restante aparecerá en otra forma de pago.</p>
              {isMixedPayment && <p className="ds-individual__hint">Combina los medios de contado con el saldo a crédito. La fecha de vencimiento aplica al saldo a crédito.</p>}

              <label className={`ds-individual__field ds-individual__field--due${fieldErrors.dueDate ? ' is-invalid' : ''}`}>
                <span>Fecha de vencimiento</span>
                <DatePicker value={isCreditPayment ? dueDate : issueDate} onChange={setDueDate} disabled={!isCreditPayment} minDate={issueDate} invalid={Boolean(fieldErrors.dueDate)} />
                {!isCreditPayment && (
                  <p className="ds-individual__hint ds-individual__hint--info">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" strokeLinecap="round" /></svg>
                    La fecha de vencimiento solo aplica para documentos con forma de negociación a crédito.
                  </p>
                )}
                {fieldErrors.dueDate && <em className="ds-individual__error">{fieldErrors.dueDate}</em>}
              </label>

              {isCreditPayment && (
                <label className="ds-individual__field">
                  <span>Plazo (días)</span>
                  <div className="ds-individual__term">
                    <input type="number" inputMode="numeric" min={0} value={plazoDays || ''} onFocus={event => event.target.select()} onChange={(e) => { const days = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)); setDueDate(addDaysToLocalDate(issueDate, days)) }} placeholder="0" />
                    <span className="ds-individual__term-suffix">días</span>
                  </div>
                </label>
              )}
            </div>}
            <div className="ds-individual__totals-col">
              <div className="ds-individual__totals">
                <div className="ds-individual__totals-row"><span>Total bruto:</span><strong>{formatMoney(documentGross)}</strong></div>
                <div className="ds-individual__totals-row"><span>Descuentos:</span><strong>{formatMoney(documentDiscounts)}</strong></div>
                <div className="ds-individual__totals-row"><span>Subtotal:</span><strong>{formatMoney(documentSubtotal)}</strong></div>
                <div className="ds-individual__totals-row"><span>Impuestos:</span><strong>{formatMoney(documentTax)}</strong></div>
                {debitNote && <label className="ds-individual__totals-row"><span>Descuento general:</span><MoneyInput aria-label="Descuento general" value={generalDiscount} onValueChange={setGeneralDiscount} /></label>}
                {fieldErrors.generalDiscount && <p className="ds-individual__error" role="alert">{fieldErrors.generalDiscount}</p>}
                <div className="ds-individual__totals-row"><span>Retenciones por ítem:</span><strong>{formatMoney(itemRetentionsTotal)}</strong></div>
                <div className="ds-individual__totals-row ds-individual__totals-row--reteica">
                  <span>ReteIVA:</span>
                  <div className="ds-individual__reteica-group">
                    <select aria-label="ReteIVA" value={reteIvaId} onChange={(e) => setReteIvaId(e.target.value)} className="ds-individual__reteica-select">
                      <option value="">Seleccionar</option>
                      {retentionTaxes.filter(tax => tax.type.toUpperCase() === 'RETEIVA').map(tax => <option key={tax.id} value={tax.id}>{formatSalesInvoiceTaxLabel(tax)}</option>)}
                    </select>
                    <strong>{formatMoney(reteIvaTax)}</strong>
                  </div>
                </div>
                <div className="ds-individual__totals-row ds-individual__totals-row--reteica">
                  <span>ReteICA:</span>
                  <div className="ds-individual__reteica-group">
                    <select value={reteIcaId} onChange={(e) => setReteIcaId(e.target.value)} className="ds-individual__reteica-select">
                      <option value="">Seleccionar</option>
                      {retentionTaxes.filter((t) => `${t.name} ${t.type}`.toUpperCase().includes('ICA')).map((tax) => <option key={tax.id} value={tax.id}>{formatSalesInvoiceTaxLabel(tax)}</option>)}
                    </select>
                    <strong>{formatMoney(reteIcaTax)}</strong>
                  </div>
                </div>
                <div className="ds-individual__totals-row ds-individual__totals-row--net">
                  <span>Total neto:</span>
                  <strong>{formatMoney(documentTotal)}</strong>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Comentarios y anexos */}
        <section className="ds-individual__section">
          <h2>Comentarios y anexos</h2>
          <div className="ds-individual__comments-grid">
            <label className="ds-individual__field">
              <textarea rows={5} value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} placeholder='Aquí puedes ingresar comentarios adicionales o información adicional. Por ejemplo: "Favor consignar a la cuenta No. 000000 del banco XYZ".' />
              <span className="ds-individual__char-count">{notes.length}/500</span>
            </label>

            <div
              className={`ds-individual__dropzone${isDragging ? ' is-dragging' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => { if (!isSubmitting) fileInputRef.current?.click() }}
              role="button" tabIndex={0} aria-label="Adjuntar archivo"
              onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!isSubmitting) fileInputRef.current?.click() } }}
            >
              <input ref={fileInputRef} disabled={isSubmitting} type="file" accept=".pdf,.jpg,.jpeg,.png" className="ds-individual__file-input" onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)} />
              {attachedFile || storedAttachment ? (
                <div className="ds-individual__file-info">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" width="28" height="28">
                    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" strokeLinejoin="round" />
                    <path d="M14 3v5h5" strokeLinejoin="round" />
                    <path d="M9 13l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="ds-individual__file-name">{(attachedFile ?? storedAttachment)!.name}</span>
                  <span className="ds-individual__file-size">{formatFileSize((attachedFile ?? storedAttachment)!.size)}</span>
                  <InvoiceAttachmentAction key={`${storedAttachmentDraftId}:${attachedFile?.name ?? storedAttachment?.name}`} id={storedAttachmentDraftId} draft attachment={attachedFile ? { name: attachedFile.name, mimeType: attachedFile.type, size: attachedFile.size } : storedAttachment!} file={attachedFile ?? undefined} disabled={isSubmitting} />
                  <button type="button" disabled={isSubmitting} className="ds-individual__file-remove" aria-label="Quitar archivo" onClick={(e) => { e.stopPropagation(); setAttachmentRemoved(Boolean(storedAttachment)); setStoredAttachment(null); setAttachedFile(null); if (fileInputRef.current) fileInputRef.current.value = '' }}>✕</button>
                </div>
              ) : (
                <>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" width="28" height="28">
                    <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <p className="ds-individual__dropzone-text">Adjuntar archivo</p>
                  <p className="ds-individual__dropzone-hint">Arrastra un archivo o haz clic para seleccionar<br />PDF, JPG, PNG (máx. 10 MB)</p>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="ds-individual__actions">
          <button type="button" className="ds-individual__btn ds-individual__btn--ghost" disabled={isSubmitting} onClick={() => navigate(listPath)}>
            Cancelar
          </button>
          <button type="button" className="ds-individual__btn ds-individual__btn--outline" disabled={isSubmitting} onClick={() => void handleSubmit('save')}>
            {isSubmitting && submitMode === 'save' ? 'Guardando...' : 'Guardar'}
          </button>
          <button ref={sendButtonRef} type="button" className="ds-individual__btn ds-individual__btn--primary" disabled={isSubmitting} onClick={(event) => {
            if (event.currentTarget.form?.reportValidity()) void handleSubmit('send')
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
              <line x1="22" y1="2" x2="11" y2="13" strokeLinecap="round" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" strokeLinejoin="round" />
            </svg>
            Guardar y enviar
          </button>
        </footer>
        </fieldset>
      </form>

      <DocumentSendOverlay
        open={(isSubmitting && submitMode === 'send') || Boolean(sendCompletion)}
        documentTitle={documentTitle}
        phase={sendPhase}
        emailResult={sendCompletion?.email}
        continueLabel="Continuar"
        onContinue={() => setSendCompletion(null)}
      />

      <CreateProductModal
        isOpen={productCreationLineId !== null}
        onClose={() => setProductCreationLineId(null)}
        onCreated={(product) => {
          setAllProducts((current) => [product, ...current.filter((item) => item.id !== product.id)])
          if (productCreationLineId) handleSelectProduct(productCreationLineId, product)
          setProductCreationLineId(null)
        }}
      />
      <CreateJarvisTerceroModal
        isOpen={isCreateCustomerOpen}
        onClose={() => setIsCreateCustomerOpen(false)}
        initialDocumentNumber={/^[\d\s.-]+$/.test(customerQuery.trim()) ? customerQuery.trim() : ''}
        onCreated={(tercero) => { setAllCustomers((current) => [tercero, ...current]); selectCustomer(tercero); setIsCreateCustomerOpen(false) }}
      />
    </section>
  )
}

export default SalesInvoicePage
