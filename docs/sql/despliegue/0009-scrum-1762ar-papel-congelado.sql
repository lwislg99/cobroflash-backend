-- SCRUM-1762ar · paso 2 de A5: una columna vacía en los partes, para guardar los datos con los que se firma cada uno
-- (cliente, empresa y zona horaria) y que su papel no cambie después. Dato personal: se apunta en el censo de scrum497
-- con el código. Solo añade: no se cambia ninguna fila y la versión de ahora sigue igual. Sale de prisma migrate diff.
-- Sí del fundador al ALTER: 28-dic-2026, después de las 16:16:55Z: «sí, añade a la base de datos la copia de los datos
-- con los que se firma cada parte, apúntala en la lista de datos personales, y súbelo con sus pruebas».
-- Se aplica y se comprueba antes en staging. Mergeado, se aplica solo en producción.
-- El schema.prisma y el código van en OTRO PR, después de este.
-- AlterTable
ALTER TABLE "partes_trabajo" ADD COLUMN     "papel_congelado" JSONB;
