import { expect, it } from 'vitest'
import { getApiErrorMessage } from './apiClient'

const checkDigitHelp = 'El tercero con NIT debe tener un dígito de verificación (DV) válido. Revisa y completa o corrige el DV en los datos del tercero y vuelve a enviar la factura.'

it.each([400, 502])('explica el rechazo por DV en HTTP %s', status => {
  const message = 'La DIAN rechazó la factura: Regla: FAK24a, Rechazo: Rechazo si el atributo @schemeName es 31 y no se informa el DV | Regla: FAK24, Rechazo: DV no corresponde al NIT informado | Regla: RUT01, Notificación: La validación del estado del RUT próximamente estará disponible.'
  expect(getApiErrorMessage({ isAxiosError: true, response: { status, data: { message } } }, 'No se pudo enviar.')).toBe(checkDigitHelp)
})

it.each(['FAK24', 'FAK24a'])('reconoce la regla %s por separado, incluso en mensajes de validación en lista', rule => {
  const error = { isAxiosError: true, response: { status: 502, data: { message: [`Regla: ${rule}, Rechazo: DV inválido`] } } }
  expect(getApiErrorMessage(error, 'No se pudo enviar.')).toBe(checkDigitHelp)
})

it.each(['Regla: RUT01, Notificación: Validación pendiente.', 'Regla: FAK240, Otro rechazo.', 'Regla: FAK24abc, Otro rechazo.', 'Internal Server Error', 'FAK24', null, { detail: 'Regla: FAK24' }])('no confunde otros errores con un rechazo por DV: %s', message => {
  const error = { isAxiosError: true, response: { status: 502, data: { message } } }
  expect(getApiErrorMessage(error, 'No se pudo enviar.')).toContain('comunícate con soporte')
})

it.each([500, 502, 503])('muestra ayuda sin detalles técnicos para HTTP %s', status => {
  const error = { isAxiosError: true, response: { status, data: { message: 'Internal Server Error', error: 'SQLSTATE[23505]' } } }
  expect(getApiErrorMessage(error, 'No se pudo completar.')).toBe('Ha ocurrido un error. Inténtalo más tarde o comunícate con soporte.')
})
it('conserva las validaciones que el usuario sí puede corregir', () => {
  expect(getApiErrorMessage({ isAxiosError: true, response: { status: 400, data: { message: 'Ingresa el correo del empleado.' } } }, 'Intenta nuevamente.')).toBe('Ingresa el correo del empleado.')
})
it('no muestra códigos HTTP ni páginas de error cuando no hay mensaje JSON', () => {
  expect(getApiErrorMessage({ isAxiosError: true, response: { status: 404, data: 'Cannot GET /private' } }, 'No se pudo cargar la información.')).toBe('No se pudo cargar la información.')
})
it('identifica la consulta RADIAN fallida sin mostrar el mensaje privado del gateway', () => {
  const error = { isAxiosError: true, response: { status: 502, data: { code: 'RADIAN_TIMEOUT', message: 'private-token' } } }
  expect(getApiErrorMessage(error, 'No se pudo completar.')).toBe('La consulta RADIAN tardó demasiado. Intenta nuevamente en unos segundos.')
})
