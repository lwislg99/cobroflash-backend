-- SCRUM-2003 · tabla de solicitudes de /consultoria/ (aplicada por SCRUM-2005)
CREATE TABLE "consultoria_solicitudes" ("id" SERIAL NOT NULL, "nombre" TEXT NOT NULL, "empresa" TEXT NOT NULL, "contacto" TEXT NOT NULL, "personas" TEXT NOT NULL, "texto" TEXT, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "consultoria_solicitudes_pkey" PRIMARY KEY ("id"));
