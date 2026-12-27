# SCRUM-1986 · Doble facturación parte ↔ albarán — CONFIRMADA en banco; el arreglo espera el GO
**Medido contra:** `origin/main` = `79763014a2ada641a28d85b23a4bf0df434e72ed` · 2026-12-08T17:25:36Z (cabecera `Date` del servidor; banco desechable propio, Postgres 16.4, loopback, `yaqu_libro_test`)

Versión: 1.10 (SCRUM-1973)

A9: sin fallo que generalice — el tropiezo de los node_modules ya va como cicatriz S1 en el PR de SCRUM-1978 (#3590), y el `git switch` lo paró `guard-dangerous`, que hizo su trabajo

Rama `scrum-1986-doble-factura-parte-albaran` (S1). Este PR solo LEE el camino de emisión (regla 38). Trae el test y los registros.

## La medida (las rutas reales, app compilada, banco desechable)

`tests/scrum1986-parte-y-albaran-no-facturan-dos-veces.test.mjs`: presupuesto aceptado, parte firmado, y el albarán dado de alta por `POST /admin/jobs/:id/albaranes`, que es la ruta que escribe `parteId`. El fixture solo enlaza su línea a la del presupuesto y lo firma, que en la pantalla hacen el profesional y el cliente.

| fila | camino | resultado medido |
|---|---|---|
| ① | `convertir-en-factura` del albarán → `POST /admin/partes/:id/facturar` | **201**, segunda factura (F260001 + F260002, 91,96 € las dos) |
| ② | albarán en una recapitulativa (`Albaran.invoiceId`) → facturar el parte | **201**, segunda factura |
| ③ | facturar el parte → `convertir-en-factura` de su albarán | **201**, segunda factura |
| control | facturar el parte con su albarán SIN facturar | 201, una factura (verde) |

La fila donde la causa NO está (el control) existe y sale verde. Las tres en rojo comparten la misma causa.

## La causa

- `facturarParteDeMerchant` (`src/modules/invoicing/domain/facturaDesdeParte.ts`) solo mira `ParteTrabajo.invoiceId`.
- `convertir-en-factura` (`src/modules/jobs/app/routes/albaranes.routes.ts`) solo mira el libro (`albaranLineaFacturada`) y `Albaran.invoiceId`. El fichero no nombra el parte ni una vez, así que **`facturar-parcial` y `consolidar` tendrían el mismo hueco**. Es MI LECTURA: no está medido.
- SCRUM-1914 lo cerró en la PRECARGA (`algunAlbaranDelParteFacturado`, `albaranDesdeParte.ts`), no en la emisión. Su propio comentario lo dice: «La factura sale del albarán y el parte no se entera».

## Por qué no va el arreglo en este PR

1. **Regla 40:** el arreglo MODIFICA el camino de emisión, y eso exige el GO del fundador. La delegación del orquestador no cubre STOPs.
2. **Carril:** `facturaDesdeParte.ts` es de J1 (`node scripts/carriles.mjs de …`). `albaranes.routes.ts` es de S1.

## Propuesta de arreglo (para el GO), sin texto nuevo

- **Parte:** en `facturarParteDeMerchant`, antes de emitir, `algunAlbaranDelParteFacturado(prisma, { merchantId, parteId })`. Si es verdad → 409 `parte_ya_facturado`, el código que ya existe. Lo hace J1.
- **Albarán:** en `convertir-en-factura` (y en `facturar-parcial` y `consolidar`), si `albaran.parteId` apunta a un parte con `invoiceId` → 409 `albaran_ya_facturado`, con su literal ya firmado («Este parte ya está facturado entero.», SCRUM-895). Lo hago yo.
- Límite conocido: como en 1914, solo se ve en los albaranes con `parteId`, que se escribe desde SCRUM-1914. Los anteriores no son detectables.
- El test de este PR es el rojo-primero: el PR del arreglo quita los tres `todo`.

## El arreglo, mitad S1 (rama `scrum-1986b-albaran-mira-su-parte`)

**GO:** SCRUM-1986 c.23258. El orquestador transcribe el literal del fundador, «GO arregladlo ya» (chat, ~18:55, respuesta a la tarjeta 🔴 de su página). El alcance es la propuesta de arriba: (b) arranca ya, y (a) va a J1 por SCRUM-1948.

Antes del arreglo medí también las dos vías que eran lectura: **④ `facturar-parcial` y ⑤ `consolidar` dan 201 y una segunda factura** con el parte ya facturado. Su control (el parte SIN facturar) sale verde.

| qué | dónde |
|---|---|
| `partesYaFacturados(cliente, { merchantId, parteIds })` → los ids de esos partes con `invoiceId`, por merchant | `src/modules/jobs/domain/albaranDesdeParte.ts` |
| `convertir-en-factura` y `facturar-parcial`: `invoiceId != null \|\| suParteFacturado` → el MISMO 409 `albaran_ya_facturado` con el MISMO literal que ya tenía cada una | `albaranes.routes.ts` |
| `consolidar` y `GET /consolidables`: el candidato lleva `parteFacturado` y cae en `ya_facturado`, motivo y mensaje que ya existían. La vista previa descarta lo mismo, para no ofrecer lo que luego da 409 | `albaranes.routes.ts`, `consolidacionCliente.service.ts` |

**Medido en banco:** ③ ④ ⑤ pasan de rojo (201) a verde (409 y una sola factura). Los dos controles siguen verdes, y ① ② siguen `todo` (mitad J1).

**Límites, dichos:** (1) solo protege los albaranes con `parteId`, como 1914. (2) No cierra la CARRERA de facturar el parte y su albarán en el mismo instante: la comprobación va antes de la transacción. Para eso haría falta un bloqueo común a las dos filas, que es otro diseño.

**Hallazgo que paso (no lo arreglo de paso):** `GET /consolidables` no rellena `facturadoParcial` y `consolidar` sí. La vista previa puede ofrecer un albarán a medias que luego da 409 `facturado_parcial`. Es anterior a este ticket y no está medido.

## Errores

- En SCRUM-1978, el mismo día, lancé los guards en un worktree recién creado, sin `node_modules`, y salieron 5 rojos falsos. La cicatriz va en aquel PR (#3590). Aquí instalé `node_modules` antes de medir.
- Para pasar a la rama nueva intenté `git switch -c`, y `guard-dangerous` lo paró: miró el checkout compartido, que es el directorio de arranque. No lo esquivé y abrí un worktree aparte (`C:/yaqu-wt/s1-8dic-1986`).

- CI de #3593 (run 48122228975) en rojo en el obligatorio: `scrum1520d-nada-calla-un-caido` cazó los dos `todo` de ① ②. Un `todo` que cae sale en verde, y eso es lo que prohíbe 1520d (censo por AST de toda la tanda). MI LECTURA de por qué no salió en local: 1520d no estaba entre lo que corrió el antecesor. Cura: ① ② pasan a `skip: (sin banco) || PENDIENTE`, con su motivo; SCRUM-419 sigue declarando 7. El guard no se tocó (regla 41).

## SCRUM-1986c · La mitad del PARTE (rama `scrum-1986c-el-parte-mira-su-albaran`)

**Medido contra:** `origin/main` = `bb779847e405be1501fd6c285f1ac205fa585082` · 2026-12-24T06:20:10Z
A9: sin fallo que generalice — la carrera que queda ya estaba declarada en la mitad S1; aquí solo se mide

**GO para tocar `facturaDesdeParte.ts` (regla 40):** el del fundador del 8-dic (c.23258), comprobado en la transcripción (17:39:06Z, origen humano). Lo hace S1 y no J1 por c.23337. La SUBIDA pide su propio sí: el permiso ampliado del 24-dic no cubre facturas.

**Qué cambia, solo en `facturarParteDeMerchant`:** si `algunAlbaranDelParteFacturado` (la función de SCRUM-1914, sin tocar) dice que sí, 409 `parte_ya_facturado`, el código que ya existía. Sin texto nuevo, sin exportar nada y sin cambiar firmas. Se mira dos veces:

1. Antes de emitir.
2. Dentro de la transacción, después de `emitInvoice`, que espera a la fila del contador del comercio. Si el albarán se facturaba a la vez y confirmó antes, aquí ya se ve, y la transacción deshace la factura y su número.

**Medido (Postgres desechable, 24-dic-2026):**

| qué | antes | después |
|---|---|---|
| ① factura del albarán y luego la del parte | 201, dos facturas | 409, una |
| ② igual, con el albarán en una recapitulativa | 201, dos facturas | 409, una |
| ③ ④ ⑤ y los dos controles | verdes | verdes |
| el albarán confirma mientras el parte espera al contador (retenido a mano) | no medido | 409, una |

① y ② dejan de saltarse. La mitad sin banco es `tests/scrum1986c-el-parte-mira-su-albaran.test.mjs`: 5 casos, 3 de ellos rojos antes del arreglo.
Mutaciones: catálogo → `tests/scrum1986c-el-parte-mira-su-albaran.test.mjs`

### Lo que quedaba abierto aquí

Faltaba la segunda comprobación del lado del albarán y una ruta sin la primera. Las dos se cierran en el tramo siguiente (SCRUM-1986d). Sigue el límite de siempre: solo se ven los albaranes con `parteId`, que se escribe desde SCRUM-1914.

## SCRUM-1986d · El albarán vuelve a mirar su parte dentro de la transacción (misma rama)

**Medido contra:** `origin/main` = `cc68165f61ba68917250ac70fe8cef958c54e304` · 2026-12-24T14:27:46Z
A9: sin fallo que generalice — el agujero estaba declarado en los tramos anteriores; el tropiezo de la medida va en «Errores»

**Permiso (regla 40):** Luis, fundador, escrito en la ventana del orquestador el 24-dic-2026, 12:34:11Z, uuid `e785dffa-3587-443e-91a6-da55a10f9bc1`: «sí, sube el arreglo de la doble factura y protege también las facturas que salen de albaranes». Alcance: la tarjeta `doble-factura-parte-24dic`. No cambia ninguna factura hecha, ni el sellado, ni la numeración, ni el PDF, ni el esquema.

| qué | dónde |
|---|---|
| `convertir-en-factura` y `facturar-parcial`: `partesYaFacturados(tx, …)` después de `emitInvoice` → 409 `albaran_ya_facturado`, con el mensaje que ya tenía cada una | `albaranes.routes.ts` |
| Las dos que consolidan: la misma comprobación, una sola vez, en `emitirRecapitulativas` → 409 `consolidacion_concurrente`, que las dos ya traducían | `recapitulativa.service.ts` |
| `POST /admin/jobs/:id/consolidar-albaranes`: además, la de antes de emitir → 409 `albaran_ya_facturado` | `jobs.routes.ts`, `validarConsolidacion` (`albaran.service.ts`) |

**El cerrojo es el que ya había:** el de la serie del comercio, que `emitInvoice` toma al pedir número y se suelta al confirmar. Todo el que factura pasa por él, así que quien llega segundo mira cuando el primero ya ha confirmado. Al lanzar, la transacción deshace la factura, su número y su apunte. Sin texto nuevo.

**Medido en Postgres desechable, por las rutas** (`docs/master/evidencias/SCRUM-1986/cruces.mjs`, 60 por casilla, 24-dic-2026):

| | cruces | una factura | dos |
|---|---|---|---|
| con el arreglo, forzando que llegue antes el parte (4 rutas) | 240 | 240 | 0 |
| con el arreglo, forzando que llegue antes el albarán | 240 | 240 | 0 |
| con el arreglo, lanzadas sin forzar el orden | 240 | 240 | 0 |
| CONTROL, sin la comprobación nueva del albarán, llega antes el parte | 240 | 0 | 240 |
| CONTROL, sin la del parte dentro de la transacción, llega antes el albarán | 240 | 0 | 240 |

En cada cruce se comprueba también: un 201 y un 409 con su código, una sola marca (parte o albarán), serie sin huecos, contador y registro de emisión +1. Lo legítimo sigue: la parcial varias veces, albaranes sin parte, partes sin albarán, trabajos sin nada facturado, la obra única como estaba, y dos obras distintas a la vez (240 de 240, salen las dos). Un lote de dos meses con un parte que se factura a la vez no deja ninguna factura del lote.

La mitad sin banco es `tests/scrum1986d-el-albaran-mira-su-parte-en-la-tx.test.mjs` (17 casos).
Mutaciones: catálogo → `tests/scrum1986d-el-albaran-mira-su-parte-en-la-tx.test.mjs`

**Límite de siempre:** solo se ven los albaranes con `parteId` (desde SCRUM-1914).

### Errores de este tramo

- La primera tanda de cruces se tiró entera: otro proceso escribió en la misma base, y además la sonda contaba cualquier cerrojo en espera y no solo el de la serie de ese comercio. Se repitió en bases nuevas con la sonda corregida.

## SCRUM-1986f · Un mismo albarán, una sola factura por cada cosa servida (rama `scrum-1986f-el-albaran-una-sola-vez`)

**Medido contra:** `origin/main` = `a53ee69ce7912ca0e6b01d53a3b4bb472e81bfb5` · 2026-12-26T22:07:55Z
A9: sin fallo que generalice — es la misma comprobación del tramo anterior, aplicada al propio albarán

**Permiso (regla 40):** Luis, fundador, escrito en la ventana del orquestador el 26-dic-2026, 17:58:38Z, uuid `8d1ae0d9-8104-437c-b3db-8de47f9edd32`: «sí, arregla que un mismo albarán no se pueda facturar dos veces a la vez, y súbelo con sus pruebas». Alcance: solo eso. No cambia el esquema, ni facturas ya emitidas, ni su numeración, ni el sellado.

**Qué cambia:** cada ruta que factura albaranes repite dentro de su transacción, ya con el cerrojo de serie, la misma cuenta que hizo antes de emitir. Si ya no sale, 409 y se deshacen la factura, su número y su apunte.

| ruta | qué vuelve a mirar | qué contesta |
|---|---|---|
| `facturar-parcial` | `Albaran.invoiceId` y su libro, con `validarPeticionParcial` | `albaran_ya_facturado`, o el código y el mensaje que ya daba esa validación |
| `convertir-en-factura` | `Albaran.invoiceId`, sus apuntes y el reparto entero del trabajo (la misma función, llamada dos veces) | `albaran_ya_facturado`; si aún queda algo por facturar, `consolidacion_concurrente` con su texto de siempre |
| las dos que consolidan (`emitirRecapitulativas`) | que ningún albarán del grupo tenga apuntes en el libro | `consolidacion_concurrente` |

Y si la espera del número no cabe en el tiempo de la transacción, las cuatro contestan el 503 `serie_ocupada` de SCRUM-728, con su texto firmado, en vez de `500 internal_error`. No se emite nada. No se toca el tiempo máximo.

Sin texto nuevo.

**Medido en Postgres desechable, por las rutas** (`docs/master/evidencias/SCRUM-1986/cruces.mjs --mismo`, 26-dic-2026), con todas las combinaciones de las cuatro rutas, en los dos órdenes y sin forzarlo:

| | cruces | una factura | dos |
|---|---|---|---|
| con el arreglo, 26 casillas de 20 | 520 | 520 | 0 |
| CONTROL, la compilación de `main` de antes, 19 casillas de 10 en las que participa una ruta que no consolida | 190 | 0 | 190 |
| CONTROL, las 7 casillas entre rutas que consolidan (ya protegidas) | 70 | 70 | 0 |

En cada cruce se comprueba también: un 409 con código conocido, serie sin huecos, contador y registro +1, y que lo facturado es justo lo servido. Lo legítimo sigue, a la vez: dos parciales que caben (20 de 20) y dos albaranes de obras distintas (80 de 80).

Con el código que se entrega, repetido el 26-dic-2026 sobre el `main` del ancla: 26 casillas de 3, 78 de 78 con una factura y ninguna con dos.

Antes de eso, después de la medida grande, se cambió el orden de dos comprobaciones y se trajo `main`. Repetido, más corto: 26 casillas de 3, 78 de 78 con una factura; y el recorrido del tramo anterior (parte y albarán), 36 de 36, con lo legítimo saliendo.

La mitad sin banco son los 14 casos «SCRUM-1986f» de `tests/scrum1986d-el-albaran-mira-su-parte-en-la-tx.test.mjs`; los 17 anteriores no se tocan.
Mutaciones: catálogo → `tests/scrum1986d-el-albaran-mira-su-parte-en-la-tx.test.mjs`

**Límite:** dos parciales idénticas que caben las dos en lo pendiente son dos facturas válidas: el servidor no distingue si fue un envío repetido.

## SCRUM-1535b · El parte facturado no se edita, tampoco si se factura mientras se guarda (rama `scrum-1535b-editar-parte-facturado`)

**Medido contra:** `origin/main` = `6d091ce5d5f0eff1a56361943dba646424aa2a9f` · 2026-12-26T22:39:02Z
A9: sin fallo que generalice — es el hueco que dejó apuntado `docs/master/SCRUM-1535.md`, apartado 1535b

**Qué cambia:** el `PATCH /admin/partes/:id` escribe solo si el parte sigue con el `invoiceId` que leyó, además del estado. Si no casa, vuelve a leer (el reintento que ya había) y contesta el 409 `parte_locked` de siempre, con su texto. No toca la emisión, el esquema ni ningún texto.

**Medido en Postgres desechable, por la ruta** (26-dic-2026): el parte se factura antes de que entre el guardado, 20 de 20 contestan 409 y el precio no cambia. CONTROL, la misma compilación sin la condición: 20 de 20 contestan 200 y el precio cambia. Dos guardados a la vez sin factura: 20 de 20, los dos 200.

**Los demás sitios que escriben en el parte** (leídos, no ejecutados):

| sitio | ¿mismo hueco? |
|---|---|
| las dos firmas | no: escriben solo si su hueco de firma sigue vacío, y firmar un parte ya facturado está permitido |
| líneas, materiales y el resto del contenido | no: van por este mismo `PATCH`, que solo los admite en borrador, y un borrador no se factura |
| fotos y tramos de tiempo | otro parecido: comprueban «borrador» antes de escribir en su tabla, así que uno puede entrar justo cuando se firma. No tocan importes. Su remedio no es una condición más: la tabla que escriben no conoce el estado del parte |
| hacer un albarán con el parte | otro parecido: un cambio de precio a la vez puede dejar distintos el parte y su albarán. Pide un código de respuesta propio |
| quitar un equipo y fusionar clientes | no editan el contenido del parte (carril J2) |

**Lo que sigue abierto, y es de la emisión:** si el precio se guarda mientras la factura se está haciendo, antes de que el parte quede enlazado, el guardado es legítimo y entra, pero la factura sale con el precio que ya había leído. El parte y la factura no cuadran. Se arregla en `facturaDesdeParte.ts`, no aquí.

La mitad sin banco es `tests/scrum1535b-el-parte-facturado-no-se-edita.test.mjs` (4 casos).
Mutaciones: catálogo → `tests/scrum1535b-el-parte-facturado-no-se-edita.test.mjs`

## SCRUM-1986g · La factura de un parte sale con lo que el parte dice ahora, o no sale (rama `scrum-1986g-la-factura-relee-el-parte`)

**Medido contra:** `origin/main` = `009038e9ce9ff2b37a1a7e8c2736cdc355f1e9a8` · 2026-12-26T23:39:15Z
A9: sin fallo que generalice — es lo que dejó abierto el tramo 1535b

**Permiso (regla 40):** Luis, fundador, escrito en la ventana del orquestador el 27-dic-2026 (hora de Madrid; uuid c27b0e30-dcbc-4843-9410-cefa7fb4f724): «sí, sube la lista «Sin facturar» y la hoja del logo y cambia ese número de la prueba, y arregla que la factura de un parte no salga con un precio viejo, y súbelo con sus pruebas». La frase llega por el encargo. Aquí cubre solo la factura del parte: no cambia la numeración, el sellado, la huella, los registros ni ninguna factura ya emitida. El fichero es del carril J1; lo avisa el orquestador.

**Qué cambia** en `POST /admin/partes/:id/facturar` (`facturaDesdeParte.ts`):

- Dentro de la transacción se vuelve a mirar el parte. Si cambió algo de lo que va en la factura (cliente, conceptos, cantidades, precios o IVA), 409 `parte_cambiado` y se deshacen la factura y su número. Lo que no va en la factura, como las notas, no la frena.
- Se mira detrás del enlace del parte con su factura, no antes de pedir número: es el punto desde el que nadie más puede cambiar el parte.
- Si la espera del número no cabe en el tiempo de la transacción, el 503 `serie_ocupada` de SCRUM-728, con su texto firmado, en vez de `500 internal_error`.

Sin texto nuevo: la pantalla del parte dice ante cualquier rechazo «No hemos podido emitir la factura. Inténtalo otra vez.», que ya estaba firmado.

**Medido en Postgres desechable, por las rutas** (27-dic-2026):

| | con el cambio | CONTROL, sin él |
|---|---|---|
| el precio cambia mientras se factura | 20 de 20: 409, ninguna factura; el siguiente intento sale con el precio nuevo | 20 de 20: factura con el precio viejo |
| guardar y facturar a la vez, sin forzar el orden | 40 de 40 cuadran, o no hay factura | 10 de 40 no cuadran |
| vence la espera | 3 de 3: 503, ninguna factura; el siguiente intento sale | 3 de 3: 500 |
| dos partes distintos a la vez | 20 de 20, salen las dos | igual |

La serie queda sin huecos en los dos casos.

**Límite:** `POST /admin/jobs/:id/facturar` (la factura de un trabajo) también lee los partes antes de su transacción y los enlaza sin volver a mirar sus precios. Leído, no ejecutado, y fuera de este permiso.

La mitad sin banco es `tests/scrum1986g-la-factura-relee-el-parte.test.mjs` (13 casos).
Mutaciones: catálogo → `tests/scrum1986g-la-factura-relee-el-parte.test.mjs`

## SCRUM-1986i · La factura de un trabajo sale con lo que sus partes dicen ahora, o no sale (rama `scrum-1986i-la-factura-del-trabajo-relee`)

**Medido contra:** `origin/main` = `3f3257828d04fd3dc306e750835bd528caa0a748` · 2026-12-27T00:32:01Z
A9: sin fallo que generalice — es el límite que dejó apuntado el tramo 1986g
**Skill UI:** cargada (`yaqu-premium-ui`). Ni marcado ni estilos nuevos: el aviso es el de la tira que ya existía. También `verifactu` y `yaqu-verifactu-sif`.

**Permiso (regla 40):** Luis, fundador, tecleado en la ventana del orquestador el 27-dic-2026 a las 00:12:04.200 UTC (uuid 3ea03526-6976-4af9-a75a-ff8872c6ef69): «sí, apunta la referencia de la instalación en la prueba que falta, y arregla que la factura de un trabajo no salga con un precio viejo, y súbelo todo con sus pruebas». La frase llega por el encargo. Aquí cubre la emisión de la factura de un trabajo y sus pruebas nuevas; la primera mitad es de SCRUM-2198. No cubre cambiar lo que exige una prueba ni subir topes, y no se ha hecho. No cambian la numeración, el sellado, la huella, los registros ni ninguna factura ya emitida. El fichero es del carril J1; lo avisa el orquestador.

**Qué cambia** en `POST /admin/jobs/:id/facturar` (`facturaDelTrabajo.ts`). Los partes se miran en dos momentos, y los dos contestan 409 `trabajo_cambiado`:

- **Mientras se emite.** Detrás del enlace de los partes con la factura se vuelven a leer, como en 1986g. Si cambió algo de lo que va en la factura, se deshacen la factura y su número. Del gasto se mira el concepto, que es lo único suyo que pone el servidor.
- **Con el editor abierto.** Desde SCRUM-2014 las líneas las trae el editor, hechas con una lectura que puede ser de hace rato, así que mirar solo la transacción no bastaba. El editor manda también `partesVistos`, los partes tal como se los dio `GET …/facturable`. Si ya no son ésos, no se empieza. Las líneas de la factura no se comparan: se siguen cambiando a mano (D1-A). Una pestaña vieja, sin ese campo, emite como hasta ahora.

Si la espera del número no cabe, el 503 `serie_ocupada` de SCRUM-728 en vez de `500 internal_error`.

**La pantalla** decía «No hemos podido emitir la factura. Inténtalo otra vez.» y dejaba reintentar. Ahora la tira dice «El trabajo acaba de cambiar. Míralo de nuevo antes de continuar.» (`docs/microcopy/2026-12-27-SCRUM-1986-trabajo-cambiado.md`), con el foco puesto y «Emitir factura» apagado. «Cambiar lo elegido» vuelve a la lista cargada de nuevo; lo que se hubiera escrito en el editor se pierde, como en el aviso R21. Fotos con respuestas simuladas: `evidencias/SCRUM-1986/1986i-antes-despues-390.png` y `…-1280.png`.

**Medido en Postgres desechable, por las rutas** (27-dic-2026):

| | con el cambio | CONTROL, sin él |
|---|---|---|
| un precio cambia mientras se emite, por los dos modos | 40 de 40: 409, ninguna factura; el siguiente intento sale con el precio nuevo | 40 de 40: factura con el precio viejo |
| un precio cambia con el editor abierto | 20 de 20: 409; el siguiente intento sale con el nuevo | 20 de 20: factura con el precio viejo |
| guardar y facturar a la vez, sin forzar el orden | 40 de 40 cuadran, o no hay factura | 29 de 40 no cuadran |
| vence la espera | 3 de 3: 503, ninguna factura | 3 de 3: 500 |
| dos trabajos a la vez · un trabajo y uno de sus partes | 20 de 20, salen las dos · 20 de 20, sale una | igual |

La serie queda sin huecos en los dos casos. **Cuando nada cambia, la factura es la misma:** una por cada modo, con el IVA mezclado y un precio de tres decimales, y con el sellado encendido y apagado; las filas enteras coinciden con las del control salvo lo que depende del momento (identificadores, fechas, huella y PDF).

**Lo demás que entra en esa factura:**

| | ¿mismo hueco? |
|---|---|
| presupuesto aceptado | no: sus líneas no se editan una vez aceptado, y dentro de la transacción ya se mira que siga aceptado y sin facturas |
| albaranes | no ponen líneas; un parte con albarán no se factura por aquí, y ya se mira dentro (SCRUM-1986) |
| señales y cobros | no restan ni ponen líneas; un presupuesto con señal va por tramos o ya está facturado, y no se ofrece |
| gastos | el precio y el IVA los pone el profesional; el concepto, arriba |

**Límite:** el plan de cobro de un presupuesto aceptado sí se puede cambiar, y no se vuelve a mirar dentro de la transacción. No es un precio viejo sino otro cruce, leído y no ejecutado; se cuenta aparte al orquestador.

Pruebas: `tests/scrum1986i-la-factura-del-trabajo-relee.test.mjs` (15 casos) y `tests/scrum1986i-aviso-trabajo-cambiado.test.mjs` (3).
Mutaciones: catálogo → `tests/scrum1986i-la-factura-del-trabajo-relee.test.mjs` y `tests/scrum1986i-aviso-trabajo-cambiado.test.mjs`

## SCRUM-1986h · Si el parte cambia mientras se emite, la pantalla lo dice y lo enseña (rama `scrum-1986h-aviso-parte-cambiado`)

**Medido contra:** `origin/main` = `c432085c7c09424183f02ceb8a2082f162af1a3c` · 2026-12-26T23:59:49Z
A9: sin fallo que generalice — es la mitad de pantalla del tramo 1986g
**Skill UI:** cargada (`yaqu-premium-ui`). El aviso es la caja `.alert.warning` de siempre; en la hoja, solo su separación y que parta renglón dentro de la tabla.

**Qué cambia:** con el 409 `parte_cambiado` se cierra la confirmación, se vuelve a leer el parte, se repinta y sale «El parte acaba de cambiar. Míralo de nuevo antes de continuar.» (`docs/microcopy/2026-12-27-SCRUM-1986-parte-cambiado-al-emitir.md`), con el foco puesto. Cualquier otro rechazo sigue igual. No se toca el servidor ni la llamada a `/facturar`.

La pieza es una, `salidaFacturaDelParte`, y vive en tres pantallas. Cada una dice cómo se relee y dónde va el aviso:

| pantalla | el aviso | si no se puede releer |
|---|---|---|
| ficha del parte | encima de «+ Nueva factura» | la ficha se queda, con el aviso y sin el botón |
| fila en la ficha del trabajo | en la fila de ese parte | el «No pudimos cargar el trabajo» de siempre, con el aviso arriba |
| «Partes por valorar» | encima del parte, con los precios nuevos | el «No se ha podido abrir el parte» de siempre, con su «Reintentar» y el aviso arriba |

El aviso de la firma (`avisarDeLoQueCambio`) no se reutiliza: vive dentro de la ficha y busca qué bloque cambió sin mirar los precios, así que aquí señalaría «Datos del parte». Se conserva su forma: `.alert warning`, `role="alert"` y a la vista, aquí sin animación porque la pantalla acaba de repintarse.

**Límite:** la ficha del parte y la fila no enseñan precios. Si lo que cambió es un precio, donde se ve es en «Partes por valorar».

**Fotos** (banco local, respuestas simuladas, antes y después): `evidencias/SCRUM-1986/1986h-antes-despues-390.png` y `…-1280.png`. En los doce casos el aviso está en pantalla, tiene el foco y no hay desborde.

Pruebas: `tests/scrum1986h-aviso-parte-cambiado.test.mjs` (10 casos).
Mutaciones: catálogo → `tests/scrum1986h-aviso-parte-cambiado.test.mjs`

## SCRUM-1986j · Un plan de cobro se guarda si sus tramos suman 100, tal como se escribieron (rama `scrum-1986j-plan-que-suma-cien`)

**Medido contra:** `origin/main` = `bdc6d68d08b05e9188a266cbe85b579578e7403f` · 2026-12-27T08:02:07Z
A9: sin fallo que generalice — es un redondeo puesto antes de sumar, y vivía en una regla con dos copias ya atadas entre sí
**Skill UI:** cargada (`yaqu-premium-ui`). Ni marcado, ni estilos, ni textos nuevos: cambia cuándo sale cada rótulo que ya había y cómo se escribe su número.
**Permiso:** el ampliado de Luis (24-dic 00:47:20Z, uuid 202e5a87-264d-48ec-8226-1a091c8b3010, cobros incluidos), citado por el coordinador. No toca emisión.

**Qué fallaba:** `validateCustomBillingPlan` y su gemela de pantalla, `planTramosEstado`, redondeaban cada tramo al entero antes de sumar. Fallaba en los dos sentidos:

| tramos | suman | antes | ahora |
|---|---|---|---|
| 50,4 + 50,4 + 0,4 | 101,2 | se guardaba, con el último tramo en negativo | 400, «Los tramos deben sumar exactamente el 100 %.» |
| 49,5 + 49,5 | 99 | se guardaba | 400 |
| diez de 9,5 | 95 | se guardaba | 400 |
| 33,33 + 33,33 + 33,34 | 100 | 🔴 400: no se podía guardar | se guarda |
| ocho de 12,5 | 100 | 🔴 400: no se podía guardar | se guarda |
| un tramo a 0 o negativo | — | 400 | 400, igual |

Medido por `POST /quote/create` y `PATCH /admin/quotes/:id/billing-plan`, en Postgres desechable, y en un navegador sobre «Plan de cobro» de la ficha.

**Por qué se redondeaba:** nació con SCRUM-27 (`48570d8e2`) para comparar en enteros y no tropezar con la coma flotante, y SCRUM-37 lo copió en la pantalla. Lo que pide el máster (SCRUM-27) es que sumen 100 % exacto. Ninguna prueba exige el redondeo.

**Qué cambia:** se suma lo que se escribió y se compara con 100, con un margen que solo cubre el ruido de la coma flotante. El mismo en el servidor (`billingPlan.ts`), en la ficha (`api.js`) y en el rótulo del editor (`quotesView.js`), que llevaba su propia cuenta y podía decir lo contrario que «Generar».

**Los números, en español:** «Suman 101,2 %» en la ficha y en el editor (antes, con punto), y la vista previa del editor igual. «Condiciones de pago» de la ficha deja de redondear al entero: 33,33 se lee «33,33%», y 50 sigue siendo «50%». La suma no se corta a dos decimales: 100,004 se leería «100» al lado de «deben sumar 100».

**Lo ya guardado no se toca:** la regla solo se mira al crear y al cambiar un plan. Leer, repartir y facturar no pasan por ella: un plan viejo de 50,4 + 49,5 da los mismos dos importes que antes. No se modifica `src/lib/invoicing.ts`, `facturaDelTrabajo.ts` ni ninguna ruta.

**Límites:**

- Un plan viejo que no suma 100 se factura como hasta ahora, pero para cambiarlo o para generar una copia hay que cuadrarlo. Si lo que descuadra son tramos ya facturados, puede no haber forma de cuadrarlo.
- La página del cliente, cuando hay opciones, sigue redondeando al entero: 33,33 se lee «33%». Es superficie pública y va aparte (1986k).
- Con un total de muy pocos céntimos y muchos tramos, el redondeo al céntimo puede dejar el último tramo a cero. Es del reparto (SCRUM-32), no de esta regla.

**Fotos** (ficha real, base desechable; antes y después, 101,2 y 100 en tercios; la última, «Condiciones de pago» ya con decimales): `docs/master/evidencias/SCRUM-1986/1986j-antes-despues-390.png`.

Pruebas: `tests/scrum1986j-el-plan-suma-cien.test.mjs` (9 casos).
Mutaciones: catálogo → `tests/scrum1986j-el-plan-suma-cien.test.mjs`

## SCRUM-1986k · La página del cliente dice el porcentaje de cada tramo con sus decimales (rama `scrum-1986k-porcentaje-en-la-pagina-del-cliente`)

**Medido contra:** `origin/main` = `bdc6d68d08b05e9188a266cbe85b579578e7403f` · 2026-12-27T08:23:26Z
A9: sin fallo que generalice — el mismo redondeo al entero que 1986j quitó de la ficha, en su último sitio
**Skill UI:** cargada (`yaqu-premium-ui`). Ni marcado, ni estilos, ni palabras nuevas: solo el número.
**Permiso:** escrito por Luis en la ventana del orquestador (2026-12-27T15:04:41Z, uuid 12d5c0fd-079e-422f-898c-93d5bdc7e24f, SCRUM-1656) y transmitido por el orquestador: «sí, sube el arreglo de la firma al girar el móvil en presupuestos y albaranes, y los porcentajes con decimales en la página del cliente».

**Qué fallaba:** en un presupuesto con opciones a elegir, la página que firma el cliente enseña el porcentaje de cada tramo en vez del importe, y lo redondeaba al entero: 33,33 + 33,33 + 33,34 se leía «33% · 33% · 33%», que suma 99.

**Qué cambia:** se lee «33,33% · 33,33% · 33,34%»; 50 sigue siendo «50%». Usa el formato que la misma página ya usa para el tipo de IVA. Sin opciones se sigue enseñando el importe, igual que antes. No cambia ningún importe ni se toca la emisión.

**Dónde más se miró:** el PDF y los avisos llevan solo el nombre del tramo, sin porcentaje. No queda otro porcentaje de tramo redondeado al entero.

**Foto** (página real a 390 px, base desechable; antes y después): `docs/master/evidencias/SCRUM-1986/1986k-pagina-del-cliente-390.png`.

Pruebas: `tests/scrum1986k-porcentaje-en-la-pagina-del-cliente.test.mjs` (3 casos).
Mutaciones: catálogo → `tests/scrum1986k-porcentaje-en-la-pagina-del-cliente.test.mjs`

## SCRUM-1986m · La factura y los plazos de cobro de un presupuesto siempre cuadran (rama `scrum-1986m-factura-y-plazos-siempre-cuadran`)

**Medido contra:** `origin/main` = `a86fe1b20a41c92a700facfdd3ff2a7d789ea5bb` · 2026-12-27T19:26:52Z
A9: sin fallo que generalice — es el límite que dejó apuntado el tramo 1986i
**Skills:** `verifactu` y `yaqu-verifactu-sif`.

**Permiso (regla 40):** Luis, fundador, en la ventana del orquestador el 27-dic-2026 a las 15:04:50 UTC (uuid f8425848-ea3d-4b6d-a66e-668294c9ef63): «sí, arregla el cruce entre emitir la factura y cambiar los plazos de cobro, y súbelo con sus pruebas nuevas». La frase llega por el encargo y contesta a la tarjeta `plan-cobro-cruce-27dic`, que dice «una emitiendo la factura y otra cambiando los plazos» y «Qué autorizas: tocar cómo se comprueba el presupuesto justo antes de emitir. No cambian importes, números ni nada de Hacienda». Por eso entran las cuatro rutas de la tabla. No cubre cambiar lo que exige una prueba, y no se ha hecho. No cambian la numeración, el sellado, la huella, los registros ni ninguna factura ya emitida, ni se toca `src/lib/invoicing.ts`. `facturaDelTrabajo.ts` es del carril J1; lo avisa el orquestador.

**Qué cambia.** Emitir y cambiar los plazos se deciden ahora bajo el mismo cerrojo, el de serie que ya tomaba quien emite:

| pieza | qué hace |
|---|---|
| `POST /admin/jobs/:id/facturar` (`facturaDelTrabajo.ts`) | con el cerrojo tomado y antes de pedir número, relee los plazos. Si el presupuesto ya no se cobra de una vez, 409 `trabajo_cambiado` |
| `POST /admin/quotes/:id/invoice` (`quotesAdmin.routes.ts`) | lo mismo: si los plazos ya no son los que se leyeron, 409 `version_superada` |
| `POST /admin/jobs/:id/collect-rest` (`jobs.routes.ts`) | lo mismo, 409 `trabajo_cambiado` |
| `POST /admin/quotes/:id/invoice-manual` (`quotesAdmin.routes.ts`) | lo mismo: si ahora tiene plazos, el 409 `has_billing_plan` que ya daba |
| `PATCH /admin/quotes/:id/billing-plan` (`quotesAdmin.routes.ts`) | bloquea la fila del presupuesto, toma el cerrojo, relee las facturas y guarda, todo en la misma transacción y en ese orden: mientras espera a su presupuesto no frena las demás facturas del negocio. Un tramo ya facturado sigue dando 409 `tramo_emitido_intocable`. Si el presupuesto no tiene plazos propios y ya hay una factura que vale, da ese mismo 409 con su misma frase; las anuladas y las rectificadas enteras no cuentan |

La relectura de las tres últimas de emitir está en `plazosVigentes.repo.ts`, que solo lee. Todos los códigos y frases existían ya. En `invoice` y `collect-rest` el 409 va sin `message`, y la pantalla pone la frase que ya tenía para cuando no sale: «No se ha podido generar la factura. Antes de repetir, mira en Facturas si ha salido.» en el presupuesto, «No se pudo generar el cobro» en la lista de trabajos y «No se pudo completar la acción» en su ficha.

**Medido por las rutas, en Postgres desechable:** con la factura del trabajo, sale siempre una sola de las dos cosas, en 20 de 20 por cada orden y en 300 de 300 sin fijarlo. Con las otras tres, 10 de 10. La que no sale no deja nada escrito ni gasta número.

**Una factura normal es la misma.** La app de `main` y la de esta rama, con el sellado apagado y encendido. Factura del trabajo: con un plazo propio, sin condiciones guardadas, al aceptar, manual, con un parte, solo con partes por los dos modos, y el rechazo por tramos. Siguiente tramo y cobrar el resto: un pago, 50/50 y a medida, todos los tramos seguidos y uno de más. Factura entera a mano: la primera, la segunda y el rechazo con plazos. Coinciden la respuesta y los 59 campos de la factura, salvo lo que depende del momento (identificadores, fecha de creación, huella y PDF). Guardar los plazos contesta también lo mismo, menos en el caso sin plazos propios que dice la tabla.

**La pantalla.** Cuando la factura no sale porque los plazos ya son otros, la ficha del presupuesto, la del trabajo y la lista de trabajos se recargan, para que el botón y la pregunta enseñen el importe de ahora. El aviso es el de siempre y se queda a la vista. Con cualquier otra respuesta no cambia nada, y no hay textos nuevos.

**Límites:**

- Guardar los plazos espera ahora su turno si ese negocio está emitiendo. Si la espera pasa de 5 segundos, no se guarda nada: 503 `serie_ocupada`, y la pantalla dice el «No se pudo guardar el plan» de siempre. La factura entera a mano da en ese caso el mismo 503 que las demás rutas que emiten.
- La aceptación del cliente en su página no se modifica aquí.

Pruebas: `tests/scrum1986m-factura-y-plazos.test.mjs` (18 casos), `tests/scrum1986m-la-pantalla-se-recarga.test.mjs` (5) y `tests/scrum1986m-factura-y-plazos-postgres.test.mjs` (10, con banco desechable; declarados en `scrum419`).
Mutaciones: catálogo → `tests/scrum1986m-factura-y-plazos.test.mjs` y `tests/scrum1986m-la-pantalla-se-recarga.test.mjs`

## SCRUM-1986n · Al aceptar el cliente, la factura sale con los plazos de ese momento (rama `scrum-1986n-plazos-al-aceptar`)

**Medido contra:** `origin/main` = `f7b4ede15964701fad2d5f61ee5ae775b054aeaf` · 2026-12-27T21:24:24Z
A9: sin fallo que generalice — es el límite que dejó apuntado el tramo 1986m
**Skills:** `verifactu` y `yaqu-verifactu-sif`.

**Permiso (regla 40):** Luis, fundador, en la ventana del orquestador el 27-dic-2026 a las 20:50:43 UTC (uuid 941d5f8c-7c2f-48cc-914c-255798879948): «sí, arregla también el cruce de los plazos cuando el cliente acepta el presupuesto, y súbelo con sus pruebas nuevas». La frase llega por el encargo y contesta a la tarjeta `plazos-al-aceptar-27dic`: al aceptar, YaQu vuelve a mirar los plazos y usa los que valen en ese momento, el cliente no ve ningún error ni texto nuevo, y en una aceptación normal no cambia nada. No cambian la numeración, el sellado, la huella, los registros ni ninguna factura ya emitida, ni se toca `src/lib/invoicing.ts`.

**Qué cambia, solo en `POST /quote/:token/decision` (`quotes.routes.ts`):** con el cerrojo de serie tomado y antes de pedir número, relee los plazos y con ellos calcula otra vez el tramo, las líneas, el importe, el nombre del tramo y las formas de pago. De esa factura salen el cobro, el texto del WhatsApp y la respuesta, y las condiciones de pago que deciden si se manda el cobro son también las de ese momento. Con la opción elegida por el cliente, los plazos se aplican a su importe.

- Si el presupuesto ya no tiene plazos que facturar al aceptar, queda aceptado sin factura, igual que uno que nunca los tuvo: no gasta número ni sale el aviso de «tu factura está en proceso».
- Si no los tenía al abrir el enlace y los tiene al aceptar, sale su primer tramo. Si se ponen después de aceptar, no sale nada solo: se factura desde el panel, como hasta ahora.
- La fila del presupuesto se lee y no se bloquea, así que no aparece un orden de espera nuevo frente a guardar los plazos.

**Medido por las rutas, en Postgres desechable:** la factura es siempre la del plan que queda guardado, en 10 de 10 por cada orden y en 120 de 120 sin fijarlo. A la vez que guardar los plazos, facturar, cobrar el resto, aceptar otra vez, fusionar clientes o borrar el presupuesto (18 combinaciones, 99 veces cada una): ningún importe que no cuadre, ningún hueco en la serie y ningún interbloqueo.

**Una aceptación normal es la misma.** Este código y el de `main`, con 20 presupuestos distintos (un plazo, a medida, tres tramos, las condiciones de la casa, manual, sin condiciones, con descuento, varios tipos de IVA, sin líneas, con opciones, con firma y rechazado), con el sellado apagado y encendido, sin NIF, con la facturación apagada y fuera de España, y con y sin todas las formas de pago: 200 casos, 128 facturas. Coinciden la respuesta, los 59 campos de la factura, el cobro, los mensajes, el historial y la auditoría, salvo lo que depende del momento (identificadores, fechas, huella y PDF).

**Límite:** fusionar dos clientes en el mismo instante en que uno acepta puede dar un error en una de las dos peticiones. Ya pasaba en `main` y no es de este tramo.

Pruebas: `tests/scrum1986n-plazos-al-aceptar.test.mjs` (12 casos) y `tests/scrum1986n-plazos-al-aceptar-postgres.test.mjs` (4, con banco desechable; declarados en `scrum419`).
Mutaciones: catálogo → `tests/scrum1986n-plazos-al-aceptar.test.mjs`
