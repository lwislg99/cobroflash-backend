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

### Una tabla nueva entra en los censos (lo que la tanda pidió, uno por uno)

La primera tanda completa dio 39 rojos. Ninguno era de comportamiento: eran los censos que exigen que un
modelo, una ruta o un export NUEVOS se declaren. Se declararon en el sitio que cada uno pide, sin aflojar ninguno:

- `parteTramo` en `ORDEN_BORRADO_MERCHANT` (antes que `parteTrabajo`; sin FK, nadie le apunta) — de ahí lo heredan
  el barrido del demo (SCRUM-314) y el borrado del merchant (SCRUM-192) —, en `MODELOS_POR_MERCHANT` de la fixture
  (SCRUM-172), `parte_tramos` en el `TABLES` del backup (SCRUM-241), `parteTramo.origen` como NO personal
  (SCRUM-1547), `docs/sql/deriva-prod.sql` regenerado con su generador (SCRUM-222/461/733), el `deleteMany` de «Quitar»
  en el censo de borrados con su respuesta (SCRUM-337), la expresión de la hora de pared en el catálogo (SCRUM-1325),
  los 8 saltos de `scrum1939b` en el inventario con su motivo escrito en el sitio (SCRUM-419/456) y la población de
  `partes.routes.ts` de 10 a 15, con el rol decidido allí (SCRUM-992).
  ⚠️ **Borrado y export de datos de un merchant:** sumar la tabla a esas listas es lo que hace que sus filas se
  borren y se vuelquen con las demás. Dejarla fuera sería peor (filas que sobreviven al borrado). Se dice aquí porque
  roza un STOP del CLAUDE.md («datos de clientes: export/borrado»).
- **Código, no guard:** las rutas de tramos van ahora DELANTE del dictado (el guard de SCRUM-683b lee el dictado
  hasta `export default` y se tragaba los `create` de los tramos), y cada handler llama a `findParte` y al candado
  directamente, sin el auxiliar de dos niveles que no ven SCRUM-992 ni SCRUM-849. El cuerpo se lee campo a campo
  (SCRUM-1185), y la pantalla nombra las rutas con literales que el censo de consumo sí lee. Tres exports que solo
  usaba el propio módulo dejan de serlo (SCRUM-411). La regla `.parte-tramo-editor[hidden]` sobraba: ya la cubre la
  global (SCRUM-731). Mis aserciones ya no leen etiquetas con el `>` pegado (SCRUM-553).
- **Rojos que no son de esta rama** (la misma base, `127985108`, tiene el CI verde): SCRUM-351 (los `node_modules`
  de los worktrees del checkout compartido de ESTA máquina), SCRUM-525d (anclas de `src/lib/invoicing.ts`) y SCRUM-860
  (`invoicesAdmin.routes.ts:477`) — ficheros que esta rama no toca —; SCRUM-389 cayó en la tanda y pasa suelto.

### Medido

- **Esquema contra el DDL** (banco desechable propio, PG 16.4, `127.0.0.1:55939/yaqu_tramos1939_test`): esquema de
  `origin/main` + `docs/sql/scrum-1939-parte-tramos.sql` → `migrate diff --from-url … --to-schema-datamodel prisma/schema.prisma`
  = **«This is an empty migration.»** (y NO propone tirar el índice parcial ni los CHECK). **Control positivo:** contra el
  esquema de `origin/main` (sin el modelo), el mismo instrumento propone `DROP TABLE "public"."parte_tramos"`.
- **Rojo primero, el índice «uno abierto»** (`tests/scrum1939b-tramos-postgres.test.mjs`, contra Postgres real, la tabla
  recreada con el SQL literal): árbol commiteado en `a4929d7dcc9357145cdc35bf3ba51c76c18836a6`; mutación M1 (`CREATE UNIQUE
  INDEX` → `CREATE INDEX`, numstat 1/1) → **3 rojos**: el control («el índice existe pero NO es único»), «dos «Empezar» a la vez»
  («hay más de un tramo corriendo en el mismo parte») y la base («aceptó un segundo tramo corriendo»). Restaurado → 8/8.
- **Tenencia por las llamadas reales** (`tests/scrum1939-tiempo-del-parte.test.mjs` ②): árbol en
  `a7f17a62b4721e70ba213537fde0f203fd93eb70`; M1 (el `deleteMany` sin merchant ni parte, numstat 1/1, `npm run build`
  entre medias) → rojo «parteTramo.deleteMany sin merchantId». Restaurado → 22/22.
- Mutaciones: catálogo → `tests/scrum1939-tiempo-del-parte.test.mjs` (M1 tenencia y M2 el índice; M2 vivía en
  `scrum1939b`, que corre sin banco en el meta-guard y salía CIEGO: ver «Curar el CI» abajo).
- **Tanda completa** (`npm test`, con `LIBRO_PG_URL` al banco propio, 2.ª pasada): 15218 tests · 7 rojos, 6 ajenos a
  la rama (abajo) y SCRUM-1194d, declarado después y verde suelto. `guards:entrada` sobre
  `9b93d57d90406fa67ad303895543bf49e9e47d13`: 17 guards, 187 tests, 0 fallos; los 5 de árbol entero (SCRUM-1560): 38/38.
- **Foto** (banco de vista: la vista REAL y la CSS real, 405 px): los cuatro estados (sin empezar, corriendo, parado
  con el manual abierto, olvidado de ayer). Corregido por ella: las casillas de «a mano» no tenían borde.

### Lo que NO está hecho (y a quién le toca)

- **② en dev y staging** (carril J): hasta entonces, en esas bases `GET /admin/partes/:id` abre el parte con `tiempo: null`
  (sin botón), y los gestos de tramos darían 500. ⚠️ El robot mergea solo: si este PR entra antes de ②, staging/dev quedan así.
- **Verificación en yaqu.app:** tras el despliegue, con la cuenta +qa/46 (merchant 47 INTOCABLE).
- **Oficina** (`parteOficinaView.js`): no enseña los tramos; el diseño no lo pedía en esta pieza.
- Tramo abierto en un parte firmado por la cola sin cobertura (firma hecha offline con el tiempo corriendo): el clic de
  firmar lo impide en pantalla, pero el servidor no; ese tramo quedaría abierto sin poder pararse (solo en borrador).

### Curar el CI (run 47329434475, 4-dic-2026)

- **SCRUM-860:** `PATCH …/tramos/:tramoId` leía el tramo sin `select`; ahora nombra solo `id, inicio, fin, createdAt`.
- **SCRUM-525d:** `docs/legal/AUDITORIA_CAMINO_EMISION.md:40` re-anclada a `prisma/schema.prisma:2031` (el modelo nuevo la bajó 31).
- **Meta-guard CIEGO:** la mutación del índice «uno abierto» estaba declarada en `scrum1939b` (gateado por `LIBRO_PG_URL`, el
  job del meta-guard no tiene banco → SALTADO → CIEGO). Pasa a `scrum1939-tiempo-del-parte` con un test que lee el DDL sin
  base; mutación comprobada a mano: `CREATE INDEX` en vez de `CREATE UNIQUE INDEX` → el test cae; restaurado → verde.