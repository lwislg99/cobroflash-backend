# SCRUM-2160 — «Así lo verá el cliente» enseña los apartados como la página de firma

**Puesto:** S4 (era de S2; pasa por decisión del orquestador) · **Rama:** `scrum-2160-vista-previa-apartados` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `90400b0568cf3db390039fd3dfb9204860096a3c` · 2026-12-23T16:46:24Z
A9: comprobación → `tests/scrum2160-vista-previa-apartados.test.mjs`
Mutaciones: catálogo → `tests/scrum2160-vista-previa-apartados.test.mjs`

## Qué pasaba

La vista previa del editor tiraba las cabeceras de apartado y enseñaba las subpartidas sueltas. La página de firma del mismo
presupuesto las agrupa. Estaba declarado fuera del tramo en `docs/master/SCRUM-1807.md`.

## Decisión

Del orquestador, por delegación (SCRUM-2160 c.24274). No es del fundador. Con apartados, la tabla de la vista previa es la de
la firma: «Concepto · Cant. · Importe», sin IVA, con «Total del apartado» sin IVA. Debajo siguen la base, el IVA y el total.
Sin apartados, la de siempre. Ningún texto nuevo: los tres rótulos ya están en la página de firma.

## Lo que cambia

- `public/dashboard/js/quotesView.js`: la vista previa conserva las cabeceras, leídas con `cabeceraParaPayload` (la misma
  función que las manda), y las pinta por apartados. De qué apartado es cada línea lo dice `numerarLineas`. Un apartado
  desplegado sigue desplegado mientras se escribe.
- `public/dashboard/js/quoteApartados.js`: `totalDelApartadoSinIva`.
- `public/dashboard/css/styles.css`: los estilos de esas filas, con los tokens que ya había.

**La cifra del apartado no puede salir literalmente de la función de la firma:** `calcVatBreakdown` vive en el servidor y el
panel no la puede cargar. Sale de `totalesConDescuento`, la que ya pone «Suma de líneas» en el pie del editor, pedida por tipo
de IVA y sumada después, que es el orden de redondeo de la firma. La prueba compara las dos en 1.002 casos: iguales al céntimo.

## La prueba

Monta el editor, lee su vista previa, pulsa «Generar» y le da las líneas del POST a la ruta real de la firma. Las dos tablas
tienen que decir lo mismo, en Agrupado y en Desglosado, con IVA del 21 % y del 10 %, descuento y una línea fuera de apartado.
Sobre el código de `main`, 4 de 7 en rojo; los otros tres son los controles de lo que no cambia. Con el cambio, 7 de 7.
Mutaciones: caen 6 de 6.

## Medido en navegador

`scripts/capturas-vista-previa-apartados.mjs`, a 390 (en su hoja) y a 1280, con datos inventados. Doce escenas, ninguna con
defecto: sin desborde lateral, 44 px de alto en lo que se toca para desplegar. El HTML de un presupuesto sin apartados es
idéntico antes y después, en los dos anchos. Capturas en `docs/master/evidencias/SCRUM-2160/`.

## Lo que queda fuera

- **Sin apartados, la vista previa tampoco enseña las columnas de la firma**: pinta «Precio» y «Total · IVA incluido», y la
  firma, «Importe» sin IVA. Es lo de siempre y la decisión lo deja fuera.
- **Un céntimo en el pie de la firma, anterior a este ticket.** Con medios céntimos y descuento de línea (medido: 2,5 × 33,33 €
  al 10 %), la firma pinta base 1.726,68 e IVA 316,47 + 21,97, que suman 2.065,12, y el total es 2.065,11. El editor pinta un
  IVA de 338,43 y sí cuadra. No se toca: es la página de firma.
- La vista previa junta el IVA en una fila y la firma lo separa por tipos. Suman lo mismo, salvo ese céntimo.
- Los iconos que la firma pone delante de cada concepto no salen en la vista previa.

---

# APÉNDICE SCRUM-2160c · «Total presupuesto» se ve siempre en «Así lo verá el cliente»

**Puesto:** S2 · **Rama:** `scrum-2160c-total-siempre-a-la-vista` · 24-dic-2026
**Medido contra:** `origin/main` = `388dd0a093c306f25aab0d0c61f69f0e28960b99` · 2026-12-24T03:26:52Z
A9: sin fallo que generalice — la caja tenía ese tope de alto desde antes de los apartados.
Mutaciones: catálogo → `tests/scrum2160c-total-siempre-a-la-vista.test.mjs`

**Skill UI:** cargada

**Qué pasaba.** La caja mide como mucho 440 px y desliza por dentro. Con dos líneas en un móvil, o con un apartado
desplegado, «Total presupuesto» quedaba por debajo del borde y nada lo decía.

**Qué cambia**, solo en `styles.css` y con tokens que ya existían:

- Los totales (base, IVA y total) se quedan pegados al fondo de la caja mientras las líneas pasan por debajo.
- En la hoja «Ver documento» desliza solo la hoja. Antes deslizaban la hoja y la caja, una dentro de otra.

**Medido en navegador**, con el panel real y un servidor de pega. Píxeles del total que quedan fuera al abrir:

| Caso | 360 caja | 360 hoja | 390 caja | 390 hoja | 1280 caja |
|---|---|---|---|---|---|
| Dos líneas, antes | 23 | 9 | 0 | 0 | 0 |
| Dos líneas, después | 0 | 0 | 0 | 0 | 0 |
| Apartado desplegado, antes | 39 | 63 | 39 | 19 | 39 |
| Apartado desplegado, después | 0 | 0 | 0 | 0 | 0 |

Al final del todo, los totales no tapan la última línea en ningún caso. Capturas: `evidencias/SCRUM-2160/2160c-*`.

**Coste visual.** El bloque de totales gana una línea fina por arriba y la caja crece 28 px por dentro (de 469 a 497, medido), también cuando todo cabe.
