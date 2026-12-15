# SCRUM-2057 · Portada: demo interactiva de la ERP por dentro (qué hace la IA por ti), pestaña a pestaña

## SCRUM-2057 · S2 · «YaQu por dentro», segunda sección de la portada · rama `scrum-2057-portada-demo-erp`

**Medido contra:** `origin/main` = `463fcbf1f1e8122c91e681e011d9955b9005c66e` · 2026-12-14T11:56:06Z (hora del commit)

**Skill UI:** cargada (`yaqu-premium-ui`; DESIGN.md leído antes de tocar). La portada es la de noche (excepción de
SCRUM-2048); la ventana copia el aspecto de `public/consultoria/qa-autonomo/` (qa.css) con los tokens de noche de la portada.

A9: sin fallo que generalice — los rojos de la tanda dirigida (censo de ocultos, inventario de guiones, `>` pegado, Excel fuera de su fragmento) los dio mi código nuevo antes de comitear, y se arregló el código; la única expectativa movida es el inventario de guiones de SCRUM-1756f, que crece en uno.

Mutaciones: catálogo → `tests/scrum2057-demo-erp-proximamente.test.mjs`

### La petición (cita literal)

Fundador, comentario libre en la tarjeta `subida-portada-2048` del panel, 2026-12-14T11:50:58Z (copiada de Jira SCRUM-2057):

> «me gusta mucho lo que queiro añadir si o si es como has montado lo delq a autonomo que se peude ir pestaña por epstaña
> viendo que hace peus esto tiene que tener ya en la segunda seccion anda mas entrar un ejemplo ahi en mediod e l apantalla
> de nuestra erp por dentor no? de las cosa mas guays de la ia loq eu hace y todo. añade cosas que tendremos aunqnue no als
> tengamos da igual proque aun no lo vendemos asique añadelas en plan lo qeu hace la ia por ti y todo sabes improtar todo tu
> catalogo de cleintes productos fotos de tickets escaneados pro la ia para gastos, traer tu erp completa a la nuestra bueno
> de todo y todo lod emas que hace»

Guardarraíles (orquestador, Jira SCRUM-2057): lo que no esté en `main` con «Próximamente» (el criterio del 0,9 % de las
11:27); cero claims fiscales (reglas 17 y 26); ningún cobro en España como disponible (regla 24); datos inventados, nada del
merchant 47; vanilla y DESIGN.md; AA; sin scroll horizontal a 360 y 390.

### Qué hay

`#dentro`, justo detrás del héroe: una ventana de panel («Reformas Demo · panel», con la etiqueta «datos inventados») con
ocho pestañas a la izquierda (en móvil, rejilla de dos columnas encima) y, en medio, una pantallita de lo que hace cada una.
Todo está en el marcado; `public/portada-dentro.js` solo cambia de pestaña (clic, flechas, Inicio y Fin). Nada se pinta al
cargar, así que la primera pantalla no salta. Sin animaciones salvo el cambio de color de las pestañas, que se apaga con
`prefers-reduced-motion`.

### Cada pestaña, medida contra `main`

| # | pestaña | estado | lo que lo prueba |
|---|---|---|---|
| 01 | Presupuesto en 30 s | real | catálogo `src/modules/products/app/routes/products.routes.ts` (`router.get('/')`), presupuesto con firma `quotes.routes.ts` (`signatureUrl`) |
| 01 · dentro | «Le cuentas el trabajo a la IA y te propone las líneas.» | **Próximamente** | la puerta de Gemini está cerrada: `src/integrations/gemini.ts`, `PUERTA_GEMINI = { abierta: false }` (SCRUM-1919) |
| 02 | Envío por WhatsApp | real | `src/integrations/whatsapp.ts::sendWhatsAppTemplate`, firma `quotes.routes.ts::signatureUrl`, recordatorio `src/modules/quotes/domain/reminder.service.ts::sendPendingReminders` |
| 03 | Importa clientes y productos | real | `customersAdmin.routes.ts`: `POST /import/analizar` (vista previa, no escribe) y `POST /import/lote/:lote/deshacer`; `products.routes.ts`: `POST /import` |
| 03 · dentro | «La IA reconoce sola qué es cada columna.» | **Próximamente** | `customersAdmin.routes.ts`: «En producción el cerebro es «ninguno»: el camino sin IA ES el producto» |
| 04 | Trabajos y partes | real | `jobs.routes.ts` (`scheduledAt`), `partes.routes.ts`: `POST /:id/fotos` y `POST /:id/firmar` |
| 05 | Margen de cada trabajo | real | `expenses.routes.ts`: `GET /margin/:quoteId` |
| 06 | Gastos con la foto del ticket | **Próximamente** | la lectura por IA: `PUERTA_GEMINI` cerrada y la tarea propia `gasto.leer_ticket` «SIN BANCO» (`src/core/cerebro/cerebro.ts`, SCRUM-1987). Guardar la foto con el gasto SÍ funciona (`expenses.routes.ts`, `receiptData`) y el panel lo dice |
| 07 | Dicta el parte | **Próximamente** | tarea `parte.ordenar_dictado` «SIN BANCO» (`cerebro.ts`, SCRUM-1996) |
| 08 | Trae tu programa entero | **Próximamente** | hay importador de clientes y de productos, ninguno de presupuestos ni de historial: sin `router.post('/import…')` en `quotes.routes.ts` ni en `jobs.routes.ts`. El panel dice lo que sí se puede hoy |

La pestaña 03 dice «CSV» y no «Excel»: los dos importadores leen CSV (`importadorClientes/motor.ts`, `products.routes.ts`),
el `.xlsx` solo el de clientes, y la palabra Excel solo vive en `public/` en los fragmentos que declara SCRUM-985.

Sin pestaña de cobros: nada de tarjeta, Bizum ni pago (regla 24). Sin «factura», «VeriFactu» ni Hacienda (reglas 17 y 26).
Los nombres (Reformas Demo, Bar La Esquina, Comunidad Calle Olmo 12, Clínica Dental Ejemplo, Ferretería Ejemplo, Iván, Sara)
y los teléfonos (600 000 101-103) son inventados.

### El guard

`tests/scrum2057-demo-erp-proximamente.test.mjs`:

- ① cada pestaña está declarada con su prueba (una pestaña nueva sin declarar cae; una «real» cuya prueba desaparece, también);
- ② las que no están en `main` llevan «Próximamente» en la pestaña Y en su panel (y las reales, no);
- ③ en la otra dirección: si lo que impide una «Próximamente» desaparece del código (se abre la puerta de Gemini, la tarea
  tiene banco, aparece un importador de presupuestos), cae, para quitar el sello a sabiendas;
- ④ las dos frases «Próximamente» de dentro de pestañas reales llevan el sello pegado;
- ⑤ ni facturas, ni VeriFactu, ni Hacienda, ni cobros en la sección;
- ⑥ el patrón ARIA en el marcado (tablist con nombre, una activa, las demás `tabindex="-1"`, paneles enlazados y ocultos) y el
  guion con flechas, Inicio y Fin.

**En rojo, comprobado:** quitar el sello de la pestaña del ticket tumba ②; quitarlo de «Le cuentas el trabajo a la IA…»
tumba ④; abrir `PUERTA_GEMINI` tumba ③. Las dos primeras son las mutaciones declaradas.

### Textos nuevos (para la firma; regla 39)

Todo el texto de `#dentro` es nuevo. Encabezado: «YaQu por dentro» · «Toca cada pestaña y mira lo que hace por ti. Lo que
lleva «Próximamente» aún no está: llegará.» Las pestañas y sus frases, tal cual están en `public/index.html` (líneas del
bloque `#dentro`). Reutilizados de la portada firmada: «Cada trabajo, con su cita y su técnico. El parte se hace en el móvil,
con fotos y…», «Le llega como un mensaje normal con un botón. Lo abre, lo revisa y firma con el dedo.», «Del catálogo de tu
oficio, ajustas cantidades y el total se calcula solo.» (con retoques).

### Cifras (medidas en este árbol, después de fusionar `origin/main` = `1756908a9`, con #3678 dentro)

- Tanda dirigida: 944 ficheros · 7689 tests · 7541 pass · **0 fail** (la primera pasada dio 7 rojos, todos de mi código:
  censo de ocultos SCRUM-549, inventario de guiones SCRUM-1756f, `>` pegado SCRUM-553, Excel fuera de su fragmento SCRUM-985,
  línea A9 SCRUM-1294 y registro SCRUM-854/976 sin comitear; arreglados en el código y el registro).
- `guards:entrada`: 17 guards · 187 tests en verde; los 5 de árbol entero (195, 414, 694, 710b, 737): 38 pass, 0 fail.
- `guards:visuales`: 42 guards de navegador · 42 verdes · 0 ciegos · 0 rojos.
- `tests/scrum2057`: 6 de 6; en rojo por mutación, las tres descritas arriba.
- Sección a 360, 390 y 1440: `scrollWidth` = ancho de la ventana en las tres pestañas fotografiadas, 0 errores de página;
  ArrowRight desde «Gastos con la foto del ticket» lleva foco y panel a «Dicta el parte».
- Capturas (sección sola, varias pestañas): `panel-yaqu/archivos/demo-erp-2057-390.png` (Presupuesto, Importa, Ticket) y
  `demo-erp-2057-1440.png` (Presupuesto, Ticket).

---

## Apéndice · SCRUM-2057b · la réplica del panel · rama `scrum-2057b-dentro-replica-panel`

**Medido contra:** `origin/main` = `5d87759a1` (con #3680, la primera vuelta, ya dentro) · 2026-12-14.

A9: sin fallo que generalice — los rojos de la tanda dirigida (botón pequeño en superficie pública, clases del panel sin regla en la hoja de la portada, el `::before` de la entrada activa sin `pointer-events:none`, esta línea) los dio mi código y se arreglaron en el código; ninguna expectativa de guard ajeno se mueve.

### La petición (cita literal)

Panel, 14-dic 14:36:31Z, tarjeta subida-dentro-2057: «no se si me acaba de gustar no molaria mas que fuese casi una replica
de neutro panel metido ahi?» («neutro» = «nuestro»: el panel de YaQu, `public/dashboard/`).

### Qué cambia

`#dentro` deja las ocho pestañas numeradas y pasa a ser el panel de verdad dentro de la misma ventana («Reformas Demo ·
panel», «datos inventados»): la barra lateral (`.sidebar`, `.nav-item`, rótulos de sección, logo y usuario), la cabecera
(`.topbar` con su título, el buscador dibujado y el chip del negocio) y las pantallas con sus piezas (`.home-hero-card`,
`.kpi-grid`, `.data-card`, `.table`, `.status-pill`, `.badge`, `.wa-chip`). Las reglas se COPIAN de
`public/dashboard/css/styles.css` bajo `#dentro .rp`, con los tokens de día (los de `/tokens.css`) y la rampa neutra del panel,
como ya hacía `.iscreen`; la portada no carga `styles.css`. Lo propio de la réplica lleva prefijo `rp-`.

La barra es la del panel en **modo justificante** (regla 24): Facturas, Cobros, Libro de registro y Facturas recibidas no
salen, igual que `aplicarModoALaBarra` las saca en ese modo. Se pulsa y cambia de pantalla (y el título de la cabecera):

| pantalla | vista del panel real | lo que enseña |
|---|---|---|
| Inicio | `home` | saludo, «Tienes en juego», tres cifras |
| Trabajos | `jobs` | lista con «Por hacer / En curso / Terminado»; el parte con fotos y firma · **Próximamente** dictar el parte |
| Presupuestos | `quotes-list` | lista con «Enviado / Aceptado / Borrador»; envío por WhatsApp · **Próximamente** la IA que propone líneas |
| Clientes | `customers` | lista, con «⬆ Importar clientes» |
| Productos | `products` | catálogo, con «⬆ Importar CSV» |
| Gastos | `expenses` | lista y el margen de un trabajo |
| Importar y escanear | — (propia de la demo) | clientes y catálogo desde CSV (reales) · **Próximamente** la IA que reconoce columnas, escanear el ticket, traer tu programa entero |

Las pruebas de cada bloque (real o «Próximamente») son las de la tabla de arriba, ahora por bloque `data-cap` en vez de por
pestaña; el bloque nuevo `catalogo` (importar productos) se prueba con `products.routes.ts` · `router.post('/import'`.

### El guard, adaptado sin aflojar (regla 41)

`tests/scrum2057-demo-erp-proximamente.test.mjs`: ① cada pantalla copia una vista que existe en el panel (`data-view`), y la
propia de la demo no lleva texto fuera de bloques declarados; cada bloque `data-cap` está declarado con su prueba · ② los
bloques que no están en main llevan el sello, los reales no, ninguna entrada del menú lo lleva y no hay sellos sueltos ·
③ igual que antes · ④ **nuevo**: toda clase de la réplica que no es `rp-` existe en `styles.css`, y los rótulos de los botones
dibujados son los del panel · ⑤ igual · ⑥ el patrón ARIA (ahora con ↑/↓ también, la barra es vertical).

**En rojo, comprobado:** quitar el sello del ticket → ②; quitarlo de «Le cuentas el trabajo a la IA…» → ②; cambiar una
pantalla por una que el panel no tiene (`dt-informes`) → ① y ⑥; poner una clase inventada en la réplica → ④. Las tres
primeras son las mutaciones declaradas.

### Textos nuevos (para la firma; regla 39)

Subtítulo: «Así es el panel de YaQu. Toca el menú y muévete por él: los datos son de muestra, y lo que lleva «Próximamente»
aún no está.» · «Importar y escanear» (entrada y título) · «Lo que ya tienes, dentro de YaQu. Lo que hace la IA lleva
«Próximamente».» · «Tus clientes, desde un CSV» · «Tu catálogo, desde un CSV» · «Tus productos y servicios con su precio, de
una vez.» · «Nombre, teléfono o localidad, aunque tu fichero las llame de otra forma.» · «Escanea el ticket de un gasto» ·
«Haces una foto y la IA rellena proveedor, fecha e importe. Guardar la foto con el gasto ya funciona hoy.» · «Presupuestos e
historial del programa que usas ahora. Hoy ya se traen los clientes y el catálogo.» · «Dicta el parte con la voz y la IA lo
ordena.» · «Trabajos de hoy» / «el primero, a las 9:00» · «Margen de un trabajo» y sus tres rótulos. El resto son rótulos del
panel tal cual (barra, «Tienes en juego», «Presupuestos sin respuesta», «Gastos este mes», estados, botones).

### Cifras (2057b, en este árbol sobre `5d87759a1`)

- Tanda dirigida: 944 ficheros · 7689 tests · 7541 pass · **0 fail** (la primera pasada dio 5 rojos, todos de mi código:
  SCRUM-368 `btn-sm` en superficie pública, SCRUM-378 clases sin regla en la hoja de la portada, SCRUM-562 el `::before` de
  la entrada activa sin `pointer-events:none`, SCRUM-1294 la línea A9 de este apéndice, y SCRUM-976 en cascada; arreglados
  en el código).
- `guards:entrada`: 17 en verde; los 5 de árbol entero (195, 414, 694, 710b, 737): 38 pass, 0 fail.
- `guards:visuales`: 42 verdes · 0 ciegos · 0 rojos.
- `tests/scrum2057`: 6 de 6; en rojo por mutación, las cuatro descritas arriba.
- Las siete pantallas a 360, 390 y 1440, también con `prefers-reduced-motion: reduce`: `scrollWidth` = ancho de la ventana
  y ninguna tabla, cabecera de tarjeta ni fila del ticket desborda por dentro; 0 errores de página.
- Capturas: `panel-yaqu/archivos/dentro2057b-390.png` (Inicio, Presupuestos, Importar y escanear) y `dentro2057b-1440.png`
  (Inicio, Importar y escanear).

---

## Apéndice · SCRUM-2057c · todas las entradas del panel · rama `scrum-2057c-dentro-menus-completos`

**Medido contra:** `origin/main` = `687d7a04c` (con #3681 y #3684 dentro) · 2026-12-14.

A9: comprobación → `tests/scrum2057-demo-erp-proximamente.test.mjs`

Lección (A9): una réplica «casi completa» se queda corta en silencio cuando el original crece; ⑦ compara la barra de la réplica
con la de `public/dashboard/index.html` entrada a entrada, y lo que falta tiene que declararse con su motivo.

### La petición (cita literal)

Panel, 14-dic 16:06:42Z, tarjeta subida-dentro-2057b: «me rgusta epro que tenga todo no? veo pocos menus ahi».

### Qué cambia

La barra de la réplica es ahora la del panel, en su orden: Inicio, **Solicitudes**, Trabajos · Venta: Presupuestos,
**Albaranes**, **Partes por valorar**, **Facturas** (En construcción), **Cobros** (En construcción) · Negocio: Clientes,
Productos, **Proveedores**, Gastos, **Informes**, **Facturas recibidas** (En construcción), Importar y escanear (propia de la
demo) · Cuenta: **Equipo**, **Planes**, **Configuración**. Once entradas nuevas (en negrita), cada una con su pantalla en el
mismo estilo y datos inventados; los iconos son los SVG del panel, copiados de su `index.html`.

- **Fuera, con motivo:** «Libro de registro» (orden del orquestador: ese nombre no se pinta; reglas 17 y 26). Agenda,
  Plantillas y Mensajes no son entradas de la barra del panel (Plantillas es una pestaña de Presupuestos): no se inventan.
- **«En construcción»:** las tres que el panel esconde en España (`data-oculta-en-modo="receipt"`: Facturas, Cobros,
  Facturas recibidas), con el distintivo de «Cobros» en la portada (decisión del fundador del 13-dic). Su pantalla es el
  nombre, el distintivo y «Pantalla en construcción.»: sin verbo en presente, sin promesa y sin fecha.
- **Escritorio:** la ventana tiene alto fijo (760 px) y la barra y la pantalla se desplazan por dentro, como el panel.
  **Móvil (≤760 px):** la barra es una tira que se desliza de lado; al cambiar de pantalla la entrada activa se centra
  moviendo solo la tira (`preventScroll` en el foco), nunca la página.

Pruebas de las pantallas reales nuevas: Solicitudes `quoteRequests.routes.ts` (`router.patch('/:id'`) y sus adjuntos;
Albaranes `albaran.service.ts` (`ALBARAN_ESTADOS`); Partes por valorar `partes.routes.ts` (`/oficina/pendientes`);
Proveedores `providers.routes.ts`; Informes `reports.routes.ts` (`/pl`) y «Informe de rentabilidad»; Equipo `team.routes.ts`
y `teamRoleLabel` (Propietario / Admin / Operario); Planes `PLANES_IVA`; Configuración `settingsSubmenus.js` (Empresa, Avisos,
Tu página pública, Marca; las de facturación y cobros no se enseñan). Estados copiados del panel: solicitudes
Pendiente / Vista / Gestionada; albaranes Borrador / Emitido / Firmado.

### El guard

Nuevo ⑦: la barra del panel (`class="nav-item" data-view=…`) entera está en la réplica salvo lo declarado en
`FUERA_DEL_MENU`; lo que va «En construcción» es EXACTAMENTE lo que el panel esconde en modo justificante; esas entradas llevan
el distintivo en la barra y su pantalla no dice nada más que «nombre · En construcción · Pantalla en construcción.»; y no hay
distintivos sueltos. ⑤ se endurece: «libro de registro» se suma a las palabras prohibidas en toda la sección, y «factura» /
«cobro» solo pueden aparecer dentro de las entradas en construcción.

**En rojo, comprobado:** las cuatro mutaciones declaradas (sello del ticket → ②; sello de la IA de líneas → ②; pantalla
inventada `dt-agenda` → ① y ⑥; Cobros sin «En construcción» → ⑦), y además quitar Proveedores → ① y ⑦, y «Llegará en enero.»
en la pantalla de Cobros → ⑦.

### Textos nuevos (para la firma; regla 39)

Subtítulo: «… y lo que lleva «Próximamente» o «En construcción» aún no está.» · «Te piden presupuesto desde tu página, con
fotos, y lo tienes aquí.» · «El operario firma el parte en la obra; la oficina le pone los precios aquí.» · «Pantalla en
construcción.» · «Este mes, en Reformas Demo.» · «72 % de los ingresos» · «Gastos del mes» · «Lo que pide» · «Firmado» (columna)
· las cuatro líneas de Configuración («Nombre, logo y datos del negocio», «Donde tus clientes te piden presupuesto», «Tus
colores en lo que envías», «Qué te avisa y por dónde») · «+ Nuevo albarán», «+ Nuevo proveedor». El resto son rótulos del
panel tal cual.
