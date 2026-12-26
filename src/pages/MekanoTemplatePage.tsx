import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Button from '../components/Button'
import Modal from '../components/Modal'
import PageHeader from '../components/PageHeader'
import ErrorMessage from '../components/ErrorMessage'
import SuccessMessage from '../components/SuccessMessage'
import LoadingIndicator from '../components/LoadingIndicator'
import { getApiErrorMessage } from '../services/apiClient'
import { shouldShowTablePagination } from '../utils/tablePagination'
import { triggerBrowserDownload } from '../utils/downloadFile'
import { WHATSAPP_SUPPORT_HREF } from '../constants/contact'
import {
  mekanoStatus,
  mekanoConfiguration,
  mekanoDocuments,
  saveMekanoSettings,
  saveMekanoAccount,
  saveMekanoParty,
  saveMekanoOverride,
  previewMekano,
  exportMekano,
  mekanoHistory,
  type MekanoAccount,
  type MekanoClassification,
  type MekanoConfiguration,
  type MekanoDocument,
  type MekanoDocuments,
  type MekanoFilters,
  type MekanoHistory,
  type MekanoOperation,
  type MekanoPreview,
  type MekanoSettings,
  type MekanoStatus,
} from '../services/mekanoService'
import './MekanoTemplatePage.css'

const formatCop = (n: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(n)
const operationLabels: Record<MekanoOperation, string> = {
  purchase: 'Compra de mercancía',
  expense: 'Gasto',
  sale: 'Venta',
  purchaseCredit: 'Nota crédito recibida',
  saleCredit: 'Nota crédito emitida',
  purchaseDebit: 'Nota débito recibida',
  saleDebit: 'Nota débito emitida',
  support: 'Documento soporte',
}
const classificationLabel = (v: MekanoClassification | null) =>
  v === 'EXPENSE'
    ? 'Gasto'
    : v === 'MERCHANDISE'
      ? 'Mercancía'
      : 'Sin clasificar'
const emptyAccount = (): MekanoAccount => ({
  code: '',
  name: '',
  reference: '',
  active: true,
})

function ClassificationEditor({
  doc,
  accounts,
  disabled,
  onSave,
}: {
  doc: MekanoDocument
  accounts: MekanoAccount[]
  disabled: boolean
  onSave: (
    mode: 'party' | 'document',
    classification: MekanoClassification,
    accountCode: string | null,
    kind: string,
  ) => void
}) {
  const [mode, setMode] = useState<'party' | 'document'>(
    doc.documentKind ? 'party' : 'document',
  )
  const [classification, setClassification] = useState<MekanoClassification>(
    doc.classification ?? 'MERCHANDISE',
  )
  const [accountCode, setAccountCode] = useState(doc.accountCode ?? '')
  const [kind, setKind] = useState(doc.documentKind ?? '')
  return (
    <div className="mekano-form">
      <p>
        {doc.partyName} · {doc.partyNit}
        <br />
        Documento {doc.invoiceNumber}
      </p>
      <label>
        Aplicar a
        <select
          value={mode}
          disabled={disabled}
          onChange={(e) => setMode(e.target.value as typeof mode)}
        >
          <option value="party">
            Este tercero y próximas descargas de esta empresa
          </option>
          {doc.id && <option value="document">Solo este documento</option>}
        </select>
      </label>
      <label>
        Clasificación
        <select
          value={classification}
          disabled={disabled}
          onChange={(e) =>
            setClassification(e.target.value as MekanoClassification)
          }
        >
          <option value="MERCHANDISE">Mercancía</option>
          <option value="EXPENSE">Gasto</option>
        </select>
      </label>
      {classification === 'EXPENSE' && (
        <label>
          Cuenta del gasto
          <select
            value={accountCode}
            disabled={disabled}
            onChange={(e) => setAccountCode(e.target.value)}
          >
            <option value="">Selecciona una cuenta</option>
            {accounts
              .filter((a) => a.active)
              .map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code} · {a.name}
                </option>
              ))}
          </select>
          <small>Puedes agregar cuentas desde la pestaña Cuentas.</small>
        </label>
      )}
      {mode === 'document' && (
        <label>
          Tipo del documento
          <select
            value={kind}
            disabled={disabled}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="">Selecciona el tipo</option>
            <option value="INVOICE">Factura</option>
            <option value="CREDIT_NOTE">Nota crédito</option>
            <option value="DEBIT_NOTE">Nota débito</option>
            <option value="SUPPORT_DOCUMENT">Documento soporte</option>
          </select>
        </label>
      )}
      {!doc.documentKind && mode === 'party' && (
        <p>
          Guarda la regla del tercero y confirma después el tipo de este
          documento en una corrección individual.
        </p>
      )}
      <Button
        disabled={
          disabled ||
          (classification === 'EXPENSE' && !accountCode) ||
          (mode === 'document' && !kind)
        }
        onClick={() =>
          onSave(
            mode,
            classification,
            classification === 'EXPENSE' ? accountCode : null,
            kind,
          )
        }
      >
        Guardar clasificación
      </Button>
    </div>
  )
}

function MekanoWorkspace() {
  const [status, setStatus] = useState<MekanoStatus | null>(null)
  const [configuration, setConfiguration] =
    useState<MekanoConfiguration | null>(null)
  const [result, setResult] = useState<MekanoDocuments>({
    items: [],
    total: 0,
    page: 1,
    limit: 20,
  })
  const [filters, setFilters] = useState<MekanoFilters>({
    search: '',
    from: '',
    to: '',
  })
  const [applied, setApplied] = useState(filters)
  const [page, setPage] = useState(1),
    [revision, setRevision] = useState(0)
  const [tab, setTab] = useState<
    'documents' | 'parties' | 'accounts' | 'settings' | 'history'
  >('documents')
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false)
  const [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [editing, setEditing] = useState<MekanoDocument | null>(null)
  const [account, setAccount] = useState<MekanoAccount>(emptyAccount)
  const [accountEditing, setAccountEditing] = useState(false)
  const [settings, setSettings] = useState<MekanoSettings | null>(null)
  const [nextNumber, setNextNumber] = useState('1'),
    [taxKey, setTaxKey] = useState(''),
    [taxReference, setTaxReference] = useState('')
  const [preview, setPreview] = useState<MekanoPreview | null>(null),
    [history, setHistory] = useState<MekanoHistory[]>([])
  const [taxDirection, setTaxDirection] = useState<'purchases' | 'sales'>(
    'purchases',
  )
  const [partySearch, setPartySearch] = useState(''),
    [accountSearch, setAccountSearch] = useState('')
  const mounted = useRef(true),
    running = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    let current = true
    void Promise.resolve()
      .then(async () => {
        if (!current) return
        setLoading(true)
        const s = await mekanoStatus()
        if (!current) return
        setStatus(s)
        if (s.canRead) {
          const [c, docs, h] = await Promise.all([
            mekanoConfiguration(),
            mekanoDocuments(applied, page),
            mekanoHistory(),
          ])
          if (!current) return
          setConfiguration(c)
          setSettings(c.settings)
          setNextNumber(String(c.nextNumber))
          setResult(docs)
          setHistory(h)
        }
      })
      .catch((e) => {
        if (current)
          setError(getApiErrorMessage(e, 'No se pudo cargar Plantilla Mekano.'))
      })
      .finally(() => {
        if (current) setLoading(false)
      })
    return () => {
      current = false
    }
  }, [revision, applied, page])
  const disabled = busy || loading || !status?.enabled
  const run = async (work: () => Promise<void>) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await work()
    } catch (e) {
      if (mounted.current)
        setError(getApiErrorMessage(e, 'No se pudo completar la operación.'))
    } finally {
      running.current = false
      if (mounted.current) setBusy(false)
    }
  }
  const saved = (text: string) => {
    if (mounted.current) {
      setNotice(text)
      setPreview(null)
      setRevision((v) => v + 1)
    }
  }
  const toggle = (id: string) => {
    setPreview(null)
    setSelected((v) =>
      v.includes(id) ? v.filter((i) => i !== id) : [...v, id],
    )
  }
  const taxRules = settings
    ? taxDirection === 'sales'
      ? settings.salesTaxReferences
      : settings.taxReferences
    : {}
  const taxRulesKey =
    taxDirection === 'sales' ? 'salesTaxReferences' : 'taxReferences'
  const availableSignatures = [
    ...new Set(result.items.flatMap((d) => d.taxSignatures)),
  ].filter((k) => k !== 'UNKNOWN')
  const previewIds = preview?.items.map((d) => d.id) ?? []
  const updateSetting = <K extends keyof MekanoSettings>(
    key: K,
    value: MekanoSettings[K],
  ) => {
    setSettings((v) => (v ? { ...v, [key]: value } : v))
    setPreview(null)
  }
  const saveClassification = (
    mode: 'party' | 'document',
    classification: MekanoClassification,
    accountCode: string | null,
    kind: string,
  ) => {
    if (!editing) return
    void run(async () => {
      if (mode === 'party')
        await saveMekanoParty({
          partyNit: editing.partyNit,
          partyName: editing.partyName,
          classification,
          accountCode,
        })
      else
        await saveMekanoOverride(editing.id, {
          classification,
          accountCode,
          documentKind: kind,
        })
      if (mounted.current) setEditing(null)
      saved(
        mode === 'party'
          ? 'Clasificación guardada para este tercero en esta empresa.'
          : 'Corrección guardada para este documento.',
      )
    })
  }
  return (
    <main className="mekano-page">
      <PageHeader
        eyebrow="Producto Jarvis"
        title="Plantilla Mekano"
        description="Clasifica terceros, configura tus referencias y prepara el Excel para Mekano."
      />
      {error && <ErrorMessage message={error} />}
      {notice && <SuccessMessage message={notice} />}
      {loading && <LoadingIndicator message="Cargando Plantilla Mekano…" />}
      {status && (
        <section className="mekano-card mekano-product">
          <div>
            <strong>
              {formatCop(status.product.priceCop)} / año por empresa
            </strong>
            <p>
              {status.enabled
                ? `Activo hasta ${new Date(status.expiresAt!).toLocaleDateString('es-CO')}`
                : status.canRead
                  ? 'Producto vencido o inactivo. Puedes consultar tu configuración.'
                  : 'Activa este producto para preparar tus archivos de Mekano.'}
            </p>
          </div>
          {!status.enabled && (
            <a
              className="mekano-link"
              href={WHATSAPP_SUPPORT_HREF}
              target="_blank"
              rel="noreferrer"
            >
              Solicitar {status.canRead ? 'renovación' : 'activación'}
            </a>
          )}
        </section>
      )}
      {status?.canRead && configuration && (
        <>
          <nav className="mekano-tabs" aria-label="Plantilla Mekano">
            {(
              [
                ['documents', 'Exportar Excel'],
                ['parties', 'Terceros'],
                ['accounts', 'Cuentas'],
                ['settings', 'Parámetros'],
                ['history', 'Historial'],
              ] as const
            ).map(([id, label]) => (
              <Button
                key={id}
                variant={tab === id ? 'primary' : 'ghost'}
                aria-pressed={tab === id}
                disabled={busy}
                onClick={() => setTab(id)}
              >
                {label}
              </Button>
            ))}
          </nav>
          {tab === 'documents' && (
            <section className="mekano-card">
              <div className="mekano-heading">
                <div>
                  <h2>Documentos descargados</h2>
                  <p>
                    Usa los documentos disponibles en Tu token. La exportación
                    no realiza nuevas consultas a la DIAN.
                  </p>
                </div>
                <Link to="/tu-token">Ir a Tu token</Link>
              </div>
              <div className="mekano-form mekano-filters">
                <label>
                  Buscar
                  <input
                    value={filters.search}
                    placeholder="Factura, tercero o NIT"
                    onChange={(e) =>
                      setFilters((v) => ({ ...v, search: e.target.value }))
                    }
                  />
                </label>
                <label>
                  Desde
                  <input
                    type="date"
                    value={filters.from}
                    onChange={(e) =>
                      setFilters((v) => ({ ...v, from: e.target.value }))
                    }
                  />
                </label>
                <label>
                  Hasta
                  <input
                    type="date"
                    value={filters.to}
                    onChange={(e) =>
                      setFilters((v) => ({ ...v, to: e.target.value }))
                    }
                  />
                </label>
                <Button
                  disabled={busy}
                  onClick={() => {
                    setApplied({ ...filters })
                    setPage(1)
                    setSelected([])
                    setPreview(null)
                  }}
                >
                  Buscar
                </Button>
              </div>
              <div className="mekano-actions">
                <span>
                  {result.total} documentos · {selected.length} seleccionados
                </span>
                {selected.length > 0 && (
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      setSelected([])
                      setPreview(null)
                    }}
                  >
                    Limpiar selección
                  </Button>
                )}
                <Button
                  disabled={disabled || !selected.length}
                  onClick={() =>
                    void run(async () => {
                      const data = await previewMekano(selected)
                      if (mounted.current) setPreview(data)
                    })
                  }
                >
                  Revisar selección
                </Button>
              </div>
              <div className="mekano-table-wrap">
                <table className="mekano-table">
                  <thead>
                    <tr>
                      <th>
                        <input
                          aria-label="Seleccionar documentos de esta página"
                          type="checkbox"
                          checked={
                            result.items.length > 0 &&
                            result.items.every((d) => selected.includes(d.id))
                          }
                          onChange={(e) => {
                            setPreview(null)
                            setSelected((v) =>
                              e.target.checked
                                ? [
                                    ...new Set([
                                      ...v,
                                      ...result.items.map((d) => d.id),
                                    ]),
                                  ]
                                : v.filter(
                                    (id) =>
                                      !result.items.some((d) => d.id === id),
                                  ),
                            )
                          }}
                        />
                      </th>
                      <th>Documento</th>
                      <th>Tercero</th>
                      <th>Clasificación</th>
                      <th>Total</th>
                      <th>Revisión</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.items.map((doc) => (
                      <tr key={doc.id}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Seleccionar ${doc.invoiceNumber}`}
                            checked={selected.includes(doc.id)}
                            onChange={() => toggle(doc.id)}
                          />
                        </td>
                        <td>
                          <strong>{doc.invoiceNumber}</strong>
                          <small>
                            {doc.issueDate} ·{' '}
                            {doc.direction === 'ISSUED'
                              ? 'Emitido'
                              : doc.direction === 'RECEIVED'
                                ? 'Recibido'
                                : 'Revisar empresa'}
                          </small>
                          {doc.exported && (
                            <small>
                              Exportado: {doc.exported.document_type}{' '}
                              {doc.exported.prefix} {doc.exported.number}
                            </small>
                          )}
                        </td>
                        <td>
                          {doc.partyName}
                          <small>{doc.partyNit}</small>
                        </td>
                        <td>
                          {classificationLabel(doc.classification)}
                          {doc.accountCode && (
                            <small>Cuenta {doc.accountCode}</small>
                          )}
                          {doc.overridden && (
                            <small>Corrección individual</small>
                          )}
                        </td>
                        <td>{formatCop(doc.total)}</td>
                        <td>
                          {doc.issues.length ? (
                            <ul className="mekano-issues">
                              {doc.issues.map((i) => (
                                <li key={i}>{i}</li>
                              ))}
                            </ul>
                          ) : (
                            <span className="mekano-ready">
                              Listo para exportar
                            </span>
                          )}
                        </td>
                        <td>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={disabled}
                            onClick={() => setEditing(doc)}
                          >
                            Clasificar
                          </Button>
                          {doc.overridden && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={disabled}
                              onClick={() =>
                                void run(async () => {
                                  await saveMekanoOverride(doc.id, {
                                    reset: true,
                                  })
                                  saved(
                                    'Se aplicará nuevamente la regla del tercero.',
                                  )
                                })
                              }
                            >
                              Usar regla del tercero
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!result.items.length && !loading && (
                <p>
                  No hay documentos con estos filtros. Primero descarga los
                  documentos desde Tu token.
                </p>
              )}
              {shouldShowTablePagination(result.total, result.limit) && (
                <div className="mekano-actions">
                  <Button
                    variant="outline"
                    disabled={busy || result.page <= 1}
                    onClick={() => setPage(result.page - 1)}
                  >
                    Anterior
                  </Button>
                  <span>
                    Página {result.page} de{' '}
                    {Math.ceil(result.total / result.limit)}
                  </span>
                  <Button
                    variant="outline"
                    disabled={
                      busy || result.page * result.limit >= result.total
                    }
                    onClick={() => setPage(result.page + 1)}
                  >
                    Siguiente
                  </Button>
                </div>
              )}
              {preview && (
                <section className="mekano-preview">
                  <h3>Revisión de la selección</h3>
                  <p>
                    {preview.documentCount} documentos · {preview.rowCount}{' '}
                    filas.{' '}
                    {preview.ready
                      ? 'La selección está lista.'
                      : 'Resuelve los pendientes para descargar.'}
                  </p>
                  {preview.items
                    .filter((d) => d.issues.length)
                    .map((doc) => (
                      <div key={doc.id}>
                        <strong>
                          {doc.invoiceNumber} · {doc.partyName}
                        </strong>
                        <ul>
                          {doc.issues.map((i) => (
                            <li key={i}>{i}</li>
                          ))}
                        </ul>
                        <Button
                          variant="outline"
                          disabled={disabled}
                          onClick={() => setEditing(doc)}
                        >
                          Clasificar documento
                        </Button>
                      </div>
                    ))}
                  {preview.ready && (
                    <>
                      <p>
                        Se reservan consecutivos internos. Los documentos ya
                        exportados conservan su número; evita cargarlos dos
                        veces en Mekano.
                      </p>
                      <Button
                        disabled={disabled}
                        onClick={() =>
                          void run(async () => {
                            const blob = await exportMekano(previewIds)
                            if (!mounted.current) return
                            triggerBrowserDownload(
                              blob,
                              'plantilla-mekano.xlsx',
                            )
                            saved(
                              'Excel generado. Verifica la carga con tu contador.',
                            )
                          })
                        }
                      >
                        {busy ? 'Generando…' : 'Descargar plantilla Mekano'}
                      </Button>
                    </>
                  )}
                </section>
              )}
            </section>
          )}
          {tab === 'parties' && (
            <section className="mekano-card">
              <h2>Clasificaciones guardadas</h2>
              <p>
                Las reglas pertenecen a esta empresa. Puedes corregir un
                documento sin cambiar las próximas descargas.
              </p>
              <label className="mekano-search">
                Buscar tercero
                <input
                  value={partySearch}
                  onChange={(e) => setPartySearch(e.target.value)}
                />
              </label>
              <div className="mekano-table-wrap">
                <table className="mekano-table">
                  <thead>
                    <tr>
                      <th>Tercero</th>
                      <th>Identificación</th>
                      <th>Clasificación</th>
                      <th>Cuenta</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {configuration.rules
                      .filter((r) =>
                        `${r.party_name} ${r.party_nit}`
                          .toLowerCase()
                          .includes(partySearch.toLowerCase()),
                      )
                      .map((rule) => (
                        <tr key={rule.party_nit}>
                          <td>{rule.party_name}</td>
                          <td>{rule.party_nit}</td>
                          <td>{classificationLabel(rule.classification)}</td>
                          <td>{rule.account_code ?? '—'}</td>
                          <td>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={disabled}
                              onClick={() =>
                                setEditing({
                                  id: '',
                                  invoiceNumber: 'Regla del tercero',
                                  cufe: '',
                                  issueDate: null,
                                  total: 0,
                                  partyNit: rule.party_nit,
                                  partyName: rule.party_name,
                                  direction: null,
                                  classification: rule.classification,
                                  accountCode: rule.account_code,
                                  overridden: false,
                                  documentKind: 'INVOICE',
                                  documentType: '',
                                  taxSignatures: [],
                                  issues: [],
                                  rows: [],
                                })
                              }
                            >
                              Editar
                            </Button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              {!configuration.rules.length && (
                <p>
                  Clasifica un tercero desde Exportar Excel para guardar su
                  regla.
                </p>
              )}
            </section>
          )}
          {tab === 'accounts' && (
            <section className="mekano-card">
              <h2>Cuentas y referencias para gastos</h2>
              <p>
                Agregar cuentas está incluido. El código y la referencia deben
                estar configurados en Mekano por tu contador.
              </p>
              <div className="mekano-form mekano-grid">
                <label>
                  Código contable
                  <input
                    maxLength={30}
                    value={account.code}
                    disabled={disabled || accountEditing}
                    onChange={(e) =>
                      setAccount((v) => ({ ...v, code: e.target.value }))
                    }
                  />
                </label>
                <label>
                  Nombre
                  <input
                    maxLength={150}
                    value={account.name}
                    disabled={disabled}
                    onChange={(e) =>
                      setAccount((v) => ({ ...v, name: e.target.value }))
                    }
                  />
                </label>
                <label>
                  Referencia de Mekano
                  <input
                    maxLength={20}
                    value={account.reference}
                    disabled={disabled}
                    onChange={(e) =>
                      setAccount((v) => ({ ...v, reference: e.target.value }))
                    }
                  />
                </label>
                <label className="mekano-check">
                  <input
                    type="checkbox"
                    checked={account.active}
                    disabled={disabled}
                    onChange={(e) =>
                      setAccount((v) => ({ ...v, active: e.target.checked }))
                    }
                  />
                  Cuenta activa
                </label>
              </div>
              <div className="mekano-actions">
                <Button
                  disabled={
                    disabled ||
                    !account.code.trim() ||
                    !account.name.trim() ||
                    !account.reference.trim()
                  }
                  onClick={() =>
                    void run(async () => {
                      await saveMekanoAccount(account)
                      if (mounted.current) {
                        setAccount(emptyAccount())
                        setAccountEditing(false)
                      }
                      saved('Cuenta guardada.')
                    })
                  }
                >
                  {accountEditing ? 'Guardar cuenta' : 'Agregar cuenta'}
                </Button>
                {accountEditing && (
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      setAccount(emptyAccount())
                      setAccountEditing(false)
                    }}
                  >
                    Cancelar edición
                  </Button>
                )}
              </div>
              <label className="mekano-search">
                Buscar cuenta
                <input
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                />
              </label>
              <div className="mekano-table-wrap">
                <table className="mekano-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Nombre</th>
                      <th>Referencia</th>
                      <th>Estado</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {configuration.accounts
                      .filter((a) =>
                        `${a.code} ${a.name} ${a.reference}`
                          .toLowerCase()
                          .includes(accountSearch.toLowerCase()),
                      )
                      .map((a) => (
                        <tr key={a.code}>
                          <td>{a.code}</td>
                          <td>{a.name}</td>
                          <td>{a.reference}</td>
                          <td>{a.active ? 'Activa' : 'Inactiva'}</td>
                          <td>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={disabled}
                              onClick={() => {
                                setAccount({ ...a })
                                setAccountEditing(true)
                              }}
                            >
                              Editar
                            </Button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {tab === 'settings' && settings && (
            <section className="mekano-card">
              <h2>Parámetros de la empresa</h2>
              <p>
                Confirma estos códigos con tu contador antes de exportar. Los
                valores iniciales son ejemplos de la plantilla.
              </p>
              <div className="mekano-form mekano-grid">
                {(
                  [
                    ['prefix', 'Prefijo', 5],
                    ['warehouse', 'Bodega', 5],
                    ['costCenter', 'Centro', 5],
                    ['bankCode', 'Banco', 15],
                    ['seller', 'Vendedor', 15],
                    ['userCode', 'Usuario Mekano', 10],
                    ['scenario', 'Escenario', 10],
                  ] as const
                ).map(([key, label, max]) => (
                  <label key={key}>
                    {label}
                    <input
                      disabled={disabled}
                      maxLength={max}
                      value={settings[key]}
                      onChange={(e) => updateSetting(key, e.target.value)}
                    />
                  </label>
                ))}
                <label>
                  Siguiente número interno
                  <input
                    type="number"
                    min={1}
                    max={9999999999}
                    step={1}
                    disabled={disabled}
                    value={nextNumber}
                    onChange={(e) => setNextNumber(e.target.value)}
                  />
                </label>
              </div>
              <div className="mekano-form">
                {(
                  [
                    ['blocked', 'Generar comprobantes bloqueados'],
                    [
                      'valuesIncludeTax',
                      'UNITARIO incluye los impuestos de cada grupo',
                    ],
                    [
                      'withholdingsInMekano',
                      'El contador confirma que las retenciones se calculan y revisan en Mekano',
                    ],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="mekano-check">
                    <input
                      type="checkbox"
                      disabled={disabled}
                      checked={settings[key]}
                      onChange={(e) => updateSetting(key, e.target.checked)}
                    />
                    {label}
                  </label>
                ))}
              </div>
              <h3>Tipos de documento de Mekano</h3>
              <div className="mekano-form mekano-grid">
                {(Object.keys(operationLabels) as MekanoOperation[]).map(
                  (key) => (
                    <label key={key}>
                      {operationLabels[key]}
                      <input
                        maxLength={5}
                        disabled={disabled}
                        value={settings.documentTypes[key]}
                        onChange={(e) =>
                          updateSetting('documentTypes', {
                            ...settings.documentTypes,
                            [key]: e.target.value,
                          })
                        }
                      />
                    </label>
                  ),
                )}
              </div>
              <h3>Referencias de mercancía por impuestos</h3>
              <label className="mekano-search">
                Operación
                <select
                  disabled={disabled}
                  value={taxDirection}
                  onChange={(e) =>
                    setTaxDirection(e.target.value as typeof taxDirection)
                  }
                >
                  <option value="purchases">
                    Compras y documentos soporte
                  </option>
                  <option value="sales">Ventas</option>
                </select>
              </label>
              <p>
                Ejemplo de combinación: 01:19 corresponde a IVA 19 %. NONE
                identifica líneas sin impuestos informados. Usa la referencia
                confirmada por el contador.
              </p>
              <div className="mekano-form mekano-grid">
                <label>
                  Combinación de impuestos
                  <input
                    list="mekano-tax-signatures"
                    value={taxKey}
                    disabled={disabled}
                    onChange={(e) => setTaxKey(e.target.value)}
                    placeholder="01:19"
                  />
                  <datalist id="mekano-tax-signatures">
                    {availableSignatures.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </label>
                <label>
                  Referencia
                  <input
                    maxLength={20}
                    value={taxReference}
                    disabled={disabled}
                    onChange={(e) => setTaxReference(e.target.value)}
                  />
                </label>
                <Button
                  disabled={disabled || !taxKey.trim() || !taxReference.trim()}
                  onClick={() => {
                    updateSetting(taxRulesKey, {
                      ...taxRules,
                      [taxKey.trim()]: taxReference.trim(),
                    })
                    setTaxKey('')
                    setTaxReference('')
                  }}
                >
                  Agregar regla a los parámetros
                </Button>
              </div>
              <ul className="mekano-reference-list">
                {Object.entries(taxRules).map(([key, reference]) => (
                  <li key={key}>
                    <span>
                      {key} → {reference}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={disabled}
                      onClick={() => {
                        const entries = { ...taxRules }
                        delete entries[key]
                        updateSetting(taxRulesKey, entries)
                      }}
                    >
                      Quitar
                    </Button>
                  </li>
                ))}
              </ul>
              <Button
                disabled={disabled}
                onClick={() =>
                  void run(async () => {
                    await saveMekanoSettings(settings, Number(nextNumber))
                    saved('Parámetros confirmados y guardados.')
                  })
                }
              >
                Confirmar y guardar parámetros
              </Button>
            </section>
          )}
          {tab === 'history' && (
            <section className="mekano-card">
              <h2>Últimas exportaciones</h2>
              <p>
                Este historial confirma la generación del archivo; verifica en
                Mekano cuáles documentos ya cargaste.
              </p>
              <div className="mekano-table-wrap">
                <table className="mekano-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Documentos</th>
                      <th>Filas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.id}>
                        <td>
                          {new Date(h.created_at).toLocaleString('es-CO')}
                        </td>
                        <td>{h.document_count}</td>
                        <td>{h.row_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!history.length && <p>Todavía no hay exportaciones.</p>}
            </section>
          )}
        </>
      )}
      {editing && (
        <Modal
          isOpen
          labelledBy="mekano-classification-title"
          onClose={() => setEditing(null)}
          busy={busy}
        >
          <h2 id="mekano-classification-title">Clasificación para Mekano</h2>
          <ClassificationEditor
            doc={editing}
            accounts={configuration?.accounts ?? []}
            disabled={disabled}
            onSave={saveClassification}
          />
        </Modal>
      )}
    </main>
  )
}

export default function MekanoTemplatePage() {
  const { user } = useAuth()
  return <MekanoWorkspace key={user?.company?.id ?? 'no-company'} />
}
