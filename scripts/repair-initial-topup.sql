-- PostgreSQL. Ejecutar el archivo COMPLETO, en una misma conexión.
-- 1. Cambiar v_nit por el NIT exacto (sin guiones ni espacios).
-- 2. Dejar v_confirmed_in_nextpyme=false para recuperar solo el historial
--    comercial y consultar el cupo. No envía documentos a NextPyme.
-- 3. SOLO si verificaste en NextPyme que los 250 adicionales YA fueron
--    asignados, cambiarlo a true para reconciliar su registro en Jarvis.
-- Si NextPyme aún no tiene la recarga, conservar false y activarla desde
-- la aplicación corregida. No ejecutar otra recarga para "probar".
-- Repetir este script no duplica la recarga ni registra un pago.
-- Si hay un error, ejecutar ROLLBACK; antes de corregirlo y reintentar.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $repair$
DECLARE
  v_nit text := 'CAMBIAR_NIT'; -- EDITAR AQUÍ
  v_confirmed_in_nextpyme boolean := false; -- Leer instrucciones anteriores.
  v_company companies%ROWTYPE;
  v_integration integrations%ROWTYPE;
  v_initial advisor_sales%ROWTYPE;
  v_topup jsonb;
  v_cycle text;
  v_source text;
  v_operation text;
  v_count integer;
  v_price numeric;
  v_class text;
  v_rate numeric;
  v_already_applied boolean;
BEGIN
  IF v_nit = 'CAMBIAR_NIT' OR v_nit !~ '^[0-9]+$' THEN
    RAISE EXCEPTION 'Primero cambia v_nit por el NIT exacto, solo números.';
  END IF;
  SELECT count(*) INTO v_count FROM companies
    WHERE regexp_replace(nit, '[^0-9]', '', 'g') = v_nit;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Se esperaba una sola empresa para NIT %, se encontraron %.', v_nit, v_count;
  END IF;
  SELECT * INTO STRICT v_company FROM companies
    WHERE regexp_replace(nit, '[^0-9]', '', 'g') = v_nit FOR UPDATE;
  IF v_company.is_demo OR v_company.advisor_id IS NULL THEN
    RAISE EXCEPTION 'Este script solo recupera pedidos iniciales de clientes reales con comercial.';
  END IF;
  SELECT * INTO STRICT v_integration FROM integrations
    WHERE company_id = v_company.id AND provider = 'JARVIS' AND active = true FOR UPDATE;
  v_cycle := v_integration.jarvis_document_cycle->>'id';
  IF v_cycle IS NULL OR v_integration.plan_id IS NULL THEN
    RAISE EXCEPTION 'Falta el plan o el ciclo. Se requiere revisar este cliente antes de reparar.';
  END IF;
  SELECT * INTO STRICT v_initial FROM advisor_sales
    WHERE company_id = v_company.id AND provider = 'JARVIS'
      AND operation_key = 'initial-JARVIS' AND kind = 'PLAN'
      AND advisor_id = v_company.advisor_id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM plans p WHERE p.id = v_integration.plan_id
      AND p.code = v_initial.product_code AND p.document_limit = 50)
    OR abs(extract(epoch FROM (v_initial.created_at -
      (v_integration.jarvis_document_cycle->>'startedAt')::timestamptz))) > 5
    OR v_integration.jarvis_document_cycle->>'startedAt' IS NULL THEN
    RAISE EXCEPTION 'No es el ciclo original del plan de 50. No se trasladan recargas de otros períodos.';
  END IF;
  SELECT count(*) INTO v_count
    FROM jsonb_array_elements(coalesce(v_integration.commercial_top_ups, '[]'::jsonb)) t
    WHERE t->>'kind' = 'DOCUMENTS' AND t->>'code' = 'documents_250' AND (t->>'units')::integer = 250;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'No existe una única compra original guardada de 250 documentos. No se inventará una compra.';
  END IF;
  SELECT t INTO v_topup
    FROM jsonb_array_elements(v_integration.commercial_top_ups) t
    WHERE t->>'kind' = 'DOCUMENTS' AND t->>'code' = 'documents_250' AND (t->>'units')::integer = 250;
  v_price := (v_topup->>'priceCop')::numeric;
  v_class := coalesce(v_topup->>'commissionClass', 'PRO');
  v_rate := CASE v_class WHEN 'BASIC' THEN 10 WHEN 'PLUS' THEN 15 WHEN 'PRO' THEN 20 END;
  IF v_price IS NULL OR v_price::text IN ('NaN', 'Infinity', '-Infinity') OR v_price < 0 OR v_price <> round(v_price, 2)
    OR v_rate IS NULL OR nullif(v_topup->>'name', '') IS NULL THEN
    RAISE EXCEPTION 'La recarga guardada no tiene nombre, precio o comisión válidos. Revisar antes de reparar.';
  END IF;
  -- Mismo SHA-256 de JSON.stringify usado por recordAdvisorSale y la migración.
  v_source := encode(sha256(convert_to('[' || to_json(v_company.id::text)::text ||
    ',"initial-JARVIS","TOP_UP","documents_250"]', 'UTF8')), 'hex');
  IF NOT EXISTS (SELECT 1 FROM advisor_sales WHERE company_id = v_company.id
      AND operation_key = 'initial-JARVIS' AND kind = 'TOP_UP' AND product_code = 'documents_250') THEN
    INSERT INTO advisor_sales(source_key, operation_key, activation, advisor_id, company_id, company_name, company_nit,
      provider, kind, product_code, product_name, price_cop, commission_class, commission_rate, commission_stage,
      commission_cop, created_at, paid_at, paid_by)
    VALUES(v_source, 'initial-JARVIS', 'APPLIED', v_company.advisor_id, v_company.id, v_company.name, v_company.nit,
      'JARVIS', 'TOP_UP', 'documents_250', v_topup->>'name', v_price, v_class, v_rate, 'INITIAL',
      round(v_price * v_rate / 100, 2), v_initial.created_at, NULL, NULL)
    ON CONFLICT(source_key) DO NOTHING;
    RAISE NOTICE 'Recarga recuperada en el pedido inicial. No se ha registrado ningún pago.';
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM jsonb_array_elements(coalesce(v_integration.top_up_operations, '[]'::jsonb)) op,
      LATERAL jsonb_array_elements(coalesce(op->'topUps', '[]'::jsonb)) t
    WHERE op->>'status' = 'APPLIED' AND op->>'cycleId' = v_cycle
      AND t->>'kind' = 'DOCUMENTS' AND t->>'code' = 'documents_250'
      AND (t->>'units')::integer = 250
  ) INTO v_already_applied;
  v_operation := 'repair-initial-' || encode(sha256(convert_to(v_company.id::text || ':' || v_cycle || ':documents_250', 'UTF8')), 'hex');
  IF NOT v_already_applied AND v_confirmed_in_nextpyme THEN
    IF v_integration.pending_initial_documents > 0 THEN
      RAISE EXCEPTION 'El paquete inicial aún está pendiente. Activarlo desde la aplicación; no se marcará aplicado por SQL.';
    END IF;
    IF v_integration.subscription_status IS DISTINCT FROM 'ACTIVE'
      OR v_integration.jarvis_certificate_term->>'startsAt' IS NULL
      OR v_integration.jarvis_certificate_term->>'endsAt' IS NULL
      OR now() < (v_integration.jarvis_certificate_term->>'startsAt')::timestamptz
      OR now() >= (v_integration.jarvis_certificate_term->>'endsAt')::timestamptz THEN
      RAISE EXCEPTION 'No hay suscripción activa con certificado vigente. No se modificará el cupo.';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(v_integration.top_up_operations, '[]'::jsonb)) op
      WHERE (op->>'cycleId' IS NULL OR op->>'cycleId' = v_cycle)
        AND (op->>'status' IN ('PROCESSING', 'UNCERTAIN') OR op->>'id' = v_operation)) THEN
      RAISE EXCEPTION 'Existe una operación pendiente, incierta o una reparación previa. Revisar antes de cambiar el cupo.';
    END IF;
    -- Se reconcilia una asignación YA confirmada en NextPyme; nunca se llama al proveedor.
    UPDATE integrations SET top_up_operations = coalesce(top_up_operations, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
      'id', v_operation, 'status', 'APPLIED', 'cycleId', v_cycle,
      'periodStart', to_char((v_integration.jarvis_certificate_term->>'startsAt')::timestamptz AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD'),
      'createdAt', to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'topUps', jsonb_build_array(v_topup), 'initialDocuments', 0,
      'requestedTopUpCodes', jsonb_build_array('documents_250'),
      'reconciliationReason', 'Recarga inicial ya verificada manualmente en NextPyme'
    )) WHERE id = v_integration.id;
    RAISE NOTICE 'Se reconciliaron 250 documentos en Jarvis. No se enviaron documentos adicionales a NextPyme.';
  ELSIF v_already_applied THEN
    RAISE NOTICE 'Los 250 documentos ya están aplicados en el ciclo actual; no se duplicaron.';
  ELSE
    RAISE NOTICE 'No se cambió el cupo: falta verificar o activar la recarga en NextPyme.';
  END IF;
  PERFORM set_config('jarvis.repair_company_id', v_company.id::text, true);
END
$repair$;

-- Resultado final sin tokens, contraseñas ni información de otros clientes.
SELECT c.name AS empresa, c.nit, p.name AS plan, p.document_limit AS documentos_plan,
  i.pending_initial_documents AS paquete_inicial_pendiente,
  p.document_limit + coalesce((
    SELECT sum((t->>'units')::integer)
    FROM jsonb_array_elements(coalesce(i.top_up_operations, '[]'::jsonb)) op,
      LATERAL jsonb_array_elements(coalesce(op->'topUps', '[]'::jsonb)) t
    WHERE op->>'status' = 'APPLIED' AND op->>'cycleId' = i.jarvis_document_cycle->>'id'
      AND t->>'kind' = 'DOCUMENTS'
  ), 0) AS documentos_asignados_en_ciclo,
  (SELECT jsonb_agg(jsonb_build_object('compra', s.product_name, 'valor', s.price_cop, 'pagado_el', s.paid_at))
   FROM advisor_sales s WHERE s.company_id = c.id AND s.operation_key = 'initial-JARVIS') AS pedido_inicial
FROM companies c JOIN integrations i ON i.company_id = c.id AND i.provider = 'JARVIS' AND i.active = true
JOIN plans p ON p.id = i.plan_id
WHERE c.id = current_setting('jarvis.repair_company_id')::uuid;
COMMIT;
