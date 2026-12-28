-- SCRUM-2198aj · paso 2 de A5: dos tablas nuevas y vacías. "maintenance_fees" guarda la cuota de cada instalación y
-- "maintenance_fee_periods" cada periodo de esa cuota, con la factura que lo cobró. El índice único por comienzo impide
-- que un periodo exista dos veces. Sin claves ajenas, como "maintenance_plans": el borrado lo hace el código.
-- Solo añade: no se cambia ninguna tabla ni ninguna fila, y la versión de ahora sigue igual. Sale de prisma migrate diff.
-- Sí del fundador: 2026-12-28T17:13:22.412Z, uuid 27e4fbb3-acdf-448e-bbb6-c26cefce7b48: «sí, añade las cuotas de
-- mantenimiento a la base de datos, deja emitir sus facturas una por alarma y sin recordatorios automáticos, y súbelo
-- apagado con sus pruebas nuevas».
-- NO SE MERGEA hasta que staging esté aplicado y comprobado: mergeado, se aplica solo en producción.
-- El schema.prisma y el código van en OTRO PR, después de este. Dato personal: se apunta en el censo de scrum497 con el código.
-- CreateTable
CREATE TABLE "maintenance_fees" (
    "id" SERIAL NOT NULL,
    "merchant_id" INTEGER NOT NULL,
    "equipment_id" INTEGER NOT NULL,
    "lines" JSONB NOT NULL,
    "interval_months" INTEGER NOT NULL,
    "first_period_start" DATE,
    "bill_at_end" BOOLEAN NOT NULL DEFAULT false,
    "battery_included" BOOLEAN,
    "ends_on" DATE,
    "import_lote" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "maintenance_fees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_fee_periods" (
    "id" SERIAL NOT NULL,
    "merchant_id" INTEGER NOT NULL,
    "fee_id" INTEGER NOT NULL,
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "invoice_id" INTEGER,
    "closed_as" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "maintenance_fee_periods_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_fees_merchant_id_equipment_id_key" ON "maintenance_fees"("merchant_id", "equipment_id");

-- CreateIndex
CREATE INDEX "maintenance_fee_periods_merchant_id_invoice_id_idx" ON "maintenance_fee_periods"("merchant_id", "invoice_id");

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_fee_periods_fee_id_period_start_key" ON "maintenance_fee_periods"("fee_id", "period_start");
