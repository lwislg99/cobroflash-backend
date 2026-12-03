# SCRUM-1906 · La numeración de clientes era la del id GLOBAL de la tabla, no por empresa (S1)

**Medido contra:** `origin/main` = `d5ae6d6b7b41e2c1afd8021b406adc72c32d9fee` · 2026-12-02T17:31:04Z

Versión: Hotfix del piloto (SCRUM-1893)

**Skill UI:** cargada (tarde: después de escribir el cambio de `public/`, porque me lo paró `scrum811c` en `guards:entrada`; lo revisé después contra su lista). El cambio es el CONTENIDO de una celda que ya existe y de una opción del desplegable: no añade clases, tokens, estilos ni componentes. El «—» del número que falta tiene precedente en la casa (`albaranDetailView.js:575`, `alb.numero || '—'`). AB6 no medido: sin capturas antes/después ni la matriz de dispositivos; el texto de la celda pasa de «#812» a «#1», así que se acorta.

A9: comprobación → `tests/scrum811c-skill-ui-declarada.test.mjs`

Puesto S1, encargo del orquestador. Rama `scrum-1906-numeracion-por-merchant`. **El PR espera al ALTER** (A5: DDL y relleno pasados al orquestador y registrados en el ticket, c.23090; los aplican fundador/J).

## Qué pasaba (medido antes de tocar nada)

La lista de clientes pinta `"#" + c.id` (`public/dashboard/js/customersView.js:794`): el id GLOBAL de la tabla. También lo hace el desplegable de cliente del trabajo nuevo cuando el cliente no tiene nombre (`jobNuevoModal.js:127`). No había número de cliente por empresa. Es el mismo defecto que SCRUM-592 quitó a los presupuestos (el «#47»).

## Por qué columna y no numerar en la consulta

Los clientes se BORRAN de verdad (`desvincularYBorrar` → `deleteMany`, `customerAdmin.ts`). Un `ROW_NUMBER()` por merchant al leer correría los números de detrás de un borrado: el «cliente 12» apuntado en papel pasaría a ser otro. Con un contador, un número borrado no vuelve.

## Qué se hizo

- **Esquema (aditivo, A5):** `Customer.numero Int?` + `@@unique([merchantId, numero])` y `Merchant.nextCustomerNumber Int @default(1)`. El DDL sale de `node scripts/preview-migracion.mjs --desde <schema de main>`, con veredicto «aditiva». Relleno de datos idempotente, aparte: lo decide el fundador.
- **`src/modules/system/numeroDeCliente.ts`:** `reservarNumeroDeCliente(tx, merchantId)`, un `{ increment: 1 }` atómico. El contador solo sube (sin serie anual), así que no hace falta el cerrojo de `quoteNumber`; el bloqueo de fila serializa.
- **Los tres caminos de alta** reservan el número en la MISMA transacción que crean la fila: `createCustomer` (panel), `charges.routes.ts` (cobro) y el bot (`botFlow.service.ts`).
- `CUSTOMER_SELECT_NO_TOKEN` sirve `numero`. Las dos pantallas pintan `#numero`, o «—» si la fila aún no tiene número. El guion no es texto nuevo: es el del dato que falta, como en los presupuestos. El `id` no se toca: de él viven las FKs, la API y el `value` del desplegable.
- **Re-anclados, con su cita:** `scrum767` (la mutación ② apunta a la línea nueva del alta, con más sangría y `numero,`; la mutación es la misma) y `scrum579` (la regex exige `merchantId, numero, portalToken`, exacto). La propiedad que vigilan —el alta esparce lo validado y pone el token— sigue en pie.
- `scrum419`: el caso gateado se declara en el inventario (1).

## Medido

- **Banco desechable** (Postgres 16, 127.0.0.1): DDL + relleno sobre el esquema de MAIN, con dos merchants y un borrado de por medio → A 1,2 · B 1,2 · contadores 3. Repetido: sin cambios. Una fila nueva sin número → recibe el 3 y el contador pasa a 4.
- **Rojo** (código sin tocar, esquema nuevo): 0/3. A: la lista pinta `#812, #4377, #905`. B: 3 altas sin `numero`. C: `numero` es `undefined`.
- **Verde:** 3/3.
  - A: la lista pinta `#1, #2, —` y ningún id.
  - B: censo AST de los 3 `customer.create` de `src/`.
  - C: cada empresa empieza en 1, un borrado no devuelve su número, diez altas simultáneas dan 2…11 sin repetir, y la lista sirve `numero`.
- **Regresión dirigida:**
  - 224 ficheros que nombran clientes, cobros, el bot o las vistas: de 1.540 casos, 1.528 en verde, 5 saltados y 7 rojos. Cuatro rojos eran míos y están curados: `scrum419` (2), `579` y `767` (re-corridos: 29/29).
  - Los otros tres son del entorno y caen igual SIN este cambio: `scrum389` (la cifra del Libro frente a Informes; medido en un árbol de `main` con base limpia, mismas cifras) y `scrum728d` (el RTT de mi banco en Windows es de 15,5 ms, no de loopback).
  - Los 51 ficheros de las dos vistas: 532/532.
- `node_modules` PROPIO en este árbol (la rama añade columnas: §10 de `trampas-del-entorno.md`). El cliente compartido no se tocó: misma fecha antes y después.

**No medido:** yaqu.app (hasta el merge, tras el ALTER); el destino de staging del test. Los sembradores de `scripts/` que crean clientes con `prisma.customer.create` (4) dejan `numero` en NULL: en pantalla, «—». Son de staging y demo; el relleno los numera si se repite.

## Reparación del 3-dic (relevo S1)

- Main fusionado en la rama (merge, no rebase); conflicto en `docs/BUGS.md`: quedan las dos entradas (1892 de main y 1906).
- Procedencia del cliente de Prisma (rojo del build): orden canónico de Prisma, @@unique/@@index, SIN cambio de DDL. El `@@unique([merchantId, numero])` de Customer va delante del `@@index([merchantId, callbackOn])` que trajo SCRUM-1876b, que es como Prisma escribe su copia.
- `guard:lista-trabajos` (1 hallazgo): `PIEZAS_1906` declara la celda `#id` → `#numero`/«—» (customersView.js:796), una por fila, deshecha a neutro en los dos lados; GO orquestador, chat 3-dic. Control en rojo: con «N»/«-» en vez de «#»/«—» la pieza sale 0 de 2 y el guard cae; restaurado, verde.

