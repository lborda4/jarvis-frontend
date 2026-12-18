import { beforeEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { apiClient } from './apiClient'
import { invalidateQueryCache } from './queryCache'
import { deleteAdminPlan } from './adminService'
import DeleteAdminPlanModal from '../components/DeleteAdminPlanModal'
import AdminPlans from '../components/AdminPlans'
import type { AdminPlan } from '../types/admin'

vi.mock('./apiClient', () => ({ apiClient: { delete: vi.fn() }, getApiErrorMessage: vi.fn() }))
vi.mock('./queryCache', () => ({ invalidateQueryCache: vi.fn() }))
const plan: AdminPlan = { id: 'plan', name: 'Plan nuevo', provider: 'SIIGO', code: 'custom', documentLimit: 100, includedDocumentTypes: [] }
beforeEach(() => vi.clearAllMocks())

it('elimina usando el endpoint de admin e invalida los catálogos', async () => {
  vi.mocked(apiClient.delete).mockResolvedValue({ data: { deleted: true } })
  await deleteAdminPlan('plan/id')
  expect(apiClient.delete).toHaveBeenCalledWith('/admin/plans/plan%2Fid')
  expect(invalidateQueryCache).toHaveBeenCalledWith('admin:plans')
  expect(invalidateQueryCache).toHaveBeenCalledWith('advisor:catalog')
})
it('propaga el rechazo del servidor para mostrarlo y conservar el plan en pantalla', async () => {
  const failure = new Error('Tiene clientes vinculados')
  vi.mocked(apiClient.delete).mockRejectedValueOnce(failure)
  await expect(deleteAdminPlan(plan.id)).rejects.toBe(failure)
})
it('ofrece eliminar y pide confirmación identificando el plan y sus restricciones', () => {
  expect(renderToStaticMarkup(<AdminPlans plans={[plan]} loading={false} onUpdated={vi.fn()} />)).toContain('Eliminar plan Siigo Plan nuevo')
  const html = renderToStaticMarkup(<DeleteAdminPlanModal plan={plan} onClose={vi.fn()} onDeleted={vi.fn()} />)
  for (const text of ['role="dialog"', 'Plan nuevo', 'historial de ventas y comisiones', 'clientes vinculados', 'Cancelar', 'Eliminar plan']) expect(html).toContain(text)
  expect(apiClient.delete).not.toHaveBeenCalledWith('/admin/plans/plan')
})
