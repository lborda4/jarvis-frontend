/** An accepted note stays issued when its optional document credit is skipped or needs review. */
export function noteDocumentCreditNeedsReview(status?: string | null): boolean {
  return Boolean(status && status !== 'APPLIED' && status !== 'SKIPPED')
}
