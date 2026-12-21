-- SCRUM-2063 · lista de espera, paso 2 de A5 en PRODUCCIÓN: los 7 campos en `quote_requests` y su índice único.
-- Todo NULL y sin DEFAULT: las solicitudes que ya existen quedan igual y no se reescribe ningún dato. El índice
-- único admite tantos NULL como haya. Son las mismas sentencias que `docs/sql/scrum-2063-lista-de-espera.sql`, que
-- sale de `prisma migrate diff` (preview-migracion.mjs) y ya está aplicada y comprobada en dev y en staging
-- (21-dic-2026, aplicar-sql-aditivo.mjs, catálogo + uso). Sí del fundador al ALTER en producción: 18-dic-2026
-- 07:28Z, tarjeta alter-2063-produccion (SCRUM-2063 c.23778).
-- Los campos de `schema.prisma` y el código van en OTRO PR, que no se empuja hasta confirmar estas columnas en producción.
ALTER TABLE "quote_requests" ADD COLUMN     "espera_token" TEXT,
ADD COLUMN     "urgente" BOOLEAN,
ADD COLUMN     "urgente_marcado_at" TIMESTAMPTZ(3),
ADD COLUMN     "urgente_motivo" VARCHAR(280),
ADD COLUMN     "visita_actualizada_at" TIMESTAMPTZ(3),
ADD COLUMN     "visita_desde" DATE,
ADD COLUMN     "visita_hasta" DATE;

CREATE UNIQUE INDEX "quote_requests_espera_token_key" ON "quote_requests"("espera_token");
