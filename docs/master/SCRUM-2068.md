# SCRUM-2068 · Barrido de las entradas huérfanas de la lista de silenciados (J2) · 15-dic

## SCRUM-2068 — el censo por comercio, con testigo sembrado; staging medido, sin limpiar

**Medido contra:** `origin/main` = `f5a9c6ac6d5f2ddd4429f511d2890383cbeb3a94` · 2026-12-15T02:56:33Z

Versión: 1.8 (SCRUM-2068)

### PASO 0

`git log origin/main --grep=SCRUM-2068`: 0. Ramas `scrum-2068*` en el remoto: 0 (control positivo del mismo
comando: `scrum-2041-fotos-galeria-y-peso` sale). PR con 2068: solo el #2068, que es otro trabajo. No había
ningún script de silenciados en `scripts/`.

### Qué se ha hecho

`scripts/censo-silenciados-huerfanos.mjs`. Lee `merchants.flags -> CLAVE_DE_SILENCIADOS` con `silenciadosDe()` de
la casa (desde `dist/`, no una copia) y, por comercio, cuenta las entradas y las huérfanas: las de un `id` que no
es de un cliente de ESE comercio. Imprime solo ids de comercio y recuentos.

- **Testigo sembrado.** La consulta de lectura añade con `UNION ALL` un comercio -1 con una entrada -1. Si el
  recorrido no lo ve como «1 entrada, 1 huérfana», sale CIEGO (código 2). También sale CIEGO con 0 comercios o
  si la tabla no se puede leer. Una lista que `silenciadosDe()` devuelve como `null` sale ILEGIBLE por comercio:
  no se cuenta como 0 y no se limpia.
- **Segunda sonda.** El recuento en SQL puro (`--sql` lo imprime sin conectar) se compara por comercio con el de
  Node.
- **La conexión** pasa por `exigirDestinoCorrecto` y `comprobarCredencialDeProduccion` antes de abrir el
  cliente. `node scripts/_censo-conexiones-a-base.mjs` lo clasifica así:
  `- scripts/censo-silenciados-huerfanos.mjs · conecta: $executeRawUnsafe+$queryRawUnsafe+new PrismaClient · escribe: $executeRawUnsafe · claves: DATABASE_URL_STAGING · guard: _clave-vs-destino.mjs:comprobarCredencialDeProduccion,_clave-vs-destino.mjs:exigirDestinoCorrecto`
  bajo `## protegido · 128`.
- **`--limpiar`** solo escribe con la clave `DATABASE_URL_STAGING` y el destino en OK. Hace UNA sentencia
  `jsonb_set` por comercio legible con huérfanas, con la forma de la de `quitarSilencio`: filtra
  `jsonb_array_elements` en la base, se queda con las entradas cuyo `id` es de un cliente de ese comercio, y no
  toca la columna si la clave no es un array. La lista nunca se lee en Node para reescribirla.
- **Sin fila de carril.** El ticket no lleva etiqueta `area-…` y el equipo de Javier no edita la tabla de
  `docs/equipo/dos-equipos.md` §3.3. El script va a `scripts/_sin-fila-declarados.json`, como los otros scripts
  del equipo J.

### Por qué no `quitarSilencio`

Devuelve `{ ok: false, motivo: 'not_found' }` si el cliente no es del comercio (`src/core/envios/silencio.ts`), así
que por diseño no sirve para una huérfana. `src/core/envios/*` es carril S1 y no se ha tocado. No se ha tocado
nada de `src/`.

### Staging, con el turno

Turno de staging tomado a las 2026-12-15T02:56:23Z, con `node scripts/turno-staging.mjs tomar --base staging`, y
soltado después: `estado` dice LIBRE. Destino: `acela.proxy.rlwy.net/railway`, la base `railway`. Solo lectura.

| comercio | entradas | huérfanas |
|---|---|---|
| 2 | 1 | 1 |
| los otros 8 | 0 | 0 |

Total: 1 huérfana sobre 9 comercios y 1 entrada. Ilegibles: 0. Testigo visto: 1 de 1. La sonda SQL coincide en
los 9 comercios. Que la huérfana sea la 3967 no se ha visto: el instrumento no imprime ids de cliente. Sí casa con
lo medido el 11-dic: una entrada, en el comercio 2.

### Lo que queda fuera

- **La limpieza de staging no se ha hecho.** El orquestador puso la regla de no empezarla con menos de 40k de
  contexto libre, y quedaban unos 30k (183k medidos, tope 215k). La puede hacer otra sesión sobre esta rama:
  tomar el turno, `node scripts/censo-silenciados-huerfanos.mjs --limpiar`, que mide antes y después, y soltar el
  turno.
- **Producción no se ha leído.** El guard no deja que el script la lea en ningún sitio:
  `comprobarCredencialDeProduccion` (`scripts/_clave-vs-destino.mjs:340`) devuelve `PRODUCCION_EN_ARBOL` para el
  host de producción sin mirar dónde corre el script. La vía sin el guard es pegar en la consola de datos de
  Railway la consulta de solo lectura que imprime `node scripts/censo-silenciados-huerfanos.mjs --sql`. Esa
  consulta no comprueba que cada `id` sea entero, cosa que `silenciadosDe` sí hace. Cómo se mide producción lo
  decide el fundador.
- **La fusión de clientes** (SCRUM-1915; `fusionClientes.ts` no arrastra ni recoge el silencio del absorbido)
  sigue igual.

### Tests

`tests/scrum2068-silenciados-huerfanos.test.mjs`: 8 casos, ninguno gateado y sin Postgres. Usa la lógica pura y
el doble de la casa (`tests/_envio-doblado.mjs`). **Rojo primero:** antes de existir el script, el fichero cayó con
`ERR_MODULE_NOT_FOUND`. Con el script: 8 de 8.

Las tres mutaciones de `MUTACIONES_QUE_ME_TUMBAN` (nadie es huérfano, ilegible sumado como 0, sin mirar el
testigo) se han declarado y **no se han corrido**: no se afirma que tumben.

A9: comprobación → `tests/scrum2068-silenciados-huerfanos.test.mjs`

## SCRUM-2068b — la huérfana de staging, limpiada con el turno; antes y después por comercio

**Medido contra:** `origin/main` = `e16f74d61b244266b4cf3d2decb5b00504478c38` · 2026-12-15T03:33:29Z

Versión: 1.8 (SCRUM-2068)

### PASO 0

`git log origin/main --grep=SCRUM-2068`: los dos commits de #3690 y su merge `e16f74d61`; ninguno de 2068b. Ramas
`scrum-2068*` en el remoto: 0 (control positivo del mismo listado: 122 ramas `scrum-` vivas). PR con 2068: el
#2068, que es otro trabajo, y el #3690, mergeado. `npm run arbol:mio -- 2068`: MIO. Sin tocar código: el script y
su test se han corrido tal como están en `main`.

### El turno de staging

- **Antes de tomarlo**, `npm run turno:estado -- --base staging`: «Turno LIBRE en la base "railway"».
- **Tomado** con `node scripts/turno-staging.mjs tomar --base staging --ref scrum-2068b-limpiar-staging --minutos 20`:
  `MARCA=YAQU_STAGING lock:DESKTOP-A24926K.e1f0c99a82@2026-12-15T03:32:56.624Z`. `turno:estado` lo dio
  «VIGENTE», con «ejecución puntual de «scrum-2068b-limpiar-staging»».
- **Soltado** con `node scripts/turno-staging.mjs soltar --base staging`: «Turno SOLTADO sobre la base "railway"
  (marcador limpio)». `turno:estado` después: «Turno LIBRE en la base "railway"».

### Antes · `node scripts/censo-silenciados-huerfanos.mjs --clave DATABASE_URL_STAGING` (salida 0)

    [destino] DATABASE_URL_STAGING → acela.proxy.rlwy.net/railway (STAGING) ✅
    base: railway · clave: DATABASE_URL_STAGING · modo: solo lectura
      comercio 2 · entradas 1 · huérfanas 1
      (8 comercios con la lista vacía o sin lista; testigo sembrado visto: 1 de 1)
      TOTAL · huérfanas 1 sobre 9 comercios y 1 entradas · ilegibles 0 · comercios con huérfanas: 2
      contraste con el recuento en SQL: coincide (9 comercios legibles)

Es lo que midió el tramo de arriba: se limpió solo porque coincidía.

### Limpieza · `node scripts/censo-silenciados-huerfanos.mjs --limpiar` (salida 0)

    [destino] DATABASE_URL_STAGING → acela.proxy.rlwy.net/railway (STAGING) ✅
    base: railway · clave: DATABASE_URL_STAGING · modo: LIMPIAR
      comercio 2 · entradas 1 · huérfanas 1
      (8 comercios con la lista vacía o sin lista; testigo sembrado visto: 1 de 1)
      TOTAL · huérfanas 1 sobre 9 comercios y 1 entradas · ilegibles 0 · comercios con huérfanas: 2
      contraste con el recuento en SQL: coincide (9 comercios legibles)
    LIMPIEZA · 1 sentencias: comercio 2 → 1 fila
    DESPUÉS:
      (9 comercios con la lista vacía o sin lista; testigo sembrado visto: 1 de 1)
      TOTAL · huérfanas 0 sobre 9 comercios y 0 entradas · ilegibles 0 · comercios con huérfanas: ninguno

### Después · el mismo comando que el «antes» (salida 0)

    [destino] DATABASE_URL_STAGING → acela.proxy.rlwy.net/railway (STAGING) ✅
    base: railway · clave: DATABASE_URL_STAGING · modo: solo lectura
      (9 comercios con la lista vacía o sin lista; testigo sembrado visto: 1 de 1)
      TOTAL · huérfanas 0 sobre 9 comercios y 0 entradas · ilegibles 0 · comercios con huérfanas: ninguno
      contraste con el recuento en SQL: coincide (9 comercios legibles)

Se corrió aparte porque el «DESPUÉS» de `--limpiar` no se contrasta con la sonda SQL; este sí.

### Población

Los mismos 9 comercios de la base `railway` en las tres salidas, con 0 ilegibles. El testigo sembrado (comercio
-1) sale 1 de 1 en las cuatro mediciones: el antes, las dos de dentro de `--limpiar` y el después. La sonda SQL
coincide en los 9 comercios en el antes y en el después. Se escribió una sola fila: la del comercio 2.

**Lo que no se ha visto.** Que la entrada borrada sea la del cliente 3967: el instrumento no imprime ids de
cliente, aunque casa con lo medido el 11-dic y con el tramo de arriba. Tampoco se ha medido si el comercio 2 se
queda con la lista vacía (`[]`) o sin la clave. Lo primero es lo que dice `sqlDeLimpieza`
(`COALESCE(jsonb_agg(e), '[]'::jsonb)` dentro de `jsonb_set`), pero solo está leído en el código. El instrumento
cuenta los dos casos juntos, como «lista vacía o sin lista».

### Lo que queda fuera

- **Producción** no tiene listas: 15 comercios, los 15 «sin lista». Lo midió el fundador con la consulta de
  `--sql` (Jira, comentario 23577). Esta sesión no la ha leído ni tocado.
- **La fusión de clientes** (SCRUM-1915; `fusionClientes.ts` no arrastra ni recoge el silencio del absorbido)
  sigue igual.
- **El código no se ha tocado:** ni `src/`, ni el script, ni su test. Este tramo es solo de documentación.

### Tests

Con `dist` del build con tipos (`npm run build`, salida 0) y el reporter spec, leyendo el resumen de cada comando:

- `scrum2068*`, `scrum1294-a9-leccion-en-a10`, `scrum267*`, `scrum237*` y `scrum700*` (sin filtro), 5 ficheros:
  39 casos, 39 pasan, 0 fallan, 0 saltados.
- `scrum419*`, `scrum719*`, `scrum976*`, `scrum189*` (13 ficheros) y `scrum742*`, 16 ficheros: 198 casos, 189
  pasan, 0 fallan y 9 saltados. Los 9 son de `scrum189x`, gateados por `QA_DB_TEST` o `LIBRO_PG_URL`, y su verde
  no habla de ellos.
- `npm run guards:entrada`: 187 de 187. `npm run pre-push`: 39 ficheros (187 + 170), salida 0.
- Los 5 de árbol entero que `guards:entrada` pide a mano (`scrum195`, `scrum414`, `scrum694`, `scrum710b`,
  `scrum737`): 38 de 38.
- **La suite entera no se ha corrido en local**, porque no cabe en este encargo (13 tramos, unos 2.000 s). La
  corre el CI.

A9: sin fallo que generalice — la limpieza pasó por el instrumento de la casa, con su guard de destino, el turno y dos sondas, y el antes y el después salieron como se esperaba; no hubo tropiezo que una comprobación pudiera impedir
