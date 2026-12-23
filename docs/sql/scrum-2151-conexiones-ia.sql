-- docs/sql/scrum-2151-conexiones-ia.sql — SCRUM-2151, paso 2 de A5 (dev y staging)
--
-- ⛔ SIN APLICAR (23-dic-2026). Se aplica en dev, staging y producción ANTES del PR que trae los modelos de
--    `prisma/schema.prisma` y el código. Este fichero NO toca `schema.prisma`.
--
-- QUÉ ES. Dos tablas NUEVAS: `conexiones_ia` (la IA que tiene cada empresa, con su clave cifrada) y `usos_ia`
-- (un uso, una fila, sin contenido). Ninguna tabla que exista cambia. Sí del fundador: 23-dic-2026 13:22:11Z,
-- tarjeta conexiones-boceto-23dic.
--
-- Valores: origen 'propia' | 'incluida' · proveedor 'gemini' · estado 'activa' | 'rechazada' · mes 'AAAA-MM' en la
-- zona de la empresa · resultado 'reservado' | 'ok' | 'fallo'.
--
-- SIN CLAVES FORÁNEAS a `merchants`, a propósito: la herramienta no acepta `ADD CONSTRAINT`. Las filas de una
-- empresa que se borra las quita el barrido por `merchantId` de `borradoMerchant.ts`, y eso va en el PR del código.
--
-- Generado OFFLINE con `previewMigracion` de scripts/preview-migracion.mjs, desde el schema.prisma de origin/main
-- 9b60e40b0 (datamodel → datamodel, no conecta). Control positivo: 40 tablas. Veredicto: aditiva.

-- CreateTable
CREATE TABLE "conexiones_ia" (
    "id" SERIAL NOT NULL,
    "merchant_id" INTEGER NOT NULL,
    "origen" TEXT NOT NULL,
    "proveedor" TEXT NOT NULL,
    "clave_cifrada" TEXT,
    "estado" TEXT NOT NULL,
    "pago_declarado_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "conexiones_ia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usos_ia" (
    "id" SERIAL NOT NULL,
    "merchant_id" INTEGER NOT NULL,
    "origen" TEXT NOT NULL,
    "proveedor" TEXT NOT NULL,
    "tarea" TEXT NOT NULL,
    "mes" TEXT NOT NULL,
    "resultado" TEXT NOT NULL,
    "modelo" TEXT,
    "tokens_entrada" INTEGER,
    "tokens_salida" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usos_ia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "conexiones_ia_merchant_id_key" ON "conexiones_ia"("merchant_id");

-- CreateIndex
CREATE INDEX "usos_ia_merchant_id_mes_origen_idx" ON "usos_ia"("merchant_id", "mes", "origen");

-- VERIFICACIÓN (A5: dos controles de TIPOS distintos + la base):
--   SELECT current_database();
--   SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns
--    WHERE table_name IN ('conexiones_ia', 'usos_ia') ORDER BY table_name, ordinal_position;
--     → 9 filas de conexiones_ia y 11 de usos_ia
--   SELECT (SELECT count(*) FROM conexiones_ia) AS conexiones, (SELECT count(*) FROM usos_ia) AS usos;
--     → 0 y 0
--   SELECT indexdef FROM pg_indexes WHERE tablename IN ('conexiones_ia', 'usos_ia') ORDER BY indexname;
--     → 4 filas; conexiones_ia_merchant_id_key, UNIQUE
