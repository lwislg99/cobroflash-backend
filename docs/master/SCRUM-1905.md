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
