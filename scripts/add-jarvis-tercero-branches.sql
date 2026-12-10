-- Ejecutar el archivo completo antes de desplegar el backend de sucursales.
-- Los terceros actuales se conservan con sucursal 0. No cambia NIT ni pagos.
-- Equivale al up de AddJarvisTerceroBranches1797500000000; es repetible.
-- Si ocurre un error, ejecutar ROLLBACK; antes de corregirlo y reintentar.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
ALTER TABLE "jarvis_terceros" ADD COLUMN IF NOT EXISTS "branch_code" integer NOT NULL DEFAULT 0;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='jarvis_terceros'::regclass AND conname='CHK_jarvis_terceros_branch_code') THEN
    ALTER TABLE "jarvis_terceros" ADD CONSTRAINT "CHK_jarvis_terceros_branch_code" CHECK ("branch_code" >= 0);
  END IF;
END $$;
DROP INDEX IF EXISTS "IDX_jarvis_terceros_company_document";
CREATE UNIQUE INDEX "IDX_jarvis_terceros_company_document"
  ON "jarvis_terceros" ("company_id", "document_type", "document_number", "branch_code");
COMMIT;
