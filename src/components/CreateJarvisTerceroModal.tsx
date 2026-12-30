import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Autocomplete from './Autocomplete'
import Button from './Button'
import ErrorMessage from './ErrorMessage'
import { terceroCheckDigitError } from '../utils/terceroCheckDigit'
import Modal from './Modal'
import { getApiErrorMessage } from '../services/apiClient'
import { getActiveCompanyId } from '../services/queryCache'
import { resumeElectronicDocument } from '../services/electronicDocumentService'
import {
  createJarvisTercero,
  updateJarvisTercero,
  fetchJarvisMunicipalities,
  fetchJarvisTypeLiabilities,
  fetchJarvisTypeRegimes,
  fetchJarvisDocumentIdentifications,
  fetchJarvisTerceros,
  lookupJarvisTerceroByNit,
} from '../services/jarvisService'
import { createSiigoSupplier } from '../services/siigoService'
import {
  JARVIS_DOCUMENT_TYPE,
  JARVIS_DOCUMENT_TYPE_OPTIONS,
  JARVIS_ENTITY_TYPE,
  JARVIS_ENTITY_TYPE_OPTIONS,
  JARVIS_TAX_RESPONSIBILITY,
  type CreateJarvisTerceroRequest,
  type JarvisDocumentType,
  type JarvisEntityType,
  type JarvisMunicipality,
  type JarvisTercero,
  type JarvisTypeLiability,
  type JarvisTypeRegime,
} from '../types/jarvis'
import type { SiigoSupplierPersonType } from '../types/siigo'
import { inferSiigoSupplierIdentity } from '../utils/inferSiigoSupplierIdentity'
import { entityTypeFromDocumentType, terceroToForm } from '../utils/jarvisTerceroForm'
import { documentIdentificationOptions, documentIdentificationValue, type JarvisDocumentIdentification } from '../utils/jarvisDocumentIdentifications'
import { addCopyEmail } from '../utils/copyEmails'
import { jarvisBranchError, jarvisTerceroKey } from '../utils/jarvisBranch'
import { formatMunicipalityLabel, isMunicipalityMatch, matchMunicipalityId } from '../utils/jarvisMunicipality'
import '../pages/TercerosPage.css'
import '../pages/InvoiceUpload.css'

const DEFAULT_TAX_RESPONSIBILITY_CODE = JARVIS_TAX_RESPONSIBILITY.NOT_APPLICABLE
const DEFAULT_TYPE_REGIME_ID = 2

const EMPTY_FORM: CreateJarvisTerceroRequest = {
  branch_code: 0,
  document_type: JARVIS_DOCUMENT_TYPE.NIT,
  document_number: '',
  name: '',
  check_digit: '',
  entity_type: JARVIS_ENTITY_TYPE.LEGAL_ENTITY,
  tax_responsibility: DEFAULT_TAX_RESPONSIBILITY_CODE,
  tax_regime: '49',
  type_regime_id: DEFAULT_TYPE_REGIME_ID,
  email: '',
  phone: '',
  address: '',
}

function resolveDefaultTaxResponsibilityCode(
  items: JarvisTypeLiability[],
): string {
  const byCode = items.find(
    (item) =>
      item.code.trim().toUpperCase() === DEFAULT_TAX_RESPONSIBILITY_CODE,
  )
  return byCode?.code ?? DEFAULT_TAX_RESPONSIBILITY_CODE
}

function formatTypeLiabilityLabel(item: JarvisTypeLiability): string {
  const name = item.name?.trim()
  if (name && name.toUpperCase() !== item.code.trim().toUpperCase()) {
    return `${item.code} — ${name}`
  }

  return item.code
}

function formatTypeRegimeLabel(item: JarvisTypeRegime): string {
  const name = item.name?.trim()
  const code = item.code?.trim()
  if (name && code && code !== String(item.id) && name.toUpperCase() !== code.toUpperCase()) {
    return `${code} — ${name}`
  }
  if (name) {
    return name
  }
  return code || String(item.id)
}

function isVatResponsibleRegime(
  regime?: JarvisTypeRegime,
  typeRegimeId?: number,
): boolean {
  if (regime?.code === '48' || regime?.code === '49') return regime.code === '48'
  const name = regime?.name?.trim() ?? ''
  if (name) {
    return !/no\s*responsable/i.test(name)
  }

  return typeRegimeId != null && typeRegimeId !== DEFAULT_TYPE_REGIME_ID
}

export type CreateTerceroModalProvider = 'JARVIS' | 'SIIGO'

export interface CreateJarvisTerceroModalProps {
  isOpen: boolean
  onClose: () => void
  initialDocumentType?: string | null
  initialDocumentNumber?: string | null
  /** Si se indica, reanuda la preparación del documento soporte tras crear el tercero. */
  resumeDocumentId?: string | null
  /** JARVIS guarda en jarvis_terceros; SIIGO crea el cliente en SIIGO. */
  provider?: CreateTerceroModalProvider
  onCreated?: (tercero: JarvisTercero) => void
  editingTercero?: JarvisTercero
  expectedCompanyId?: string | null
}

function resolveDocumentType(value?: string | null): JarvisDocumentType {
  return value ? documentIdentificationValue({ id: 0, code: value, name: '' }) : JARVIS_DOCUMENT_TYPE.NIT
}

function resolveSiigoPersonType(
  entityType: JarvisEntityType | undefined,
  documentNumber: string,
): SiigoSupplierPersonType {
  if (entityType === JARVIS_ENTITY_TYPE.NATURAL_PERSON) {
    return 'person'
  }

  if (entityType === JARVIS_ENTITY_TYPE.LEGAL_ENTITY) {
    return 'company'
  }

  return inferSiigoSupplierIdentity(documentNumber).personType
}

function CreateJarvisTerceroModal({
  isOpen,
  onClose,
  initialDocumentType,
  initialDocumentNumber,
  resumeDocumentId,
  provider = 'JARVIS',
  onCreated,
  editingTercero,
  expectedCompanyId,
}: CreateJarvisTerceroModalProps) {
  const [form, setForm] = useState<CreateJarvisTerceroRequest>(EMPTY_FORM)
  const [documentIdentifications, setDocumentIdentifications] = useState<JarvisDocumentIdentification[]>([])
  const [documentTypesLoading, setDocumentTypesLoading] = useState(true)
  const [documentTypesError, setDocumentTypesError] = useState('')
  const [documentTypesAttempt, setDocumentTypesAttempt] = useState(0)
  const documentOptions = provider === 'JARVIS' ? documentIdentificationOptions(documentIdentifications) : JARVIS_DOCUMENT_TYPE_OPTIONS.map(option => ({ ...option, id: undefined }))
  const selectedDocumentOption = form.type_document_identification_id != null && provider === 'JARVIS'
    ? documentOptions.find(option => option.id === form.type_document_identification_id)
    : documentOptions.find(option => option.value === form.document_type)
  useEffect(() => {
    if (!isOpen || provider !== 'JARVIS') return
    let active = true
    setDocumentTypesLoading(true); setDocumentTypesError(''); setDocumentIdentifications([])
    void fetchJarvisDocumentIdentifications().then(({ items }) => {
      if (!active) return
      if (!items?.length) throw new Error('No se recibieron tipos de documento de NextPyme.')
      setDocumentIdentifications(items)
      setForm(current => {
        const options = documentIdentificationOptions(items)
        const selected = current.type_document_identification_id != null
          ? options.find(option => option.id === current.type_document_identification_id)
          : options.find(option => option.value === current.document_type)
        return selected ? { ...current, document_type: selected.value, type_document_identification_id: selected.id } : current
      })
    }).catch(error => { if (active) setDocumentTypesError(getApiErrorMessage(error, 'No se pudieron cargar los tipos de documento de NextPyme.')) })
      .finally(() => { if (active) setDocumentTypesLoading(false) })
    return () => { active = false }
  }, [isOpen, provider, documentTypesAttempt])
  const [copyEmails, setCopyEmails] = useState<string[]>([])
  const [copyEmailDraft, setCopyEmailDraft] = useState('')
  const [copyEmailError, setCopyEmailError] = useState('')
  const copyEmailInputRef = useRef<HTMLInputElement>(null)
  const [typeLiabilities, setTypeLiabilities] = useState<JarvisTypeLiability[]>(
    [],
  )
  const [typeRegimes, setTypeRegimes] = useState<JarvisTypeRegime[]>([])
  const [existingTerceros, setExistingTerceros] = useState<JarvisTercero[]>([])
  const branchError = jarvisBranchError(form.branch_code ?? 0)
  const duplicateBranch = provider === 'JARVIS' && existingTerceros.some(item => item.id !== editingTercero?.id && jarvisTerceroKey(item.document_type, item.document_number, item.branch_code) === jarvisTerceroKey(form.document_type, form.document_number, form.branch_code))
  const [municipalities, setMunicipalities] = useState<JarvisMunicipality[]>([])
  const municipalitiesRef = useRef(municipalities)
  useEffect(() => { municipalitiesRef.current = municipalities }, [municipalities])
  const [lookupCity, setLookupCity] = useState<{
    cityCode: string | null
    cityName: string | null
  }>({ cityCode: null, cityName: null })
  const lookupCityRef = useRef(lookupCity)
  useEffect(() => { lookupCityRef.current = lookupCity }, [lookupCity])
  const [isSaving, setIsSaving] = useState(false)
  const [isLookingUpNit, setIsLookingUpNit] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [lookupMessage, setLookupMessage] = useState<string | null>(null)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const openedKeyRef = useRef<string | null>(null)

  const handleLookupDocument = useCallback(
    async (documentType: JarvisDocumentType, rawDocumentValue: string, documentIdentificationId?: number) => {
      const [rawDocumentNumber, rawCheckDigit] = rawDocumentValue.split('-')
      const documentNumber = rawDocumentNumber.replace(/\D/g, '')
      const typedCheckDigit = rawCheckDigit?.replace(/\D/g, '') ?? ''

      if (documentNumber.length < 5) {
        setLookupError(
          'El número de documento debe tener al menos 5 dígitos para poder buscarlo.',
        )
        setLookupMessage(null)
        return
      }

      if (isLookingUpNit) {
        return
      }

      setLookupMessage(null)
      setLookupError(null)
      setIsLookingUpNit(true)

      try {
        const response = await lookupJarvisTerceroByNit(
          documentNumber,
          documentType,
          documentIdentificationId,
        )
        setForm((current) => ({
          ...current,
          document_number: response.document_number?.trim() || current.document_number,
          check_digit: response.check_digit?.trim() || typedCheckDigit || current.check_digit,
          name: response.name?.trim() || current.name,
          email: response.email?.trim() || current.email,
          phone: response.phone?.trim() || current.phone,
          address: response.address?.trim() || current.address,
          municipality_id:
            matchMunicipalityId(
              municipalitiesRef.current,
              response.cityCode,
              response.cityName,
            ) ?? current.municipality_id,
        }))
        setLookupCity(current => ({
          cityCode: response.cityCode?.trim() || current.cityCode,
          cityName: response.cityName?.trim() || current.cityName,
        }))
        setLookupMessage(
          response.found
            ? 'Datos encontrados. Puedes revisarlos y modificarlos antes de guardar.'
            : 'No se encontró información para este documento. Completa los datos manualmente.',
        )
      } catch (error) {
        setLookupError(
          getApiErrorMessage(
            error,
            'No se pudo consultar el documento. Intenta nuevamente.',
          ),
        )
      } finally {
        setIsLookingUpNit(false)
      }
    },
    [isLookingUpNit, provider],
  )

  useEffect(() => {
    if (!isOpen) {
      openedKeyRef.current = null
      return
    }

    const openKey = `${editingTercero?.id ?? ''}|${initialDocumentType ?? ''}|${initialDocumentNumber ?? ''}|${resumeDocumentId ?? ''}`
    if (openedKeyRef.current === openKey) {
      return
    }

    openedKeyRef.current = openKey
    const documentType = resolveDocumentType(initialDocumentType)
    const documentNumber = initialDocumentNumber?.trim() || ''
    setCopyEmails([...(editingTercero?.copy_emails ?? [])])
    setCopyEmailDraft('')
    setCopyEmailError('')
    setForm(editingTercero ? terceroToForm(editingTercero) : {
      ...EMPTY_FORM,
      document_type: documentType,
      document_number: documentNumber,
      entity_type: entityTypeFromDocumentType(documentType),
    })
    setErrorMessage(null)
    setLookupMessage(null)
    setLookupError(null)
    setLookupCity({ cityCode: null, cityName: null })

  }, [isOpen, initialDocumentType, initialDocumentNumber, resumeDocumentId, editingTercero])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    let cancelled = false

    void (async () => {
      try {
        const [liabilitiesResponse, municipalitiesResponse, regimesResponse, tercerosResponse] =
          await Promise.all([
            fetchJarvisTypeLiabilities(),
            fetchJarvisMunicipalities(),
            fetchJarvisTypeRegimes(),
            provider === 'JARVIS' ? fetchJarvisTerceros(undefined, { force: true }) : Promise.resolve({ items: [] }),
          ])
        if (cancelled) {
          return
        }

        const items = liabilitiesResponse.items ?? []
        const municipalityItems = municipalitiesResponse.items ?? []
        const regimeItems = (regimesResponse.items ?? []).filter(item => item.code === '48' || item.code === '49')
        setTypeLiabilities(items)
        setExistingTerceros(tercerosResponse.items)
        setMunicipalities(municipalityItems)
        setTypeRegimes(regimeItems)
        const defaultCode = resolveDefaultTaxResponsibilityCode(items)
        setForm((current) => {
          const selected = regimeItems.find(item => item.code === current.tax_regime)
            ?? regimeItems.find(item => item.id === current.type_regime_id)
            ?? regimeItems.find(item => item.code === '49')
          return {
            ...current,
            tax_responsibility: current.tax_responsibility || defaultCode,
            type_regime_id: selected?.id,
            tax_regime: selected?.code as CreateJarvisTerceroRequest['tax_regime'],
            municipality_id: matchMunicipalityId(municipalityItems, lookupCityRef.current.cityCode, lookupCityRef.current.cityName) ?? current.municipality_id,
          }
        })
      } catch {
        if (!cancelled) {
          setTypeLiabilities([])
          setMunicipalities([])
          setTypeRegimes([])
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isOpen, provider])

  const handleClose = () => {
    if (isSaving || isLookingUpNit) return
    // Discard the local draft even when the caller keeps the modal mounted.
    openedKeyRef.current = null
    setForm(editingTercero ? terceroToForm(editingTercero) : {
      ...EMPTY_FORM,
      document_type: resolveDocumentType(initialDocumentType),
      document_number: initialDocumentNumber?.trim() || '',
      entity_type: entityTypeFromDocumentType(resolveDocumentType(initialDocumentType)),
    })
    setCopyEmails([...(editingTercero?.copy_emails ?? [])])
    setCopyEmailDraft('')
    setCopyEmailError('')
    setErrorMessage(null)
    setLookupMessage(null)
    setLookupError(null)
    setLookupCity({ cityCode: null, cityName: null })
    onClose()
  }

  const selectedMunicipality = useMemo(
    () =>
      municipalities.find((item) => item.id === form.municipality_id) ?? null,
    [municipalities, form.municipality_id],
  )
  const isMunicipalityRequired = provider === 'JARVIS' && !editingTercero

  const handleAddCopyEmail = () => {
    if (isSaving || isLookingUpNit || !copyEmailDraft.trim()) return
    try {
      setCopyEmails(addCopyEmail(copyEmails, copyEmailDraft, form.email))
      setCopyEmailDraft('')
      setCopyEmailError('')
      copyEmailInputRef.current?.focus()
    } catch (error) {
      setCopyEmailError(error instanceof Error ? error.message : 'Revisa el correo adicional.')
    }
  }

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSaving || isLookingUpNit) return
    if (provider === 'JARVIS' && (documentTypesLoading || documentTypesError || !selectedDocumentOption?.id)) {
      setErrorMessage('Selecciona un tipo de documento del catálogo de NextPyme antes de guardar.')
      return
    }
    if (terceroCheckDigitError(form.document_type, form.check_digit)) {
      setErrorMessage('Para guardar un tercero con NIT debes completar el dígito de verificación (DV) con un solo número.')
      return
    }
    if (provider === 'JARVIS' && (branchError || duplicateBranch)) {
      setErrorMessage(branchError || `El tercero ya está creado con ese documento y la sucursal ${form.branch_code ?? 0}.`)
      return
    }
    if (!typeRegimes.some(item => item.id === form.type_regime_id) || !typeLiabilities.some(item => item.code === form.tax_responsibility)) {
      setErrorMessage('Espera a que carguen las tablas maestras y selecciona un régimen y una responsabilidad válidos.')
      return
    }
    if (isMunicipalityRequired && !selectedMunicipality) {
      setErrorMessage('Selecciona una ciudad de la lista para crear el tercero.')
      return
    }
    setIsSaving(true)
    setErrorMessage(null)

    try {
      if (expectedCompanyId !== undefined && expectedCompanyId !== getActiveCompanyId()) throw new Error('La empresa activa cambió. Vuelve a cargar el archivo.')
      const payload: CreateJarvisTerceroRequest = {
        ...(provider === 'JARVIS' ? { is_non_resident: form.is_non_resident ?? null } : {}),
        ...(provider === 'JARVIS' ? { type_document_identification_id: selectedDocumentOption!.id } : {}),
        ...(provider === 'JARVIS' ? { branch_code: form.branch_code ?? 0 } : {}),
        document_type: form.document_type,
        document_number: form.document_number.trim(),
        name: form.name.trim(),
        ...(form.check_digit?.trim()
          ? { check_digit: form.check_digit.trim() }
          : {}),
        ...(form.entity_type ? { entity_type: form.entity_type } : {}),
        ...(form.tax_regime ? { tax_regime: form.tax_regime } : {}),
        tax_responsibility:
          form.tax_responsibility?.trim() ||
          DEFAULT_TAX_RESPONSIBILITY_CODE,
        ...(form.municipality_id
          ? { municipality_id: form.municipality_id }
          : {}),
        type_regime_id: form.type_regime_id ?? DEFAULT_TYPE_REGIME_ID,
        ...(form.email?.trim() ? { email: form.email.trim() } : {}),
        ...(provider === 'JARVIS' ? { copy_emails: addCopyEmail(copyEmails, copyEmailDraft, form.email) } : {}),
        ...(form.phone?.trim() ? { phone: form.phone.trim() } : {}),
        ...(form.address?.trim() ? { address: form.address.trim() } : {}),
      }

      const documentId = resumeDocumentId?.trim()

      if (provider === 'SIIGO') {
        if (!documentId) {
          throw new Error(
            'No se encontró el documento soporte para crear el tercero en SIIGO.',
          )
        }

        if (!payload.name) {
          throw new Error('El nombre / razón social es obligatorio.')
        }

        if (!payload.entity_type) {
          throw new Error(
            'Indica si es persona natural o jurídica para crear el tercero en SIIGO.',
          )
        }

        const cityCode =
          selectedMunicipality?.code?.trim() ||
          lookupCity.cityCode?.trim() ||
          undefined
        const selectedRegime = typeRegimes.find(
          (item) => item.id === payload.type_regime_id,
        )

        await createSiigoSupplier({
          documentId,
          person_type: resolveSiigoPersonType(
            payload.entity_type,
            payload.document_number,
          ),
          name: payload.name,
          document_type: payload.document_type,
          document_number: payload.document_number,
          ...(payload.check_digit
            ? { check_digit: payload.check_digit }
            : {}),
          ...(payload.email ? { email: payload.email } : {}),
          ...(payload.phone ? { phone: payload.phone } : {}),
          ...(payload.address ? { address: payload.address } : {}),
          ...(cityCode ? { city_code: cityCode } : {}),
          ...(payload.tax_responsibility
            ? { tax_responsibility: payload.tax_responsibility }
            : {}),
          vat_responsible: isVatResponsibleRegime(
            selectedRegime,
            payload.type_regime_id,
          ),
        })

        await resumeElectronicDocument(documentId, 'SIIGO')

        const now = new Date().toISOString()
        onCreated?.({
          id: documentId,
          document_type: payload.document_type,
          document_number: payload.document_number,
          check_digit: payload.check_digit ?? null,
          name: payload.name,
          entity_type: payload.entity_type ?? null,
          tax_regime: payload.tax_regime ?? null,
          tax_responsibility:
            payload.tax_responsibility ?? DEFAULT_TAX_RESPONSIBILITY_CODE,
          email: payload.email ?? null,
          phone: payload.phone ?? null,
          address: payload.address ?? null,
          municipality_id: payload.municipality_id ?? null,
          type_regime_id: payload.type_regime_id ?? null,
          created_at: now,
          updated_at: now,
        })
        onClose()
        return
      }

      const response = editingTercero
        ? await updateJarvisTercero(editingTercero.id, payload)
        : await createJarvisTercero(payload)
      if (documentId && !editingTercero) {
        await resumeElectronicDocument(documentId, 'JARVIS')
      }

      onCreated?.(response.tercero)
      onClose()
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'No se pudo guardar el tercero.'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      busy={isSaving || isLookingUpNit}
      labelledBy="crear-tercero-title"
      className="terceros-page__dialog"
    >
      <h2 id="crear-tercero-title" className="modal-dialog__title">
        {editingTercero ? 'Editar tercero' : 'Crear tercero'}
      </h2>

      {errorMessage && <ErrorMessage inline message={errorMessage} />}

        <form onSubmit={handleCreate}>
          <div className="terceros-page__form-grid">
            <div className="terceros-page__field">
              <label htmlFor="tercero-document-type">Tipo de documento</label>
              <select
                id="tercero-document-type"
                value={provider === 'JARVIS' ? selectedDocumentOption?.id ?? '' : form.document_type}
                onChange={(event) => {
                  const selected = documentOptions.find(option => provider === 'JARVIS' ? option.id === Number(event.target.value) : option.value === event.target.value)
                  if (!selected) return
                  const nextType = selected.value as JarvisDocumentType
                  setForm((current) => ({
                    ...current,
                    document_type: nextType,
                    type_document_identification_id: selected.id,
                    entity_type: entityTypeFromDocumentType(nextType),
                  }))
                  setLookupMessage(null)
                  setLookupError(null)
                }}
                disabled={isSaving || isLookingUpNit || provider === 'JARVIS' && documentTypesLoading}
                required
              >
                {provider === 'JARVIS' && !selectedDocumentOption?.id && <option value="">{documentTypesLoading ? 'Cargando tipos de documento…' : 'Selecciona un tipo disponible'}</option>}
                {documentOptions.map((option) => (
                  <option key={option.id ?? option.value} value={provider === 'JARVIS' ? option.id : option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {provider === 'JARVIS' && documentTypesError && <p role="alert">{documentTypesError} <Button type="button" variant="ghost" onClick={() => setDocumentTypesAttempt(value => value + 1)}>Reintentar</Button></p>}
            </div>

            <div className="terceros-page__field">
              <label htmlFor="tercero-document-number">
                Número de documento
              </label>
              <div className="terceros-page__document-row">
                <input
                  id="tercero-document-number"
                  type="text"
                  inputMode="numeric"
                  value={form.document_number}
                  onChange={(event) => {
                    setForm((current) => ({
                      ...current,
                      document_number: event.target.value,
                    }))
                    setLookupMessage(null)
                    setLookupError(null)
                  }}
                  disabled={isSaving || isLookingUpNit}
                  required
                />
                {(provider === 'SIIGO' || form.document_type === JARVIS_DOCUMENT_TYPE.NIT || form.document_type === JARVIS_DOCUMENT_TYPE.CC) && <input
                  id="tercero-check-digit"
                  className="terceros-page__check-digit-input"
                  type="text"
                  inputMode="numeric"
                  placeholder="DV"
                  aria-label="Dígito de verificación"
                  required={form.document_type === JARVIS_DOCUMENT_TYPE.NIT}
                  pattern="[0-9]"
                  value={form.check_digit ?? ''}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      check_digit: event.target.value,
                    }))
                  }
                  disabled={isSaving || isLookingUpNit}
                  maxLength={1}
                />}
              </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="terceros-page__autocomplete-button"
                  disabled={isSaving || isLookingUpNit || form.document_number.split('-')[0].replace(/\D/g, '').length < 5}
                  aria-busy={isLookingUpNit}
                  onClick={() => void handleLookupDocument(form.document_type, form.document_number.trim(), provider === 'JARVIS' ? selectedDocumentOption?.id : undefined)}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z" />
                    <path d="M20 2v4M18 4h4" />
                  </svg>
                  {isLookingUpNit ? 'Consultando…' : 'Autocompletar'}
                </Button>
            </div>

            {provider === 'JARVIS' && (form.document_type === '50' || form.document_type === '42') && (
              <p>Puedes completar los datos del proveedor extranjero manualmente. No se envía un DV colombiano para este tipo de documento.</p>
            )}

            {(lookupMessage || lookupError || isLookingUpNit) && (
              <p
                role="status"
                aria-live="polite"
                className={`terceros-page__lookup-feedback ${
                  lookupError
                    ? 'terceros-page__lookup-feedback--error'
                    : 'terceros-page__lookup-feedback--success'
                }`}
              >
                {isLookingUpNit
                  ? 'Buscando información...'
                  : (lookupError ?? lookupMessage)}
              </p>
            )}

            <div className="terceros-page__field terceros-page__field--full">
              <label htmlFor="tercero-name">Nombre / razón social</label>
              <input
                id="tercero-name"
                type="text"
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                disabled={isSaving || isLookingUpNit}
                required
              />
            </div>

            {provider === 'JARVIS' && <div className="terceros-page__field">
              <label htmlFor="tercero-branch-code">Sucursal</label>
              <input id="tercero-branch-code" type="number" min="0" max="2147483647" step="1"
                value={form.branch_code ?? 0} onChange={event => setForm(current => ({ ...current, branch_code: Number(event.target.value) }))}
                disabled={isSaving || isLookingUpNit} required aria-invalid={Boolean(branchError || duplicateBranch)} aria-describedby="tercero-branch-help" />
              <small id="tercero-branch-help">Usa 0 para la sucursal principal. Otro número permite crear una sucursal del mismo documento.</small>
              {(branchError || duplicateBranch) && <small className="terceros-page__copy-email-error" role="alert">{branchError || `El tercero ya está creado con ese documento y la sucursal ${form.branch_code ?? 0}.`}</small>}
            </div>}
            {provider === 'JARVIS' && <div className="terceros-page__field">
              <label htmlFor="tercero-fiscal-residence">Residencia fiscal en Colombia</label>
              <select id="tercero-fiscal-residence"
                value={form.is_non_resident == null ? '' : form.is_non_resident ? 'non_resident' : 'resident'}
                onChange={event => setForm(current => ({ ...current, is_non_resident: event.target.value === '' ? null : event.target.value === 'non_resident' }))}
                disabled={isSaving || isLookingUpNit}>
                <option value="">Sin definir</option>
                <option value="resident">Residente</option>
                <option value="non_resident">No residente</option>
              </select>
              <small>Se usará al enviar documentos soporte. El tipo de identificación no determina la residencia fiscal.</small>
            </div>}
            <div className="terceros-page__field">
              <label htmlFor="tercero-entity-type">Persona o empresa</label>
              <select
                id="tercero-entity-type"
                value={form.entity_type ?? ''}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    entity_type: (event.target.value || undefined) as
                      | JarvisEntityType
                      | undefined,
                  }))
                }
                disabled={isSaving || isLookingUpNit}
                required={provider === 'SIIGO'}
              >
                <option value="">Sin especificar</option>
                {JARVIS_ENTITY_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="terceros-page__field">
              <label htmlFor="tercero-tax-responsibility">
                Tipo de responsabilidad
              </label>
              <select
                id="tercero-tax-responsibility"
                value={
                  form.tax_responsibility ?? DEFAULT_TAX_RESPONSIBILITY_CODE
                }
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    tax_responsibility: event.target.value,
                  }))
                }
                disabled={isSaving || isLookingUpNit}
              >
                {typeLiabilities.length === 0 && (
                  <option value={DEFAULT_TAX_RESPONSIBILITY_CODE}>
                    R-99-PN
                  </option>
                )}
                {typeLiabilities.length > 0 &&
                  !typeLiabilities.some(
                    (item) =>
                      item.code ===
                      (form.tax_responsibility ??
                        DEFAULT_TAX_RESPONSIBILITY_CODE),
                  ) && (
                    <option
                      value={
                        form.tax_responsibility ??
                        DEFAULT_TAX_RESPONSIBILITY_CODE
                      }
                    >
                      {form.tax_responsibility ??
                        DEFAULT_TAX_RESPONSIBILITY_CODE}
                    </option>
                  )}
                {typeLiabilities.map((item) => (
                  <option key={item.id} value={item.code}>
                    {formatTypeLiabilityLabel(item)}
                  </option>
                ))}
              </select>
            </div>

            <div className="terceros-page__field">
              <label htmlFor="tercero-type-regime">Tipo de régimen</label>
              <select
                id="tercero-type-regime"
                value={form.type_regime_id ?? DEFAULT_TYPE_REGIME_ID}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    type_regime_id: Number(event.target.value),
                    tax_regime: typeRegimes.find(item => item.id === Number(event.target.value))?.code as CreateJarvisTerceroRequest['tax_regime'],
                  }))
                }
                disabled={isSaving || isLookingUpNit || !typeRegimes.length}
              >
                {typeRegimes.length === 0 && (
                  <option value="">
                    Consultando regímenes…
                  </option>
                )}
                {typeRegimes.length > 0 &&
                  !typeRegimes.some(
                    (item) =>
                      item.id ===
                      (form.type_regime_id ?? DEFAULT_TYPE_REGIME_ID),
                  ) && (
                    <option value="">
                      Selecciona un régimen
                    </option>
                  )}
                {typeRegimes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {formatTypeRegimeLabel(item)}
                  </option>
                ))}
              </select>
            </div>

            <div className="terceros-page__field">
              <label htmlFor="tercero-municipality">
                Ciudad{isMunicipalityRequired ? ' *' : ''}
              </label>
              <Autocomplete
                id="tercero-municipality"
                required={isMunicipalityRequired}
                value={selectedMunicipality}
                onChange={(municipality) =>
                  setForm((current) => ({
                    ...current,
                    municipality_id: municipality?.id,
                  }))
                }
                options={municipalities}
                disabled={isSaving || isLookingUpNit}
                placeholder={isMunicipalityRequired ? 'Buscar ciudad' : 'Buscar ciudad (opcional)'}
                emptyMessage="No se encontraron ciudades."
                clearLabel="Quitar ciudad"
                getOptionKey={(municipality) => municipality.id}
                getOptionLabel={formatMunicipalityLabel}
                isOptionMatch={isMunicipalityMatch}
              />
            </div>

            <div className="terceros-page__field">
              <label htmlFor="tercero-email">Correo principal</label>
              <input
                id="tercero-email"
                type="email"
                value={form.email ?? ''}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                disabled={isSaving || isLookingUpNit}
              />
            </div>

            <div className="terceros-page__field">
              <label htmlFor="tercero-phone">Teléfono</label>
              <input
                id="tercero-phone"
                type="tel"
                value={form.phone ?? ''}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    phone: event.target.value,
                  }))
                }
                disabled={isSaving || isLookingUpNit}
              />
            </div>

            <div className="terceros-page__field terceros-page__field--full">
              <label htmlFor="tercero-address">Dirección</label>
              <input
                id="tercero-address"
                type="text"
                value={form.address ?? ''}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    address: event.target.value,
                  }))
                }
                disabled={isSaving || isLookingUpNit}
              />
            </div>
          </div>

          {provider === 'JARVIS' && <div className="terceros-page__field terceros-page__copy-emails">
            <label htmlFor="tercero-copy-emails">Correos adicionales (CC)</label>
            <div className="terceros-page__copy-email-entry">
              <input
                ref={copyEmailInputRef}
                id="tercero-copy-emails"
                type="text"
                inputMode="email"
                autoComplete="off"
                value={copyEmailDraft}
                onChange={event => { setCopyEmailDraft(event.target.value); setCopyEmailError('') }}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    handleAddCopyEmail()
                  }
                }}
                disabled={isSaving || isLookingUpNit}
                maxLength={254}
                placeholder="contabilidad@empresa.com"
                aria-invalid={Boolean(copyEmailError)}
                aria-describedby={copyEmailError ? 'tercero-copy-emails-hint tercero-copy-emails-error' : 'tercero-copy-emails-hint'}
              />
              <Button type="button" variant="secondary" onClick={handleAddCopyEmail} disabled={isSaving || isLookingUpNit || !copyEmailDraft.trim()}>Guardar</Button>
            </div>
            <small id="tercero-copy-emails-hint">Agrega hasta 10 correos con Guardar o Enter. Recibirán copia de los documentos de este tercero.</small>
            {copyEmailError && <small id="tercero-copy-emails-error" className="terceros-page__copy-email-error" role="alert">{copyEmailError}</small>}
            {copyEmails.length > 0 && <ul className="terceros-page__copy-email-list" aria-label="Correos adicionales" aria-live="polite">
              {copyEmails.map(email => <li key={email}>
                <span>{email}</span>
                <button type="button" aria-label={`Quitar ${email}`} disabled={isSaving || isLookingUpNit} onClick={() => { setCopyEmails(current => current.filter(item => item !== email)); setCopyEmailError('') }}>×</button>
              </li>)}
            </ul>}
          </div>}

          <div className="modal-dialog__actions">
            <Button
              variant="secondary"
              onClick={handleClose}
              disabled={isSaving || isLookingUpNit}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={isSaving || isLookingUpNit || (provider === 'JARVIS' && Boolean(branchError || duplicateBranch))}>
              {isSaving ? 'Guardando...' : editingTercero ? 'Guardar cambios' : 'Crear'}
            </Button>
          </div>
        </form>
    </Modal>
  )
}

export default CreateJarvisTerceroModal
