# SCRUM-1695 · «Hacer albarán con este parte»: el servidor (S1) y el contrato para la pantalla (S2)

**Medido contra:** `origin/main` = `17802299cc82583f1625ba1476ee9086c525e96f` · 2026-12-23T07:12:52Z

Versión: mantenimiento (SCRUM-1859)

A9: comprobación → `tests/scrum1695-albaran-de-este-parte.test.mjs`

Mutaciones: catálogo → `tests/scrum1695-albaran-de-este-parte.test.mjs`

Rama `scrum-1695-albaran-de-este-parte`. Solo servidor: los botones (N5) y la hoja de alta (N13) son de S2. Sin esquema (`Albaran.parteId` ya existía), sin textos y sin tocar facturas ni emisión.

## Qué pasaba

`POST /admin/jobs/:id/albaranes` ignoraba `parteId`: precargaba siempre el ÚLTIMO parte del trabajo y sin precios (SCRUM-1740). La oficina no podía elegir de qué parte salía el albarán, y los precios que ya había puesto en el parte se quedaban atrás. Ninguna respuesta decía si un parte ya tenía albarán.

## Decisión de precios

La tomó el orquestador (SCRUM-1695 c.24035) por la delegación del fundador (SCRUM-1656 c.21978), sobre el diseño firmado D1 (c.21461):

- con `parteId`, si TODAS las líneas del parte llevan precio e IVA, el albarán nace `VALORADO` con los dos copiados;
- si falta uno, nace `SIN_VALORAR` y sin ningún precio;
- sin `parteId`, SCRUM-1740 no cambia.

## Contrato para S2

### El alta: `POST /admin/jobs/:id/albaranes` con `parteId`

| Cuerpo | Qué nace |
| --- | --- |
| `{ parteId }`, sin `lineas` | líneas y modo los decide el PARTE. Un `modoValoracion` en el cuerpo NO cuenta en este caso |
| `{ parteId, lineas, modoValoracion? }` | las líneas y el modo del cuerpo, con la validación de siempre. Se guarda `parteId` |
| sin `parteId` (o `null`) | lo de siempre (SCRUM-1740) |

Con `{ parteId }` responde 201, y trae `modoValoracion`, `lineas` y `precargaDelParte: { parteId, numero, lineas, omitidas }`, igual que en 1740. `omitidas` cuenta las líneas del parte que no caben en un albarán (0 unidades, sin descripción). Si el cuerpo trae `lineas`, `precargaDelParte` es `null`.

Con `claveIdempotencia`, el reintento devuelve 200 y el mismo albarán, no `parte_ya_en_albaran`.

| Respuesta | Cuándo |
| --- | --- |
| 400 `invalid_id` | `parteId` no es un id |
| 403 `forbidden`, `field: 'parteId'` | lo pide un técnico |
| 404 `parte_not_found` | no existe o es de otro negocio |
| 409 `parte_de_otro_trabajo` | es de otro trabajo, o no tiene trabajo |
| 409 `parte_no_firmado` | está en borrador |
| 409 `parte_ya_facturado` | el parte ya tiene factura |
| 409 `parte_ya_en_albaran` | ya hay un albarán de ese parte |

Los errores van por código, sin `message`: el texto que se enseñe lo firma quien toque (regla 39).

### Si se puede: dos claves en el parte

```json
{ "situacionAlbaran": "sin_albaran", "puedeHacerAlbaran": { "ok": true, "motivo": null } }
```

- `situacionAlbaran`: `sin_albaran` o `en_albaran`. Es DERIVADO de `Albaran.parteId`; no es un estado.
- `motivo`: `sin_trabajo`, `sin_firmar`, `facturado` o `en_albaran` (el primero que falla).
- Viajan en `GET /admin/partes/:id`, `GET /admin/partes/:id/oficina` y en cada elemento de `partes` de `GET /admin/jobs/:id`. También en la respuesta del `PATCH /admin/partes/:id`, que es con lo que «Partes por valorar» repinta tras guardar precios.
- Solo a la oficina. Al técnico las claves NO le viajan.
- Si en el parte faltan las claves siendo admin, el servidor no pudo leerlo: no se pinta el botón.

## Cómo está hecho

- La regla y los precios viven en `src/modules/jobs/domain/albaranDeEsteParte.ts`. La leen las respuestas y el alta, así que no pueden decir cosas distintas.
- Dos altas simultáneas del mismo parte dan un 201 y un 409: las ordena el cerrojo de serie que el alta ya tomaba.
- Una factura que reclama el parte a la vez también se ve: el alta toma la fila del parte con un `updateMany` condicionado a `invoiceId: null` (el patrón de `facturaDesdeParte.ts`), que reescribe `updatedAt` con su mismo valor. El parte no cambia.
- La comprobación va después de la clave de idempotencia y antes de reservar número: un rechazo no deja hueco en la serie.

## Defecto encontrado y arreglado por el camino

La idempotencia del alta (SCRUM-358) no reconocía el reintento de un albarán CON líneas. `Albaran.lineas` es `jsonb`, Postgres devuelve las claves en otro orden, y `compararAlta` comparaba el texto tal cual: 409 `clave_idempotencia_reutilizada` en vez del albarán. Lo cazó el test de este ticket con banco. `compararAlta` ordena ahora las claves de cada línea. Registrado en `docs/BUGS.md`.

## Medido

Por la ruta real, con sesión de oficina, de técnico y un segundo negocio, sobre un Postgres desechable en loopback.

- **Rojo primero:** con la ruta de `main`, el caso con banco cae (las respuestas no dicen nada del albarán). Con el arreglo, 6 de 6.
- **Tanda vecina:** 1067 ficheros de `tests/` con el banco. Dio 6 rojos: 5 de este cambio, ya resueltos, y `scrum351`, que mide enlaces rotos de OTROS árboles de esta máquina.
- **Dos de esos rojos eran del código y se arreglaron en el código:** `scrum1488` (SQL crudo sobre `partes_trabajo`) y `scrum219` (el cliente global donde se pedía una transacción).
- **Los otros tres fijan listas cerradas de campos y se ampliaron con lo decidido en c.24035:** `scrum1671` y `scrum1908` (las claves que viajan de cada parte) y `scrum1712` (los campos reservados al admin). Su garantía, que el contenido del parte no viaja, sigue igual.
- **Mutaciones:** 6 de 6 del catálogo caen. Otras 6 a mano sobre `dist/` con el banco: leer sin merchant, no mirar el trabajo, no reclamar la fila, no guardar el parte con líneas propias, la misma clave con otro parte y mandar las claves al técnico. Caen las 6; la de la clave sobrevivió a la primera y el test se reforzó con un parte de líneas idénticas.

## Límites

- **La página de firma sí respeta `ocultarPreciosEnDocumento`** (leído en `albaranPublicVista.ts`: pasa por `documentoEnsenaPrecios`; no medido en pantalla). Un albarán `VALORADO` enseña importes al cliente si la oficina no marca esa casilla.
- **Por la vía de 1740 se puede seguir haciendo un segundo albarán del mismo parte** (sin `parteId`). Es su comportamiento de siempre y no se ha tocado.
- **`POST /admin/partes/:id/facturar` no mira si el albarán del parte ya se facturó** (SCRUM-1986 ① ②). Es camino de emisión y lo lleva J1. Este ticket hace ese caso más fácil de alcanzar.
- **Falta la QA en yaqu.app**, que pide la pantalla de S2 o una petición directa con la cuenta +qa.

---

## SCRUM-1695b · La pantalla (S2)

**Medido contra:** `origin/main` = `13b8c10dd841b4f96b542567003c475088c9d1c1` · 2026-12-23T07:37:56Z

A9: comprobación → `tests/scrum1695-pantalla-albaran-de-este-parte.test.mjs`

Mutaciones: catálogo → `tests/scrum1695-pantalla-albaran-de-este-parte.test.mjs`

**Skill UI:** cargada

Rama `scrum-1695-pantalla-albaran-de-este-parte`, nacida de la del servidor (`532063a72`) porque ese PR aún no estaba en `main`. Mientras no entre, este PR arrastra sus commits. No toca `src/`.

### Qué se ve

- **Parte firmado:** «Hacer albarán con este parte» (N5), debajo de «Volver al trabajo». Es secundario.
- **«Partes por valorar»:** el mismo botón, al quedar guardado el último precio.
- **Hoja «Nuevo albarán»:** los dos botones llevan a ella y arriba dice «Desde el parte PT-…» (N13). Abrirla no crea nada. «Crear albarán» manda el `parteId` y aterriza en el borrador ya relleno.

Textos firmados en SCRUM-1686 c.21471; ficha en `docs/microcopy/2026-11-11-SCRUM-1695-albaran-de-este-parte.md`.

### Cómo está hecho

- El botón es una sola pieza, `window.parteSalidaAlbaran` (`parteDetailView.js`). Sale si `puedeHacerAlbaran.ok` es `true`; sin la clave no sale. La pantalla no repite la regla.
- En «Partes por valorar» pide además `sinValorar === false`, porque N5 está firmado «tras valorar». Los dos datos vienen en la respuesta del `PATCH`.
- La hoja recibe `altaAlbaran = { parteId }`, el argumento de un solo uso de SCRUM-606. El alta sigue teniendo un solo `POST` y una sola clave de idempotencia (SCRUM-303, SCRUM-1267).
- Si el profesional escribe sus líneas, viajan con el `parteId`: el albarán queda atado a su parte.
- Un `parteId` que no está en ese trabajo no abre la hoja. Seguir por el camino de siempre crearía el albarán de otro parte.
- N13 sale también en el alta de SCRUM-1740, que ya cogía las líneas del último parte firmado sin decirlo. Su `POST` no cambia: no manda `parteId`.
- Los 409 enseñan el aviso que la hoja ya tenía, «No se pudo guardar el albarán.»

### Medido

- **Rojo primero:** con la pantalla de antes caen 6 de 11 casos. Con el arreglo, 11 de 11.
- **Mutaciones:** caen 5 de 5.
- **Banco a 390 y 1280:** 12 de 12 vistas, sin desborde y con un primario como mucho por bloque. Se repite con `node docs/master/evidencias/SCRUM-1695/banco-pantalla.mjs <carpeta>`. La red es simulada, con la forma del contrato de arriba.
- **Tanda vecina:** los 617 ficheros de `tests/` que nombran estas pantallas, sus estilos o la microcopy: 5337 pruebas, 15 saltadas y 2 rojos, los dos por registros que faltaban al correrla. `scrum1340` pedía declarar la skill aquí; `scrum514`, declarar que N13 es un texto compuesto (lleva el número del parte), por la vía que da el propio guard. Repetidos después, en verde.

### Facturar un parte que ya está en un albarán: SÍ se sigue ofreciendo

Medido en el banco y no tocado. Con `situacionAlbaran: 'en_albaran'`, el parte valorado y sin facturar, «+ Nueva factura» sale en los tres sitios: el parte, «Partes por valorar» y la fila del parte en la ficha del trabajo. `puedeFacturarse` (`parteDetailView.js`) no mira el albarán. Lo lleva SCRUM-1986 ① ②.

### Límites

- **La casilla «Incluir precios en el albarán» no cuenta si la hoja sale sin líneas.** El modo lo decide el parte: la casilla puede estar sin marcar y el albarán nacer con precios. Se ve en el borrador al que se aterriza, antes de emitir.
- **«Entregar y enviar a firmar» pide líneas escritas en la hoja**, también viniendo del parte. Es el comportamiento de SCRUM-1740 (SCRUM-1673).
- **Falta la QA en yaqu.app** con la cuenta +qa, que necesita el servidor desplegado.

---

## SCRUM-1695c · Ni dos facturas del mismo trabajo, ni una casilla que no manda (S2)

**Medido contra:** `origin/main` = `30f91edb6ad1fa1abcb32a500f0376ed46818565` · 2026-12-23T07:56:26Z

A9: comprobación → `tests/scrum1695-pantalla-albaran-de-este-parte.test.mjs`

Mutaciones: catálogo → `tests/scrum1695-pantalla-albaran-de-este-parte.test.mjs`

**Skill UI:** cargada

Misma rama que la 1695b. Los dos cambios los decidió el orquestador el 23-dic por la delegación de SCRUM-1656 c.21978. Sin textos nuevos y sin tocar `src/`. Sustituye a lo que la 1695b dejó medido en «Facturar un parte que ya está en un albarán» y al primero de sus límites.

### Qué cambia

- **Un parte que ya está en un albarán no ofrece «+ Nueva factura»** en el parte, en «Partes por valorar» ni en su fila de la ficha del trabajo. Ese trabajo se factura por su albarán. Es una condición en `puedeFacturarse` (`parteDetailView.js`): `situacionAlbaran === 'en_albaran'`. Si la clave no llega, todo queda como antes.
- **La hoja abierta con «Hacer albarán con este parte» no enseña «Incluir precios en el albarán»**: con `parteId`, los precios los decide el parte. El borrador ya creado sí la lleva.

### A quién alcanza `puedeFacturarse`

**4 llamadas en `public/`: los tres sitios del parte y la pieza que comparten; ningún otro llamador.** Los tres sitios (`atarHacerFactura`, `pintarParte` y la fila en `renderJobDetailView`) llaman a `salidaFacturaDelParte`, y sólo ella llama a `puedeFacturarse`. Su alias `window.partePuedeFacturarse` no lo llama nadie. Lo fija un censo por AST en el test: un llamador nuevo lo tumba.

La factura del trabajo entero (SCRUM-1980) no pasa por aquí. El servidor ya marca `en_albaran` como no seleccionable (`facturableDelTrabajo.ts`; leído, no medido).

### Medido

- **Rojo primero:** con la pantalla de antes caen 4 casos, los tres sitios y la casilla. Con el arreglo, 17 de 17.
- **Mutaciones:** caen 11 de 11, 6 de ellas nuevas.
- **Banco a 390 y 1280:** 14 de 14 vistas. Ahora exige también cuántas «+ Nueva factura» y cuántas casillas se ven.
- **Tanda vecina:** los 689 ficheros de `tests/` que nombran estas pantallas o su banco: 5755 pruebas, 0 rojos y 15 saltadas, todas por pedir una base de datos.
- **Guards de navegador:** 11 de 11 de los que miran estas pantallas. `npm run pre-push`, en verde.

### Límites

- **Es sólo la pantalla.** `POST /admin/partes/:id/facturar` sigue aceptando un parte que ya está en un albarán (SCRUM-1986 ① ②, J1).
- **Las líneas escritas a mano en la hoja de un parte salen sin precio**, porque sin la casilla no hay columna. El precio se pone después, en el borrador.
- **«+ Nuevo albarán», sin elegir parte, conserva la casilla** aunque diga «Desde el parte PT-…» (SCRUM-1740): ahí no viaja `parteId`, y marcarla sí cambia el modo.
- **Falta la QA en yaqu.app** con la cuenta +qa.
