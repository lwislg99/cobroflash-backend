# SCRUM-2163 — El importe exacto de la próxima factura (la mitad del servidor)

**Puesto:** S1 · **Rama:** `scrum-2163-importe-de-la-proxima-factura` · 23-dic-2026
**Medido contra:** `origin/main` = `b186d22cd639b67e1d279239f488478040293842` · 2026-12-23T20:45:00Z
A9: sin fallo que generalice — dato nuevo de solo lectura, con su prueba.
Mutaciones: catálogo → `tests/scrum2163-importe-de-la-proxima-factura.test.mjs`

La hoja «Generar factura» dice «Repasa el importe antes de seguir», y el importe que tenía a mano era el `total` guardado
del presupuesto. Sin tramos, la factura no lo mira: suma sus líneas. Con 1.850,50 € al 21 %, el presupuesto dice 2.239,11 €
y la factura sale por 2.239,10 €.

**Qué cambia:** la ficha del presupuesto trae un campo nuevo, `importeProximaFactura`. Lo calcula
`src/modules/quotes/domain/importeDeLaProximaFactura.ts` llamando a las mismas funciones puras que las rutas que emiten;
con tramos, usa el que ya daba la vista del plan. `null` = no hay próxima factura, y no se pinta como un cero.

**Qué no cambia:** cómo se emite, se rectifica o se cobra. Las rutas y las funciones de emisión no se tocan: se leen.

**Cómo se mide:** la prueba lee la ficha, EMITE por la ruta de verdad sobre el banco con estado y compara con la fila de
factura escrita. Cubre el total desfasado, el medio céntimo, el 50/50 que no reparte exacto, el descuento de línea y el
global, y los casos sin próxima factura.

**De las dos sospechas del ticket, una era cierta.** Sin tramos, el importe se separa. Con tramos no: `nextStage.amount`
ya sale de las líneas de la emisión (SCRUM-141), y en el 50/50 que no reparte exacto da lo mismo que la factura.

**GO del fundador** para subirlo: «sube el 2163», transcripción `ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl`, uuid
`d909cab5-4d75-40fd-9c58-7909634c133c`, 2026-12-23T21:01:54.505Z.

| Aceptación | Dónde se ve |
|---|---|
| El servidor da el importe exacto de la próxima factura | `tests/scrum2163-importe-de-la-proxima-factura.test.mjs` |
| La hoja lo enseña | la mitad de pantalla, abajo: `tests/scrum2163b-la-hoja-dice-el-importe.test.mjs` |

## SCRUM-2163b · S4 · la mitad de pantalla

**Medido contra:** `origin/main` = `b186d22cd639b67e1d279239f488478040293842` · 2026-12-23T21:17:00Z (hora de GitHub). La rama
sale de la del servidor (`bbb3da679`).

A9: sin fallo que generalice — la hoja pasa a leer el dato nuevo, con su prueba.

Mutaciones: catálogo → `tests/scrum2163b-la-hoja-dice-el-importe.test.mjs` (2 en `MUTACIONES_QUE_ME_TUMBAN`, las 2 caen).

**Skill UI:** cargada

**GO del fundador** para subirla: «sube la pantalla del 2163», transcripción `ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl`,
uuid `a30a5044-5ad5-41c4-80e0-39153cd4a462`, 2026-12-23T21:21:11.580Z, origen humano.

**Qué cambia.** La hoja «Generar factura» enseña `importeProximaFactura`. Si no llega o es `null`, sigue como estaba: el
importe del tramo o, sin tramos, el total del presupuesto. No calcula nada, y no hay ningún texto nuevo.

**Qué no cambia.** Las rutas que emiten y sus importes, `src/`, y el resto de la ficha: el total de arriba sigue siendo el
del presupuesto, así que en el caso desfasado la ficha dice 2.239,11 € y la hoja 2.239,10 €.

| aceptación | dónde se ve |
|---|---|
| Sin tramos y con tramos (primera y segunda), manda el importe del servidor | `tests/scrum2163b-la-hoja-dice-el-importe.test.mjs` |
| Sin el dato, la hoja sigue igual | la misma prueba, y `tests/scrum2155c-preguntar-antes-de-facturar.test.mjs` |
| Capturas a 390 y 1280 | `scripts/capturas-2155-fichas.mjs`, caso `hoja-facturar-importe-exacto` |
| Visto en yaqu.app | NO HECHO → S4, al desplegar |
| La hoja lo enseña | NO HECHO → la mitad de pantalla (SCRUM-2163), cuando esto esté servido |

## El rojo del CI: SCRUM-887 (23-dic, 21:33Z)

El guard «no hay un séptimo consumidor de líneas de presupuesto» cayó: `importeDeLaProximaFactura.ts` llamaba por su
cuenta a `stageLinesReconciled`. No se ha tocado el guard. Ya había una pieza declarada que arma esas mismas líneas,
`lineasDeLaFacturaDelPresupuesto` (`facturableDelTrabajo.ts`, lo que ofrece «Factura del trabajo»), con el mismo plan
manual y la misma reconciliación: se exporta y se usa. La cifra no cambia: siguen en verde los casos que comparan lo
anunciado con la factura emitida, y ninguna ruta de emisión se toca.
