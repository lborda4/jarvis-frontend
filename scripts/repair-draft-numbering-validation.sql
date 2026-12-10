-- PostgreSQL. Para el intento rechazado por los TRES campos de numeración
-- obligatorios: resolution_number, prefix y number. Desplegar primero el backend.
-- No usar para tiempos de espera ni respuestas sin confirmación del proveedor.
-- Consultar el borrador afectado y copiar su draft_id en v_draft_id abajo.
SELECT draft_id, prefix, number, status, created_at
FROM jarvis_document_number_reservations
WHERE company_id = 'a02ed670-4475-480f-a060-8d42fcc1a4d5'
  AND document_kind = 'ELECTRONIC_INVOICE' AND status = 'UNCERTAIN'
ORDER BY created_at DESC;

-- Ejecutar este bloque completo tras indicar el borrador exacto del rechazo.
-- Conserva el número reservado. No emite documentos ni avanza el contador.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '15s';
DO $repair$
DECLARE
  v_company_id uuid := 'a02ed670-4475-480f-a060-8d42fcc1a4d5';
  v_draft_id uuid := '00000000-0000-0000-0000-000000000000'; -- EDITAR
  v_reserved jarvis_document_number_reservations%ROWTYPE;
BEGIN
  IF v_draft_id = '00000000-0000-0000-0000-000000000000' THEN
    RAISE EXCEPTION 'Indica el draft_id exacto del intento rechazado por campos de numeración obligatorios.';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('jarvis-resolution:' || v_company_id::text || ':ELECTRONIC_INVOICE')::bigint);
  SELECT * INTO STRICT v_reserved FROM jarvis_document_number_reservations
    WHERE draft_id = v_draft_id AND company_id = v_company_id
      AND document_kind = 'ELECTRONIC_INVOICE' FOR UPDATE;
  IF v_reserved.status NOT IN ('UNCERTAIN', 'RESERVED') OR v_reserved.history_id IS NOT NULL THEN
    RAISE EXCEPTION 'La reserva tiene un envío en curso o confirmado. No se puede desbloquear.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM jarvis_invoice_drafts WHERE id = v_draft_id
    AND company_id = v_company_id AND document_kind = 'ELECTRONIC_INVOICE') THEN
    RAISE EXCEPTION 'El borrador ya no existe.';
  END IF;
  IF EXISTS (SELECT 1 FROM jarvis_sales_invoices WHERE company_id = v_company_id
    AND document_kind = 'ELECTRONIC_INVOICE' AND prefix = v_reserved.prefix
    AND number IN (v_reserved.number::text, v_reserved.prefix || v_reserved.number::text)) THEN
    RAISE EXCEPTION 'El consecutivo ya figura en el historial. No se puede desbloquear.';
  END IF;
  UPDATE jarvis_document_number_reservations SET status = 'RESERVED'
    WHERE draft_id = v_draft_id AND company_id = v_company_id AND status = 'UNCERTAIN';
END
$repair$;
COMMIT;
-- Si ocurre un error, ejecutar ROLLBACK; antes de volver a intentarlo.
