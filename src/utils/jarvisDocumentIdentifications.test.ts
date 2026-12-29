import { expect, it } from 'vitest'
import { documentIdentificationOptions, documentIdentificationValue, documentIdentificationName } from './jarvisDocumentIdentifications'

it('pone NIT primero y conserva todos los tipos devueltos con sus códigos e IDs distintos', () => {
  const rows = [{ id: 303, code: '13', name: 'Cédula' }, { id: 999, code: '11', name: 'Registro civil' }, { id: 606, code: '31', name: 'NIT' }, { id: 808, code: '48', name: 'PPT' }]
  const options = documentIdentificationOptions(rows)
  expect(options.map(row => row.value)).toEqual(['NIT', 'CC', '11', '48'])
  expect(options.map(row => row.id)).toEqual([606, 303, 999, 808])
  expect(options[3].label).toBe('48 — PPT')
})
it('conserva alias históricos y tipos sin código mediante una referencia explícita al ID', () => {
  expect(documentIdentificationValue({ id: 52, name: 'Otro' })).toBe('NEXT:52')
  expect(documentIdentificationValue({ id: 505, code: '22', name: 'Extranjería' })).toBe('CE')
})

it('muestra el nombre del catálogo por ID y no confunde el identificador con el código', () => {
  const rows = [{ id: 808, code: '42', name: 'Documento de identificación extranjero' }]
  expect(documentIdentificationName({ document_type: 'NIT', type_document_identification_id: 808 }, rows)).toBe('Documento de identificación extranjero')
  expect(documentIdentificationName({ document_type: '42' }, rows)).toBe('Documento de identificación extranjero')
})
it('conserva nombres históricos y no muestra códigos numéricos desconocidos', () => {
  expect(documentIdentificationName({ document_type: 'CC' }, [])).toBe('Cédula de ciudadanía')
  expect(documentIdentificationName({ document_type: '42' }, [])).toBe('Tipo de documento no disponible')
  expect(documentIdentificationName({ document_type: 'NIT', type_document_identification_id: 999 }, [])).toBe('Tipo de documento no disponible')
})
