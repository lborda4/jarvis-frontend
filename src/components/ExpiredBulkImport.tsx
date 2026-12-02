import { useState } from 'react'
import Button from './Button'
import Banner from './Banner'
import PageHeader from './PageHeader'
import DocumentNotice from './DocumentNotice'
import { EXPIRED_BULK_IMPORT_MESSAGE, EXPIRED_BULK_IMPORT_NOTICE_MS } from '../utils/bulkImportAccess'

export default function ExpiredBulkImport({ title, onBack }: { title: string; onBack: () => void }) {
  const [visible, setVisible] = useState(true)
  return <main className="support-import integration-page">
    <PageHeader title={title} actions={<Button variant="outline" onClick={onBack}>Volver al listado</Button>} />
    <Banner variant="warning" message={EXPIRED_BULK_IMPORT_MESSAGE} />
    {visible && <DocumentNotice variant="warning" title="Cargue masivo no disponible" message={EXPIRED_BULK_IMPORT_MESSAGE}
      durationMs={EXPIRED_BULK_IMPORT_NOTICE_MS} onDismiss={() => setVisible(false)} />}
  </main>
}
