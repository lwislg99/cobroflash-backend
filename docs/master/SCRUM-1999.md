# SCRUM-1999 — Las fotos en el PDF del presupuesto, lado servidor

**Medido contra:** `origin/main` = `3410c5047f329149f96246b42b0285cc89aac5af` · 2026-12-24T09:27:14Z (hora de GitHub).

Diseño en c.24849; sí, textos y condiciones en c.24850. Sin columna nueva y sin dependencias. No se ve nada hasta que
exista la casilla, que es de la S2.

A9: sin fallo que generalice — es función nueva; lo que el camino traía de antes (el correo adjunta lo que haya en disco) está abajo.

Mutaciones: catálogo → `tests/scrum1999-fotos-en-el-pdf.test.mjs`

| condición | dónde se ve |
|---|---|
| La marca es `docFields.fotos`, apagada por defecto | caso ① |
| Hoja aparte al final, dos por fila, con su pie; sin marca, el papel de hoy | caso ② |
| WebP, bytes rotos o más de 5 MB: 409 con la frase firmada | casos ③ y ⑤ |
| Las fotos se leen solo con la marca, por negocio y presupuesto | caso ④ |
| Aceptado: ni la marca ni las fotos cambian, tampoco si acepta a la vez | caso ⑤ |
| El correo no adjunta un PDF viejo | caso ⑥ |
| La revisión nace sin la marca | caso ⑦ |
| El PDF de la factura pinta lo mismo que antes | caso ⑧: huella de todo lo pintado, medida en `main` antes del cambio |

**Rutas.** `PUT /admin/quotes/:id/fotos/en-el-pdf` con `{ fotos: true | false }`. Es nueva porque un presupuesto no se
edita: sin ella la marca solo se podría poner al crearlo, cuando aún no tiene fotos. `GET /admin/quotes/:id/fotos` dice
además `enElPdf` y `valenParaElPdf`. Con la marca puesta, subir una foto que no vale también da el 409.

**El correo** adjunta el fichero que haya en disco. Si la marca se ha tocado alguna vez, lo rehace; si no puede, va sin
adjunto. Quitar la marca la deja en `false` y no la borra: así se sabe que en disco puede quedar un PDF con fotos. Si
nadie la ha tocado, el correo hace lo de siempre.

**Qué foto vale** lo decide `imagenLegible` (`src/core/imagenes/imagenLegible.ts`), la misma función que ya usan los demás papeles.

**Cuánto pesa y cuánto tarda**, con diez fotos rozando el techo de 450 KB por foto que pone el panel. Fotos inventadas de 1600×1200,
en el ordenador de desarrollo (Node 26), mediana de siete pasadas; el tiempo cuenta la comprobación y la generación:

| diez fotos | entre todas | PDF | tiempo |
|---|---|---|---|
| ninguna (control) | 0 | 2 KB | 6 ms |
| JPEG, lo que sube el panel | 4,39 MiB | 4,40 MiB, 3 hojas | 11 ms |
| PNG con transparencia | 4,13 MiB | 4,12 MiB, 3 hojas | 721 ms |

El PDF pesa lo que pesan las fotos: el JPEG se copia tal cual. Diez en el techo caben en el tope de 5 MB.

**No hecho:** medir el tiempo en producción y verlo en yaqu.app.

# SCRUM-1999e — El servidor de las fotos sube solo, sin la casilla

**Medido contra:** `origin/main` = `17a8e859a60cb0d8057cfb2d735310785ebf026c` · 2026-12-24T13:07:11Z

A9: comprobación → `tests/scrum762-el-pdf-emitido-se-rehace.test.mjs`

**Permiso de Luis** (24-dic-2026, 12:32:35Z, uuid 02d0fb75-1bf4-4e79-82a8-005af0e5c7b9; SCRUM-1656 c.24898): «sí, sube las fotos en el PDF del presupuesto y cambia la prueba de cuatro a cinco»

| qué | dónde se ve |
|---|---|
| El correo es la quinta puerta que hace el PDF del presupuesto | `tests/scrum762-el-pdf-emitido-se-rehace.test.mjs`: de cuatro a cinco, con la suya en la lista |
| Un presupuesto que no pide fotos da el PDF de antes, y la factura no cambia | medido una vez en local contra `main`, con la fecha fija y datos inventados: idénticos byte a byte |

**El techo de 450 KB por foto va con la casilla, no aquí.** Hasta entonces una foto de obra puede pesar más. Medido con diez
fotos inventadas de 12 Mpx, reducidas en Chrome por el código del panel; las tres filas cambian solo en cuánto detalle tienen:

| originales, de media | panel de hoy: PDF | con el techo de 450 KB: PDF |
|---|---|---|
| 3,44 MiB | 2,22 MiB | 2,22 MiB |
| 5,53 MiB | 3,84 MiB | 3,84 MiB |
| 6,94 MiB | 5,82 MiB: pasa del tope de 5 MB, el servidor las rechaza | 3,59 MiB |

**No hecho:** la casilla, las fotos hechas con un móvil y verlo en yaqu.app.

# SCRUM-1999f — La casilla «Añadir las fotos al PDF», y qué fotos de obra se suben

**Medido contra:** `origin/main` = `2deb0a93227f2a80921f5e2bf5691ba2d99e4807` · 2026-12-24T15:20:09Z

**Skill UI:** cargada

A9: sin fallo que generalice — es función nueva; la foto que el PDF no sabe pintar se arregla en `fotoParaGuardar`, para toda foto de obra.

Mutaciones: catálogo → `tests/scrum1999f-la-casilla-de-las-fotos-en-el-pdf.test.mjs`

**Permiso de Luis** (24-dic-2026, 12:32:35Z, uuid 02d0fb75-1bf4-4e79-82a8-005af0e5c7b9; SCRUM-1656 c.24898): «sí, sube las fotos en el PDF del presupuesto y cambia la prueba de cuatro a cinco»

**La casilla** está en las fotos de la ficha del presupuesto y enseña lo que dice el servidor (`enElPdf`).

| estado | casilla |
|---|---|
| Con fotos, sin aceptar | se puede marcar y quitar |
| Sin fotos | no se ve; si estaba puesta, se ve para poder quitarla |
| Aceptado | no se ve |
| No se puede guardar | vuelve a preguntar al servidor, enseña lo que hay guardado y dice la frase del 409; si no trae ninguna, el aviso genérico firmado |

**Las fotos de obra** (parte, trabajo, albarán y presupuesto). El justificante de un gasto sube igual que antes.

| foto | antes | ahora |
|---|---|---|
| La que pesa más de 450 KB de fichero | subía hasta 1,5 MB en la petición | baja la calidad y después el lado hasta caber |
| WebP o HEIC que el navegador abre | si era pequeña, subía tal cual | sale como JPEG |
| HEIC que el navegador no abre (Chrome) | salía el aviso del servidor; si se llamaba .jpg, subía y el PDF la rechazaba después | no se sube, y lo dice el aviso firmado de SCRUM-2171 |

El formato se mira en la cabecera del fichero, no en su nombre.

**Medido en Chrome** a 390 y 1280 con el panel real, servidor simulado y datos inventados: etiqueta de 44 px, nada desborda, y con el teclado
el foco se queda en la casilla. Un JPEG de 12 Mpx de ruido puro, de 10,5 MB, sube con 356 KB.

**El peso con fotos de móvil** (diez de 12 Mpx de Wikimedia Commons, medido el 24-dic con el mismo techo): las diez pasan de 2,76 a
2,65 MB, y la que más pesa, de 533 a 421 KB. Solo cambia una.

**No hecho:** una HEIC de verdad en un iPhone, y verlo en yaqu.app.

# SCRUM-1999g — Dos detalles de la ficha del presupuesto en el móvil

**Medido contra:** `origin/main` = `2deb0a93227f2a80921f5e2bf5691ba2d99e4807` · 2026-12-24T15:20:09Z

Con SCRUM-1999f dentro.

**Skill UI:** cargada

A9: sin fallo que generalice — el 409 sin frase es de estas tres acciones; las medidas son de dos reglas sueltas de la hoja de estilos.

Mutaciones: catálogo → `tests/scrum1999g-detalles-de-la-ficha.test.mjs`

**Si el cliente acepta con la ficha abierta**, marcar la casilla, subir una foto y quitarla dicen lo mismo (texto firmado en SCRUM-1656 c.24930), y la
ficha deja de ofrecer las tres. Antes, al subir se leía «No se pudo subir la foto.», al quitar no se leía nada y al marcar pedía reintentarlo.

| medido en Chrome, panel real y datos inventados | antes | ahora |
|---|---|---|
| Tarjetas de margen a 320, 360 y 390, con importes de cuatro y de seis cifras | «Margen» se sale | caben las tres, una por renglón |
| «Reintentar» cuando una lista no carga, en móvil | 32 px | 44 px |

En escritorio no cambia ninguna de las dos. «Reintentar» lo comparten todas las pantallas que no cargan (`uiErrorState`), no solo Trabajos.

**No hecho:** verlo en yaqu.app.

# SCRUM-1999h — El campo de etiquetas de la ficha del presupuesto, a 44 px en el móvil

**Medido contra:** `origin/main` = `75c7fb35c26326e65d0f9e2bba8e5bfcf667988c` · 2026-12-26T18:21:49Z

**Skill UI:** cargada

A9: sin fallo que generalice — es una medida de un campo; la prueba de al lado exigía la antigua a cualquier ancho.

Mutaciones: catálogo → `tests/scrum1999h-etiquetas-a-44.test.mjs`

**Permiso de Luis** (26-dic-2026, 17:59:09Z, uuid 03a42cb7-ec5d-4a44-99df-61c8f13f2b36): «sí, sube la casilla de etiquetas a 44 en el móvil y cambia su prueba»

| campo de etiquetas, medido en Chrome con el panel real y datos inventados | antes | ahora |
|---|---|---|
| 390 px | 34 px | 44 px |
| 1280 px | 34 px | 34 px |

La prueba cambiada es `tests/scrum1864-ficha-factura-inputs-44.test.mjs`, una línea: hasta 768 px pide 44, y en pantallas más anchas sigue pidiendo lo de antes.

**No hecho:** verlo en yaqu.app.
