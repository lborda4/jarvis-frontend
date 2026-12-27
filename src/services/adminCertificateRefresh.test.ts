import { beforeEach, expect, it, vi } from 'vitest'
import { refreshAdminCompanyCertificate } from './adminService'
import { invalidateQueryCache, peekCachedQuery, setCachedQuery } from './queryCache'
import type { CreateAdminCompanyResponse } from '../types/admin'

const { post } = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock('./apiClient', () => ({ apiClient: { post } }))
beforeEach(() => { post.mockReset(); invalidateQueryCache() })

it('solicita la actualización al backend de la empresa y descarta las lecturas antiguas tras guardar', async () => {
  const result = { company: { id: 'company/a', subscriptionDueDate: '2027-12-27', integrations: [] } } as unknown as CreateAdminCompanyResponse
  setCachedQuery('admin:companies', { items: ['old'] })
  setCachedQuery('admin:company-details:company/a', { company: 'old' })
  setCachedQuery('advisor:dashboard', { items: ['old'] })
  post.mockResolvedValue({ data: result })
  expect(await refreshAdminCompanyCertificate('company/a')).toEqual(result)
  expect(post).toHaveBeenCalledWith('/admin/companies/company%2Fa/nextpyme/certificate/refresh', {})
  for (const key of ['admin:companies', 'admin:company-details:company/a', 'advisor:dashboard']) expect(peekCachedQuery(key)).toBeUndefined()
})

it('propaga el error y conserva el vencimiento anterior si la actualización no se confirma', async () => {
  const previous = { subscriptionDueDate: '2027-01-01' }
  setCachedQuery('admin:company-details:company', previous)
  post.mockRejectedValue(new Error('NextPyme no devolvió una fecha válida.'))
  await expect(refreshAdminCompanyCertificate('company')).rejects.toThrow('NextPyme no devolvió una fecha válida.')
  expect(peekCachedQuery('admin:company-details:company')).toEqual(previous)
})

it.each([
  ['CERTIFICATE_LOOKUP_FAILED', 'revisa los registros del backend'],
  ['CERTIFICATE_SAVE_FAILED', 'Revisa el backend y sus migraciones'],
])('presenta una indicación segura para %s sin exponer el error interno', async (code, message) => {
  post.mockRejectedValue({ isAxiosError: true, response: { status: 502, data: { code, message: 'private remote body and credentials' } } })
  await expect(refreshAdminCompanyCertificate('company')).rejects.toThrow(message)
})

it.each([
  ['AUTHORIZATION', 401, 'rechazada por autorización'],
  ['NOT_FOUND', 404, 'HTTP 404'],
  ['HTTP_ERROR', 503, 'HTTP 503'],
  ['INVALID_RESPONSE', 200, 'no devolvió una fecha de certificado en el formato esperado'],
  ['NETWORK_ERROR', undefined, 'No se recibió respuesta'],
  ['INVALID_NIT', undefined, 'NIT guardado'],
  ['PROVIDER_REJECTED', 200, 'rechazó la consulta (success: false)'],
  ['CERTIFICATE_NOT_FOUND', 200, 'no encuentra el certificado'],
  ['COMPANY_NOT_FOUND', 200, 'no encuentra la empresa'],
  ['RATE_LIMIT', 200, 'límite de consultas'],
])('distingue %s de un token inválido y oculta las respuestas privadas', async (certificateReason, upstreamStatus, message) => {
  post.mockRejectedValue({ isAxiosError: true, response: { status: 502, data: { code: 'CERTIFICATE_LOOKUP_FAILED', certificateReason, upstreamStatus, message: 'private-response' } } })
  await expect(refreshAdminCompanyCertificate('company')).rejects.toThrow(String(message))
})
