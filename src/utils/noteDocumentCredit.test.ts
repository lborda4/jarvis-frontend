import { expect, it } from 'vitest'
import { noteDocumentCreditNeedsReview } from './noteDocumentCredit'

it.each([undefined, null, 'APPLIED', 'SKIPPED'])('does not report an emission error for an unnecessary or completed credit: %s', status => {
  expect(noteDocumentCreditNeedsReview(status)).toBe(false)
})
it.each(['FAILED', 'UNCERTAIN', 'PROCESSING'])('requires a separate review for a pending credit without reissuing the note: %s', status => {
  expect(noteDocumentCreditNeedsReview(status)).toBe(true)
})
