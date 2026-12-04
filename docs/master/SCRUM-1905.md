# SCRUM-1905 · El importador de clientes «de cualquier Excel»: el MOTOR y sus dos rutas (S1)

**Medido contra:** `origin/main` = `8169a3d9bbcdff9a5cda00c90900cbc7da73a8e5` · 2026-12-03T18:25:01Z

Versión: Hotfix del piloto (SCRUM-1893)

A9: sin fallo que generalice — dos tropiezos de medición, cazados antes de afirmar nada y ya cubiertos por la A3 escrita («un cero es "no he mirado"»): la primera tanda completa salió CIEGA (1.883 ficheros en la línea de órdenes de Windows, sin TAP; se relanzó con el glob `tests/*.test.mjs`), y el primer control positivo del sufijo miró una rama ya borrada (se repitió sobre una que existe hoy).

Puesto S1, encargo del orquestador (cabecera del relevo del 3-dic; firma SCRUM-1656 c.21408, delegación c.21978). Rama `scrum-1905-importador-motor`. Espec: SCRUM-1879 c.23151 (las tres leyes de la prueba real del 3-dic). Lo empezó la sesión anterior del puesto (contrato del cerebro y tests en rojo, `946e1214a`), que cayó por límite de uso; esta sesión lo termina. Sin cambios de esquema, sin dependencias nuevas (`read-excel-file` ya autorizada, SCRUM-1022 c.16597), sin texto de pantalla: los errores y motivos son CÓDIGOS (`sin_nombre`, `mapeo_no_valido`…); los textos los pondrá la vista previa (S2) con su firma.

## Qué se hizo

- **`src/modules/system/domain/importadorClientes/motor.ts`** — `leerFichero` (xlsx por la firma, CSV troceado ENTERO sin tirar líneas vacías), `analizar`, `planConMapeo`, `comprobarRecuento`, `mapeoValido`, `ROLES`.
  - ① **El código manda.** Diccionario CERRADO de cabeceras (igualdad exacta sobre la forma normalizada, sin «se parece a»): «Tfno», «Domic.», «NOMBRE COMUNIDAD» se quedan en `ignorar` con origen `ninguno` y sus muestras. Una cabecera conocida cuyo contenido no casa (una «Teléfono» con correos) se corrige a lo que el contenido COMPRUEBA, y lo dice (`correccion`). Una columna SIN cabecera solo se decide por contenido comprobable (correo, NIF; teléfono y CP con al menos dos celdas): una nota suelta no es nada.
  - El **cerebro** (`src/core/cerebro/cerebro.ts`, adaptador «ninguno» en producción, sin env) se consulta UNA vez por fichero, con ≤ 15 filas, y solo si queda alguna columna sin decidir. Su respuesta se comprueba contra el contenido y, si sobrevive, va a la columna como `sugerencia` (con `discrepa` cuando el código ya había decidido). Nunca cambia el mapeo ni las filas: lo prueba el test con un adaptador que revienta y otro que devuelve basura.
  - ② `planConMapeo` rehace el plan con el mapeo de la persona: cualquier rol en cualquier columna, cualquier fila de cabecera, filas excluidas.
  - ③ **Recuento:** cada fila sale UNA vez como `importar`, `rechazada` o `ignorada`, las dos últimas siempre con motivo; `comprobarRecuento` lanza `recuento_descuadrado` si no, y se llama dentro de `construirPlan`: un plan descuadrado no sale.
- **`ejecutar.ts`** — `ejecutarImportacion` y la primitiva `altaConNumero`: por cada alta, una transacción con `pg_advisory_xact_lock(1754, merchantId)` (espacio nuevo; los existentes van de 1748 a 1753), búsqueda por la llave, `reservarNumeroDeCliente` (SCRUM-1906) y `create` con `numero` y `portalToken` (el mismo `generatePortalToken` del alta real, ahora exportado de `customerAdmin.ts`). **Hallazgo de S2 vía orquestador** (scrum767): sin token, el cliente importado nacía sin enlace de portal; decisión del orquestador: no se declara la excepción, el cliente importado es un cliente entero. Rojo primero en `8c6002f25`.
- Teléfonos: móvil si empieza por 6/7, fijo si por 8/9; el rango IMPOSIBLE de los datos de prueba (`34 0…`, SCRUM-262) se acepta como fijo, y un `000…` de 9 cifras no se toma por el prefijo internacional `00`. Los fixtures usan ese rango; el reparto móvil/fijo se mide sobre la función pura. Un fallo al guardar rechaza ESA fila (`error_al_guardar`) y sigue. Repetir el mismo plan no duplica (`ya_existe`).
- **Rutas** (`customersAdmin.routes.ts`, las dos con `requireRole('admin')`, merchant de la sesión):
  - `POST /admin/customers/import/analizar` `{fichero, codificacion?}` → el plan + `huella` (sha256 del fichero). No escribe.
  - **Ampliación de contrato** (orquestador, 3-dic, a petición de S2): con `{mapeo, excluidas}` opcionales devuelve `planConMapeo` con la MISMA huella, para que la vista previa recalcule el recuento tras cada reasignación. Mapeo o excluidas inválidos → 400, sin escribir. Sin ellos, igual que antes.
  - `POST /admin/customers/import/ejecutar` `{fichero, huella, mapeo, excluidas?}` → huella distinta 409 `fichero_distinto`; mapeo inválido (nº de columnas, rol fuera de `ROLES`, sin `nombre`, cabecera fuera de rango) 400 `mapeo_no_valido`; bien → `{recuento, porMotivo, filas}`.
  - Tope: 5.000 filas (`demasiadas_filas`).

## La LLAVE DE IDEMPOTENCIA (aprobada por el orquestador tal como la propuso la sesión anterior)

Dos filas del fichero, o una fila y un cliente ya guardado DEL MISMO merchant, son el mismo cliente si comparten CUALQUIERA de:
- teléfono/móvil en sus formas buscables (`formasBuscables`, cruzadas entre `phone` y `mobile`);
- correo, sin distinguir mayúsculas;
- NIF normalizado (`normalizarNif`), sin distinguir mayúsculas.

Sin ninguno de los tres: nombre + dirección, o nombre + CP. `name` solo nunca es llave (precisión 2 del fundador en SCRUM-578). Consecuencia declarada: una fila con nombre y SOLO ciudad (sin teléfono, correo, NIF, dirección ni CP) no tiene llave y se rechaza como `solo_nombre`, en vez de entrar sin poder deduplicarse. Dentro del fichero, la segunda aparición sale `ignorada · duplicada_en_el_fichero`; contra la base, `ignorada · ya_existe`. Dos «ejecutar» a la vez del mismo merchant se ponen en fila por el cerrojo.

## BUG HEREDADO, misma zona (regla 37)

El `POST /admin/customers/import` VIEJO creaba con `prisma.customer.create` a pelo y esquivaba la numeración por empresa de SCRUM-1906: los clientes importados salían con `numero = null` y el censo B no los veía. Ahora `importarClientes` recibe la base con `$transaction` y crea por `altaConNumero`, el mismo camino del importador nuevo (cerrojo + llave + número + alta en una transacción). Rojo primero: `scrum1905-import-viejo-con-numero` (commit `17aced70f`), por el handler REAL del router: antes del arreglo, las dos altas llegaban por el delegado suelto, sin número. SCRUM-1955 retiró la ruta `/import`, y desde entonces ese mismo test comprueba que da el 404 de «no montada».

Los dobles de tres tests del importador viejo (`scrum312`, `scrum884`, `scrum1136`) ganan un `$transaction` con contador: es la firma nueva de la función, no una relajación; sus afirmaciones no cambian.

## Medido

- `tests/scrum1905-importador-motor.test.mjs`: 22/22 (H2, móvil/fijo, H3a, H3b, fila-nota en .xlsx de verdad, cerebro ×4, vista previa, recuento con su control y 300 tablas al azar con semilla fija, ejecutar ×3, rutas ×4 con la ampliación). Fixtures 100 % SINTÉTICOS, NIF calculados, teléfonos del rango imposible.
- Tanda completa, en dos mitades por el tope de 10 min (`tests/scrum1*.test.mjs` y el resto): 1.883 ficheros, 15.098 tests, 222 saltados. Los rojos y su destino: 1906-B, 767, 219, 262, 411, 1185, 1325b, 1344, 1294, 1022 eran míos y están arreglados (cada uno re-corrido en verde); 1244c, 804 y 921d pasan en solitario (carga de dos tandas a la vez y ramas que cambiaban durante la tanda); 351 es la topología de ESTA máquina (29 worktrees ajenos con `node_modules` colgando), no del código.
- `guards:entrada`: 17 guards, 187 tests, 0 fallos. Los 5 de árbol entero (195, 414, 694, 710b, 737): 38/38.
- Contexto de esta sesión al entregar: medido en su jsonl (ver el informe al orquestador).

## Lo que NO hace este ticket

- La vista previa (pantalla) es de S2, encima de estas rutas.
- No retira el `/import` viejo ni su pantalla: siguen vivos hasta que la vista previa los sustituya.
- Ningún adaptador de modelo de red: en producción el cerebro es «ninguno» (SCRUM-1879 c.23091).

## SCRUM-1905b · S2 · la vista previa editable del importador de clientes

**Medido contra:** `origin/main` = `8169a3d9bbcdff9a5cda00c90900cbc7da73a8e5` · 2026-12-03T18:39:30Z

**Versión:** Hotfix del piloto (SCRUM-1893). Puesto: S2 (front). El motor es de S1 (SCRUM-1905, rama
`scrum-1905-importador-motor`); este tramo es SOLO la pantalla. La rama `scrum-1905b-vista-previa` sale de
`origin/main` en `8169a3d9b`.

A9: comprobación → `tests/scrum1905b-vista-previa-importador.test.mjs`

Mutaciones: catálogo → `tests/scrum1905b-vista-previa-importador.test.mjs`

> ⚠️ **Este fichero lo crea también S1** con su tramo del motor (rama sin mergear al escribir esto). No
> copio su tramo. Quien entre SEGUNDO en `main` resuelve el add/add CONCATENANDO: el tramo de S1 delante
> y este apéndice detrás, sin tocar una línea del otro (precedente: SCRUM-1897/1897b). Y este PR NO PUEDE
> entrar antes que el del motor: lo impide el guard ⓪ de su test.

**Skill UI:** cargada la norma (yaqu-premium-ui: una pantalla, tokens de DESIGN.md, sin tokens nuevos; el
«✦» se pinta por primera vez, sobrio: botón de contorno en verde tinta, nunca relleno de marca).
**Microcopy:** dos fichas, las dos firmadas por el orquestador con la delegación del fundador, sin cambiar
letra:
- `docs/microcopy/2026-12-03-SCRUM-1905-vista-previa-importador.md` — los 38 literales nuevos y la nota de
  diseño, SCRUM-1656 c.23156 (uso nº40). En el mismo comentario, el «✦» queda como el distintivo de la IA
  de la casa: sugerencia visible que jamás decide sola.
- `docs/microcopy/2026-12-03-SCRUM-1905-textos-del-importador-viejo.md` — regularización de 12 textos del
  modal viejo que la pantalla reutiliza y no tenían ficha, SCRUM-1656 c.23162 (uso nº42). Ver A9 abajo.
- Las tres pastillas, re-firmadas en caja de frase («Se importa» · «Rechazada» · «Ignorada»), SCRUM-1656
  c.23163 (uso nº43): `.status-pill` ya las pone en mayúsculas por CSS (en pantalla, idénticas) y la forma en
  mayúsculas chocaba con el control negativo de SCRUM-514. El guard no se tocó.

**Excepción de carril:** el enganche (una línea en `public/dashboard/js/customersView.js`, de J2: que el
botón «Importar» abra `abrirImportadorVistaPrevia` en vez de `openImportCsvModal`) lo pongo yo en este PR
por excepción declarada y registrada en **SCRUM-1905 comentario 23155**. Alcance: esa línea y nada más de
`customersView.js` ni de `csvImport.js`; J2 queda invitado a revisarla en el PR. El hook de carril no la
bloqueó. `csvImport.js` (el modal viejo) se queda entero y sin uso desde el botón.

### La pieza

`public/dashboard/js/importadorVistaPrevia.js` (nuevo, S2), cargado en `index.html` y en la precarga de
`sw.js` detrás de `csvImport.js`:

1. **Elegir** fichero o pegar (textos firmados del modal viejo). Sube los BYTES; el navegador no parsea
   (SCRUM-312).
2. **Vista previa** con el plan de `POST /admin/customers/import/analizar`:
   - El **recuento** arriba, pegado al borde al bajar (`position: sticky`): «Entraron N filas → se
     importarán X · rechazadas Y · ignoradas Z», con las cifras del MOTOR.
   - **Fila de los títulos** reasignable (o «Sin fila de títulos»).
   - **Tabla de columnas**: letra y título original, selector con los 12 roles del motor, hasta 5
     muestras. Notas por columna: la corrección del código («Ponía X, pero trae Y»), el aviso «No sabemos
     qué es esta columna» y la sugerencia **✦** si llega del modelo — un BOTÓN; solo al pulsarlo se elige.
   - **Fila a fila**: número, pastilla («Se importa» / «Rechazada» / «Ignorada», en mayúsculas por CSS), el cliente que saldría o el
     motivo; las dudosas con borde ámbar y «Revisa: …». Se ven las 200 primeras (y se dice).
   - Cada cambio de selector vuelve a pedir `/analizar` con `{mapeo}` y repinta recuento, notas, filas y
     botón. Una respuesta vieja que llega tarde NO pinta (contador de peticiones). Mientras recalcula,
     «Recalculando…» y el botón desactivado.
3. **Ejecutar** manda el plan EDITADO a `/import/ejecutar` con la `huella` del fichero que se vio; errores
   por código (`err.data.error`) con sus textos firmados. **Resultado**: «Importación terminada» y el
   recuento final por motivo.

**Contrato de la ruta usado (acordado el 3-dic con el orquestador y pasado a S1):** `/import/analizar`
acepta `{mapeo, excluidas}` opcionales y entonces devuelve `planConMapeo(...)` con la misma huella; sin
ellos, igual que antes. Sin esto, el recuento no podría recalcularse al reasignar.

**Lo que NO hace (a propósito):** excluir filas a mano (el motor lo admite; no estaba en el encargo y
haría falta texto nuevo); las celdas crudas por fila (el plan no las trae y el navegador no parsea: nota
de diseño aprobada en c.23156).

### Las pruebas

`tests/scrum1905b-vista-previa-importador.test.mjs`, 14 casos en el banco de vistas. El servidor se
emula con el motor REAL de `dist` (`leerFichero`, `analizar`, `planConMapeo`, `mapeoValido`,
`ejecutarImportacion`), no con planes escritos a mano. Fixtures sintéticos, NIF calculados.

- ⓪ Guard de dependencia: `/import/analizar` y `/import/ejecutar` con `requireRole('admin')` en
  `customersAdmin.routes.ts`, y `/analizar` usando `planConMapeo` con el `mapeo`. Y los roles de la
  pantalla = `ROLES` del motor; cada motivo de fila y de ejecución que el motor escribe, traducido.
- ① Cada literal nuevo, en SU ficha (por ruta, no «en alguna»); cada reutilizado, firmado en alguna.
- ② El excel del piloto en CSV (cabecera «NOMBRE COMUNIDAD»): 0 importables, botón desactivado y «Elige
  qué columna es el Nombre»; UNA reasignación → recuento del motor con 5, «Importar 5 clientes», las cinco
  fila a fila y las pastillas cuadrando con el recuento; ejecutar manda ese mapeo y la huella. La fila de
  los títulos también se manda. Las filas de encima de la cabecera salen marcadas «Revisa: …».
- ③ La ✦ se ve, no cambia el selector ni dispara un recálculo; al pulsarla se elige. Sin cerebro, no hay ✦.
- ④ Respuesta lenta y vieja: manda la última. Mientras recalcula, se dice y no se puede ejecutar.
- ⑤ 409 `fichero_distinto` y 400 `demasiadas_filas` con sus textos.
- ⑥ El enganche en `customersView.js`.

**Medido** (árbol `C:/yaqu-wt/s2-3dic-1905b`, con los tres ficheros del motor de S1 copiados SIN añadir al
índice desde su commit `826564b28` — blobs idénticos, comprobado con `git hash-object` — y `npm run build`):

- Rojo-primero, A MEDIAS (lo digo): escribí el módulo ANTES que el test. El rojo se midió después, sin el
  motor en el árbol: 11 de 13 casos en rojo; los dos verdes eran los que no tocan el motor (el caso ④ se
  partió después en dos: hoy son 14).
- Con el motor: **13 de 14 verdes; el único rojo es ⓪ la ruta**, porque la rama de S1 aún no tiene
  `/analizar` con `mapeo`. Es el rojo esperado hasta que entre su PR.
- Mutaciones: `node scripts/scrum1905b-mutaciones.mjs` → **7/7 tumban su caso** (base 1 verde antes de cada
  una; restauración comprobada byte a byte). La primera versión de ④ dejaba MUDA la del botón (lo
  desactivaba el 0 o la falta de Nombre, no el recálculo): se partió en dos casos.
- **Reconciliación tras el merge del motor (#3563), 4-dic:** el guion de arriba vivía en `scripts/` y el
  obligatorio lo tumbó por DOS guards: SCRUM-1480f (script sin fila en dos-equipos.md §3.3) y SCRUM-1349
  (su `spawnSync` heredaba el entorno). Regla 41: se cura el código, no el guard. Se muda a
  `docs/master/evidencias/SCRUM-1905b/mutaciones.mjs` con las piezas de la casa (`correr`/`aplicarUna` del
  meta-guard; patrón de SCRUM-1737). Medido con main mergeado: **base sin caídos (14/14 verdes, ⓪ incluida)
  y 7/7 mutaciones VIVAS**: `node docs/master/evidencias/SCRUM-1905b/mutaciones.mjs`.
- Captura (arnés estático con el CSS y la pantalla reales y los planes del motor real):
  `docs/master/evidencias/SCRUM-1905b/` — 1280 px propuesta, 1280 px tras reasignar, 1280 px fila a fila,
  390 px propuesta. A 390 px sin scroll horizontal de página (`scrollWidth` 390); los únicos controles por
  debajo de 44 px son «?» y «×» de la cabecera compartida, que llevan su `::before` de 44 px
  (styles.css, `.modal-header > .modal-close::before`).

### Lo que destapó la regresión dirigida, y cómo se resolvió

Población: los 514 ficheros de `tests/` que leen `index.html`, `sw.js`, `styles.css`, la lista del banco,
`customersView`/`csvImport` o el registro de microcopy; lotes de 50 con `--test-concurrency=4`, TAP a fichero.
Primera pasada: 4.147 verdes, 6 rojos, 12 saltados.

- **SCRUM-514** (control negativo del extractor): «RECHAZADA»/«IGNORADA» parecían constantes → re-firma de
  caja (arriba). El guard, intacto.
- **SCRUM-666b** (clase pintada sin regla): quité de la pantalla las clases que no estilaban nada y di regla
  a las dos que son gancho (`.imp-rol`, `.imp-td-nota`).
- **SCRUM-985** (Excel/xlsx solo donde está declarado): fuera «Excel» de mis comentarios; los tres fragmentos
  FIRMADOS que la pantalla reutiliza (guía, `accept` y título) se declaran en `EXCEL_PERMITIDO` junto a los de
  `csvImport.js`, porque el servidor de la vista previa también lee `.xlsx`. Aprobado por el orquestador como
  forma r41 (no relaja lo que el guard mide: sigue sin dejar nombrar Excel en ningún otro sitio).
- **SCRUM-1185** (pieza sin consumir): el enganche deja sin uso el modal viejo (`openImportCsvModal`) y sus dos
  rutas (`POST /admin/customers/import` y `/import/preparar`). Declarados en `scripts/_sin-consumir-declarados.json`
  con carril J2 y SCRUM-1905, para que J2 los retire en su carril. Quité además una global que solo servía al
  test (los literales cuelgan ahora de la propia función). Los exports del motor que el guard aún enseña en
  mi árbol son de la copia local SIN la ruta de S1: con su `customersAdmin.routes.ts` puesto un momento (y
  restaurado con `git checkout`), el guard da 11/11.
- **SCRUM-767** (alta de cliente sin `portalToken`): `importadorClientes/ejecutar.ts` de S1. No es de mi
  carril; pasado al orquestador, que lo ha relayado a S1 con la cura decidida (alta real del dominio).
- **SCRUM-1905b ⓪**: el guard de dependencia, esperado.

Después de los arreglos: los seis guards de arriba más `scrum1294` (A9/A10), juntos → **78/80**, y los dos
rojos son los esperados (⓪ y los exports del motor sin su ruta, ver 1185). Mutaciones, otra vez 7/7. La
SEGUNDA pasada entera de los 514 NO se completó: Claude Code la paró por falta de memoria de la máquina en
el lote 2 (los cuatro «not ok» de ese lote son ficheros enteros cortados a mitad; en la primera pasada ese
lote dio 0 rojos). Midió 100 ficheros, con el 1185 como único rojo. Lo digo así: no hay segunda pasada
completa.

### A9

Al proponer el lote dije «los textos ya firmados se reutilizan tal cual» SIN comprobarlo. Medido después
con `literalesAprobados()`: 12 de ellos no constaban en ninguna ficha (venían del modal anterior a
`docs/microcopy/`, con «Microcopy APROBADA (fundador)» solo en un comentario del código). Se pidió y se
firmó su regularización (c.23162). La comprobación es el caso ① «REUTILIZADOS» del test; la frase va a A10.

### Tras el relay «motor empujado» (orquestador; S1 @ e0d9d42a5, PR #3563)

- Merge de `origin/scrum-1905-importador-motor` en esta rama (el PR #3563 aún no estaba en `main`). Git juntó
  los dos tramos de este fichero con el mío delante: reordenado con el de S1 PRIMERO, byte a byte igual que en
  su commit (comprobado), y este detrás.
- `scripts/_sin-consumir-declarados.json`: las dos rutas que S1 declaró para S2 (`POST /admin/customers/import/analizar`
  y `/import/ejecutar`) pasan a `retiradas`, ya consumidas por la pantalla.
- El trinquete 1185 enseñó `cuerpo · POST /import/analizar::excluidas`: la ruta lo lee y la pantalla no lo
  mandaba al recalcular. Ahora va vacío con el `mapeo`, igual que en `/ejecutar` (los dos planes se construyen
  con los mismos datos). La mutación 1 del catálogo se ajustó a la línea nueva.
- Medido tras el merge y `npm run build`: este test, los dos de S1 (`scrum1905-importador-motor`,
  `scrum1905-import-viejo-con-numero`), 1185, 767, 514, 666b, 985, 1294, 1136 y 1022c, juntos → **116/116**
  (el ⓪ en verde). Mutaciones **7/7**. No relancé la regresión entera de 514 ficheros (la última la paró el
  reaper por memoria).
