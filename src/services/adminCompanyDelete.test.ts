import { beforeEach, expect, it, vi } from 'vitest'
import { deleteAdminCompany } from './adminService'
import { invalidateQueryCache, peekCachedQuery, setCachedQuery } from './queryCache'
const { remove } = vi.hoisted(() => ({ remove: vi.fn() }))
vi.mock('./apiClient', () => ({ apiClient: { delete: remove } }))
beforeEach(() => { remove.mockReset(); invalidateQueryCache() })
it('sends the selected company and confirmation NIT, then clears tenant and directory caches', async () => {
  remove.mockResolvedValue({ data: { deletedCompanyId: 'company/a' } })
  for (const key of ['auth:companies', 'admin:companies', 'admin:company-details:company/a', 'company:company/a:documents']) setCachedQuery(key, 'old')
  await deleteAdminCompany('company/a', '900123456')
  expect(remove).toHaveBeenCalledWith('/admin/companies/company%2Fa', { data: { confirmationNit: '900123456' } })
  for (const key of ['auth:companies', 'admin:companies', 'admin:company-details:company/a', 'company:company/a:documents']) expect(peekCachedQuery(key)).toBeUndefined()
})
it('keeps cached company data when deletion is rejected', async () => {
  remove.mockRejectedValue(new Error('Forbidden'))
  setCachedQuery('admin:company-details:company', 'old')
  await expect(deleteAdminCompany('company', '900123456')).rejects.toThrow('Forbidden')
  expect(peekCachedQuery('admin:company-details:company')).toBe('old')
})
