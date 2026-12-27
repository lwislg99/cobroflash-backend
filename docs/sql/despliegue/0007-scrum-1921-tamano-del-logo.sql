-- SCRUM-1921 · tamaño del logo en los documentos, paso 2 de A5: dos columnas vacías en merchants.
-- Solo añade: no se lee ni se reescribe ninguna fila. Vacías = 100 %, los documentos salen como hoy.
-- Sí del fundador al ALTER: 27-dic-2026 03:41:35Z, c0dc41ee-46ae-4bbf-b036-7388dd0bcbd6.
-- Aplicado y comprobado antes en staging. El schema.prisma y el código van en OTRO PR, después de este.
-- AlterTable
ALTER TABLE "merchants" ADD COLUMN     "logo_tamano" INTEGER,
ADD COLUMN     "logo_tamano_historial" JSONB;
