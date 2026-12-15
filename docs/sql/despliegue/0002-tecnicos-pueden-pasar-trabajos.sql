-- SCRUM-2008 · el interruptor del jefe «Los técnicos pueden pasarse trabajos» (D4-B del fundador, SCRUM-2008
-- c.23359), ENCENDIDO de fábrica: NOT NULL DEFAULT true deja encendidas las filas que ya existen, sin reescribir
-- la tabla. Es la misma sentencia que `docs/sql/scrum-2008-tecnicos-pueden-pasar-trabajos.sql`, que sale de
-- `prisma migrate diff` (preview-migracion.mjs) y ya está aplicada en staging (15-dic-2026, aplicar-sql-aditivo.mjs).
-- El campo de `schema.prisma` y la ruta van en OTRO PR, que no se empuja hasta confirmar esta columna en producción.
ALTER TABLE "merchants" ADD COLUMN "tecnicos_pueden_pasar_trabajos" BOOLEAN NOT NULL DEFAULT true;
