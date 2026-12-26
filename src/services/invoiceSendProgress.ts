import { fetchInvoiceDraft } from './invoiceDraftService'

/** Observe the persisted DIAN confirmation; never retry the issuance request. */
export function observeInvoiceSendProgress(draftId: string, onDianSent: () => void): () => void {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const poll = async () => {
    try {
      const draft = await fetchInvoiceDraft(draftId, { signal: controller.signal })
      if (controller.signal.aborted) return
      if (draft.numbering?.status === 'SENT') {
        onDianSent()
        return
      }
    } catch {
      // A progress check must not interrupt the actual send or imply acceptance.
    }
    if (!controller.signal.aborted) timer = setTimeout(() => { void poll() }, 1000)
  }
  timer = setTimeout(() => { void poll() }, 1000)
  return () => { controller.abort(); clearTimeout(timer) }
}
