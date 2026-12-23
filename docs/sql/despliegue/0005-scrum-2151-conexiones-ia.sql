-- SCRUM-2151 · la IA de cada empresa, paso 2 de A5 en PRODUCCIÓN: las tablas nuevas `conexiones_ia` y `usos_ia`.
-- Ninguna tabla que exista cambia y no se lee ni se reescribe ningún dato. Son las mismas sentencias que
-- `docs/sql/scrum-2151-conexiones-ia.sql`, que sale de `prisma migrate diff` (preview-migracion.mjs).
-- Sí del fundador al ALTER: 23-dic-2026 13:22:11Z, tarjeta conexiones-boceto-23dic.
-- ⛔ NO SE EMPUJA hasta que staging esté aplicado y comprobado: mergeado, se aplica solo en producción.
-- Los modelos de `schema.prisma` y el código van en OTRO PR, que no se mezcla hasta confirmar estas tablas.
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

CREATE UNIQUE INDEX "conexiones_ia_merchant_id_key" ON "conexiones_ia"("merchant_id");

CREATE INDEX "usos_ia_merchant_id_mes_origen_idx" ON "usos_ia"("merchant_id", "mes", "origen");
