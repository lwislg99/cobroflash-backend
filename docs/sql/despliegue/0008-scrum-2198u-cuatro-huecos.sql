-- SCRUM-2198u · cuatro huecos, paso 2 de A5: cinco columnas vacías y un índice único. Para apuntar tiempo a
-- mano sin cobertura (parte_tramos), deshacer una importación de sitios, y el DNI del técnico y el del dueño.
-- Solo añade: no se cambia ninguna fila y la versión de ahora sigue igual. Sale de prisma migrate diff; "merchants"
-- va la última para no tenerla bloqueada mientras se espera a otra tabla.
-- Sí del fundador al ALTER: 27-dic-2026 15:03:31Z, 5c580a4e-4398-4dc5-9e99-10f2e224bf8e.
-- Aplicado y comprobado antes en staging. Mergeado, se aplica solo en producción.
-- El schema.prisma y el código van en OTRO PR, después de este.
-- AlterTable
ALTER TABLE "parte_tramos" ADD COLUMN     "clave_envio" VARCHAR(64),
ADD COLUMN     "dia" DATE;

-- CreateIndex
CREATE UNIQUE INDEX "parte_tramos_merchant_id_clave_envio_key" ON "parte_tramos"("merchant_id", "clave_envio");

-- AlterTable
ALTER TABLE "customer_sites" ADD COLUMN     "import_lote" TEXT;

-- AlterTable
ALTER TABLE "partes_trabajo" ADD COLUMN     "firmado_tecnico_dni" TEXT;

-- AlterTable
ALTER TABLE "merchants" ADD COLUMN     "owner_identity_doc" TEXT;
