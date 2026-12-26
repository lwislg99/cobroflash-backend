# SCRUM-1794b · La tabla de líneas y el desglose de la factura, como función pura exportada de J2 (para el correo de S1)

**Medido contra:** `origin/main` = `42cae61092ba69761d6d7bba0504abe6baee1e52` · 2026-11-24T01:51:41Z

A9: comprobación → `tests/scrum1794b-detalle-de-la-factura-exportado.test.mjs`

Mutaciones: catálogo → `tests/scrum1794b-detalle-de-la-factura-exportado.test.mjs`

Carril J2 (`src/modules/billing/**`, `docs/equipo/dos-equipos.md:120`; el fichero nuevo lo dio `node scripts/carriles.mjs de --nueva`). Encargo del orquestador J (`cobroflash-backend-2d`), 24-nov-2026, sesión `jv-j2eh`. Decisión: SCRUM-1794 c.22461 (punto 3), sobre la medición de jv-j2eg en c.22459. Nada en `src/modules/messaging/**` (S1), `public/` ni `prisma/`. Ningún texto nuevo.

## Qué se hizo

- `detalleDeLaFactura` sale de `payInvoice.routes.ts` (donde vivía sin exportar desde SCRUM-1787h) a **`src/modules/billing/app/routes/detalleDeLaFactura.ts`**, exportada y pura (no lee base, reloj ni entorno). Sigue importando `pieDePresupuesto` de `presentacionIva.ts` (S1), sin copiarlo.
- Firma: `export function detalleDeLaFactura(invoice: FacturaConLineas | null, importeDelCobro: number | null, currency: string): string`, con `export type FacturaConLineas = { total: unknown; lines: unknown }`.
- La regla «sólo si cuadra» va DENTRO: devuelve `''` si no hay líneas, si base + IVA (con descuentos) no es el `total` de la factura, o si `importeDelCobro` es un número distinto del total. El único cambio de firma es que `importeDelCobro` admite `null`: quien no tiene cobro que comparar (el correo) pasa `null` y sólo se aplica la primera condición. La página de pago sigue pasando `Number(charge.amount)`.
- `payInvoice.routes.ts` la importa y la llama en la misma línea de antes.

## Cómo se comprobó

- **Caracterización antes de tocar:** el oro se capturó de la ruta real `GET /pay/invoice/:token` sin extraer, con tres facturas (3 líneas que cuadran; las mismas con total 250, que no cuadra → `''`; una con descuento de línea `dto` 10 %). Con ese oro, ① salió verde sobre la página SIN extraer (2/2).
- **Después:** el mismo test, 5/5: ① la página devuelve el oro; ② la función devuelve el oro con el importe del cobro, y con `null`; ③ la página pinta lo que devuelve la función (doble en `require.cache`, como 1787u).
- **Mutaciones**, pasadas por `aplicarUna` de `scripts/meta-guard-mutaciones.mjs` con su base limpia: 2 de 2 vivas. «La página vuelve a pintar en línea» tumba ③; «la función ignora que no cuadra» tumba ② (y, de rebote, ① y el otro ②).
- **Dirigida** (24 ficheros: este, 1787h, 1787q, 1787u, 1723, 1647, 1773, 836, 700, 710b, 719, 1157, 1215, 1415, 810, 1294, 267, 273, 525d, 854, 1387, 745, 237, 976): ver la entrega en Jira. `tsc -p .` con tipos: salida 0.
- **La suite entera NO se corrió en local** (orden del encargo): la corre el check obligatorio.

## Para S1 (el correo)

- El HTML lleva clases (`lines-table`, `totals-block`, `totals-row`) y ningún `style=`, por la CSP de la página de pago. En el correo hay que poner los estilos que use `renderEmailLayout`: eso es de S1.
- Medido, no cambiado: el importe de cada línea es cantidad × precio SIN el descuento de línea (la caldera con `dto` 10 % sale «200,00 €» en su fila y el descuento va en el desglose). Es lo que ya pintaba la página; el oro lo fija.

## Relevo (jv-j2ei): el obligatorio cayó con scrum553

El obligatorio de #3343 cayó con 1 caso: `tests/scrum553-etiquetas-pegadas.test.mjs`, «22 (el tope es 20)». Los dos nuevos eran los extractores de `trozoDeLaPagina` en el test de esta rama, con el `>` pegado (`<div class="amount-wrap">` y `<div class="methods-label">`): una clase o un `id` añadidos a esas etiquetas los habrían dejado ciegos. Reproducido en local (22) → quitado el `>` de los dos, mismo índice de corte → scrum553 16/16 y este test 5/5. El tope no se tocó (regla 41). Es la misma causa que la línea de J2 del 2026-11-12: scrum553 no estaba en la dirigida de 24 ficheros.

A9: comprobación → `tests/scrum553-etiquetas-pegadas.test.mjs`

## Lo que me salió mal (A9)

Copié el oro a mano desde la salida JSON y perdí el U+00A0 que `formatMoneyEs` pone antes de «€»; luego, al escaparlo con `sed`, GNU sed leyó `\u` como «mayúscula siguiente» y escribió `00a0`. Los dos los cazó la propia comparación con la página en ①, antes de extraer nada. Lo corregí con node contando sustituciones (11 = 3 + 2 celdas y 2 + 4 filas del desglose) y el oro quedó escrito con ` ` visible.

# SCRUM-1794c · El correo de la factura lleva la tabla de líneas y el desglose

**Medido contra:** `origin/main` = `1645031220352c18d632d13c7b314213939e3cf3` · 2026-12-24T03:56:14Z

A9: comprobación → `tests/scrum553-etiquetas-pegadas.test.mjs`

Mutaciones: catálogo → `tests/scrum1794c-correo-con-lineas.test.mjs`

Encargo programado, 24-dic-2026, sobre la decisión de SCRUM-1794 c.22461 (citada por el encargo; Jira no se leyó en esta sesión). `detalleDeLaFactura` (J2) no se toca: sólo se importa. Ningún texto nuevo, ninguna dependencia, nada en `prisma/`, `public/` ni en la emisión.

## Qué se hizo

- `sendInvoiceEmail` (`src/modules/messaging/domain/email.service.ts`) añade, detrás del párrafo «Te adjuntamos tu factura …», el resultado de `detalleDeLaFactura(inv, null, inv.currency ?? 'EUR')`. En un justificante (`J-…`) ni se llama.
- `detalleParaCorreo` (`src/modules/messaging/domain/emailLayout.ts`) cambia las clases por estilos EN LÍNEA, con las constantes de color que ya tenía ese fichero. Las filas del desglose pasan de `div` + `span` (flex en la página) a filas de tabla, porque Outlook no entiende flex.
- **Lista cerrada de etiquetas:** una clase o una columna que no conozca devuelve `''`: el correo sale como antes y queda en el log, y la prueba ④ cae. No hay tabla a medio vestir.
- **La tabla no puede dejar al cliente sin factura:** si montarla lanza (una línea `null`, medido), se dice en el log con el id y el correo sale sin tabla.

## Quién llama a `sendInvoiceEmail` (leído, no cambiado)

`POST /admin/invoices/:id/send-email` (reenviar), `psp.routes.ts` (dos: cobro pagado y reintento), `mpWebhook.routes.ts` (cobro pagado) y `dev.routes.ts`. Los cinco pasan por la misma función con los mismos argumentos; no cambian ni su firma ni lo que devuelve ni lo que lanza. Correo de texto plano: no existe, ni por Resend ni por SMTP; sólo `html` y el PDF adjunto.

## Cómo se comprobó

| aceptación | dónde se ve |
|---|---|
| 3 líneas → tabla y desglose | `tests/scrum1794c-correo-con-lineas.test.mjs` ① (en rojo antes del código) |
| no cuadra o sin líneas → como hoy | ②, el HTML entero; ya pasaba antes del código |
| J-… → como hoy | ③, el HTML entero; ya pasaba antes del código |
| cambia una clase de J2 → cae una prueba | ④ y su mutación |
| conceptos escapados | ⑤ |

- **Byte a byte contra el `dist` de `origin/main`** (una vez, fuera del repositorio): no cuadra, `[]`, `null` y `J-…` dan el mismo sha256 antes y después.
- **Ancho, en Chromium:** a 320, 360 y 600 px, sin desplazamiento lateral ni celda desbordada, también con una palabra de 44 letras y un importe de 127.499,87 €.
- **NO comprobado:** Gmail y Outlook de verdad (no se envió ningún correo), ni yaqu.app.

## Lo que me salió mal (A9)

La primera versión de la prueba llevaba dos patrones con el `>` pegado y `scrum553` subió a 22 (tope 20): la misma piedra que 1794b. Corregidos en la prueba; el tope no se tocó.

## SCRUM-1794d — El desglose del correo acaba en «Total»

**Puesto:** S1 · **Rama:** `scrum-1794d-total-en-el-correo` · 24-dic-2026
**Medido contra:** `origin/main` = `acbf2a46015f7a44bbe95d290a82937867ffc995` · 2026-12-24T05:56:30Z
A9: sin fallo que generalice — era una fila que faltaba, no un defecto.
Mutaciones: catálogo → `tests/scrum1794d-total-en-el-correo.test.mjs`

- `email.service.ts` añade la fila «Total» (SCRUM-1794 c.24761) al final del desglose, con `Invoice.total`. La fila se
  añade antes de vestir la tabla, así que lleva el estilo de las demás; `emailLayout.ts` y `detalleDeLaFactura.ts` no se tocan.
- **Retención, medido:** `Invoice.total` es base + IVA. Ningún código de `src/` escribe `retencionIrpfImporte`, y si
  estuviera escrito la fila no cambia. La retención de garantía vive en el cobro, no en la factura.
- Si el desglose no cuadra o no hay líneas, no hay tabla y tampoco fila.

| aceptación | dónde se ve |
|---|---|
| El desglose acaba en «Total» con el total de la factura | `tests/scrum1794d-total-en-el-correo.test.mjs` |
| Solo en el correo; la página de pago, igual | el mismo, último caso |
| Visto en un correo de verdad | NO HECHO → no se manda ningún correo para probar |

**La prueba que cambia:** en `tests/scrum1794c-correo-con-lineas.test.mjs`, caso ①, la lista entera del correo gana al final
«Total» y «199,65 €». Sigue exigiendo la lista exacta.

**Permiso para cambiarla y subirlo:** escrito por el fundador en la ventana del orquestador, 2026-12-24T12:34:17Z, uuid
`5ed139b9-4bdb-43dc-bee2-339d51bf9b49`: «sí a las siete: la consultoría con sus vigilantes, las tres huellas de Hacienda en
pruebas, el libro y el parte, los dos textos, el recuento del importador, la hora del albarán y el total del correo, con sus
pruebas». Alcance: punto 7 de la tarjeta `siete-permisos-24dic`.

## SCRUM-1794e — El correo con «Total», pintado y mirado

**Medido contra:** `origin/main` = `110813a9176a1cc8ab0f78aa54b92a39d3a7e506` · 2026-12-24T18:01:07Z
A9: sin fallo que generalice — es una comprobación, sin código.

Pintado en local sobre `e3571ee53` con `sendInvoiceEmail` de verdad y la base, el PDF y la red simulados. Datos inventados; no se envió nada.

| aceptación | dónde se ve |
|---|---|
| El desglose acaba en «Total» con el total de la factura | mirado a 390 y a 1280: 165,00 € + 34,65 € y «Total» 199,65 €; desborde lateral 0 |
| Si no cuadra, ni tabla ni «Total» | el mismo correo con un total que no cuadra sale sin tabla, a los dos anchos |

«Total» va con el mismo estilo que las filas de base e IVA: no destaca, y se lee bien.

**NO mirado:** Gmail, Outlook ni modo oscuro.
