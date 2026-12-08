-- docs/sql/scrum-1939-parte-tramos.sql — SCRUM-1939 · los tramos de tiempo del parte. ADITIVO.
--
-- Es el DDL del §3 de DISEÑO-1939-FICHAJE-PARTE.md (lienzo firmado por huella, SCRUM-1656 c.23182),
-- tal cual. Orden de la casa (A5): ① decisión → ② este ALTER en las TRES bases ANTES QUE EL PR →
-- ③ el PR con esquema + código + tests. Bases: dev, staging, producción.
--   · producción: aplicado por el fundador el 4-dic-2026 («listo hecho», vía orquestador).
--   · dev y staging: PENDIENTES el 4-dic-2026 (carril J).
--
-- Una tabla NUEVA: ni DROP, ni DELETE, ni ALTER sobre lo que ya existe. `partes_trabajo` no se toca.
--
-- 🔴 Prisma NO declara ni los CHECK ni el índice PARCIAL de abajo, y no los ve. Son la red de la
--    base: un tramo «a medias» no entra, y dos «Empezar» a la vez sobre el mismo parte no abren dos
--    tramos — el segundo revienta RUIDOSAMENTE (precedente SCRUM-685b). Los vigila, contra un
--    Postgres real, `tests/scrum1939b-tramos-postgres.test.mjs`.

CREATE TABLE parte_tramos (
  id          SERIAL PRIMARY KEY,
  merchant_id INTEGER NOT NULL,
  parte_id    INTEGER NOT NULL,
  inicio      TIMESTAMPTZ,
  fin         TIMESTAMPTZ,
  minutos     INTEGER,
  origen      TEXT NOT NULL,
  creado_por  INTEGER,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL,
  -- o tiene horas (inicio, fin opcional mientras corre), o es solo minutos; nunca a medias
  CONSTRAINT parte_tramos_forma CHECK (
    (inicio IS NOT NULL AND minutos IS NULL)
    OR (inicio IS NULL AND fin IS NULL AND minutos IS NOT NULL AND minutos > 0)
  ),
  CONSTRAINT parte_tramos_orden  CHECK (fin IS NULL OR inicio IS NULL OR fin > inicio),
  CONSTRAINT parte_tramos_origen CHECK (origen IN ('fichaje', 'manual'))
);
CREATE INDEX parte_tramos_merchant_parte ON parte_tramos (merchant_id, parte_id);
-- LA RED: como mucho UN tramo corriendo por parte.
CREATE UNIQUE INDEX parte_tramos_uno_abierto
  ON parte_tramos (merchant_id, parte_id)
  WHERE fin IS NULL AND inicio IS NOT NULL;
