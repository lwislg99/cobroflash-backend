# SCRUM-2078 · Plazo de SCRUM-113 caducado: `scrum17-recapitulativa` migra a `withMerchant`

**16-dic-2026 · orquestador del equipo de Luis · carril S3 (tests), hecho por el orquestador con
todas las sesiones paradas.**

**Medido contra:** `origin/main` = `db9c2d9e522021436eb28839edf06387ee6765f9` · 2026-12-16T09:15:55Z

A9: comprobación → `tests/scrum113-migracion-fixtures.test.mjs`

Mi error: el comentario que explicaba la migración citaba la llamada que el detector busca, y el detector lo cazó (lo dice «Medido», abajo). Eso ya lo caza una comprobación: el propio scrum113. Y empujé sin pasar antes `npm run guards:entrada` en un árbol con dependencias, así que el ancla y la línea A9 salieron en rojo en el CI y no en local.

## Qué pasó

`tests/scrum113-migracion-fixtures.test.mjs` cayó el 16-dic: «CADUCÓ el plazo para migrar los tests
a withMerchant. Hoy 2026-12-16, plazo 2026-12-15, quedan 1». Lo midió el equipo de Javier en el CI
de su PR #3721 (run 49757409724). Ese rojo cae en el obligatorio de todos los PR de los dos equipos.

## Decisión

Opción ② de SCRUM-1644: **migrar el último pendiente**. Descartadas:
- mover `MIGRAR_ANTES_DE`: es aflojar lo que el guard exige (regla 41), y el fichero pide para eso
  el OK del fundador;
- pasar `scrum17` a `FUERA_DEL_PLAZO`: obliga a subir `FUERA_DEL_PLAZO_MAX` de 2 a 3, un trinquete
  que crece, y no existe ningún ticket que de verdad lo bloquee.

## Por qué ahora sí entra

El borrador #2392 (SCRUM-876h, octubre) ya hacía esta migración y estaba verde. No entró porque
`scrum1515` contaba los merchants de **toda** la tabla del banco compartido y caía al correr a la
vez. SCRUM-1579 (`3c9fe5070`) lo cambió para contar **por su sello**: ese bloqueo ya no existe.

## Qué cambia (solo tests; no toca `src/`)

- `tests/scrum17-recapitulativa.test.mjs`: los tres merchants (A fiscal, R receipt, B tenancy) nacen
  con `withMerchant` anidados, con los mismos datos. Sale el borrado a mano del `finally`: el
  fixture borra con todas sus tablas aunque el caso reviente. Ninguna aserción cambia.
- `tests/scrum113-migracion-fixtures.test.mjs`: `MIGRACION_PENDIENTE = []` y `MIGRACION_MAX = 0`.
  Campaña cerrada: el plazo ya no puede caducar.

## Medido

- `scrum113` solo, en local: 11/11 verde. Antes de corregirlo, mi propio comentario citaba la
  llamada `prisma.merchant.…` y el detector lo cazó (el guard de texto se caza a sí mismo).
- Gateado de `scrum17` (necesita banco): **no medido en local** (norma A6). Lo mide el obligatorio
  «build + tests (con banco desechable)» de este PR.
