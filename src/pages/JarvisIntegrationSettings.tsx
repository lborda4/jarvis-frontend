import EconomicActivityAutocomplete from '../components/EconomicActivityAutocomplete'
import ConfigurationTabs from '../components/ConfigurationTabs'
import { resolutionConsecutiveError, resolutionConsecutiveValue } from '../utils/resolutionConsecutive'
import Button from '../components/Button'
import { useEffect } from 'react'
import AdminBillingEnvironmentSettings from '../components/AdminBillingEnvironmentSettings'
import AdminPayrollNumberingSettings from '../components/AdminPayrollNumberingSettings'
import CompanyLogoSettings from '../components/CompanyLogoSettings'
import InvoiceAppearanceSettings from '../components/InvoiceAppearanceSettings'
import InviteAccountant from '../components/InviteAccountant'
import AuthCompanyDisplay from '../components/AuthCompanyDisplay'
import ErrorMessage from '../components/ErrorMessage'
import { CheckIcon } from '../components/icons/SidebarIcons'
import LoadingIndicator from '../components/LoadingIndicator'
import PageHeader from '../components/PageHeader'
import SuccessMessage from '../components/SuccessMessage'
import { COMPANY_PERSON_TYPE, type CompanyPersonType } from '../types/admin'
import {
  useJarvisIntegrationSettings,
  type JarvisSetupStepId,
} from '../hooks/useJarvisIntegrationSettings'
import {
  type JarvisAvailableResolution,
} from '../types/jarvis'
import '../pages/InvoiceUpload.css'
import './SiigoIntegrationSettings.css'

/** Etiqueta de una resolución en el selector: prefijo, número DIAN y rango
 * autorizado — lo que el contador necesita para reconocerla sin abrir la
 * autorización. Mismo formato que los comprobantes de SIIGO. */
function formatResolutionOptionLabel(
  resolution: Pick<JarvisAvailableResolution, 'prefix' | 'formNumber' | 'fromNumber' | 'toNumber'>,
): string {
  const range = `${resolution.fromNumber}–${resolution.toNumber}`
  const number = resolution.formNumber ? ` — ${resolution.formNumber}` : ''

  return `${resolution.prefix}${number} (${range})`
}

function JarvisIntegrationSettings() {
  const {
    hasCompany,
    businessName,
    personType,
    givenNames,
    surnames,
    isNaturalPerson,
    hasValidIdentity,
    setPersonType,
    setGivenNames,
    setSurnames,
    tradeName,
    economicActivity,
    icaRate,
    setIcaRate,
    taxRegime,
    taxRegimeOptions,
    taxResponsibilityOptions,
    taxCatalogError,
    reloadTaxCatalogs,
    taxResponsibility,
    country,
    department,
    municipality,
    city,
    email,
    address,
    phone,
    isSaving,
    isParsingRut,
    rutFileName,
    rutWarnings,
    isBusy,
    successMessage,
    showSetupRequiredNotice,
    errorMessage,
    steps,
    activeStepId,
    setActiveStepId,
    isStepComplete,
    isStepUnlocked,
    hasPurchaseInvoiceAccess,
    hasSupportDocumentAccess,
    isParsingResolution,
    isSavingResolution,
    invoiceResolutionOptions,
    supportResolutionOptions,
    isLoadingResolutions,
    resolutionsError,
    selectedInvoiceResolutionId,
    selectedSupportResolutionId,
    invoiceResolution,
    supportResolution,
    setInvoiceResolution,
    setSupportResolution,
    handleSelectResolution,
    reloadAvailableResolutions,
    allRequiredStepsComplete,
    setBusinessName,
    setTradeName,
    setEconomicActivity,
    setTaxRegime,
    setTaxResponsibility,
    setCountry,
    setDepartment,
    setMunicipality,
    setCity,
    setEmail,
    setAddress,
    setPhone,
    handleRutUpload,
    handleSubmit,
    handleResolutionsSubmit,
    reloadBillingConfiguration,
  } = useJarvisIntegrationSettings()

  const canSubmitCompany =
    hasCompany &&
    hasValidIdentity &&
    economicActivity.trim().length > 0 &&
    country.trim().length > 0 &&
    department.trim().length > 0 &&
    municipality.trim().length > 0 &&
    city.trim().length > 0 &&
    email.trim().length > 0 &&
    address.trim().length > 0 &&
    phone.trim().length > 0 &&
    Boolean(taxRegime) &&
    taxRegimeOptions.some(item => item.code === taxRegime) &&
    taxResponsibilityOptions.some(item => item.code === taxResponsibility) &&
    Boolean(taxResponsibility) &&
    !isBusy

  const handleStepClick = (stepId: JarvisSetupStepId) => {
    if (!isStepUnlocked(stepId) && !isStepComplete(stepId)) {
      return
    }

    // Con setup finalizado, las secciones se pueden abrir/cerrar.
    if (allRequiredStepsComplete) {
      setActiveStepId((current) => (current === stepId ? null : stepId))
      return
    }

    setActiveStepId(stepId)
  }

  useEffect(() => {
    if (!activeStepId) {
      return
    }

    const panel = document.getElementById(`jarvis-step-panel-${activeStepId}`)
    if (!panel) return

    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [activeStepId])

  const showResolutionsStep = steps.some((step) => step.id === 'resolutions')

  // Basta con UNA resolución elegida: se puede configurar un tipo hoy y el
  // otro después. Cada sección del menú se habilita por su cuenta cuando su
  // resolución queda guardada, así que no hay nada que esperar.
  const canSaveResolutions =
    ((hasPurchaseInvoiceAccess && Boolean(selectedInvoiceResolutionId)) ||
      (hasSupportDocumentAccess && Boolean(selectedSupportResolutionId))) &&
    (!hasPurchaseInvoiceAccess || !selectedInvoiceResolutionId ||
      !resolutionConsecutiveError(resolutionConsecutiveValue(invoiceResolution), Number(invoiceResolution.fromNumber), Number(invoiceResolution.toNumber))) &&
    (!hasSupportDocumentAccess || !selectedSupportResolutionId ||
      !resolutionConsecutiveError(resolutionConsecutiveValue(supportResolution), Number(supportResolution.fromNumber), Number(supportResolution.toNumber)))

  const renderAccordionTrigger = (
    stepId: JarvisSetupStepId,
    title: string,
    description: string,
  ) => {
    const stepIndex = steps.findIndex((step) => step.id === stepId)
    const complete = isStepComplete(stepId)
    const unlocked = isStepUnlocked(stepId)
    const open = activeStepId === stepId
    const locked = !unlocked && !complete

    return (
      <button
        type="button"
        className="settings-accordion__trigger"
        onClick={() => handleStepClick(stepId)}
        disabled={locked}
        aria-expanded={open}
        aria-controls={`jarvis-step-body-${stepId}`}
      >
        <span className="settings-accordion__badge" aria-hidden="true">
          {complete ? <CheckIcon /> : stepIndex + 1}
        </span>
        <span className="settings-accordion__copy">
          <strong>{title}</strong>
          <small>
            {locked ? 'Bloqueado' : complete ? 'Completo' : description}
          </small>
        </span>
        <span className="settings-accordion__chevron" aria-hidden="true" />
      </button>
    )
  }

  /** Misma tarjeta que usa SIIGO en "Comprobantes de cargue": ícono, título
   * y un selector, que lista SOLO las resoluciones del tipo de documento de
   * la tarjeta. */
  const renderResolutionPicker = (
    kind: 'ELECTRONIC_INVOICE' | 'SUPPORT_DOCUMENT',
    iconLabel: string,
    title: string,
    description: string,
  ) => {
    const selectId = `jarvis-resolution-${kind.toLowerCase()}`
    const selectedId =
      kind === 'SUPPORT_DOCUMENT'
        ? selectedSupportResolutionId
        : selectedInvoiceResolutionId
    const iconModifier =
      kind === 'SUPPORT_DOCUMENT'
        ? 'settings-document-type-card__icon--support'
        : 'settings-document-type-card__icon--purchase'
    const options =
      kind === 'SUPPORT_DOCUMENT'
        ? supportResolutionOptions
        : invoiceResolutionOptions
    const draft = kind === 'SUPPORT_DOCUMENT' ? supportResolution : invoiceResolution
    const setDraft = kind === 'SUPPORT_DOCUMENT' ? setSupportResolution : setInvoiceResolution
    const consecutiveId = `${selectId}-consecutive`
    const consecutiveError = selectedId
      ? resolutionConsecutiveError(resolutionConsecutiveValue(draft), Number(draft.fromNumber), Number(draft.toNumber))
      : null

    return (
          <div className="settings-document-type-card">
            <div
              className={`settings-document-type-card__icon ${iconModifier}`}
            >
              {iconLabel}
            </div>
            <div className="settings-document-type-card__body">
              <h3 className="settings-document-type-card__title">{title}</h3>
              <p className="settings-document-type-card__description">
                {description}
              </p>
              <label
                className="settings-document-type-card__label"
                htmlFor={selectId}
              >
                Resolución
              </label>
              <select
                id={selectId}
                value={selectedId}
                onChange={(event) =>
                  handleSelectResolution(kind, event.target.value)
                }
                disabled={
                  isBusy || isLoadingResolutions || options.length === 0
                }
              >
                <option value="">
                  {options.length === 0
                    ? 'Sin resoluciones para este tipo'
                    : 'Seleccione una resolución'}
                </option>
                {options.map((resolution) => (
                  <option key={resolution.id} value={resolution.id}>
                    {formatResolutionOptionLabel(resolution)}
                  </option>
                ))}
              </select>
              {selectedId && <div className="settings-form__field settings-resolution-consecutive">
                <span className="settings-document-type-card__label" id={`${consecutiveId}-mode`}>Consecutivo para empezar</span>
                <div className="settings-resolution-consecutive__modes" role="group" aria-labelledby={`${consecutiveId}-mode`}>
                  <Button size="sm" variant={draft.consecutiveMode === 'automatic' ? 'primary' : 'outline'}
                    aria-pressed={draft.consecutiveMode === 'automatic'} disabled={isBusy || isLoadingResolutions}
                    onClick={() => setDraft(current => ({ ...current, consecutiveMode: 'automatic' }))}>Automático</Button>
                  <Button size="sm" variant={draft.consecutiveMode === 'manual' ? 'primary' : 'outline'}
                    aria-pressed={draft.consecutiveMode === 'manual'} disabled={isBusy || isLoadingResolutions}
                    onClick={() => setDraft(current => ({ ...current, consecutiveMode: 'manual' }))}>Manual</Button>
                </div>
                {draft.consecutiveMode === 'manual' ? <>
                <label htmlFor={consecutiveId}>Consecutivo manual (opcional)</label>
                <input id={consecutiveId} type="number" step="1"
                  form="jarvis-resolutions-form"
                  min={draft.fromNumber} max={draft.toNumber}
                  value={draft.manualConsecutive} placeholder={draft.nextConsecutive}
                  onChange={event => setDraft(current => ({ ...current, manualConsecutive: event.target.value }))}
                  disabled={isBusy || isLoadingResolutions}
                  aria-invalid={Boolean(consecutiveError)}
                  aria-describedby={`${consecutiveId}-hint${consecutiveError ? ` ${consecutiveId}-error` : ''}`} />
                <small id={`${consecutiveId}-hint`}>Rango autorizado: {draft.fromNumber}–{draft.toNumber}. Si lo dejas vacío, se usará el próximo consecutivo: {draft.nextConsecutive}.</small>
                </> : <small>Próximo consecutivo automático: {draft.nextConsecutive}. Rango autorizado: {draft.fromNumber}–{draft.toNumber}.</small>}
                {consecutiveError && <p id={`${consecutiveId}-error`} className="settings-resolution-consecutive__error" role="alert">{consecutiveError}</p>}
              </div>}
            </div>
          </div>
    )
  }

  const accordionPanelClass = (stepId: JarvisSetupStepId) => {
    const complete = isStepComplete(stepId)
    const unlocked = isStepUnlocked(stepId)
    const open = activeStepId === stepId

    return [
      'settings-accordion__panel',
      open ? 'settings-accordion__panel--open' : '',
      complete ? 'settings-accordion__panel--complete' : '',
      !unlocked && !complete ? 'settings-accordion__panel--locked' : '',
    ]
      .filter(Boolean)
      .join(' ')
  }

  return (
    <main className="settings-page integration-page">
      <PageHeader
        title="Configuración inicial"
        description={
          allRequiredStepsComplete
            ? 'Su configuración ya está completa. Abra una sección solo si necesita actualizarla.'
            : showResolutionsStep
              ? 'Complete el paso a paso: primero la empresa y luego las resoluciones DIAN según su plan.'
              : 'Complete los datos de su empresa para usar Jarvis con nómina.'
        }
      />

      <ConfigurationTabs setupPath="/configuracion/integracion-jarvis" />
      {showSetupRequiredNotice && (
        <div className="settings-page__setup-notice" role="status">
          {showResolutionsStep
            ? 'Complete todos los pasos del asistente. Hasta finalizar, Documento soporte y Factura de Venta permanecerán bloqueados.'
            : 'Complete los datos de la empresa para terminar su configuración.'}
        </div>
      )}

      {allRequiredStepsComplete && (
        <div className="settings-page__ready-notice" role="status">
          La configuración requerida ya está completa. Puede actualizar los
          datos cuando lo necesite abriendo cada sección.
        </div>
      )}

      <AdminBillingEnvironmentSettings disabled={isBusy} onConfigured={reloadBillingConfiguration} />
      <AdminPayrollNumberingSettings disabled={isBusy} />

      {/* Sin barra de pasos, igual que en SIIGO: el acordeón ya numera cada
          paso y muestra su estado (Completo / Bloqueado). */}
      {hasCompany && <CompanyLogoSettings />}
      {hasCompany && showResolutionsStep && <InvoiceAppearanceSettings />}
      <div className="settings-accordion">
        <section
          id="jarvis-step-panel-company"
          className={accordionPanelClass('company')}
        >
          {renderAccordionTrigger(
            'company',
            'Datos de la empresa',
            'Información tributaria inicial',
          )}
          <div
            id="jarvis-step-body-company"
            className="settings-accordion__body"
            role="region"
            aria-labelledby="jarvis-step-panel-company"
          >
            <div className="settings-accordion__body-inner">
              <div className="settings-accordion__content">
                <p className="settings-card__description">
                  Esta información se guarda en la integración Jarvis de su
                  empresa.
                </p>
                <p className="settings-card__description">
                  Guardar la configuración inicial confirma el pago del pedido y habilita en NextPyme el total de documentos disponibles más uno de reserva.
                </p>

                <AuthCompanyDisplay />

                <div className="settings-form__field settings-form__field--rut">
                  <label htmlFor="jarvis-rut-upload">
                    Autocompletar con el RUT (PDF)
                  </label>
                  <input
                    id="jarvis-rut-upload"
                    type="file"
                    accept="application/pdf,.pdf"
                    disabled={isBusy}
                    onChange={(event) => {
                      void handleRutUpload(event.target.files?.[0])
                      event.currentTarget.value = ''
                    }}
                  />
                  {isParsingRut && <span>Leyendo RUT...</span>}
                  {rutFileName && !isParsingRut && (
                    <p className="settings-card__description">
                      Datos cargados desde <strong>{rutFileName}</strong>
                    </p>
                  )}
                  {rutWarnings.length > 0 && (
                    <ul className="settings-card__description">
                      {rutWarnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <form className="settings-form" onSubmit={handleSubmit}>
                  <div className="settings-form__field">
                    <label htmlFor="jarvis-person-type">Tipo de persona *</label>
                    <select
                      id="jarvis-person-type"
                      value={personType}
                      disabled={isBusy}
                      required
                      onChange={(event) => setPersonType(event.target.value as CompanyPersonType)}
                    >
                      <option value={COMPANY_PERSON_TYPE.LEGAL_ENTITY}>Persona jurídica</option>
                      <option value={COMPANY_PERSON_TYPE.NATURAL_PERSON}>Persona natural</option>
                    </select>
                  </div>

                  {isNaturalPerson ? <>
                    {businessName && (
                      <p className="settings-card__description">
                        Nombre registrado: {businessName}. Revise los nombres y apellidos antes de guardar.
                      </p>
                    )}
                    <div className="settings-form__field">
                      <label htmlFor="jarvis-given-names">Nombres *</label>
                      <input
                        id="jarvis-given-names"
                        type="text"
                        value={givenNames}
                        onChange={(event) => setGivenNames(event.target.value)}
                        autoComplete="given-name"
                        placeholder="Primer nombre y demás nombres"
                        disabled={isBusy}
                        required
                      />
                    </div>
                    <div className="settings-form__field">
                      <label htmlFor="jarvis-surnames">Apellidos *</label>
                      <input
                        id="jarvis-surnames"
                        type="text"
                        value={surnames}
                        onChange={(event) => setSurnames(event.target.value)}
                        autoComplete="family-name"
                        placeholder="Apellidos completos"
                        disabled={isBusy}
                        required
                      />
                    </div>
                  </> : <div className="settings-form__field">
                    <label htmlFor="jarvis-business-name">Razón social *</label>
                    <input
                      id="jarvis-business-name"
                      type="text"
                      value={businessName}
                      onChange={(event) => setBusinessName(event.target.value)}
                      placeholder="Nombre legal de la empresa"
                      disabled={isBusy}
                      required
                    />
                  </div>}

                  <div className="settings-form__field">
                    <label htmlFor="jarvis-trade-name">Nombre comercial</label>
                    <input
                      id="jarvis-trade-name"
                      type="text"
                      value={tradeName}
                      onChange={(event) => setTradeName(event.target.value)}
                      placeholder="Nombre con el que opera (opcional)"
                      disabled={isBusy}
                    />
                  </div>

                  <div className="settings-form__field">
                    <label htmlFor="jarvis-tax-regime">Tipo de régimen *</label>
                    <select
                      id="jarvis-tax-regime"
                      value={taxRegime}
                      onChange={(event) =>
                        setTaxRegime(event.target.value as typeof taxRegime)
                      }
                      disabled={isBusy}
                      required
                    >
                      {!taxRegimeOptions.length && <option value="">Consultando regímenes…</option>}
                      {taxRegimeOptions.map((option) => (
                        <option key={option.code} value={option.code!}>
                          {option.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="settings-form__field">
                    <label htmlFor="jarvis-tax-responsibility">
                      Responsabilidad tributaria *
                    </label>
                    <select
                      id="jarvis-tax-responsibility"
                      value={taxResponsibility}
                      onChange={(event) =>
                        setTaxResponsibility(
                          event.target.value as typeof taxResponsibility,
                        )
                      }
                      disabled={isBusy}
                      required
                    >
                      {!taxResponsibilityOptions.length && <option value="">Consultando responsabilidades…</option>}
                      {taxResponsibilityOptions.map((option) => (
                        <option key={option.code} value={option.code}>
                          {option.code} — {option.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {taxCatalogError && <div className="settings-form__field"><ErrorMessage inline message={taxCatalogError} /><Button variant="outline" disabled={isBusy} onClick={reloadTaxCatalogs}>Reintentar consulta</Button></div>}
                  <div className="settings-form__field">
                    <label htmlFor="jarvis-economic-activity">
                      Actividad económica *
                    </label>
                    <EconomicActivityAutocomplete
                      id="jarvis-economic-activity"
                      value={economicActivity}
                      onChange={setEconomicActivity}
                      disabled={isBusy}
                      ariaDescribedBy="jarvis-economic-activity-hint"
                    />
                    <small id="jarvis-economic-activity-hint">Escribe el código CIIU o el nombre y selecciona una actividad de la lista. <a href="https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0227_2025.htm#1.1.5.1" target="_blank" rel="noreferrer">Catálogo DIAN</a>.</small>
                  </div>

                  <div className="settings-form__field">
                    <label htmlFor="jarvis-ica-rate">Tarifa de ICA (‰)</label>
                    <input id="jarvis-ica-rate" type="number" min="0" step="any" value={icaRate}
                      onChange={event => setIcaRate(event.target.value)} placeholder="0" disabled={isBusy}
                      aria-describedby="jarvis-ica-rate-hint" />
                    <small id="jarvis-ica-rate-hint">Tarifa por mil. Si dejas este campo vacío, se guardará en 0.</small>
                  </div>

                  <div className="settings-form__field">
                    <label htmlFor="jarvis-country">País *</label>
                    <input
                      id="jarvis-country"
                      type="text"
                      value={country}
                      onChange={(event) => setCountry(event.target.value)}
                      placeholder="Colombia"
                      disabled={isBusy}
                      required
                    />
                  </div>

                  <div className="settings-form__field">
                    <label htmlFor="jarvis-department">Departamento *</label>
                    <input
                      id="jarvis-department"
                      type="text"
                      value={department}
                      onChange={(event) => setDepartment(event.target.value)}
                      placeholder="Ej. Cundinamarca"
                      disabled={isBusy}
                      required
                    />
                  </div>

                  <div className="settings-form__field">
                    <label htmlFor="jarvis-municipality">Municipio *</label>
                    <input
                      id="jarvis-municipality"
                      type="text"
                      value={municipality}
                      onChange={(event) => setMunicipality(event.target.value)}
                      placeholder="Ej. Bogotá D.C."
                      disabled={isBusy}
                      required
                    />
                  </div>

                  <div className="settings-form__field">
                    <label htmlFor="jarvis-city">Ciudad *</label>
                    <input
                      id="jarvis-city"
                      type="text"
                      value={city}
                      onChange={(event) => setCity(event.target.value)}
                      placeholder="Ej. Bogotá"
                      disabled={isBusy}
                      required
                    />
                  </div>

                  <div className="settings-form__field">
                    <label htmlFor="jarvis-email">Correo *</label>
                    <input
                      id="jarvis-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="contacto@empresa.com"
                      disabled={isBusy}
                      required
                    />
                  </div>

                  <div className="settings-form__field">
                    <label htmlFor="jarvis-address">Dirección *</label>
                    <input
                      id="jarvis-address"
                      type="text"
                      value={address}
                      onChange={(event) => setAddress(event.target.value)}
                      placeholder="Calle / carrera y número"
                      disabled={isBusy}
                      required
                    />
                  </div>

                  <div className="settings-form__field">
                    <label htmlFor="jarvis-phone">Teléfono *</label>
                    <input
                      id="jarvis-phone"
                      type="tel"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="3001234567"
                      disabled={isBusy}
                      required
                    />
                  </div>

                  <div className="settings-card__actions">
                    <button
                      type="submit"
                      className="import-siigo-button"
                      disabled={!canSubmitCompany}
                    >
                      {isSaving ? 'Guardando...' : 'Guardar y continuar'}
                    </button>
                  </div>
                </form>

                {isSaving && (
                  <LoadingIndicator message="Guardando configuración..." />
                )}
              </div>
            </div>
          </div>
        </section>

        {showResolutionsStep && (
          <section
            id="jarvis-step-panel-resolutions"
            className={accordionPanelClass('resolutions')}
          >
            {renderAccordionTrigger(
              'resolutions',
              'Resoluciones DIAN',
              'Numeración autorizada por tipo de documento',
            )}
            <div
              id="jarvis-step-body-resolutions"
              className="settings-accordion__body"
              role="region"
              aria-labelledby="jarvis-step-panel-resolutions"
            >
              <div className="settings-accordion__body-inner">
                <div className="settings-accordion__content">
                  <p className="settings-card__description">
                    Seleccione la resolución DIAN de factura y documento
                    soporte. Las notas crédito y débito se numeran solas
                    desde 1. Podrá cambiar estas resoluciones cuando lo
                    necesite.
                  </p>

                  {!isStepUnlocked('resolutions') ? (
                    <div className="settings-page__setup-notice" role="status">
                      Complete primero los datos de la empresa para configurar
                      las resoluciones.
                    </div>
                  ) : (
                    <>
                      {isLoadingResolutions && (
                        <LoadingIndicator message="Consultando resoluciones habilitadas en la DIAN..." />
                      )}

                      {resolutionsError && !isLoadingResolutions && (
                        <ErrorMessage message={resolutionsError} inline />
                      )}

                      {!isLoadingResolutions && (
                          <p className="settings-card__description">
                            {!resolutionsError && invoiceResolutionOptions.length === 0 && supportResolutionOptions.length === 0 && <>No hay resoluciones vigentes para mostrar.{' '}</>}
                            <button
                              type="button"
                              className="settings-card__hint-link"
                              onClick={() => void reloadAvailableResolutions()}
                            >
                              Volver a consultar
                            </button>
                          </p>
                        )}

                      <div className="settings-document-types">
                        {hasPurchaseInvoiceAccess &&
                          renderResolutionPicker(
                            'ELECTRONIC_INVOICE',
                            'FE',
                            'Factura electrónica',
                            'Resolución de numeración autorizada',
                          )}

                        {hasSupportDocumentAccess &&
                          renderResolutionPicker(
                            'SUPPORT_DOCUMENT',
                            'DS',
                            'Documento soporte',
                            'Resolución de numeración autorizada',
                          )}
                      </div>

                      <form
                        id="jarvis-resolutions-form"
                        className="settings-form"
                        onSubmit={(event) =>
                          void handleResolutionsSubmit(event)
                        }
                      >
                        <div className="settings-card__actions">
                          <button
                            type="submit"
                            className="import-siigo-button"
                            disabled={isBusy || !canSaveResolutions}
                          >
                            {isSavingResolution
                              ? 'Guardando...'
                              : 'Guardar resoluciones'}
                          </button>
                        </div>
                      </form>
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {(isSavingResolution || isParsingResolution) && (
        <LoadingIndicator
          message={
            isParsingResolution
              ? 'Leyendo resolución...'
              : 'Enviando resolución...'
          }
        />
      )}
      <InviteAccountant />
      {successMessage && <SuccessMessage message={successMessage} />}
      {errorMessage && <ErrorMessage message={errorMessage} />}
    </main>
  )
}

export default JarvisIntegrationSettings
