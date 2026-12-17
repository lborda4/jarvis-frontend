import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateRecoveryXml } from './reconcile-issued-sales-invoice.mjs'
const expected = { prefix: 'FVJ', number: '14', issuerNit: '900123456-7', buyerNit: '800123456' }
const cufe = 'a'.repeat(96)
const xml = `<Invoice><ID>FVJ14</ID><UUID>${cufe}</UUID><ProfileExecutionID>1</ProfileExecutionID><AccountingSupplierParty><Party><PartyTaxScheme><CompanyID>900123456</CompanyID></PartyTaxScheme></Party></AccountingSupplierParty><AccountingCustomerParty><Party><PartyTaxScheme><CompanyID>800123456</CompanyID></PartyTaxScheme></Party></AccountingCustomerParty></Invoice>`
test('recupera el CUFE solo del mismo documento, emisor, cliente y ambiente', () => {
  assert.equal(validateRecoveryXml(xml, expected), cufe)
  for (const invalid of [
    { ...expected, number: '15' }, { ...expected, issuerNit: '900999999' },
    { ...expected, buyerNit: '800999999' }, { ...expected, buyerNit: '' },
  ]) assert.throws(() => validateRecoveryXml(xml, invalid))
  assert.throws(() => validateRecoveryXml(xml.replace('<ProfileExecutionID>1', '<ProfileExecutionID>2'), expected))
  assert.throws(() => validateRecoveryXml(xml.replace(cufe, 'invalid'), expected))
  assert.throws(() => validateRecoveryXml('<!DOCTYPE Invoice>' + xml, expected))
})

test('exige que el CUFE del XML coincida con el proporcionado para la conciliación', () => {
  assert.equal(validateRecoveryXml(xml, { ...expected, cufe: cufe.toUpperCase() }), cufe)
  assert.throws(() => validateRecoveryXml(xml, { ...expected, cufe: 'b'.repeat(96) }), /CUFE del XML no corresponde/)
})
