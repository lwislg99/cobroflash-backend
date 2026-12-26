-- SCRUM-2198 · mantenimientos, paso 2 de A5: 16 columnas, la tabla maintenance_checklists y 4 índices.
-- Solo añade: no se lee ni se reescribe ninguna fila. Sale de preview-migracion.mjs (prisma migrate diff).
-- Sí del fundador al ALTER: 26-dic-2026 22:36:31Z, 3654134b-f7ce-41f0-bd63-8552d78778a8.
-- NO SE EMPUJA hasta que staging esté aplicado y comprobado: mergeado, se aplica solo en producción.
-- El schema.prisma y el código van en OTRO PR, que no se mezcla hasta confirmar esto en producción.
-- AlterTable
ALTER TABLE "merchants" ADD COLUMN     "license_number" TEXT;

-- AlterTable
ALTER TABLE "team_members" ADD COLUMN     "identity_doc" TEXT;

-- AlterTable
ALTER TABLE "equipments" ADD COLUMN     "contract_ref" TEXT,
ADD COLUMN     "details" JSONB,
ADD COLUMN     "external_ref" TEXT,
ADD COLUMN     "import_lote" TEXT,
ADD COLUMN     "location" TEXT,
ADD COLUMN     "parent_id" INTEGER;

-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "maintenance_completed_on" DATE,
ADD COLUMN     "maintenance_due_on" DATE,
ADD COLUMN     "maintenance_plan_id" INTEGER;

-- AlterTable
ALTER TABLE "maintenance_plans" ADD COLUMN     "checklist_id" INTEGER,
ADD COLUMN     "last_done_on" DATE,
ADD COLUMN     "max_interval_months" INTEGER,
ADD COLUMN     "propose_quote" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "partes_trabajo" ADD COLUMN     "checklist" JSONB;

-- CreateTable
CREATE TABLE "maintenance_checklists" (
    "id" SERIAL NOT NULL,
    "merchant_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "equipment_type" TEXT,
    "interval_months" INTEGER NOT NULL,
    "max_interval_months" INTEGER,
    "standard_ref" TEXT,
    "standard_date" DATE,
    "version" INTEGER NOT NULL DEFAULT 1,
    "items" JSONB NOT NULL,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "maintenance_checklists_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "maintenance_checklists_merchant_id_idx" ON "maintenance_checklists"("merchant_id");

-- CreateIndex
CREATE INDEX "equipments_parent_id_idx" ON "equipments"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "equipments_merchant_id_external_ref_key" ON "equipments"("merchant_id", "external_ref");

-- CreateIndex
CREATE INDEX "jobs_merchant_id_maintenance_plan_id_idx" ON "jobs"("merchant_id", "maintenance_plan_id");
