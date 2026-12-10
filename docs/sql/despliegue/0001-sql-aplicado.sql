-- SCRUM-2005 (fase 2) · el registro de lo aplicado al desplegar. SIEMPRE el primero.
-- Es lo que saldría de `prisma migrate diff` para el model SqlAplicado (nombre @id, sha256, estado,
-- aplicadoEn con @default(now()) y @map("aplicado_en"), y @@map("sql_aplicado")).
CREATE TABLE "sql_aplicado" ("nombre" TEXT NOT NULL, "sha256" TEXT NOT NULL, "estado" TEXT NOT NULL, "aplicado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "sql_aplicado_pkey" PRIMARY KEY ("nombre"));
