# SCRUM-1451 · los 1-2 céntimos entre el presupuesto y la suma de sus facturas

## 22-oct-2026 · S4 · el céntimo de MENOS se pinta como deuda (sólo medir; no se ha tocado código)

**Medido contra:** `origin/main` = `a593817dd933b3dcc36224ff8594fdedff3d8b96` · 2026-10-22T10:41:59Z

Ancla de `node scripts/equipo/ancla.mjs` · rama `scrum-1451-un-centimo-de-menos`. Encargo del
orquestador del equipo de Luis, antes de proponer el texto del ticket: ¿abre hoy una deuda un cobro que
quede 1 céntimo POR DEBAJO de lo aceptado?

A9: comprobación → `docs/master/evidencias/SCRUM-1451/sonda-1451-un-centimo-de-menos.mjs`

**Por qué se miró.** SCRUM-141 acepta que las facturas de un presupuesto por tramos sumen 1-2 céntimos
distinto de lo aceptado. Por ARRIBA, el panel ya calla: `cobradoDeMas` (`jobCobroHuecos.js:318-322`)
sólo avisa por encima de 0,02 €. Por ABAJO no había nada que lo dijera.

**① ¿Pasa? Sí, en uno de cada tres casos.** `sonda-1451-signo-del-reparto.cjs` usa la misma cadena y la
misma población que `evidencias/SCRUM-1439/sonda-factura-detalle.cjs`: funciones puras de `dist/`,
encadenadas como al aceptar, con 299.901 importes de 1 a 3.000 € al 21 %.

| plan | con diferencia | por ENCIMA | por DEBAJO | por céntimos |
|---|---|---|---|---|
| FIFTY_FIFTY | **3.808** (= lo que midió 1439: control) | 2.587 | **1.221** | −1: 1.221 · +1: 1.423 · +2: 1.164 |
| FULL_UPFRONT | 0 | 0 | 0 | — |

Ejemplo por debajo: presupuesto **8,23 €** → sus dos facturas suman **8,22 €**.

**② ¿Qué ve el profesional? Una deuda de un céntimo que no puede cerrar.**
`sonda-1451-un-centimo-de-menos.mjs` ejecuta el servidor (`estadoCobroFor` e `importeDeReferencia` de
`dist/.../job.service.js`) y pinta la lista y la ficha del Trabajo en el banco de vistas. El caso: un
presupuesto de 3,40 € con sus dos facturas de tramo emitidas y pagadas; sólo cambia lo cobrado.

| caso | servidor | lista de Trabajos | ficha (franja) | píldora |
|---|---|---|---|---|
| **un céntimo de MENOS (3,39)** | **Parcial** | **«0,01 € de 3,40 €»** | **«Te falta por cobrar · 0,01 €»** | **Parcial** |
| control · igual (3,40) | Pagado | «✓ Cobrado 3,40 €» | «Cobrado del todo · 3,40 €» | Pagado |
| control · deuda real (1,70) | Parcial | «1,70 € de 3,40 €» | «Te falta por cobrar · 1,70 €» | Parcial |

Salida 0 = reproducido. Y el Trabajo cuenta en «Terminados sin cobrar» (`terminadoSinCobrar.js`: «Parcial»
es estado con deuda). Todas las facturas están pagadas, así que no hay ningún cobro que registrar.

**Mutación con la forma del arreglo esperado** (la lección de SCRUM-1518: la prueba con la misma forma
que el arreglo, no una igualdad cualquiera). Un margen de 2 céntimos en las TRES piezas a la vez:
`estadoCobroFor` (`job.service.ts:424`, cambiado sólo en `dist/`), `faltaPorCobrarDe`
(`terminadoSinCobrar.js:71`) y `pendiente` (`jobDetailView.js:742`). Resultado: el céntimo de menos pasa
a «Pagado / ✓ Cobrado / Cobrado del todo», los dos controles siguen igual y la sonda sale con **1**.
Árbol restaurado con `git restore` y `dist/` recompilado.

**Lo que esto cambia del ticket:**
- **Es un DEFECTO, no un texto.** Las tres piezas (servidor S1; `terminadoSinCobrar.js` y
  `jobDetailView.js` de S2) miden contra lo aceptado sin el margen que SCRUM-141 aceptó y que
  `cobradoDeMas` ya aplica hacia arriba. Con el margen, el «✓ Cobrado» y el «Cobrado del todo» ya
  firmados dicen la verdad: no hace falta texto nuevo para esto.
- **Hoy no lo ve nadie:** en España no se emite ni se cobra por YaQu hasta SIF-1 (regla 24, leída en
  `CLAUDE.md`; el flag de producción no lo he medido) y no hay clientes reales. Lo verá el primer
  profesional que cobre por tramos con la facturación encendida, en un tercio de los casos con
  diferencia.
- **El aviso del ticket sigue haciendo falta**, ahora en los dos sentidos: «… suman 0,01 € menos …».

**Lo que no está medido:** la población es la de 1439 (cantidad 1, un tipo, 21 %, 2 decimales), no la
de presupuestos reales. Con tipos mezclados o planes personalizados, el reparto puede salir en otra
proporción.

## SCRUM-1451b · 23-oct-2026 · S4 · ¿se ve en producción? No: la cuenta QA no puede llegar al estado

**Medido contra:** `origin/main` = `6c8706daef7399513e69e6872068aa7bed25b760` · 2026-10-23T12:38:09Z ·
`yaqu.app/version` = el mismo SHA (cabecera `Date` 12:28:10Z).

A9: sin fallo que generalice — sólo medir, con GET de `scripts/qa/sesion-panel.mjs`; sin código ni sonda nueva

Encargo del orquestador: con producción viva, ¿se puede reproducir de punta a punta en la cuenta QA el
«Te falta por cobrar · 0,01 €»? **No, y es una respuesta con motivo, no un «no pude mirar»:**

| qué | ruta (cuenta `luisdragonball+qa@gmail.com`, merchant 46) | lo recibido |
|---|---|---|
| modo de emisión del merchant | `GET /admin/me` → 200 | `"modoEmision": "receipt"` → con `INVOICING_ES_ENABLED` en OFF para este merchant (`emission.service.ts:40`). Esto mide lo que ayer quedó «no medido»: el efecto del flag en la cuenta QA |
| facturas | `GET /admin/invoices` → 200 | `[]` |
| trabajos | `GET /admin/jobs` → 200, 3 filas | el #77 (presupuesto #206, `FULL_UPFRONT`, 1,21 €) da `"estadoCobro": "Pendiente"`, `totalCobrado` 0, `invoices: []` — **control positivo:** el semáforo se lee; lo que falta es el dinero |

**Por qué no se llega.** `totalCobrado` es la suma de las facturas `paid` de los presupuestos del Trabajo
(`job.service.ts:313-317`). Sin factura no hay cobro que sumar, y las dos vías de factura de un
presupuesto contestan `409 facturacion_no_disponible` en modo `receipt`
(`quotesAdmin.routes.ts:258` y `:582`, regla 24 / SCRUM-1027). **Leído en el código, no intentado, a
propósito:** intentarlo es pedir una factura, y R25 (condición 5) lo excluye siempre. Tampoco se crea
otro merchant (puerta de SCRUM-390, aviso del orquestador del 23-oct).

**Quién sí llega hoy (MI LECTURA del código, no visto):** un merchant de fuera de España (modo `fiscal`,
`emission.service.ts:38`) y el demo (modo `demo`, regla 8: no se toca). En España, nadie hasta que el
flag se encienda tras SIF-1. Sin clientes reales, hoy no hay a quién le pase.

Los tres sitios del arreglo siguen siendo de otros (servidor `job.service.ts:424` → S1; lista y ficha →
S2), y la pregunta de si un céntimo corto cuenta como «cobrado del todo» sigue en la lista del fundador.
No se ha tocado código.

## SCRUM-1451c · S2 · la ficha del presupuesto dice por qué bailan 1 o 2 céntimos

**Medido contra:** `origin/main` = `acbf2a46015f7a44bbe95d290a82937867ffc995` · 2026-12-24T05:52:22Z (hora de GitHub).

A9: sin fallo que generalice — la decisión es de SCRUM-141; faltaba contarla.

Mutaciones: catálogo → `tests/scrum1451c-nota-de-los-centimos.test.mjs`

**Skill UI:** cargada

**Qué cambia.** En `public/dashboard/js/quotesDetailView.js`, debajo de la lista de Facturas, sale una frase cuando el plan
tiene todas sus facturas hechas y juntas suman 1 o 2 céntimos más o menos que el presupuesto. Se compara lo que suman las
facturas, no lo previsto. Con 0, con 3 o más, con una factura anulada o con un importe que no se lee, no sale. No cambia
ningún cálculo ni ninguna factura. El estilo es una clase, `.detail-nota-redondeo`: escrito desde el JS subía el techo de
`tests/scrum713c-trinquete-de-estilos-en-js.test.mjs` y el CI lo paró.

**Texto** firmado por el orquestador por delegación (c.24773; sustituye al de c.24765, que decía «facturas» y movía el censo de
SCRUM-601, que queda en 172 sin tocarlo). **Sitio**, en c.24765. Ficha: `docs/microcopy/2026-12-24-SCRUM-1451-los-centimos-del-redondeo.md`.

| aceptación | dónde se ve |
|---|---|
| Sale con el plan completo y 1 o 2 céntimos | `tests/scrum1451c-nota-de-los-centimos.test.mjs`, primer caso |
| Con 0, o con 3 o más, no sale | la misma prueba, segundo caso |
| Con el plan a medias, no sale | la misma prueba, tercer caso |
| Visto a 390 y 1280 | fotos con el panel real y datos inventados, en local; sin desborde |
| Visto en yaqu.app | NO HECHO → S3, al servirse, con datos simulados |

## SCRUM-1451d · S2 · hasta 0,02 € por debajo de lo aceptado es cobrado del todo (pantalla)

**Medido contra:** `origin/main` = `6188c46754ad2059cd17badd708dd945c1ebab68` · 2026-12-24T06:39:27Z (hora de GitHub).

A9: sin fallo que generalice — es el defecto que dejó medido la S4 el 22-oct, en la sección de arriba de este registro.

Mutaciones: catálogo → `tests/scrum1451d-hasta-dos-centimos-es-cobrado.test.mjs`

**Skill UI:** cargada

**Qué pasaba.** Si las facturas de los tramos suman 1 o 2 céntimos menos que lo aceptado, el trabajo decía «Te falta por
cobrar 0,01 €» con todo pagado y sin cobro que registrar.

**Qué cambia.** Decidido por el orquestador por delegación (SCRUM-1451 c.24805). La resta vive en un solo sitio,
`quedaPorCobrar` (`public/dashboard/js/terminadoSinCobrar.js`), y la usan la lista (`faltaPorCobrarDe`) y la ficha
(`public/dashboard/js/jobDetailView.js`). En céntimos enteros: en coma flotante, 3,40 − 3,38 pasa de 0,02. Si no se ha cobrado
nada no hay margen. La barra llega al 100 % cuando ya no falta nada; con 3,38 de 3,40 se quedaba en el 99 %. Ni un texto nuevo.

**La sonda del 22-oct ya no sirve entera:** la ficha la mide, pero no encuentra el importe en la lista de hoy y sale «NO SUPE
MIRAR». No se ha tocado; el rojo es la prueba nueva, que pinta las dos.

**Lo que queda.** El chip «Parcial» y el filtro de cobro de la lista salen de `estadoCobroFor`, del servidor: es la mitad de la S1.
Hasta que esté, con 3,38 de 3,40 la ficha dice «Cobrado del todo» y el chip sigue en «Parcial».

| aceptación | dónde se ve |
|---|---|
| 3,39 y 3,38 de 3,40, cobrado; 3,37, falta 0,03 €; 1,70, falta 1,70 € | `tests/scrum1451d-hasta-dos-centimos-es-cobrado.test.mjs`, casos 1 y 3 |
| Sin nada cobrado, un trabajo de 0,02 € o menos sigue pendiente | la misma prueba, casos 2 y 3 |
| La lista y la ficha contestan lo mismo | la misma prueba, caso 3 |
| Y el servidor también | NO HECHO → S1 (SCRUM-1451 c.24805) |
| Visto en yaqu.app | NO HECHO → S3, al servirse |
## SCRUM-1451d · S1 · hasta 0,02 € de menos, el trabajo está cobrado (mitad de servidor)

**Medido contra:** `origin/main` = `6188c46754ad2059cd17badd708dd945c1ebab68` · 2026-12-24T06:44:35Z (hora de GitHub).

A9: sin fallo que generalice — la medida de la S4 (22-oct) ya lo dejó escrito; faltaba la decisión.

Mutaciones: catálogo → `tests/scrum1451d-dos-centimos-de-menos.test.mjs`

**Qué cambia.** `estadoCobroFor` (`src/modules/jobs/domain/job.service.ts`) da «Pagado» si falta como mucho 0,02 € y se ha
cobrado algo. Compara céntimos enteros. Decisión del orquestador por delegación: c.24805. No cambia ningún importe,
factura ni cálculo de SCRUM-141.

| aceptación (c.24805) | dónde se ve |
|---|---|
| 3,39 y 3,38 de 3,40 → cobrado | `tests/scrum1451d-dos-centimos-de-menos.test.mjs`, caso 1 (rojo antes) |
| 3,37 → falta 0,03 €; 1,70 → falta 1,70 € | la misma prueba, caso 2 (el estado; la cifra la pinta la S2) |
| Sin nada cobrado y total de 0,02 € o menos → pendiente | la misma prueba, caso 3 |
| La misma respuesta en la lista, la ficha y el servidor | servidor: hecho. NO HECHO → S2: `faltaPorCobrarDe` y `pendiente` |

**Quién más llama a `estadoCobroFor`:** la lista y la ficha de Trabajos (`jobs.routes.ts`), el CSV de trabajos
(`exportData.ts`) y las métricas por operario (`metrics.service.ts`).

**Quién resta por su cuenta, sin tocar:** el CSV («Pendiente», `exportData.ts`) puede decir 0,01 junto a «Pagado»;
«pendiente» por operario (`metrics.service.ts` y `teamOverview.service.ts`); y lo aceptado sin facturar del Inicio
(`aceptadoSinFacturar.ts`), que puede sumar ese céntimo. Leído en el código, no ejecutado.

## SCRUM-1451e — En el CSV de trabajos, «Pagado» lleva «Pendiente» 0,00

**Medido contra:** `origin/main` = `9f6fcdcb9f81f4ab6b3b194d7ed93dfd4b1c151e` · 2026-12-24T07:26:33Z (hora de GitHub).

A9: sin fallo que generalice — la columna restaba por su cuenta; ahora mira el estado que ya calcula `estadoCobroFor`.

Mutaciones: catálogo → `tests/scrum1451e-csv-pendiente-cero.test.mjs`

| aceptado | cobrado | antes | ahora |
|---|---|---|---|
| 3,40 € | 3,39 € | Pendiente 0,01 · Pagado | Pendiente 0,00 · Pagado |
| 3,40 € | 3,38 € | Pendiente 0,02 · Pagado | Pendiente 0,00 · Pagado |
| 3,40 € | 3,37 € | Pendiente 0,03 · Parcial | igual |
| 3,40 € | 4,00 € | Pendiente -0,60 · Pagado | igual |

No hay un segundo margen: el CSV mira el estado. «Total aceptado» y «Total cobrado» no cambian, ni los totales por
operario ni Inicio.

**No hecho:** no se ha visto en yaqu.app.
