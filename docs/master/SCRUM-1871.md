# SCRUM-1871 · Tests de los caminos nuevos de la 1.1 (S3)

**Medido contra:** `origin/main` = `e602f08946427f3300970666070182e799f484e3` · 2026-11-28T20:41:23Z
Versión: 1.1 (SCRUM-1835)
A9: comprobación → `tests/scrum113-migracion-fixtures.test.mjs`
(Mi primera versión creaba el «otro comercio» con `prisma.merchant.create` a mano. Lo vi yo al releer, antes de correr nada, y lo pasé a un `withMerchant` anidado. Ese ratchet es el que lo habría tumbado el primer día.)
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1871/mutar.mjs`

Puesto S3 (relevo del 27/28-nov). Rama `scrum-1871-tests-caminos-11`, desde `e602f0894`. Encargo y decisiones del `orquestador` por SendMessage. Censo conforme. La «puerta 403 con el MISMO plan» del enunciado era un arrastre de 1818 y se descarta. Vale la lectura (i) 403 al operario + 404 de otro comercio, y (ii) idempotencia = repetir sobre un plan agotado → 409 sin factura ni número, con control positivo del tramo que sí emite. (c) se da por cubierto y lleva una adición barata. El defecto de C7 se lleva a SCRUM-1883 con `todo` (opción 1). Regla 38: todo LEE. Se monta `dist/app.js` y no se exporta ni se cambia nada del camino.

## Censo ANTES de escribir (población: `git grep` sobre `tests/` por la ruta de cada camino)

| camino | ficheros que nombran la ruta | con manejador montado + Postgres que mire `payMethods` |
|---|---|---|
| C3 `POST /admin/quotes/:id/invoice` | 22 | ninguno |
| C4 `…/:id/invoice-manual` | 8 | ninguno (`scrum178` monta y usa banco, pero no mira formas) |
| C1 `POST /quote/:token/decision` | 26 | ninguno (`scrum814-carrera` usa Postgres, pero solo mide tramos) |
| C2 `POST /admin/jobs/:id/collect-rest` | 24 | ninguno (ídem) |
| C7 `POST /admin/albaranes/:id/convertir-en-factura` | 14 | ninguno |
| cancelar cobro `POST /admin/charges/:id/cancel` | 9 | ninguno (`scrum1532b`: 18 casos con prisma FALSO) |
| rótulos 1806 / 1822 | `scrum615` (12), `scrum1782b` (3), `scrum1822-candado-explicado` (9) | renderizan la vista con datos inyectados (banco-vistas) |

Solo 2 tests miran `formasDePagoACongelar`: `scrum1805-congelar-desde-presupuesto` y `scrum1787s`. El de 1805 extrae por AST el objeto de cada ruta y no monta el manejador («No mide las puertas previas de cada manejador», su registro).

## Qué entra

- `tests/scrum1871-caminos-11-en-banco.test.mjs` (nuevo), con 15 casos y gate `LIBRO_PG_URL`: sin la variable se salta con su motivo; con una URL que no sea loopback + `*_test`, `_banco-libro.mjs` lanza.
  - **(a)** C3, C4, C1, C2 y C7, con lista (`['card']`, que el comercio no tiene activa) y sin lista (`['bizum', 'transfer']`), leídos de la FILA de `Invoice`. También:
    - repetir sobre el plan agotado, o el documento ya emitido → 409, sin factura y sin número consumido (la emisión siguiente del mismo comercio lleva el número siguiente);
    - control positivo del tramo que SÍ emite («Anticipo» y luego «Final»);
    - en C3, C4, C2 y C7, el operario recibe 403 y otro comercio 404, y el dueño sí emite;
    - en C1 (público), aceptar dos veces da `already_accepted` y una sola factura; un token inexistente da 404.
  - **(b)** Cancelar un cobro:
    - el feliz deja la fila en `cancelled` y UNA fila `cobro_cancelado`;
    - el repetido da 200 `yaEstaba`, sin reescribir (`updatedAt` igual) ni duplicar la auditoría;
    - otro comercio da 404 y el operario 403; el cobro sigue `pending` y no hay auditoría, y el dueño sí cancela.
  - **(c)** La costura servidor→vista de 1822: `GET /admin/partes/:id` sirve `puedeEditarContenido` = `{ ok: false, motivo }` con el motivo del dominio letra a letra para el firmado, y `{ ok: true, motivo: null }` para el borrador. Es la forma que `scrum1822-candado-explicado` inyecta en la vista. 1806 y el resto de 1822 quedan **cubiertos** por los tres tests de la tabla.
- `MUTACIONES_CON_BASE` en el test, con 18 entradas, y no en `MUTACIONES_QUE_ME_TUMBAN`. El job del meta-guard corre sin banco: los casos saldrían SALTADOS y eso es CIEGO. Es el patrón de `scrum178`.
- `docs/master/evidencias/SCRUM-1871/mutar.mjs` toma la lista del test por AST. Hace una base limpia por grupo (el grupo es el fichero mutado), transpila el src mutado a `dist/`, corre con el banco y restaura comprobando byte a byte. Su salida está en `mutar.salida.txt`.

## Rojo primero, y mutaciones

Banco: un cluster propio de Postgres 16 en el scratchpad de la sesión (puerto propio, base `yaqu_1871_test`). El DDL sale de `prisma migrate diff --from-empty` con el CLI LOCAL 6.18.0, nunca `npx`: 36 tablas para 36 modelos. Control positivo del banco: `scrum178-emision-manual` con `LIBRO_PG_URL` da 3/3 y 0 saltados.

La pasada da 15 casos: 14 pass, 0 fail, 1 todo. El código ya estaba bien, así que el rojo se mide con MUTACIONES. Resultado: **18 de 18 mueren**, en 6 grupos, con 0 vivas y 0 ciegas. Cada una tumba **solo** su caso (1 de 15). Cada uno de los 14 casos no-`todo` cae bajo al menos una:

- C3: con lista (M1), sin lista (M3) y operario (M5).
- C4: con lista y repetido (M2, M4) y operario (M6).
- C1: con lista (M7) y sin lista (M8).
- C2: con lista (M9) y operario/otro comercio (M10, M11).
- C7: con lista (M12 y M13, el `select` real) y operario (M14).
- (c): M15.
- Cancelar: feliz/repetido (M16, M17) y otro comercio (M18).

La primera pasada del guion dio 10 de 11 y una CIEGA (la M18 de entonces): su texto salía 3 veces en `chargesAdmin.routes.ts` y le faltaba la línea de antes. Se le añadió y se re-corrió todo.

## 🔴 Defecto hallado: el mismo albarán firmado se factura DOS veces → SCRUM-1883 (S1)

Convertir dos veces el mismo parte firmado da 201 las dos veces y emite dos facturas (F260001 y F260002) con dos apuntes de 3 sobre la misma línea del libro. La causa está medida con una sonda y su control, fuera del árbol:

- `num()` de `src/modules/jobs/domain/albaranAFactura.ts:108` solo convierte strings.
- El libro devuelve `cantidad` como `Prisma.Decimal`.
- Con `'3'` el acumulado sale `[[0,3]]`; con `new Prisma.Decimal('3')` sale `[]`.
- `yaFacturadoPorLineaDePresupuesto` descarta el apunte y el techo nunca se aplica.

Viene de `944a9356d` (SCRUM-290, 6-ago-2026). `scrum290-endpoint-convertir` no lo veía porque usa un prisma falso con números. No se toca aquí: es otro carril y el camino de emisión (reglas 38 y 40). El caso «convertir OTRA VEZ el mismo parte da 409» va con `todo: FALTA DECLARADA … → SCRUM-1883`. Cuando 1883 cure, se le quita el `todo` y ese caso es su rojo-primero. El ticket lo abrió el orquestador, y BUGS.md lo rellena S1 en su PR de cura.

## Aceptación → dónde se ve

| aceptación (literal) | dónde se ve |
|---|---|
| rama + registro docs/master/SCRUM-(este).md | rama `scrum-1871-tests-caminos-11` · este fichero |
| censo final (tests nuevos, caminos cubiertos, mutaciones) | secciones «Censo», «Qué entra» y «Rojo primero» de este fichero · `docs/master/evidencias/SCRUM-1871/mutar.salida.txt` |
| a) los CINCO caminos con formasDePagoACongelar, contra banco desechable | `tests/scrum1871-caminos-11-en-banco.test.mjs`, casos `a C3`…`a C7` (corren en el check obligatorio, que levanta `LIBRO_PG_URL`) |
| a) puerta 403 + idempotencia + control positivo | los mismos casos (ver la lectura (i)+(ii) del orquestador, arriba). C7 idempotencia → NO HECHO por defecto del camino → SCRUM-1883 (S1), caso en `todo` |
| b) cancelar-cobro feliz, repetido y prohibido | casos `b ·` del mismo fichero |
| c) rótulos 1806 + 1822: render con datos inyectados | `tests/scrum615-pedir-tipo-destinatario.test.mjs` · `tests/scrum1782b-rotulo-factura-como.test.mjs` · `tests/scrum1822-candado-explicado.test.mjs` · y la costura servidor→vista en el caso `c ·` |
