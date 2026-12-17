-- Diagnóstico de FVJ-14 en la base de producción. No modifica registros.
-- No devuelve tokens ni credenciales. Ejecutar el archivo completo.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '3s';

SELECT id AS company_id, name AS issuer_name, nit AS issuer_nit
FROM companies
WHERE id = 'a02ed670-4475-480f-a060-8d42fcc1a4d5'::uuid;

SELECT r.draft_id, r.prefix, r.number, r.status AS reservation_status, r.history_id,
       d.state->'selectedCustomer'->>'name' AS customer_name,
       d.state->'selectedCustomer'->>'document_number' AS customer_document,
       d.state->>'documentTotal' AS draft_total,
       d.state->>'issueDate' AS draft_issue_date
FROM jarvis_document_number_reservations r
LEFT JOIN jarvis_invoice_drafts d
  ON d.id = r.draft_id AND d.company_id = r.company_id AND d.document_kind = r.document_kind
WHERE r.company_id = 'a02ed670-4475-480f-a060-8d42fcc1a4d5'::uuid
  AND r.document_kind = 'ELECTRONIC_INVOICE'
  AND r.prefix IN ('FVJ', 'FVJ-') AND r.number = 14;

SELECT id AS history_id, prefix, number, issue_date, customer_name,
       customer_identification, currency, total, cufe, sent_at
FROM jarvis_sales_invoices
WHERE company_id = 'a02ed670-4475-480f-a060-8d42fcc1a4d5'::uuid
  AND document_kind = 'ELECTRONIC_INVOICE'
  AND (cufe = 'fe0c928722219671b4c844bca090bc68eb2a1ddabd3ff6a804373932327667926c35e468c90b618677f2f9ab3acf4cbc'
    OR (prefix IN ('FVJ', 'FVJ-') AND number IN ('14', 'FVJ14', 'FVJ-14')));

ROLLBACK;
