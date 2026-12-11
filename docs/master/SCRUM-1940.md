# SCRUM-1940 · El parte admite sus propios «qué hay que hacer», además de los heredados del trabajo (S4) · rama `scrum-1940-tareas-del-parte`

**Medido contra:** `origin/main` = `93794e310cc72b48270c686d9d61a8adf5c44417` · 2026-12-04T13:31:55Z

Versión: Hotfix del piloto 2 (SCRUM-1937)

A9: sin fallo que generalice — los dos rojos de la tanda fueron del REGISTRO (ancla abreviada y esta línea), cazados por `guards:entrada` antes de empujar; el código no tuvo rojo propio. Trampa del entorno vista y ya conocida: `git show … > fichero` en PowerShell 5.1 escribe BOM y `preview-migracion --desde` cae en P1012; con `cmd /c` sale limpio.

**Skill UI:** cargada (yaqu-premium-ui; tokens de `tokens.css`/`styles.css`: `--surface`, `--border`, `--muted`, `--ink`,
`--danger`, `--ring`, `--r-full`, `--neutral-100/200`; un bloque bajo «Qué hay que hacer», no un rediseño).

Pedido del PILOTO-1 (4-dic, vía fundador): poder añadir EN EL PROPIO PARTE puntos solo de ese parte —admin u operario— y que
se distingan de los heredados del trabajo. Encargo del orquestador (cabecera del 4-dic).

## ① Medido antes de tocar

- **El trabajo** guarda su «qué hay que hacer» en UNA columna de texto: `jobs.que_hay_que_hacer` (`Job.queHayQueHacer`,
  SCRUM-1662), un párrafo libre; tope 2.000 en el alta y en `PATCH /admin/jobs/:id`.
- **El parte NO lo copia:** `GET /admin/partes/:id` lo LEE del trabajo en cada petición, tras la puerta por rol del técnico
  (`partes.routes.ts`, bloque SCRUM-1662 (c), «c.21964»), y lo manda como `queHayQueHacer`. Sin trabajo, sin tarea o sin
  acceso, `null`.
- **La hoja lo pinta** con `pintarQueHayQueHacer` (`parteDetailView.js`, SCRUM-1662d) justo debajo de la cabecera, en todos
  los estados, de SOLO LECTURA (`section.parte-tarea[data-parte-tarea]`, rótulo + `p.detail-tarea`). Sin tarea, nada.
  Lo fija `tests/scrum1662d-parte-pinta-que-hay-que-hacer.test.mjs` (④: nada que pulsar dentro del bloque).
- **`partes_trabajo` no tenía ranura** para puntos propios: `lineas` y `notas` entran en el sello (`contenidoCanonicoParte`)
  y en el PDF; `tecnicos` es otra cosa. → hace falta UNA columna; no una tabla (puntos de un solo parte, sin identidad ni
  consultas cruzadas: la misma forma que `tecnicos`, JSONB con default `'[]'`).

## ② Obra (aditiva)

- **Esquema (regla 40, A5):** `ParteTrabajo.queHayQueHacerPropio Json @default("[]") @map("que_hay_que_hacer_propio")`.
  DDL de `node scripts/preview-migracion.mjs --desde <schema de origin/main 93794e310>` (control positivo 37 tablas; veredicto
  aditiva), en `docs/sql/scrum-1940-parte-que-hay-que-hacer-propio.sql`:
  `ALTER TABLE "partes_trabajo" ADD COLUMN "que_hay_que_hacer_propio" JSONB NOT NULL DEFAULT '[]';`
  **② aplicado en PRODUCCIÓN y STAGING por el colaborador-fundador el 4-dic-2026 a las 13:28Z** (botón «Hecho en las dos» de su
  página, según el orquestador). **Dev: pendiente, carril J.** Las filas existentes (merchant 47 incluido) quedan con `[]`
  y se pintan igual que hoy.
- **Dominio** `src/modules/jobs/domain/parteQueHayQueHacer.ts`: `leerQueHayQueHacerPropio` (lista de textos, recortados, sin
  vacíos; tope 30 puntos y 500 caracteres; lo demás → 400 `que_hay_que_hacer_invalido`, sin aplicar nada; `null` vacía) y
  `puntosDelParte` (lo que sale: siempre lista de textos).
- **Candado (③):** `queHayQueHacerPropio` entra en `CAMPOS_CONTENIDO` (`parteTrabajo.ts`) → firmado/facturado = 409
  `parte_locked` por `permisoDeCampos`, igual que el resto del contenido. Admin y operario pueden (no es campo de admin).
- **Ruta** `PATCH /admin/partes/:id`: acepta `queHayQueHacerPropio` (la lista ENTERA). Multi-tenant por `findParte`
  (merchant + puerta del técnico), sin cambios. Las DOS vistas (`serializeParteParaElTecnico` y
  `serializeParteParaLaOficina`) sirven `queHayQueHacerPropio`.
- **No entra en el sello ni en el PDF:** ayuda de pantalla, como la tarea del trabajo (`contenidoCanonicoParte` no lo lee).
- **Hoja del parte:** el bloque heredado gana la marca «Del trabajo» sobre su párrafo y sigue sin nada que pulsar. Debajo,
  un bloque HERMANO `section.parte-tarea-propia[data-parte-tarea-propia]` (en la hoja se ve como una sola tarjeta, con una
  raya discontinua en medio): los puntos propios en lista; en BORRADOR cada uno con «Quitar» y una casilla con «Añadir»
  (o Intro); FIRMADO, la lista sin nada que pulsar, y sin puntos no se pinta. El rótulo «Qué hay que hacer» sale una vez
  por hoja (en el propio solo si el trabajo no tiene tarea y hay puntos). Si un guardado falla se repinta lo que había, se
  dice con `noSeGuardoElCambio` (`role="alert"`) y lo tecleado se queda en la casilla. Controles ≥44 px, foco con `--ring`,
  sin `style=`.

## Textos

- **Nuevo (uno):** `delTrabajo` = «Del trabajo». **Firmado por el orquestador por delegación del fundador, SCRUM-1656
  comentario 23192, firma nº50** (4-dic). Ficha: `docs/microcopy/2026-12-04-SCRUM-1940-del-trabajo.md`.
- **Reusos en sitio nuevo, cubiertos por la misma firma:** «Añadir» (`aManoAnadir`) y «Quitar» (`tramoQuitar`), SCRUM-1656
  c.23182; `noSeGuardoElCambio` (c.18288); «Qué hay que hacer» como nombre accesible/pista de la casilla (c.21548).

## Rojo primero

`tests/scrum1940-parte-puntos-propios.test.mjs` (dominio, candado, sello, ruta por AST, esquema+ALTER) y
`tests/scrum1940-parte-puntos-propios-vista.test.mjs` (hoja y cable). Con el código apartado (`git stash` de src, public,
prisma y docs/sql) y `dist` de main: **19 de 20 en rojo**; el verde era ④ («no entra en el sello»), que es cierto también en
main y es un guard. Con la obra: 20/20 en verde, y `scrum1662d` (10), `scrum1939`, `scrum1822` y `scrum1215f` siguen en
verde (66 tests, 0 fallos, en la tanda vecina).

## Lo que la obra movió en otros sitios (pre-push)

- `docs/sql/deriva-prod.sql` regenerado con `node scripts/generar-sql-deriva.mjs` (589 → 590 columnas; lo piden scrum461/733).
- `docs/legal/AUDITORIA_CAMINO_EMISION.md:40`: la cita `prisma/schema.prisma:2032` → `:2039` (`model VfSubmission`; las 7
  líneas de la columna nueva lo bajan). Solo el número y su nota de puesta al día; el texto de la auditoría no cambia
  (opción ① de scrum525d, mismo precedente que SCRUM-1662 y SCRUM-1939).
- scrum1194d (trinquete de vocabulario): la función que envolvía el PATCH se llamaba `guardar`, y el censo, que sigue un
  salto por NOMBRE de envoltorio, metió como llamadoras a todas las pantallas con otro `guardar` (el par declarado
  `PATCH /admin/partes/:id · ESTADOS_PARTE` pasaba a «ofrece todo»). Se arregló el código (regla 41): nombre único
  `guardarPuntosPropios`. El guard no se tocó.

## Sin medir

- Ninguna base: la ruta se fija por AST del fuente y por el dominio puro; no hay test con Postgres de esta pieza. El ② lo
  verifica quien lo aplicó.
- La hoja en un navegador de verdad (yaqu.app, cuenta +qa/46): pendiente tras el despliegue. El merchant 47 no se toca.

## 8-dic · la cola a verde (S3)

- Merge de `origin/main` (50787fcf7), limpio.
- Rojo REAL de la rama en el CI del 4-dic, medido en local tras el merge: **scrum411** (2 exports
  nuevos sin declarar: `MAX_LARGO_PUNTO`, `MAX_PUNTOS_PROPIOS`) y **scrum706** (`scrum683b`: el doble DOM
  no tiene `querySelectorAll` en los subnodos). Curado en el DATO y el CÓDIGO, no en el guard: la
  declaración va en `tests/_huerfanos-declarados.mjs` como `PIEZA_INTERNA_EXPORTADA`, y
  `atarPuntosPropios` se protege como ya hacía con `contenedor.querySelector`.
- Local tras el arreglo: scrum411 + scrum652d + scrum683b + los dos de SCRUM-1940 → 68/68.
