-- SCRUM-1762ar · paso 2 de A5: una columna vacía en los partes, para guardar los datos con los que se firma cada uno
-- (cliente, empresa y zona horaria) y que su papel no cambie después. Dato personal: se apunta en el censo de scrum497
-- con el código. Solo añade: no se cambia ninguna fila y la versión de ahora sigue igual. Sale de prisma migrate diff.
-- Sí del fundador al ALTER: 2026-12-28T16:17:05Z, uuid f0916737-0db6-4c3e-8ca2-6d91cc083992: «sí, añade a la base de datos la copia de los datos
-- con los que se firma cada parte, apúntala en la lista de datos personales, y súbelo con sus pruebas».
-- Aplicado y comprobado en staging el 28-dic-2026. Mergeado, se aplica solo en producción.
-- El schema.prisma y el código van en OTRO PR, después de este.
-- AlterTable
ALTER TABLE "partes_trabajo" ADD COLUMN     "papel_congelado" JSONB;
