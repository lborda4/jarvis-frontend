-- Recuperar SOLO una empresa faltante en el selector de SOLO un administrador.
-- Cambiar v_nit y v_admin_email. Ejecutar el archivo completo en una conexión.
-- No cambia roles, comercial, planes, pagos ni permisos de otros usuarios.
-- Si hay un error, ejecutar ROLLBACK; antes de corregirlo y reintentar.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $link$
DECLARE
  v_nit text := 'CAMBIAR_NIT';
  v_admin_email text := 'CAMBIAR_CORREO_ADMIN';
  v_company uuid;
  v_admin uuid;
  v_count integer;
BEGIN
  IF v_nit !~ '^[0-9]+$' OR v_admin_email = 'CAMBIAR_CORREO_ADMIN' THEN
    RAISE EXCEPTION 'Configura v_nit (solo números) y v_admin_email antes de ejecutar.';
  END IF;
  SELECT count(*) INTO v_count FROM companies WHERE regexp_replace(nit, '[^0-9]', '', 'g') = v_nit;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Se esperaba una empresa para ese NIT; se encontraron %.', v_count; END IF;
  SELECT id INTO STRICT v_company FROM companies WHERE regexp_replace(nit, '[^0-9]', '', 'g') = v_nit FOR UPDATE;
  SELECT count(*) INTO v_count FROM users WHERE lower(email) = lower(trim(v_admin_email)) AND active = true AND role = 'admin';
  IF v_count <> 1 THEN RAISE EXCEPTION 'El correo debe identificar un único administrador activo.'; END IF;
  SELECT id INTO STRICT v_admin FROM users WHERE lower(email) = lower(trim(v_admin_email)) AND active = true AND role = 'admin' FOR UPDATE;
  INSERT INTO user_companies(id, user_id, company_id)
    SELECT gen_random_uuid(), v_admin, v_company
    WHERE NOT EXISTS (SELECT 1 FROM user_companies WHERE user_id = v_admin AND company_id = v_company)
    ON CONFLICT DO NOTHING;
  PERFORM set_config('jarvis.link_company_id', v_company::text, true);
  PERFORM set_config('jarvis.link_admin_id', v_admin::text, true);
END
$link$;
SELECT c.name AS empresa, c.nit, u.email AS administrador, 'Vinculada al selector' AS resultado
FROM user_companies uc JOIN companies c ON c.id = uc.company_id JOIN users u ON u.id = uc.user_id
WHERE uc.company_id = current_setting('jarvis.link_company_id')::uuid
  AND uc.user_id = current_setting('jarvis.link_admin_id')::uuid;
COMMIT;
