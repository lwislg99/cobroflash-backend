# SCRUM-1535 · El parte de trabajo deja de declarar el estado `facturado`

**Medido contra:** `origin/main` = `b5aacf7522563fdb4b297609eccb922b7e2088bb` · 2026-12-24T04:03:39Z

Versión: mantenimiento

A9: sin fallo que generalice — los rojos que faltaban por autorizar los dieron las pruebas que ya existen (1500, 1537, 1780i, 2141, 652c, tecnosel).

Mutaciones: una vez → `docs/master/evidencias/scrum1535/mutaciones.mjs`

**Permiso.** El fundador, el 24-dic-2026 a las 03:45:00Z en la ventana del orquestador: «haz el 1535 y el 1591, y cambia esas
listas de pruebas». Según el encargo, aquí «esas listas» son `scrum1194d`, `_huerfanos-declarados.mjs` y la excepción de
`ParteTrabajo.estado` en `scrum1500` (y donde ese cotejo la guarda). La cita llega por el encargo: Jira no estaba disponible en
esta sesión, así que **no se ha leído el ticket**.

**Segundo permiso.** El fundador, por escrito, el 24-dic-2026 a las 12:34:17Z (uuid `5ed139b9-4bdb-43dc-bee2-339d51bf9b49`): «sí a
las siete: la consultoría con sus vigilantes, las tres huellas de Hacienda en pruebas, el libro y el parte, los dos textos, el
recuento del importador, la hora del albarán y el total del correo, con sus pruebas». Cubre el comentario del esquema y las cuatro
pruebas que esperaban: ver «Lo que esperaba permiso».

**Tercer permiso.** El fundador, por escrito en la ventana del orquestador, el 26-dic-2026 a las 17:58:31Z (uuid
`f5fd4e9d-9f91-46ce-be88-4c545c5820d5`): «sí, cambia también las dos pruebas del estado del parte y súbelo». Cubre `scrum652` y
`scrum1226`, y la subida.

## Lo que cambia

- `ESTADOS_PARTE` es `borrador | firmado`, lo que fija la Parte L.
- `puedeEditarPrecios` cierra por `invoiceId` (mismo motivo de siempre) y por estar en un albarán (`en_albaran`). El estado ya no
  decide; el parámetro se conserva para no tocar a quienes la llaman.
- Comentarios corregidos: el de LOS ESTADOS, el de SCRUM-1780i, el de SCRUM-1226 y los dos de `partes.routes.ts`.

## Nadie escribe `facturado`

Leídas todas las escrituras de `ParteTrabajo` en `src/`: el alta pone `borrador`, las dos firmas ponen lo que da
`estadoTrasFirmar`, el `PATCH` no toca `estado`, y facturar (los dos caminos), reclamar para un albarán, borrar un equipo y
fusionar clientes no lo escriben. En `scripts/` y `docs/sql/` no hay ninguna escritura de esa columna, ni SQL en crudo en `src/`.

## Una fila antigua con `facturado` y sin `invoiceId`

No he podido mirar la base, así que no digo que no exista. Con este código, esa fila:

- tiene el contenido cerrado, como antes (`puedeEditarContenido` solo abre en `borrador`);
- 🔴 **tiene los precios ABIERTOS, y antes los tenía cerrados**, salvo que esté en un albarán;
- admite la firma que le falte, y su estado sigue siendo `facturado`;
- no se puede facturar (`parte_no_firmado`) ni pasar a albarán: los dos caminos exigen `firmado`.

Antes de juntar conviene contar en producción los partes con `estado = 'facturado'` e `invoice_id` nulo. Solo lectura.

## Listas del permiso

| lista | cambio |
|---|---|
| `scrum1194d` | 11 pares de `ESTADOS_PARTE` pierden `facturado`; ni uno más ni uno menos |
| `_huerfanos-declarados.mjs` | sin cambio: `ESTADOS_PARTE` sigue siendo un export sin llamador y su motivo sigue siendo verdad |
| `scrum1500` y `cotejo.cjs` | `PARADOS` queda vacía |

En `scrum1500`, los casos que usaban la excepción viva ahora **plantan** el caso de entonces, con el veredicto sacado del propio
instrumento. Además: `ParteTrabajo.estado` entra en la lista de los que se cotejan; el caso «CAE» agrupa por línea y lista,
porque ese campo comparte línea del máster con `TeamMember.status`; y una mutación del catálogo pasa a nombrar «EL PARADO»,
porque el árbol ya no tiene ese veredicto.

## 652 y 1226, en su propio commit

Las cubre el tercer permiso. Ningún caso se borra.

| prueba | antes | después |
|---|---|---|
| 652, SUELO | `ESTADOS_PARTE` = los tres | = `borrador`, `firmado` |
| 652, «se cierran al FACTURAR» | `puedeEditarPrecios('facturado')` cierra y nombra la factura | `puedeEditarPrecios('firmado', 77)` cierra y nombra la factura |
| 1226, los dos casos: partida | parte en estado `facturado` | parte `firmado` con `invoiceId` |
| 1226, tras la firma | el estado sigue `facturado` | el estado sigue `firmado` **y** conserva su `invoiceId` |
| 1226, lo demás | la segunda firma se guarda; el GET dice precios cerrados; el PATCH da 409; el precio no cambia | igual, sin tocar |

Lo que se pierde: 1226 ya no prueba que una firma respete un tercer estado, porque no lo hay.

## Lo que esperaba permiso, ya aplicado

1. `prisma/schema.prisma`, el comentario de `ParteTrabajo.estado`: de `borrador | firmado | facturado` a `borrador | firmado`. Es solo
   comentario: `node scripts/preview-migracion.mjs --desde <el de main>` dice «sin cambios pendientes», con su control positivo.
2. Cuatro pruebas que preguntaban por el estado `facturado` preguntan ahora por `firmado` con `invoiceId`, sin quitar ninguna:
   `tecnosel-precios-tras-firmar` (2 casos), `scrum1780i` (2, y una mutación de su catálogo cuyo texto ya no existía), `scrum652c` (1)
   y `scrum2141` (3).

## Con lo que ha entrado hoy, y con lo que está a punto

- **SCRUM-307 T2 (ya en `main`).** El `PATCH` escribe con el estado leído en el `where`. Los estados que escribe son los dos de la
  lista, y facturar no toca `estado`: no choca. Ese `where` no mira `invoiceId`, así que un cambio de precios que empezó antes de
  facturar puede acabar escribiéndose en el parte ya facturado. Ya era así antes de este ticket (leído, no ejecutado); la factura no
  cambia. Sin arreglar.
- **SCRUM-1986c (`scrum-1986c-el-parte-mira-su-albaran`, sin juntar, @ `04e99ebb7`).** Llama «ya facturado» también al parte cuyo albarán se
  facturó, que no lleva `invoiceId`. No choca: aquí los precios de ese parte los cierra estar en el albarán.

## Comprobación

- Con `origin/main` = `f45bcaad834e04b5f20cad1cea33f8c9db2cefc7` traído a la rama (24-dic-2026): 144 ficheros de alrededor, 1.229 casos,
  1.153 pasan, 0 caen y 76 saltan (los que piden Postgres).
- Mutaciones: 26 de 26 caen en su caso; y las del catálogo de `scrum1780i` (6 de 6) y `scrum2141` (5 de 5).
- No comprobado: la base de datos, las pruebas que piden Postgres, yaqu.app y la tanda completa.

## SCRUM-1535b · Pendiente: un cambio de precios que se cruza con la factura (sin construir)

**Medido contra:** `origin/main` = `cc68165f61ba68917250ac70fe8cef958c54e304` · 2026-12-24T14:37:20Z

A9: sin fallo que generalice — es un hueco que ya existía, leído en el código y no ejecutado.

**Qué puede pasar.** El `PATCH /admin/partes/:id` (`partes.routes.ts`) lee el parte, comprueba que no tiene factura y escribe con
`where: { id, estado }`. Facturar pone `invoiceId` y no toca `estado`. Si la factura entra entre la lectura y la escritura, el precio
nuevo se guarda en un parte ya facturado. La factura no cambia: lo que deja de cuadrar es el parte.

**La cura, decidida por el orquestador:** `invoiceId: null` en la condición de esa escritura. Va **después** de que SCRUM-1986 esté en
`main`. Si no casa, el reintento que ya hay vuelve a leer y contesta el 409 de siempre.

**A mirar al construirlo:** si alguna escritura legítima llega ahí con el parte ya facturado, con `null` agotaría los reintentos y daría
un 500. Condicionar por el `invoiceId` que se leyó cierra el mismo hueco sin ese riesgo.

**Construido el 26-dic-2026** condicionando por el `invoiceId` que se leyó. El registro, con lo medido y lo que sigue abierto, está al
final de `docs/master/SCRUM-1986.md`.

## 27-dic-2026 · SCRUM-1535c · «Ya está facturado» se ve, y si se factura mientras se ponen los precios la pantalla lo dice

**Medido contra:** `origin/main` = `c432085c7c09424183f02ceb8a2082f162af1a3c` · 2026-12-26T23:53:39Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1535c-aviso-de-ya-facturado.test.mjs`

- **El aviso no se veía.** En «Partes por valorar», «Este parte ya está facturado: sus precios no se tocan.» llevaba la clase `alert` sin
  tono, y `styles.css` la oculta: `display: none` a 390 y 1280. Ahora se ve, con los colores de Aviso. Detrás iba el motivo del servidor,
  que repetía lo mismo: se quita.
- **Facturado mientras se ponían los precios.** El servidor contesta 409 `parte_locked` y la pantalla ofrecía «Reintentar», que no guardaba.
  Ahora vuelve a leer el parte y lo pinta bloqueado, con lo guardado y no lo escrito, y arriba: «No se han podido guardar los precios.
  Este parte ya está facturado: sus precios no se tocan.». Son dos textos que ya existían, juntos.
- El mismo 409 sale si el parte está en un albarán. Ése, y los demás errores, como antes.

El aviso conserva la clase `alert` a secas porque `scrum2141` ④ lo busca así; se enseña por el atributo `data-precios-cerrados`.
Medido en navegador a 390 y 1280, antes y ahora, con respuestas simuladas. Ninguna prueba de `main` cambia.

Mutaciones: catálogo → tests/scrum1535c-aviso-de-ya-facturado.test.mjs

## 27-dic-2026 · SCRUM-1535c · «Leyendo el archivo…» se ve al importar

**Medido contra:** `origin/main` = `c432085c7c09424183f02ceb8a2082f162af1a3c` · 2026-12-26T23:53:39Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1535c-leyendo-el-archivo.test.mjs`

- Al importar clientes, productos o proveedores, «Leyendo el archivo…» llevaba la clase `alert` sin tono y no se veía: `display: none` a
  390 y 1280. Ahora sale con el tono informativo que ya existe (`alert info`). El texto no cambia, y si la lectura falla sale el error de
  siempre.

Medido en navegador, antes y ahora, con respuestas simuladas. Ninguna prueba de `main` cambia.

Mutaciones: catálogo → tests/scrum1535c-leyendo-el-archivo.test.mjs

## 27-dic-2026 · SCRUM-1535c · Con el aviso de SCRUM-1986h, uno solo por parte

**Medido contra:** `origin/main` = `3f3257828d04fd3dc306e750835bd528caa0a748` · 2026-12-27T00:14:39Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1535c-aviso-de-ya-facturado.test.mjs`

- En «Partes por valorar», si al emitir el servidor dice `parte_cambiado` y al releer el parte ya está facturado, salían dos avisos: «El
  parte acaba de cambiar. Míralo de nuevo antes de continuar.» y «Este parte ya está facturado: sus precios no se tocan.». Ahora queda sólo
  el segundo, que es el que explica lo que hay, con el foco y a la vista. Si lo que cambió es otra cosa, sale el primero, como en 1986h.

Medido en navegador a 390, antes y ahora, con respuestas simuladas.

Mutaciones: catálogo → tests/scrum1535c-aviso-de-ya-facturado.test.mjs

## 27-dic-2026 · SCRUM-1535c · Al guardar precios se ponen al día las listas, y el logo cabe en su caja

**Medido contra:** `origin/main` = `3f3257828d04fd3dc306e750835bd528caa0a748` · 2026-12-27T00:14:39Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1535c-listas-al-dia.test.mjs`

- **Listas y contadores.** Al guardar un precio, la fila y la suma de «Sin facturar» seguían con el de antes; y con el último precio puesto,
  el parte seguía en «Por valorar» y el número de la pestaña no subía. Ahora, tras guardar, se releen las dos listas, el número de la
  pestaña y el del menú. El parte sigue abierto con sus botones, su fila sigue marcada si está en la lista, y el foco pasa al nuevo
  «Guardar precios» o se queda en la fila donde estaba.
- **Facturado mientras tanto.** El parte deja de estar en las listas, tanto si se estaba guardando como si se estaba emitiendo.
- **Si una lista no se puede releer**, lo dice ella, con su «Reintentar». El parte abierto, con lo guardado, no se toca.
- **La hoja de ejemplo del logo** (Ajustes › Marca). `.view-container img { height: auto }` ganaba a `.logo-doc__img` y un logo cuadrado o
  alto se salía de su caja. Lo arregla una regla en `styles.css`; la general no se toca. Medido por píxeles con cuatro formas (cuadrado,
  apaisado, alto y muy ancho), presupuesto y factura, a 390 y 1280: ocupa lo mismo que en el PDF, con un margen de dos píxeles.

Medido en navegador, antes y ahora, con respuestas simuladas. Sin textos nuevos. Ninguna prueba de `main` cambia.

Mutaciones: catálogo → tests/scrum1535c-listas-al-dia.test.mjs y tests/scrum1535c-logo-en-su-caja.test.mjs

## 27-dic-2026 · SCRUM-1535d · La pregunta de emitir se lee entera, y abrir un parte lleva hasta él

**Medido contra:** `origin/main` = `d0ed8a2bc778fa30fc44e37726d5692d0d38763f` · 2026-12-27T01:50:55Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1535d-confirmacion-entera-y-bajar-al-parte.test.mjs`

- **La fila del parte en el trabajo.** «¿Emitir la factura de este parte? Una factura emitida no se puede cambiar.» salía en un renglón de
  501 px: a 390 se cortaba y tapaba la fecha, y a 1280 obligaba a desplazar la tabla. Ahora parte renglón y, en el móvil, baja debajo de la
  fecha a todo el ancho. «El parte acaba de cambiar…» (1986h) usa la misma regla en vez de su tope de 256 px.
- **El mismo defecto en los albaranes del trabajo:** el aviso de «solo para administradores» que ve el operario se cortaba a 390. Las
  facturas no son una tabla y sus preguntas ya se leían enteras; las listas de Trabajos y Cobros lo tienen resuelto desde SCRUM-2169.
- **«Partes por valorar».** Al abrir un parte, la pantalla baja hasta él y el foco va a su número. Vale para las dos pestañas y al llegar con un
  parte ya elegido. Guardar, releer las listas y cambiar de pestaña no la mueven. Con «menos movimiento» va sin animación.

Solo estilo y desplazamiento: ni lo que se envía ni los textos cambian. Medido en navegador a 320, 390, 768 y 1280, antes y ahora, con
respuestas simuladas. A 768 la tabla de partes sigue siendo más ancha que su tarjeta (134 px), como antes.

Mutaciones: catálogo → tests/scrum1535d-confirmacion-entera-y-bajar-al-parte.test.mjs

## 27-dic-2026 · SCRUM-1535e · A tableta, los partes y albaranes del trabajo se leen enteros, y «Cancelar» devuelve el foco

**Medido contra:** `origin/main` = `47b0243ce62fb3103a3e62b07bafbe9765865172` · 2026-12-27T03:09:56Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1535e-tablas-del-trabajo-a-tableta.test.mjs`

- **Las tablas de la ficha del trabajo.** Pedían 520 px, y con la columna de datos al lado su tarjeta mide 386 a 768, 115 a 769 y 370 a 1024:
  la pregunta de la factura, el aviso de «solo para administradores» y los botones quedaban fuera, corriendo la tabla de lado. Ahora manda el
  ancho de la tarjeta: por debajo de 624 px, las filas se apilan como en el móvil.
- **La columna de datos baja debajo entre 769 y 1000 px.** Ahí el menú lateral deja a la ficha menos sitio que a 720, donde ya iba en una columna.
- **A 1280 un albarán «Facturado en parte» también corría la tabla (37 px).** Se los da el hueco entre columnas, de 14 a 9 px.
- **«Cancelar» en «¿Emitir la factura de este parte?»** se escondía con el foco puesto y este caía en la página. Vuelve a «+ Nueva factura», en la
  fila del trabajo, en la ficha del parte y en «Partes por valorar» (es la misma pieza). Emitir no cambia.

Medido en navegador con respuestas simuladas, de 390 a 1680 (22 anchos), como jefe y como operario: nada fuera de la tarjeta y sin desplazar. El
foco, con ratón y con teclado, a 390, 768 y 1280. Sin textos nuevos.

Mutaciones: catálogo → tests/scrum1535e-tablas-del-trabajo-a-tableta.test.mjs y tests/scrum1535e-cancelar-devuelve-el-foco.test.mjs

## 27-dic-2026 · SCRUM-1535f · Al abrir la pregunta de la factura el foco va a «Cancelar», y los botones del albarán no van pegados

**Medido contra:** `origin/main` = `44522189bb9dab96c19f25cd6d122f73207a29fb` · 2026-12-27T05:03:23Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum1535f-foco-al-abrir-y-botones-separados.test.mjs`

- **«+ Nueva factura».** Al pulsarlo se escondía con el foco puesto y este caía en la página; el primer tabulador llevaba a «Emitir factura».
  Pasa así desde que existe el botón (`59791cbab`, 28-nov-2026, SCRUM-1780). Ahora va a «Cancelar», como en las demás confirmaciones en la
  página, y «Cancelar» lleva la pregunta como descripción para el lector de pantalla. Un segundo Enter cierra la pregunta y no emite. Vale para
  la fila del trabajo, la ficha del parte y «Partes por valorar» (la misma pieza). Lo que se envía a facturar no se toca.
- **«Emitir» y «Editar líneas», a 0 px en la fila del albarán.** Desde `94e52bcb3` (5-ago-2026, SCRUM-304): la lista pasó a tabla y se perdió la
  caja que los separaba (8 px desde SCRUM-14, 12-jul). Vuelven a ir en una caja a 8 px (`spacing.sm`), también cuando el segundo baja de renglón.

Medido en navegador a 390, 768 y 1280, con ratón y con teclado, antes y ahora, con respuestas simuladas. Sin textos nuevos.

Mutaciones: catálogo → tests/scrum1535f-foco-al-abrir-y-botones-separados.test.mjs
