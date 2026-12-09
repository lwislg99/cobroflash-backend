# SCRUM-1983 · Ficha del albarán: que se entienda sola y a la altura del parte (S2) · rama `scrum-1983-albaran-pantalla`

**Medido contra:** `origin/main` = `f82c10436fd5265f642e17098296b3879e8db12c` · 2026-12-09T07:51:54Z

Versión: 1.10 (SCRUM-1973)

**Skill UI:** cargada (yaqu-premium-ui; tokens de DESIGN.md/tokens.css: `--surface`, `--neutral-200`,
`--neutral-100`, `--radius-lg`, `--shadow-sm`, `--muted`, `--body`, `--ink`; una pantalla: la ficha del albarán).

Puesto S2, encargo del orquestador (cabecera del 9-dic, relevo tras la caída por disco lleno; la edición sin
commitear de la sesión anterior en `albaranActionsRegistry.js` se conservó tal cual). Una rama y un PR para
SCRUM-1983 y su hermana SCRUM-1991 (apéndice abajo), como permite 1991 («pueden compartir PR si caben»).

A9: comprobación → `tests/scrum1991-firmar-desde-el-borrador.test.mjs`

Lo que salió mal (A9, contado por mí): para comprobar que el test de 1991 no era un verde vacío, muté la
vista con un `.Replace` de PowerShell y el test siguió en verde. **La mutación no se había aplicado** (el
mismo comando imprimía `mutado=False`, y lo leí después del verde, no antes). Un mutante que no muta da el
mismo resultado que un test perfecto. Rehecho con un guion que corría primero la BASE y decía `CIEGO` si no
encontraba el texto a mutar (base 0 caídos de 7 · sin encadenado 4 · el reintento vuelve a emitir 1). Ese
guion no se sube: `pre-push` (SCRUM-1387) lo cazó como banco con lista propia, y las dos mutaciones viven
ahora en el catálogo del meta-guard, exportadas por el test. Antes, un `[regex]::Replace` del mismo
PowerShell tampoco había quitado tres líneas («quitadas=0»), y ahí sí lo vi a tiempo.

Mutaciones: catálogo → `tests/scrum1991-firmar-desde-el-borrador.test.mjs`

### Literal del fundador

«no entiendo lo de emitir un albarán, por qué lo ponemos ahí, hay que dejar más claro un albarán y eso…
además se ve mal» (8-dic, pantalla AB260001).

### Obra (`albaranDetailView.js`, `styles.css`)

- **① Qué es el documento.** L1 bajo el número, en los tres estados (`.albaran-contexto`).
- **② El porqué de «Emitir».** L2 bajo la barra, SÓLO en borrador y sólo si la barra ofrece «Emitir» y
  «Firmar aquí mismo» (los dos botones que nombra). «Emitir» la nombra con `aria-describedby`.
- **③ Las líneas en una tarjeta** (Superficie, borde `--neutral-200`, radio lg, sombra Reposo, como
  `.parte-bloque`): tabla de borde a borde, cabeceras en estilo Label, filas separadas por `--neutral-100`
  y el total bajo su filete. Hasta 560 px, con precios (cinco columnas), cada línea es una rejilla de dos
  renglones: el concepto a todo el ancho y debajo sus cuatro cifras, bajo las cuatro cabeceras de siempre
  (sin la de «Concepto»; ningún texto nuevo).
- **④ Trabajo/Cliente/Dirección/Facturación (y presupuesto, notas, fotos) en una tarjeta LATERAL**: el rail
  pasa a la columna derecha de `.detail-cuerpo--con-rail` (SCRUM-316), que es para lo que se diseñó. Se va la
  rejilla `auto-fit` de SCRUM-1206e (estilo en línea en el rail y `grid-column` en tres filas): era el remedio
  de un rail que colgaba de la página sin cuerpo. En el móvil, una columna y **las líneas primero**.
- **La hoja deja de ser una tarjeta** (`.detail-page--albaran`, como `.detail-page--trabajo` de SCRUM-1768):
  sus bloques lo son. Con la hoja de tarjeta, todo lo que no era la cabecera iba pegado a su borde izquierdo y
  las tarjetas de dentro chocaban con el derecho (banco, 1280).
- **«Firmar aquí mismo» a 44 px** (`job-toolbar-btn-44`, el opt-in de sus vecinas): entra en la barra del
  borrador y es el botón que se pulsa con el cliente delante.

### Defecto de paso, arreglado aquí (mi carril, A13 orden nº1)

«Emitir» en esta ficha pintaba el error crudo del 409 `albaran_sin_lineas` (llega sin `message`, #3117:
`e.message` = «API 409…»). Ahora dice el texto firmado de SCRUM-1673 (c.21707), con la MISMA función
(`errorDeEmitirSinLineas`, `albaranAccion.js`) que la ficha del Trabajo. Lo cubre el test de 1991.

### Textos

Firmados por el orquestador por delegación, **SCRUM-1656 c.23279**: L1, L2 y «Firmar aquí mismo» como
secundaria del borrador. Ficha: `docs/microcopy/2026-12-09-SCRUM-1983-ficha-del-albaran.md`. Ninguno más.
El «se numera» del ticket se quitó por honestidad (el número existe desde la creación; al emitir se congela
el cliente, SCRUM-841), y así lo aprueba la misma firma.

### Medido en yaqu.app (banco `docs/master/evidencias/SCRUM-1983/medir-ficha-1983.mjs`)

SÓLO GET (lo demás se aborta y se cuenta: un `POST /admin/entorno` del arranque, abortado). La sesión de esta
máquina es del merchant 1 (demo) y no tiene albaranes (`GET /admin/albaranes` → 0 filas), así que **el
albarán lo pone el banco** (con la forma del AB260001: valorado, cuatro líneas, conceptos largos) y se sirve
en el GET de su ficha; HTML, scripts, estilos y `/admin/me` son los de producción. «Después» sustituye
`albaranDetailView.js`, `albaranActionsRegistry.js` y `styles.css` por los de la rama. Nunca el merchant 47.

| ancho | antes | después |
|---|---|---|
| 390 | hoja-tarjeta; 5 columnas en fila, concepto 114 px; rail DEBAJO de las líneas | concepto a todo el ancho y cifras debajo (cabeceras 52/75/97/97 px); rail debajo, en su tarjeta; L1 y L2 |
| 1280 | líneas y rail a 982 px cada uno, uno debajo de otro | líneas 644 px + rail 320 px A LA DERECHA |
| 1920 | líneas y rail a 1622 px | líneas 940 px + rail 320 px a la derecha |

En ningún ancho, antes ni después, una cabecera acaba fuera de su caja o de la ventana (`columnasFuera` = []),
y la página no desborda (`scrollWidth` = ancho de la ventana). **No reproduje el corte de «Unidad» del
pantallazo** con este albarán de banco: con datos reales (otra cifra, otra unidad) puede salir y no lo he
visto. La tarjeta lleva `overflow-x: auto` y la rejilla `minmax(0, 1fr)`, así que una tabla más ancha que su
columna se desplaza dentro de su tarjeta en vez de salirse de la pantalla. Capturas: `albaran-999001-*-antes.png`
y `-despues.png` en la misma carpeta; salidas, `salida-antes.jsonl` y `salida-despues.jsonl`.

### Tests

- `tests/scrum1983-ficha-del-albaran-clara.test.mjs` (7): L1 literal en los tres estados · L2 literal sólo en
  borrador, atada a «Emitir» · líneas y rail en el mismo cuerpo, las líneas primero, sin estilos en línea.
- `tests/scrum1991-firmar-desde-el-borrador.test.mjs` (7, apéndice).
- Enmiendas a tests que exigían la ficha vieja: ver «Decisión firmada», abajo.
- Tanda relacionada (los ficheros que leen `albaranDetailView`, el registro de acciones, `albaran-lineas` o
  `detail-rail`: 65 ficheros): **578 pass · 0 fail · 0 skip**. `npm run pre-push`: salida 0. La tanda COMPLETA
  local la paró Claude Code por falta de memoria en la máquina (no un fallo); la corre el check obligatorio.

### Decisión firmada: cuatro tests que exigían la ficha vieja

Cuatro tests exigían lo viejo (6 fallos de 563 en los 63 ficheros que leen la ficha del albarán). Propuesta
A-style al orquestador; **firmada por delegación, SCRUM-1656 c.23281**, y cada test la cita:
- `scrum1206e`: reescrito a la forma nueva (el rail es hijo de `.detail-cuerpo--con-rail`, detrás de las
  líneas, sin estilo en línea ni él ni sus filas), CONSERVANDO su suelo de 9 filas.
- `scrum379`: el suelo pasa de OCHO a NUEVE refrescos; el nuevo es el `onClose` del pad de 1991. A mano,
  como 1374 y 1420.
- `scrum707`: `albarán|borrador` declara `btnFirmarAqui`.
- `scrum786d`: el suelo del borrador mide «Emitir» + «Editar líneas»; el 44 px de «Descargar PDF» se mide en
  `emitido`, donde sigue de secundaria. La garantía no se relaja: cambia el estado donde se mide.

| aceptación (literal) | dónde se ve |
|---|---|
| ① una línea de contexto arriba que explique QUÉ es este albarán en llano | `tests/scrum1983-ficha-del-albaran-clara.test.mjs` (①) · banco 1983, capturas «después» |
| ② «Emitir» con su porqué visible (qué cambia al emitir) | mismo test (②) · capturas «después» (borrador) |
| ③ la tabla de líneas BIEN: columnas que no se cortan, totales abajo, aire | banco 1983: `columnasFuera` = [] a 390/1280/1920 y captura a 390; corte del pantallazo NO reproducido con datos de banco (arriba) |
| ④ el bloque Trabajo/Cliente/Dirección/Facturación como tarjeta lateral tipo parte | mismo test (③④) · banco 1983: rail a la derecha a 1280 y 1920 |
| NO tocar el flujo de emisión ni estados (Parte L) | ni servidor ni estados: el diff toca `public/` y tests; 1991 encadena las dos transiciones que ya existen |

---

## SCRUM-1991 · «Firmar aquí mismo» desde el borrador encadena emitir → firmar (apéndice; misma rama y PR)

Versión: 1.10 (SCRUM-1973)

Decisión del fundador por botón (8-dic 17:29:28Z, «encadenar»), sobre `DISEÑO-1984.md`.

- **Registro** (`albaranActionsRegistry.js`, edición de la sesión anterior, conservada): `btnFirmarAqui`
  pasa a `secundaria` en borrador; «Emitir» sigue de primaria (con su porqué, 1983); por el tope de dos
  secundarias, «Descargar PDF» del borrador va al «⋮» (en emitido y firmado sigue a la vista).
- **El encadenado** (`albaranDetailView.js`, `btnFirmarAqui`): en borrador, se abre el pad **sin escribir
  nada**; al confirmar, `POST /emitir` y después `POST /firmar` (por `firmarConRedDeSeguridad`, como siempre).
  Si el cliente se echa atrás, el albarán sigue en borrador. Si `/emitir` falla, el error sube al pad
  (SCRUM-404: el trazo se queda) y la firma no se sube. Si falla `/firmar` después, el albarán queda
  `emitido` (estado legítimo) y el reintento sólo reintenta la firma; si se cierra el pad así, la ficha se
  refresca (`onClose`) para no seguir diciendo «borrador».
- **Sin líneas no se abre el pad**: el `/emitir` sería un 409 seguro y el cliente firmaría para nada. Se
  dice el texto de SCRUM-1673.
- Parte L intacta (`borrador → firmado` no existe y no se crea); servidor, esquema y camino fiscal, sin tocar.

| aceptación (literal) | dónde se ve |
|---|---|
| en el albarán en BORRADOR se ofrece también «Firmar» junto a «Emitir» | `tests/scrum1991-firmar-desde-el-borrador.test.mjs` (SUELO) · banco 1983, barra del borrador |
| al pulsarlo, la pantalla emite primero (flujo existente) y abre la modal de firma de siempre | mismo test: el orden es pad → `/emitir` → `/firmar` (DISEÑO-1984 §2: la firma primero y la escritura después, para que echarse atrás no deje nada emitido) |
| 0 servidor, 0 estados nuevos | el diff no toca `src/` ni `prisma/` |
