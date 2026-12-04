# SCRUM-1939 · El tiempo del parte: «Empezar a trabajar» ⇄ «Parar» y el tiempo a mano (S4) · rama `scrum-1939-fichaje-parte`

**Medido contra:** `origin/main` = `12798510894197275d42e565403447fcf98b360a` · 2026-12-04T11:15:11Z (cabecera `Date` de GitHub)

Versión: Hotfix del piloto 2 (SCRUM-1937)

**Skill UI:** cargada (yaqu-premium-ui; tokens de `tokens.css`, el Aviso #b45309 de DESIGN.md; una sección dentro de
«Horas y desplazamiento», no un rediseño).

A9: sin fallo que generalice — los dos rojos de la tanda propia fueron del INSTRUMENTO (el recorte de la sección en el
parte firmado se pasaba de largo; el elemento de mentira sobrevivía al repintado y ataba dos veces). Se corrigió el test,
no el código, y se dijo aquí.

Puesto S4, encargo del orquestador (cabecera del 4-dic): implementar el diseño YA FIRMADO, tal cual.
**Espec:** `DISEÑO-1939-FICHAJE-PARTE.md` (evaluación local; sha256 `4f575963a619aaea53a6cdc7bdbb1f1f801d91269d540b867051cbb9f5253af1`,
comprobado el 4-dic contra el fichero: coincide) + SCRUM-1939 c.23183. **Rótulos:** los 15 del §4, firmados por huella en
SCRUM-1656 c.23182 (uso nº47) con la corrección `tramoFinAntesQueInicio` = «El fin es antes que el inicio». Literales en
`docs/microcopy/2026-12-04-SCRUM-1939-tiempo-del-parte.md`. Tramo olvidado: opción (a), nada automático.

### Obra

- **Esquema (aditivo, regla 40):** `model ParteTramo` → tabla `parte_tramos`. Ni una columna en `partes_trabajo`.
  `docs/sql/scrum-1939-parte-tramos.sql` = el DDL del §3, literal (② aplicado en **producción** por el fundador el 4-dic,
  según el orquestador; **dev y staging PENDIENTES**, carril J). Tipos atados a ese DDL (`@db.Timestamptz(6)`, el índice
  con `map: "parte_tramos_merchant_parte"`). Los 3 CHECK y el índice único PARCIAL `parte_tramos_uno_abierto` no los puede
  declarar Prisma: viven en el SQL (precedente: SCRUM-631).
- **Dominio** `src/modules/jobs/domain/parteTramos.ts`: leer horas/minutos/hora de pared; el reloj de pared de la zona
  del merchant (`Merchant.timezone`, SCRUM-643) con sus funciones PÚBLICAS — no se exporta nada de `zonaDelMerchant.ts`,
  que lo leen los cálculos del art. 13 (regla 38); la vista que viaja al móvil (horas ya en la zona, día, total de lo cerrado).
- **Rutas** (`partes.routes.ts`), todas por `findParte` y con el candado del borrador: `POST /:id/tramos/iniciar` ·
  `POST /:id/tramos/parar` (`{fin?}`; de otro día SIN `fin` → 400 `tramo_pide_hora_de_fin`) · `POST /:id/tramos` (a mano:
  `{de,a}` o `{minutos}`) · `PATCH|DELETE /:id/tramos/:tramoId`. TODA consulta de tramos con `merchantId` Y `parteId`. El
  reloj del fichaje es el del servidor. P2002 del índice → 409 `tramo_ya_corriendo` con la vista. Corregir un tramo lo
  pasa a `origen: 'manual'` (sus horas ya no son las fichadas; la oficina lo ve). Respuestas con CÓDIGOS, no frases.
  `GET /:id` lleva `tiempo`; si los tramos no se pueden leer, el parte se abre igual con `tiempo: null`.
- **Declaraciones:** las 5 en `TECNICO_ALLOWED`, con motivo («sin importes»).
- **Sello:** los tramos NO entran en `contenido_hash` (como `equipmentId`): `paramsDeSello` no se tocó.
- **Pantalla** (`parteDetailView.js`, dentro de `pintarHoras`): el botón grande (verde «Empezar/Seguir»; «Parar» blanco con
  contorno y el cronómetro, calculado SIEMPRE de `inicio`), «Trabajando desde las {hora}», la lista por día («Hoy»; otro
  día, con el nombre de `Intl`), «corriendo», «a mano», el Total, el lápiz (✎, nombre «Editar») con sus casillas
  precargadas y «Quitar», y «Añadir tiempo a mano» plegado (`<details>`) con «De una hora a otra» / «Un rato» y los
  atajos +30 min / +1 h / +2 h. Entrada/salida INTACTAS debajo; con tramos, «Tiempo en la obra» calla (una sola cifra) y el
  aviso de horas al revés sigue. Firmado: los tramos como dato, sin botón ni lápiz. Sin `tiempo`: no se pinta NADA del
  tiempo (ni el botón). Con un tramo corriendo, firmar se para con «Para el tiempo antes de firmar».
- `styles.css`: bloque `SCRUM-1939` (tokens; ámbar Aviso para el olvidado; `prefers-reduced-motion`; targets ≥44 px).
- **No tocado (r40):** camino de emisión, `paramsDeSello`/canónico, `zonaDelMerchant.ts`, entrada/salida.

### Medido

- **Esquema contra el DDL** (banco desechable propio, PG 16.4, `127.0.0.1:55939/yaqu_tramos1939_test`): esquema de
  `origin/main` + `docs/sql/scrum-1939-parte-tramos.sql` → `migrate diff --from-url … --to-schema-datamodel prisma/schema.prisma`
  = **«This is an empty migration.»** (y NO propone tirar el índice parcial ni los CHECK). **Control positivo:** contra el
  esquema de `origin/main` (sin el modelo), el mismo instrumento propone `DROP TABLE "public"."parte_tramos"`.
- **Rojo primero, el índice «uno abierto»** (`tests/scrum1939b-tramos-postgres.test.mjs`, contra Postgres real, la tabla
  recreada con el SQL literal): árbol commiteado en `a4929d7dcc9357145cdc35bf3ba51c76c18836a6`; mutación M1 (`CREATE UNIQUE
  INDEX` → `CREATE INDEX`, numstat 1/1) → **3 rojos**: el control («el índice existe pero NO es único»), «dos Empezar a la vez»
  («hay más de un tramo corriendo en el mismo parte») y la base («aceptó un segundo tramo corriendo»). Restaurado → 8/8.
- **Tenencia por las llamadas reales** (`tests/scrum1939-tiempo-del-parte.test.mjs` ②): árbol en
  `a7f17a62b4721e70ba213537fde0f203fd93eb70`; M1 (el `deleteMany` sin merchant ni parte, numstat 1/1, `npm run build`
  entre medias) → rojo «parteTramo.deleteMany sin merchantId». Restaurado → 22/22.
- Mutaciones: catálogo → `tests/scrum1939b-tramos-postgres.test.mjs` · catálogo → `tests/scrum1939-tiempo-del-parte.test.mjs`.

### Lo que NO está hecho (y a quién le toca)

- **② en dev y staging** (carril J): hasta entonces, en esas bases `GET /admin/partes/:id` abre el parte con `tiempo: null`
  (sin botón), y los gestos de tramos darían 500. ⚠️ El robot mergea solo: si este PR entra antes de ②, staging/dev quedan así.
- **Verificación en yaqu.app:** tras el despliegue, con la cuenta +qa/46 (merchant 47 INTOCABLE).
- **Oficina** (`parteOficinaView.js`): no enseña los tramos; el diseño no lo pedía en esta pieza.
- Tramo abierto en un parte firmado por la cola sin cobertura (firma hecha offline con el tiempo corriendo): el clic de
  firmar lo impide en pantalla, pero el servidor no; ese tramo quedaría abierto sin poder pararse (solo en borrador).
