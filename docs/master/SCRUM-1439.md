# SCRUM-1439 · El IVA del presupuesto rápido: las mediciones del servidor, y por qué 4 decimales no sirven

**Medido contra:** `origin/main` = `d19852d7844a03cc9b0c93acf6e13220409c07e5` · 2026-10-02T17:16:01Z

A9: aviso → cicatriz S1 «Cuando el código cita un ticket, ese ticket se lee antes de llamar defecto a lo que se ha medido.» — no se pudo comprobar: es el orden en que una sesión lee, y ningún guard mira eso

Sesión S1 (`s1-2octe`) · rama `scrum-1439-sondas-como-evidencia`. **Sólo evidencia: ninguna línea de `src/`
ni de `tests/` cambia.** El detalle está en Jira (comentarios 18219, 18220, 18223 y 18224); aquí va lo
que hace falta para volver a correrlo.

## Las sondas

En `docs/master/evidencias/SCRUM-1439/`. Las tres ejecutan funciones puras de `dist/` y nada más: no
emiten, no numeran, no sellan, no tocan base ni red. Se lanzan con `node <sonda> <árbol con dist/ compilado>`.

| Sonda | Qué ejecuta | Qué contesta |
|---|---|---|
| `sonda-decimales.cjs` | `CreateQuoteSchema`, `calcTotal`, `calcVatBreakdown`, `formatImporteEs` | cuántos decimales admite `price`, en qué unidad va `tax`, y si lo tecleado vuelve |
| `sonda-factura.cjs` | además `resolveBillingPlan`, `distributeStageAmounts`, `lineasParaFacturar`, `stageLinesReconciled`, `grossOfLines`, encadenadas como `quotes.routes.ts` al aceptar | si las facturas de un presupuesto suman lo aceptado |
| `sonda-factura-detalle.cjs` | lo mismo, caso a caso y por banda de importe | el detalle de los casos que no cuadran |

## Lo que salió (2-oct-2026, sobre el `main` de arriba)

**El alta:** `price` admite 4 decimales y rechaza el quinto (no trunca). `tax` es fracción: un 21 se
rechaza con «El IVA fuera de rango (0 a 1)».

**La población del barrido:** 299.901 importes, de 1,00 a 3.000,00 €, cantidad 1, tipo 21 %, precio =
tecleado / 1,21 redondeado a N decimales. No son precios reales de profesionales.

| | 2 decimales | 4 decimales |
|---|---|---|
| Lo tecleado ≠ total del presupuesto | 52.049 | 0 |
| Un tramo: factura ≠ presupuesto | 0 | 2.834, un céntimo |
| Dos tramos: suma de las facturas ≠ presupuesto | 3.808, hasta 2 céntimos | 2.479, un céntimo |
| Dentro de cada factura: base + cuota ≠ su total | 0 | 0 |

**La causa:** `Quote.total` sale de `calcTotal` (redondea el producto) e `Invoice.total` de `grossOfLines`
(base redondeada + cuota redondeada, lo que va a la huella). Con 2 decimales coinciden; con 4, no.
`reconcileToTarget` ya busca un precio que cuadre y en esos casos no lo encuentra.

**Los 4 decimales quedan descartados** (decisión del orquestador, 2-oct-2026): cambian el céntimo de
sitio, del presupuesto a la factura.

**La fila de 2 decimales y dos tramos NO es un defecto:** es el coste que el fundador aceptó en SCRUM-141
(27-jul-2026), escrito en `docs/COMO_FUNCIONA_YAQU.md`.

## Errores propios

- Di «el documento cuadra» tras comprobar sólo que `calcTotal` devolvía lo tecleado; no comprobé que
  base + cuota sumaran el total. Era cierto para 100 y falso en 2.834 importes.
- Di los 2 céntimos de los dos tramos como «vivo hoy» antes de leer SCRUM-141, que el propio código citaba.

## Lo que NO está medido

- El PDF: no se ha generado. Los números son los de las funciones que lo alimentan.
- La emisión de verdad (numeración, sellado, huella): no corre sin base.
- Planes personalizados, descuento de línea y global, varias líneas, tipos mezclados.
- Otros tipos y cantidades, salvo: cantidad 3 al 21 % (2.377 en un tramo, 2.935 en dos) y 10 % a dos tramos (0).
- Que no exista NINGÚN precio para los 2.834: se deduce de que `reconcileToTarget` no lo encuentra en su ventana.

## SCRUM-1439b · S2 · El presupuesto rápido enseña base, IVA y total, y la página del cliente suma (con SCRUM-1433)

**Medido contra:** `origin/main` = `11492e608a215911d864d5948315fc12938129c3` · 2026-12-23T15:51Z (hora de GitHub).

A9: sin fallo que generalice — la primera versión de la prueba no llevaba un importe de medio céntimo y salió verde; el descuadre se vio en las capturas y ya está en la prueba.

Mutaciones: catálogo → `tests/scrum1439-iva-en-el-presupuesto-rapido.test.mjs` (4 en `MUTACIONES_QUE_ME_TUMBAN`, las 4 caen).

**Skill UI:** cargada

**Decisión del fundador:** «100 más IVA» (SCRUM-1439 c.24221).

**Permiso para subirlo:** GO escrito del fundador en la ventana del orquestador, «subid las nueve, y las dos que ya entraron se quedan», 2026-12-23T19:03:49.655Z (sesión ed676fd1-feb4-4658-bda2-01f4bf9fb3fc, uuid 6e062547-c794-46a4-bb48-892e665c9845, origen «human»). El «Sí, súbelo» del panel (tarjeta `rapido-con-iva-1439`, 2026-12-23T18:45:03Z) aprueba el contenido.

**Qué entra.**
- El presupuesto rápido lleva un selector «IVA (%)», uno para todo el presupuesto, puesto al 21. Es el de `tiposDeIva.js`, con su lista y su aviso al 10 %.
- «Un precio» enseña base, IVA y total. «3 opciones» enseña la cuenta debajo de cada precio.
- La cuenta la hace `quoteDescuentos.totalesConDescuento`, la del editor completo, sobre las mismas líneas que se envían. Antes, una línea con precio y sin concepto sumaba en pantalla y no se enviaba.
- `tax` viaja en fracción (0,21).
- SCRUM-1433: la tarjeta de cada opción pone «Base imponible» e «IVA» encima del total, con la misma función que la página sin opciones. Con descuento de línea también suma.

**El céntimo.** 1.850,50 € al 21 % son 388,605 € de IVA. El desglose dice 388,60 y el total guardado es 2.239,11, así que no suma. Medido con cantidad 1, de 1,00 a 3.000,00 €: 1.016 de 299.901 importes al 21 %, 1.027 al 10 %, 0 al 4 %. En la página con opciones, con un solo tipo, ese céntimo va a la cuota.

**Qué NO se toca y queda abierto.** La página sin opciones sigue con su céntimo: es el «punto 4» de SCRUM-888 y `scrum888d` la fija byte a byte. En esos importes, «Un precio» enseña 388,61 y el cliente lee 388,60; el total es el mismo. Tampoco se tocan `calcVatBreakdown`, el pie del PDF (388,60) ni la factura, cuyas líneas suman 2.239,10: un céntimo menos que lo aceptado. Es la convención de redondeo (SCRUM-624) y camino de emisión.

**Los guardados al 0 %** no se tocan ni se recalculan: su página no lleva desglose.

**Capturas.** `npm run build && node scripts/capturas-1439-rapido-con-iva.mjs <carpeta>`: el modal en los dos modos y la página del cliente, a 390 y 1280.

| aceptación (literal) | dónde se ve |
|---|---|
| Antes de enviar se ve base, IVA y total | `tests/scrum1439-iva-en-el-presupuesto-rapido.test.mjs` |
| Los dos modos, «Un precio» y «3 opciones» | el mismo test |
| `tax` viaja como fracción (0,21) | el mismo test |
| En cada tarjeta, lo que se lee encima del total suma el total (SCRUM-1433) | el mismo test |
| Con IVA 0 y sin descuento la tarjeta sale como hoy (SCRUM-1433) | el mismo test |
| Visto en yaqu.app con un presupuesto de opciones real (SCRUM-1433) | NO HECHO → QA, cuando esté en `main` |

## SCRUM-1439 · S4 · «Precio sin IVA» en su columna, y cantidad y precio que se leen en el móvil

**Medido contra:** `origin/main` = `449f9e52d38f0e39b0e2609447b812d807a09c42` · 2026-12-23T21:35:00Z (hora de GitHub).

A9: comprobación → `tests/scrum1439b-lineas-del-rapido.test.mjs`

Mutaciones: catálogo → `tests/scrum1439b-lineas-del-rapido.test.mjs` (3 en `MUTACIONES_QUE_ME_TUMBAN`, las 3 caen).

**Skill UI:** cargada

**El texto.** «Precio sin IVA» es el ya aprobado (c.24248), firmado para esta columna por el orquestador con la delegación de
SCRUM-1656 c.21978. No hay textos nuevos.

**¿Pasaba antes de #3876?** Sí, igual. El mismo guion sobre el `public/` de `b186d22cd` y sobre el de `449f9e52d` da los
mismos 26 defectos en 12 pantallas. Con las flechas del campo a la vista, a 390 la cantidad se queda sin hueco; sin ellas, 100
se lee «10» y 1.850,50 se lee «1850,5». A 1280 también se cortaba el 100.

**Qué cambia.**
- En móvil (hasta 639 px) el concepto va a todo el ancho y debajo cantidad y precio, cada campo con su rótulo. Una raya separa
  una línea de la siguiente.
- En ancho sigue en una fila, con las columnas a 50/19/35 en vez de 60/15/25.
- Cada campo tiene su rótulo asociado para el lector de pantalla; antes no tenía ninguno.

**Qué no cambia.** La cuenta, lo que se envía y «3 opciones».

**Lo que cuesta.** En móvil cada línea ocupa más alto: con tres líneas, los totales quedan más abajo.

| aceptación | dónde se ve |
|---|---|
| La columna dice «Precio sin IVA» | `tests/scrum1439b-lineas-del-rapido.test.mjs` |
| 1, 12 y 100 de cantidad y 1.850,50 se leen enteros a 360, 390 y 1280, con una y tres líneas | `scripts/capturas-1439b-lineas-del-rapido.mjs`: 26 defectos antes, 0 después |
| 44 px en móvil | el mismo guion |
| Visto en yaqu.app | NO HECHO → QA, cuando esté servido |

## SCRUM-1439c · S4 · en el móvil, la cuenta se ve sin bajar

**Medido contra:** `origin/main` = `d5529eb2ca4d6c65d8e023085b05f7830a5c83d8` · 2026-12-24T00:09:01Z (hora de GitHub). Lo vio S3 en yaqu.app (c.24496).

A9: sin fallo que generalice — la hoja ya medía así de alta; el teléfono del cliente nuevo la empuja 55 px más.

Mutaciones: catálogo → `tests/scrum1439c-total-a-la-vista.test.mjs` (3 en `MUTACIONES_QUE_ME_TUMBAN`, las 3 caen).

**Skill UI:** cargada

**Reproducido, «Un precio» con una línea.** A 390×844 con cliente nuevo, el «TOTAL» quedaba detrás de «Enviar por WhatsApp».
Y en ventanas más bajas (360×640 y 390×664) no se veía ninguna de las tres cifras, ni con cliente nuevo ni con uno existente.

**Qué cambia.** En el móvil, base, IVA y total se quedan pegados encima de los botones mientras su sitio queda más abajo, y
la base y el IVA van en una fila. Se desplaza el cuerpo de la hoja, así que el título también se queda quieto.

**Qué no cambia.** La cuenta, lo que se envía, los textos, «3 opciones» y el escritorio. Solo hay CSS.

**Límites.** A 360×640 la cuenta ocupa 68 px: para llegar al precio hay que bajar un poco. En ventanas de menos de 560 px de
alto (el teclado abierto) la cuenta no se pega, para no dejar sin sitio a los campos. No medido en un móvil real.

| aceptación | dónde se ve |
|---|---|
| Base, IVA y total sin bajar, a 360 y 390, con cliente nuevo y existente | `scripts/capturas-1439c-total-a-la-vista.mjs`: 15 pantallas, 0 problemas (antes, 5) |
| La regla no se quita sin enterarse | `tests/scrum1439c-total-a-la-vista.test.mjs` |
| Visto en yaqu.app | NO HECHO → S3, al desplegar |
