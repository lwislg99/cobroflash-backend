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
