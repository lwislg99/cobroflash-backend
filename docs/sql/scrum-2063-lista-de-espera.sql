-- docs/sql/scrum-2063-lista-de-espera.sql — SCRUM-2063, paso 1 (decisión y DDL)
--
-- ⛔ PROPUESTO, SIN APLICAR (17-dic-2026). Es el paso 2 de A5: se aplica en dev, staging y producción ANTES del PR
--    que trae los campos de `prisma/schema.prisma` y el código. Este fichero NO toca `schema.prisma`.
--
-- QUÉ ES. Los 7 campos de la lista de espera en `quote_requests`, aprobados por el fundador (tarjeta
-- mejoras-3-decidir, 14-dic-2026 16:16:55Z, punto 5). Qué guarda cada uno y por qué: `docs/master/SCRUM-2063.md`.
--
-- Todo NULL y sin DEFAULT: las solicitudes que ya existen quedan igual, y «ausente» significa que nadie lo dijo.
-- No se lee ni se reescribe ningún dato. El índice único admite tantos NULL como haya.
--
-- Generado OFFLINE con `node scripts/preview-migracion.mjs --desde <schema.prisma de origin/main 9169a843d>`
-- (datamodel → datamodel, no conecta). Control positivo: 38 tablas. Veredicto: aditiva.

-- AlterTable
ALTER TABLE "quote_requests" ADD COLUMN     "espera_token" TEXT,
ADD COLUMN     "urgente" BOOLEAN,
ADD COLUMN     "urgente_marcado_at" TIMESTAMPTZ(3),
ADD COLUMN     "urgente_motivo" VARCHAR(280),
ADD COLUMN     "visita_actualizada_at" TIMESTAMPTZ(3),
ADD COLUMN     "visita_desde" DATE,
ADD COLUMN     "visita_hasta" DATE;

-- CreateIndex
CREATE UNIQUE INDEX "quote_requests_espera_token_key" ON "quote_requests"("espera_token");

-- VERIFICACIÓN (A5: dos controles de TIPOS distintos + la base):
--   SELECT current_database();
--   SELECT column_name, data_type, is_nullable, column_default, character_maximum_length
--     FROM information_schema.columns
--    WHERE table_name = 'quote_requests'
--      AND (column_name LIKE 'visita_%' OR column_name LIKE 'urgente%' OR column_name = 'espera_token')
--    ORDER BY column_name;
--     → 7 filas, todas YES y sin default; `urgente_motivo`, 280
--   SELECT count(*) AS todas, count(espera_token) + count(visita_desde) + count(visita_hasta)
--          + count(visita_actualizada_at) + count(urgente) + count(urgente_motivo) + count(urgente_marcado_at) AS con_dato
--     FROM quote_requests;
--     → `todas`, las mismas que antes; `con_dato` = 0
--   SELECT indexdef FROM pg_indexes WHERE indexname = 'quote_requests_espera_token_key';
--     → una fila, UNIQUE
