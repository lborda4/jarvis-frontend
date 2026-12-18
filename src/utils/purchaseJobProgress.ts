import type { PurchaseJob } from '../services/purchasesService'

export function purchaseJobProgress(job: PurchaseJob) {
  const imported = job.rows.filter(row => row.status === 'IMPORTED').length
  const reused = job.rows.filter(row => row.status === 'REUSED').length
  const errors = job.rows.filter(row => row.status === 'ERROR').length
  const retrying = job.rows.filter(row => row.status === 'RETRY').length
  return { total: job.rows.length, processed: imported + reused + errors, imported, reused, errors, retrying }
}
