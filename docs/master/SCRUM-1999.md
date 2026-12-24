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
