import { describe, expect, it } from 'vitest'
import { buildPdf, catalog, coverage, defaults, totals, validation, type QuotationItem } from './quotationEngine.js'

const item = (id: string): QuotationItem => {
  const product = catalog.find(entry => entry.id === id)!
  return { ...product, qty: 1, benefits: product.benefits.map(text => ({ text, on: true })) }
}
describe('cotizador comercial del archivo original', () => {
  it('conserva los 29 productos y los 50 documentos iniciales', () => {
    expect(catalog).toHaveLength(29)
    expect(item('fe')).toMatchObject({ price: 139900, docs: 50 })
    expect(coverage([item('fe'), item('docs250')], defaults())).toContain('300 documentos de facturación.')
  })
  it('aplica descuento antes del impuesto y conserva los obsequios sin costo', () => {
    const form = { ...defaults(), discountType: 'percent', discount: '10', tax: '19', bonus: '20' }
    expect(totals([item('fe')], form)).toEqual({ subtotal: 139900, discount: 13990, net: 125910, tax: 23923, total: 149833 })
    expect(coverage([item('fe')], form)[0]).toContain('70 documentos')
  })
  it('valida planes duplicados, recargas incompatibles y el destino del QR', () => {
    const form = { ...defaults(), client: 'Cliente', date: '2026-12-10' }
    expect(validation([item('fe'), item('combo')], form).join(' ')).toContain('duplicados')
    expect(validation([item('unlimited'), item('docs250')], form).join(' ')).toContain('Retira las recargas')
    expect(validation([item('fe')], { ...form, payAccount: 'otra-cuenta' }).join(' ')).toContain('Desmarca el QR')
  })
  it('genera un PDF autónomo con logo, QR, cliente y beneficios sin usar HTML ni red', () => {
    const form = { ...defaults(), client: 'Cliente de prueba', number: 'JAR-TEST-001', date: '2026-12-10' }
    expect(validation([item('fe')], form)).toEqual([])
    const pdf = Buffer.from(buildPdf({ f: form, items: [item('fe')] })).toString('latin1')
    expect(pdf).toMatch(/^%PDF-1\.4/)
    expect(pdf).toContain('Cliente de prueba')
    expect(pdf).toContain('JAR-TEST-001')
    expect(pdf).toContain('/PaymentQR')
    expect(pdf).toContain('%%EOF')
  })
})
