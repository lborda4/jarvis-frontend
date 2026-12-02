import { beforeEach, expect, it, vi } from 'vitest'
import { fetchDianAnnouncement, fetchAdminDianAnnouncement, saveDianAnnouncement, DIAN_NOTICE_PRESETS } from './dianAnnouncementService'
const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))
vi.mock('./apiClient', () => ({ apiClient: api }))
beforeEach(() => vi.clearAllMocks())

it('keeps client reads separate from admin configuration and supports cancellation', async () => {
  const controller = new AbortController()
  api.get.mockResolvedValueOnce({ data: { announcement: null } }).mockResolvedValueOnce({ data: { active: false } })
  expect(await fetchDianAnnouncement(controller.signal)).toBeNull()
  expect(api.get).toHaveBeenNthCalledWith(1, '/service-announcements/dian', { signal: controller.signal })
  await fetchAdminDianAnnouncement(controller.signal)
  expect(api.get).toHaveBeenNthCalledWith(2, '/admin/service-announcements/dian', { signal: controller.signal })
})

it('sends explicit publication state and the version being edited', async () => {
  const request = { active: true, severity: 'error' as const, ...DIAN_NOTICE_PRESETS.error, expectedVersion: 3 }
  api.put.mockResolvedValue({ data: { ...request, version: 4 } })
  expect((await saveDianAnnouncement(request)).version).toBe(4)
  expect(api.put).toHaveBeenCalledWith('/admin/service-announcements/dian', request)
})
