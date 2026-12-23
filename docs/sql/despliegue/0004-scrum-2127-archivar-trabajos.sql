-- SCRUM-2127 · archivar trabajos, paso 2 de A5 en PRODUCCIÓN: la columna `jobs.archived_at` y su índice.
-- NULL y sin DEFAULT: ningún trabajo cambia y no se reescribe ningún dato. Son las mismas sentencias que
-- `docs/sql/scrum-2127-archivar-trabajos.sql` (rama scrum-2127-archivar-trabajos), que sale de
-- `prisma migrate diff` (preview-migracion.mjs) y ya está aplicada y comprobada en staging
-- (23-dic-2026, aplicar-sql-aditivo.mjs, catálogo + uso). dev es del carril de Javier y sigue pendiente.
-- Sí del fundador al ALTER en producción: 23-dic-2026 12:15Z, tarjeta archivar-alter-2127 (SCRUM-2127 c.24119).
-- El campo de `schema.prisma` y el código van en OTRO PR (#3787), que no se mezcla hasta confirmar esta columna.
ALTER TABLE "jobs" ADD COLUMN     "archived_at" TIMESTAMP(3);

CREATE INDEX "jobs_merchant_id_archived_at_idx" ON "jobs"("merchant_id", "archived_at");
