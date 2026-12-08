# SCRUM-1979 · Gastos a mano: pestaña «Gastos» en el trabajo (S2) · rama `scrum-1979-gastos-del-trabajo`

**Medido contra:** `origin/main` = `76537c7f9ec29c1bb9169a08a339c22d28d1c702` · 2026-12-08T22:40:50Z

Versión: 1.10 (SCRUM-1973)

**Skill UI:** cargada (yaqu-premium-ui; tokens de styles.css/DESIGN.md: `--border`, `--radius-sm`,
`--neutral-100`, `--ring`; una pestaña de la ficha del trabajo y un botón en el parte).

Puesto S2, encargo del orquestador (cabecera del 8-dic). Una rama y un PR para SCRUM-1979 y su hermana
SCRUM-1982 (apéndice abajo), como piden los dos tickets («pueden compartir PR si caben»).

A9: comprobación → `tests/scrum1979-gastos-pestana-y-parte.test.mjs`

Lo que salió mal (A9, contado por mí): la barra de la pestaña nació con la clase `gastos-barra`, que ya
era la barra **FIJA** del pie de la vista Gastos (SCRUM-920d, `position: fixed` a ≤900 px). A 390 px el
«+ Gasto» de la pestaña salía clavado abajo, y mi regla nueva habría cambiado de paso la barra de la otra
vista. Los 4.007 tests de la tanda relacionada estaban en verde: lo cazó la captura del arnés, no un test.
Ahora lo vigila la comprobación de arriba (y vigila también la colisión vieja de la fila, abajo). Y el
orden fue implementación → test, no rojo primero.

### Literal del fundador

«los gastos hay que ir a detalles del trabajo quizás añadir un sitio» (8-dic, en el ticket).

### Obra

- **Pestaña «Gastos»** (`jobDetailView.js`): `gastosSec` deja de colgar de la línea plegable de «El
  trabajo» y cuelga de la columna con su `<h3 class="detail-section-title">Gastos</h3>`, justo detrás de
  «Fotos» (`body.appendChild`, el patrón de `fotosSec` de SCRUM-1938). El mecanismo de pestañas de
  SCRUM-1768 la convierte en pestaña sin tocarlo. Dentro: barra con «+ Gasto» (`gastos-trabajo-barra`) y
  la lista (`gastosLista`), que es lo único que se vacía al recargar.
- **Miniatura del ticket** (`gastosDelTrabajo.js`, opción `miniatura` de `pintarFilasDeGastos`): la foto
  dentro del MISMO botón que la abre (`/admin/expenses/:id/foto`, cookie de sesión, como las fotos del
  parte). El 📷 sigue siendo el texto del botón: con miniatura, el CSS lo aparta; si la imagen no carga
  (una foto que la ruta no sabe servir da 415), se quita y vuelve el 📷.
- **Total abajo:** el pie del jefe que ya existía, «Coste {X} · Valorado {Y}» (firmado nº36). **Al
  operario no**: la maqueta de S4 (§②) dice que no ve el total del coste, y este ticket no cambia esa regla.
- **La línea «Gastos de este trabajo» de «El trabajo»** se queda (rótulo y «N gastos») y ya no pliega:
  **lleva** a la pestaña (`construirLineaPlegable(...).enlazar`, nuevo en `jobTrabajoPlegable.js`: sin
  cuerpo, `summary` sigue siendo control con foco/Intro/Espacio nativos). Sin pestañas, desplaza a la sección.
- **Una sola puerta del alta** (`abrirAltaDeGasto` / `hayAltaDeGasto`, `gastosDelTrabajo.js`): la regla
  de los dos modales (jefe → `openExpenseModal`; resto → `abrirGastoCorto`, lista blanca
  `puedeVerEconomia`) salió de la ficha. La usan los tres «+ Gasto»: cabecera, pestaña y parte.

### Decisión firmada: DOS «+ Gasto» en la ficha

`tests/scrum1898b-gastos-del-trabajo-front.test.mjs` exigía UNO («ni cero ni dos»). Con el de la cabecera
(SCRUM-316 G1, secundaria) y el que pide este ticket en la pestaña, son dos. Pedido el criterio al
orquestador; **opción A firmada por delegación, SCRUM-1656 c.23268**: se quedan los dos (un toque desde
cualquier pestaña, la G1 no se deshace) y el test exige EXACTAMENTE dos, uno en la cabecera
(`.detail-head-acciones`) y otro dentro de `[data-seccion=gastos]`. Sigue cazando un tercero o uno fuera de
su sitio; que los dos abran por la misma puerta lo mide el test de este ticket. Procedencia: pedido del
fundador del 8-dic + G1 de SCRUM-316.

### Decisión firmada: el guard 917 F.7 mide la línea de gastos donde vive ahora la lista

El obligatorio «guards de navegador» cayó en `scripts/guard-detalle-trabajo-917.mjs` F.7 (10 hallazgos:
5 casos × 2 anchos): exigía que la línea «Gastos de este trabajo» se ABRIERA con la lista dentro, que es
justo lo que este ticket cambia. **Opción A firmada por delegación, SCRUM-1656 c.23271**: solo para
`clave === 'gastos'`, F.7 mide que al pulsar la línea NO se abre (sin cuerpo) y el panel
`[data-seccion=gastos]` queda a la vista con el número exacto de filas o el vacío firmado, y ningún
control por debajo de 44 px. La misma promesa, medida donde vive la lista. Las otras líneas no se tocan.
Descartada la B (una copia de la lista en la línea: dos listas del mismo dato). En local, con la enmienda:
`node scripts/guard-detalle-trabajo-917.mjs` → salida 0.

### Defecto de paso, arreglado aquí (mi carril, A13 orden nº1)

La REJILLA de la vista Gastos (`.gasto-fila`, SCRUM-920: cinco columnas, áreas con nombre a ≤900 px) se
comía también la fila de la ficha (`job-doc-row gasto-fila`), que se diseñó flexible (SCRUM-1898b,
`flex-wrap`): concepto en el «1fr», la fecha en una columna de 200 px, cursor de enlace y fondo al pasar en
una fila que no se abre. Venía de SCRUM-1898b y ahora era el contenido principal de una pestaña. Regla de
doble clase `.job-doc-row.gasto-fila` (más específica, a cualquier ancho; la vista Gastos no lleva
`job-doc-row`). Lo fija el test de este ticket.

### Textos

Ninguno nuevo. «Gastos» es la palabra de la casa (la entrada del menú y el `<h2>` de `expensesView.js`);
«+ Gasto» es el firmado nº35 (SCRUM-1656 c.23140); «Verla» y el 📷 ya existían; vacío y error, los de
SCRUM-370.

### Tests

- `tests/scrum1979-gastos-pestana-y-parte.test.mjs` (12): pestaña detrás de Fotos · lista y miniatura ·
  la miniatura rota vuelve al 📷 · «+ Gasto» de la pestaña abre el modal y refresca la lista · pie solo al
  jefe · la línea de «El trabajo» lleva a la pestaña · las dos colisiones de clases · y el parte (apéndice).
- `tests/scrum1898b-gastos-del-trabajo-front.test.mjs`: de «uno» a «exactamente dos, cada uno en su sitio»
  (c.23268, arriba).
- Tanda relacionada (los tests que leen `gastosDelTrabajo`, `jobTrabajoPlegable`, `parteDetailView`,
  `jobDetailView`, `styles.css`, `_composicion-detalle` o el banco de vistas: 492 rutas de fichero, 4.007
  tests): 3.996 pass · 0 fail · 11 skip. La composición de la ficha (`_composicion-detalle.mjs`) no pide
  enmienda: «Gastos» ES la sección GASTOS del §4 de `docs/diseno/bloque-g.md`.
- Captura del arnés a 390 px (fila con miniatura, fila sin foto con 📷, pie del jefe, «+ Gasto» arriba):
  hecha en local con el `styles.css` real; no se sube (arnés fuera del árbol).

| aceptación (literal) | dónde se ve |
|---|---|
| una pestaña «Gastos» en el trabajo, al lado de Partes/Fotos/Albaranes | `tests/scrum1979-gastos-pestana-y-parte.test.mjs` («Gastos» es una PESTAÑA… detrás de «Fotos») · yaqu.app, ficha de un trabajo, tras el merge |
| con la lista de gastos del trabajo (concepto, importe, foto del ticket en miniatura, total abajo) | mismo test (lista y miniatura · pie al jefe); el total NO se enseña al operario (maqueta S4 §②) |
| y el botón «+ Gasto» (el modal actual tal cual, ya ligado al trabajo) | mismo test («+ Gasto» DENTRO de la pestaña…) |
| la fila de «Gastos de este trabajo» … se queda pero enlaza a la pestaña nueva | mismo test (la línea … LLEVA a la pestaña) |

---

## SCRUM-1982 · «+ Gasto» dentro del parte (apéndice; misma rama y PR)

Versión: 1.10 (SCRUM-1973)

Literal del fundador (8-dic): «poder añadir gasto en el parte no solo fuera, al igual que imágenes».

- **Botón «+ Gasto» en el parte** (`parteDetailView.js`, `pintarGastoDelParte` / `atarGastoDelParte`):
  detrás de las fotos y antes de la lateral de firmas. Abre **el mismo modal** (`abrirAltaDeGasto`: corto
  al operario, el completo al jefe), ligado a `parte.jobId`. Cero flujo nuevo, cero texto nuevo (nº35).
- **🔴 Decisión de diseño: también en el parte FIRMADO.** El gasto NO es contenido del parte: cuelga del
  TRABAJO (`jobId`, decisión del fundador SCRUM-1898 c.23115), no toca ninguna línea del parte y la firma
  no lo congela; el ticket de la ferretería llega a menudo después de firmar. Lo que el parte firmado
  congela (líneas, horas, fotos) sigue congelado.
- Sin `jobId` no hay a qué colgarlo: no se pinta. El parte no trae el título del trabajo: el modal corto
  lo omite y el del jefe dice «Trabajo» (su texto de siempre, `jobLabel`).
- Al guardar, el gasto aparece en la pestaña «Gastos» del trabajo (misma ruta `GET /admin/jobs/:id/gastos`).

| aceptación (literal) | dónde se ve |
|---|---|
| ① botón «+ Gasto» en el parte (… decidir en el diseño si en parte firmado se permite …, y decirlo) | `tests/scrum1979-gastos-pestana-y-parte.test.mjs` (BORRADOR tiene «+ Gasto» · también en el FIRMADO) · decisión arriba |
| ② abre el MISMO modal de gasto actual (foto del ticket primero), ya ligado al trabajo del parte | mismo test (modal corto con `jobId` 77 · el jefe, su modal completo con `jobId` 77) |
| ③ al guardar, visible en la pestaña de Gastos del trabajo (1.10⑦) | la pestaña lee `GET /admin/jobs/:id/gastos`, que une por `jobId` (SCRUM-1898); yaqu.app tras el merge |
