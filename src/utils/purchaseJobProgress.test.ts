import { describe, expect, it } from 'vitest'
import type { PurchaseJob } from '../services/purchasesService'
import { purchaseJobProgress } from './purchaseJobProgress'

function job(statuses: (string | undefined)[]): PurchaseJob {
  return {
    id: 'job-1', status: 'RUNNING',
    rows: statuses.map((status, rowIndex) => ({ rowIndex, status, cufe: '', issuerName: '', errors: [] })),
  }
}

describe('avance de la carga de compras', () => {
  it('incluye nuevas, existentes y errores como procesadas, sin contar las pendientes', () => {
    expect(purchaseJobProgress(job(['IMPORTED', 'REUSED', 'ERROR', undefined, 'RUNNING']))).toEqual({
      processed: 3, total: 5, imported: 1, reused: 1, errors: 1, retrying: 0,
    })
  })

  it('mantiene los reintentos como pendientes y no anuncia el 100 % antes del resultado final', () => {
    expect(purchaseJobProgress(job(['IMPORTED', 'RETRY', 'REUSED']))).toMatchObject({
      total: 3, processed: 2, retrying: 1, errors: 0,
    })
  })

  it('mantiene el total del lote y llega al total cuando todas tienen resultado', () => {
    expect(purchaseJobProgress(job(['IMPORTED', 'REUSED', 'ERROR'])).processed).toBe(3)
    expect(purchaseJobProgress(job([undefined, undefined]))).toMatchObject({ processed: 0, total: 2 })
    expect(purchaseJobProgress(job([]))).toMatchObject({ processed: 0, total: 0 })
  })
})
