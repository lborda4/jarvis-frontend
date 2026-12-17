// Recover an already accepted invoice after a lost issuance response. Default: read only.
// node scripts/reconcile-issued-sales-invoice.mjs --company UUID --prefix FVJ --number 14 --cufe CUFE
// Add --apply only after reviewing the dry run. Uses the sibling backend's production config.
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const backend = fileURLToPath(new URL('../../jarvis-backend/', import.meta.url))
const require = createRequire(path.join(backend, 'package.json'))
const { XMLParser, XMLValidator } = require('fast-xml-parser')
const parser = new XMLParser({ removeNSPrefix: true, ignoreAttributes: false, parseTagValue: false })
const text = value => typeof value === 'object' && value !== null ? text(value['#text']) : String(value ?? '').trim()
const nit = value => text(value).replace(/[.\s]/g, '').replace(/-\d$/, '')

export function validateRecoveryXml(xml, expected) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true) throw new Error('XML inválido.')
  const root = parser.parse(xml)
  const invoice = root.Invoice
  if (!invoice || Array.isArray(invoice)) throw new Error('El archivo no contiene una factura de venta.')
  const cufe = text(invoice.UUID)
  if (!/^[a-f0-9]{96}$/i.test(cufe)) throw new Error('El XML no contiene un CUFE válido.')
  if (expected.cufe && cufe.toLowerCase() !== expected.cufe.toLowerCase()) throw new Error('El CUFE del XML no corresponde al solicitado.')
  if (text(invoice.ID) !== `${expected.prefix}${expected.number}`) throw new Error('El número del XML no corresponde a la reserva.')
  const issuer = invoice.AccountingSupplierParty?.Party?.PartyTaxScheme?.CompanyID
  const buyer = invoice.AccountingCustomerParty?.Party?.PartyTaxScheme?.CompanyID
  if (nit(issuer) !== nit(expected.issuerNit)) throw new Error('El emisor del XML no corresponde a la empresa.')
  if (!nit(expected.buyerNit) || nit(buyer) !== nit(expected.buyerNit)) throw new Error('El cliente del XML no corresponde al borrador.')
  if (text(invoice.ProfileExecutionID) !== '1') throw new Error('El XML no corresponde al ambiente de producción.')
  return cufe
}

async function run() {
  const args = process.argv.slice(2)
  const option = name => args[args.indexOf(name) + 1]
  const companyId = option('--company'), prefix = option('--prefix'), number = option('--number')
  const requestedCufe = args.includes('--cufe') ? option('--cufe') : undefined
  if (requestedCufe !== undefined && !/^[a-f0-9]{96}$/i.test(requestedCufe)) throw new Error('El CUFE solicitado no es válido.')
  if (!args.includes('--company') || !/^[a-f0-9-]{36}$/i.test(companyId ?? '') || !args.includes('--prefix') || !/^[A-Za-z0-9]{1,30}$/.test(prefix ?? '') || !args.includes('--number') || !/^[1-9]\d*$/.test(number ?? '')) {
    throw new Error('Indica --company UUID --prefix PREFIJO --number CONSECUTIVO.')
  }
  const envPath = args.includes('--env-file') ? path.resolve(option('--env-file')) : path.join(backend, '.env.production')
  const env = { ...(existsSync(envPath) ? require('dotenv').parse(readFileSync(envPath)) : {}), ...process.env }
  const databaseUrl = env.DATABASE_URL
  const baseUrl = (env.NEXTPYME_BASE_URL?.trim() || 'https://api.nextpyme.plus/api/ubl2.1').replace(/\/+$/, '')
  if (!databaseUrl) throw new Error('Falta DATABASE_URL de producción. Configúrala en el entorno o usa --env-file RUTA.')
  const { Client } = require('pg')
  const axios = require('axios').default
  const db = new Client({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 })
  await db.connect()
  try {
    // Avoid credentials and source-request bytes in output. Scope every lookup to this issuer.
    const { rows: [company] } = await db.query('SELECT nit, next_pyme_token FROM companies WHERE id=$1', [companyId])
    const { rows: [reservation] } = await db.query(`SELECT r.draft_id, r.status, d.state
      FROM jarvis_document_number_reservations r JOIN jarvis_invoice_drafts d
        ON d.id=r.draft_id AND d.company_id=r.company_id AND d.document_kind=r.document_kind
      WHERE r.company_id=$1 AND r.document_kind='ELECTRONIC_INVOICE' AND r.prefix=$2 AND r.number=$3`, [companyId, prefix, number])
    if (!company?.next_pyme_token || !reservation) throw new Error('No se encontró la empresa con token y su borrador reservado.')
    if (!['UNCERTAIN', 'SENT'].includes(reservation.status)) throw new Error('La reserva no está pendiente de conciliación. No se modificó.')
    const { rows: existing } = await db.query(`SELECT id, cufe FROM jarvis_sales_invoices
      WHERE company_id=$1 AND document_kind='ELECTRONIC_INVOICE' AND prefix=$2 AND number IN ($3,$4)`, [companyId, prefix, number, prefix + number])
    if (existing.length) { console.log(JSON.stringify({ alreadyRegistered: true, invoice: prefix + number, historyId: existing[0].id })); return }
    const token = company.next_pyme_token.trim()
    const issuerNit = nit(company.nit)
    require('ts-node').register({ project: path.join(backend, 'tsconfig.json'), transpileOnly: true })
    const { extractNextPymeInvoiceXml } = require(path.join(backend, 'src/integration/jarvis/nextpyme/nextpyme-invoice-xml.helper.ts'))
    let xml
    if (requestedCufe) {
      const { data } = await axios.post(`${baseUrl}/xml/document/${encodeURIComponent(requestedCufe)}`, {}, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, timeout: 30000,
        maxContentLength: 10 * 1024 * 1024, maxRedirects: 0,
      })
      xml = extractNextPymeInvoiceXml(data)
    } else {
      const { data: bytes } = await axios.get(`${baseUrl}/download/${encodeURIComponent(issuerNit)}/FES-${prefix}${number}.xml`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/xml' }, timeout: 30000,
        responseType: 'arraybuffer', maxContentLength: 10 * 1024 * 1024, maxRedirects: 0,
      })
      xml = Buffer.from(bytes).toString('utf8')
    }
    const cufe = validateRecoveryXml(xml, { prefix, number, issuerNit, buyerNit: reservation.state.selectedCustomer?.document_number, cufe: requestedCufe })
    const { parseDianValidationResult } = require(path.join(backend, 'src/integration/jarvis/nextpyme/nextpyme-dian-validation.helper.ts'))
    const { mapInvoiceXmlToPurchaseInvoiceDownload } = require(path.join(backend, 'src/electronic-document/mappers/invoice-xml-to-purchase-invoice-download.mapper.ts'))
    const { data: confirmation } = await axios.post(`${baseUrl}/status/document/${encodeURIComponent(cufe)}`, {}, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, timeout: 20000,
    })
    if (parseDianValidationResult(confirmation)?.isValid !== true) throw new Error('La consulta no confirmó aceptación en DIAN. No se modificó el historial.')
    const invoice = mapInvoiceXmlToPurchaseInvoiceDownload(xml, reservation.draft_id, cufe)
    if (!invoice.issueDate || !invoice.buyer.name || !invoice.buyer.documentNumber || !Number.isFinite(invoice.total)) throw new Error('El XML no permite reconstruir el historial completo.')
    const issueTime = text(parser.parse(xml).Invoice.IssueTime)
    if (!/^\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/.test(issueTime)) throw new Error('El XML no contiene una hora de emisión válida.')
    const sentAt = `${invoice.issueDate}T${issueTime}${/(?:Z|[+-]\d{2}:\d{2})$/.test(issueTime) ? '' : '-05:00'}`
    if (!Number.isFinite(Date.parse(sentAt))) throw new Error('La fecha y hora del XML no son válidas.')
    const summary = { mode: args.includes('--apply') ? 'apply' : 'dry-run', invoice: prefix + number, companyId, draftId: reservation.draft_id, reservationStatus: reservation.status, cufe, issueDate: invoice.issueDate, currency: invoice.currency, total: invoice.total, dianAccepted: true }
    if (!args.includes('--apply')) { console.log(JSON.stringify(summary, null, 2)); return }
    await db.query('BEGIN')
    try {
      // Concurrent repair or a changed draft must not overwrite an issued document.
      const { rows: [locked] } = await db.query(`SELECT status FROM jarvis_document_number_reservations
        WHERE draft_id=$1 AND company_id=$2 AND document_kind='ELECTRONIC_INVOICE' AND prefix=$3 AND number=$4 FOR UPDATE`, [reservation.draft_id, companyId, prefix, number])
      if (!locked || !['UNCERTAIN', 'SENT'].includes(locked.status)) throw new Error('La reserva cambió durante la verificación.')
      const { rows: [saved] } = await db.query(`INSERT INTO jarvis_sales_invoices
        (company_id,document_kind,provider_id,prefix,number,issue_date,customer_name,customer_identification,currency,total,cufe,invoice_xml,sent_at)
        SELECT $1,'ELECTRONIC_INVOICE',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$13
        WHERE NOT EXISTS (SELECT 1 FROM jarvis_sales_invoices WHERE company_id=$1 AND document_kind='ELECTRONIC_INVOICE' AND prefix=$3 AND number IN ($4,$12))
        ON CONFLICT (company_id,document_kind,prefix,number) DO NOTHING RETURNING id`,
      [companyId, prefix + number, prefix, number, invoice.issueDate, invoice.buyer.name, invoice.buyer.documentNumber, invoice.currency, invoice.total, cufe, xml, prefix + number, sentAt])
      if (!saved) throw new Error('La factura ya tiene historial. No se sobrescribió.')
      await db.query(`UPDATE jarvis_document_number_reservations SET status='SENT',history_id=$3
        WHERE draft_id=$1 AND company_id=$2 AND document_kind='ELECTRONIC_INVOICE'`, [reservation.draft_id, companyId, saved.id])
      await db.query('COMMIT')
      console.log(JSON.stringify({ ...summary, historyId: saved.id }, null, 2))
    } catch (error) { await db.query('ROLLBACK'); throw error }
  } finally { await db.end() }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  run().catch(error => {
    // Axios errors contain authorization headers; never print their object/config/stack.
    const safe = error?.isAxiosError ? `La consulta externa falló (${error.code ?? error.response?.status ?? 'sin respuesta'}). No se emitió otra factura.` : error.message
    console.error(safe)
    process.exitCode = 1
  })
}
