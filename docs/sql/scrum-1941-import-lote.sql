-- docs/sql/scrum-1941-import-lote.sql — SCRUM-1941 · el lote de importación de cada cliente. ADITIVO.
--
-- Salido de `node scripts/preview-migracion.mjs --desde <schema.prisma de origin/main 94ede414a>` el
-- 4-dic-2026 (veredicto «✔ aditiva»). Decisión: la COLUMNA, no el AuditLog como almacén (orquestador,
-- 4-dic, mensaje a S2). Orden de la casa (A5): ① decisión → ② este ALTER en las TRES bases ANTES de
-- mergear el PR → ③ el PR con esquema + código + tests.
--   · producción y staging: enviados a la página del fundador el 4-dic-2026 (vía orquestador).
--   · dev: carril J.
-- El PR se empuja con el auto-merge DESARMADO hasta el «hecho» del SQL.
--
-- Una columna NULLABLE sin DEFAULT: ninguna fila existente cambia (NULL = no entró por un importador,
-- o entró antes de esta columna). Sin clave ajena: es un dato de procedencia.

ALTER TABLE "customers" ADD COLUMN "import_lote" TEXT;

CREATE INDEX "customers_merchant_id_import_lote_idx" ON "customers"("merchant_id", "import_lote");
