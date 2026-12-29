import { expect, it } from 'vitest'
import type { JarvisTercero } from '../types/jarvis'
import { entityTypeFromDocumentType, terceroToForm } from './jarvisTerceroForm'

const tercero: JarvisTercero = {
  id: 'third-1', document_type: 'CC', document_number: '1016100663', name: 'Cliente',
  check_digit: null, entity_type: 'natural_person', tax_regime: 'common',
  tax_responsibility: 'O-13', municipality_id: 500, type_regime_id: 1,
  email: 'cliente@example.com', phone: '3001234567', address: 'Calle 1',
  created_at: '', updated_at: '',
}

it.each([true, false, null, undefined])('preserva la residencia fiscal %s al editar sin inferirla del documento', (is_non_resident) => {
  expect(terceroToForm({ ...tercero, document_type: '50', is_non_resident }).is_non_resident).toBe(is_non_resident ?? null)
})

it('precarga los datos fiscales y de contacto sin reemplazarlos por valores predeterminados', () => {
  expect(terceroToForm(tercero)).toMatchObject({
    document_type: 'CC', document_number: '1016100663', name: 'Cliente',
    entity_type: 'natural_person', tax_regime: 'common', tax_responsibility: 'O-13',
    municipality_id: 500, type_regime_id: 1, email: 'cliente@example.com',
    phone: '3001234567', address: 'Calle 1',
  })
})

it('permite editar campos vacíos sin enviar metadatos del registro', () => {
  const form = terceroToForm({ ...tercero, email: null, phone: null, address: null, entity_type: null })
  expect(form).toMatchObject({ email: '', phone: '', address: '', check_digit: '' })
  expect(form.entity_type).toBeUndefined()
  expect(form).not.toHaveProperty('id')
  expect(form).not.toHaveProperty('created_at')
})

it('infiere persona jurídica para NIT y persona natural para cédula', () => {
  expect(entityTypeFromDocumentType('NIT')).toBe('legal_entity')
  expect(entityTypeFromDocumentType('CC')).toBe('natural_person')
  expect(entityTypeFromDocumentType('CE')).toBe('natural_person')
  expect(entityTypeFromDocumentType('PA')).toBe('natural_person')
})

it('preserva los tipos adicionales del catálogo al editar un tercero', () => {
  expect(terceroToForm({ ...tercero, document_type: '48' }).document_type).toBe('48')
  expect(terceroToForm({ ...tercero, document_type: '13' }).document_type).toBe('CC')
})

it('conserva el identificador NextPyme al editar, incluso si el código visible es distinto', () => {
  const form = terceroToForm({ ...tercero, document_type: '48', type_document_identification_id: 808 })
  expect(form.type_document_identification_id).toBe(808)
  expect(form.document_type).toBe('48')
})

