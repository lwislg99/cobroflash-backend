-- docs/sql/scrum-2127-archivar-trabajos.sql — SCRUM-2127 · paso ② de A5
--
-- ARCHIVAR UN TRABAJO: una fecha, no un estado (la Parte L no se toca). NULL = no archivado.
--
-- DECISIÓN: D3-A del fundador (SCRUM-2006 c.23354, tarjeta decisiones-1-11, 10-dic-2026 18:06:21Z).
--
-- ⛔ PRODUCCIÓN ES STOP: no se aplica sin el GO escrito del fundador. Este fichero NO está en
--    `docs/sql/despliegue/` A PROPÓSITO: con `SQL_AL_DESPLEGAR=on`, lo que entra allí se aplica a
--    producción al mergear. Con el GO, va allí como fichero nuevo, en un PR propio y ANTES del ③.
--
-- ADITIVO PURO: una columna NULL sin DEFAULT (ninguna fila cambia) y un índice para la lista, que
-- filtra siempre por comercio + `archived_at`.
--
-- Generado OFFLINE con `node scripts/preview-migracion.mjs --desde <schema de origin/main 141ab98a3>`
-- (control positivo: 38 tablas; veredicto: aditiva). Salida literal:

ALTER TABLE "jobs" ADD COLUMN     "archived_at" TIMESTAMP(3);

CREATE INDEX "jobs_merchant_id_archived_at_idx" ON "jobs"("merchant_id", "archived_at");

-- VERIFICACIÓN (A5: dos controles de tipos distintos + la base):
--   SELECT current_database();
--   SELECT data_type, is_nullable, column_default FROM information_schema.columns
--    WHERE table_name = 'jobs' AND column_name = 'archived_at';        → timestamp without time zone · YES · NULL
--   SELECT indexname FROM pg_indexes WHERE indexname = 'jobs_merchant_id_archived_at_idx';   → 1 fila
--   SELECT count(*) FILTER (WHERE archived_at IS NOT NULL) FROM jobs;   → 0
