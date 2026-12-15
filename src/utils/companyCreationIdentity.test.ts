import { expect, it } from 'vitest'
import { companyCreationName, defaultCompanyPersonType, emptyCompanyPersonalNames } from './companyCreationIdentity'

it('usa persona jurídica por defecto con NIT y natural con cédula', () => {
  expect(defaultCompanyPersonType('NIT')).toBe('LEGAL_ENTITY')
  expect(defaultCompanyPersonType('CC')).toBe('NATURAL_PERSON')
})
it('conserva el nombre de empresa con NIT aunque antes se hayan escrito nombres personales', () => {
  expect(companyCreationName('NIT', '  Jarvis  Colombia S.A.S. ', { firstName: 'Laura', secondName: '', firstSurname: 'Pérez', secondSurname: '' })).toBe('Jarvis Colombia S.A.S.')
})
it('guarda el nombre completo de la persona en su orden, conservando tildes y nombres compuestos', () => {
  expect(companyCreationName('CC', 'Empresa anterior', { firstName: ' María ', secondName: ' del   Carmen ', firstSurname: ' Pérez ', secondSurname: ' Gómez ' })).toBe('María del Carmen Pérez Gómez')
})
it('permite omitir el segundo nombre y el segundo apellido', () => {
  expect(companyCreationName('CC', '', { firstName: 'José', secondName: '', firstSurname: 'Silva', secondSurname: '' })).toBe('José Silva')
})
it.each([
  { ...emptyCompanyPersonalNames(), firstName: 'Laura', secondSurname: 'Pérez' },
  { ...emptyCompanyPersonalNames(), secondName: 'Laura', firstSurname: 'Pérez' },
])('exige primer nombre y primer apellido para una cédula: %j', names => {
  expect(companyCreationName('CC', 'Nombre de empresa anterior', names)).toBe('')
})
