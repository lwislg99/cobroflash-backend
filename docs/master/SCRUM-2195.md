# SCRUM-2195 — Lo que llevaba una factura anulada o rectificada entera se puede volver a facturar

**Puesto:** S1 · **Rama:** `scrum-2195d-volver-a-facturar` · 24-dic-2026
**Medido contra:** `origin/main` = `70e6e4874e13a2308ff7d7906c699c71b879bd4c` · 2026-12-24T15:28:50Z
**Skill UI:** cargada (`yaqu-premium-ui`, al revisar las dos pantallas; 0 CSS, 0 tokens, 0 textos nuevos)
A9: sin fallo que generalice — varias puertas contaban a mano las facturas de un presupuesto; ahora la regla vive en `facturasQueValen.ts` y cada puerta tiene su mutación.
Mutaciones: catálogo → `tests/scrum2195-volver-a-facturar.test.mjs` y `tests/scrum2195-pantalla-volver-a-facturar.test.mjs`

**Permisos del fundador (24-dic-2026):**

- «sí, que al anular o rectificar entera una factura se pueda volver a facturar lo mismo, y cambia las pruebas que lo impiden» (SCRUM-1656 c.24898, uuid `870eaa32-9c07-4508-b206-e8947f689851`).
- «sí, deja volver a facturar la que ya estaba pagada sin mandar avisos solos, y no dejes anular una que ya está rectificada entera, con sus pruebas» (SCRUM-1656 c.24903).

## La regla

`src/modules/quotes/domain/facturasQueValen.ts`. No valen una **anulada**, una **rectificada entera** (cobrada o no) ni su
rectificativa. Todo lo demás cuenta como antes; una rectificación en parte no libera nada. Qué es «entera» lo sigue diciendo
`rectificadaEntera.ts` (SCRUM-2190). Por tramos queda libre **ese** tramo: anulado el anticipo, toca el anticipo y no el resto.

| Puerta | Antes | Ahora |
|---|---|---|
| Presupuesto de una vez o por tramos (ficha) | contaba todas sus facturas | el primer tramo sin una que valga, también dentro de la transacción |
| Presupuesto sin tramos, a mano | contaba todas, fuera de la transacción | las que valen, y lo repite bajo el cerrojo de serie |
| Aceptación por enlace · «Cobrar el resto» | contaban todas | la misma regla |
| Editar el plan | intocables los N primeros tramos | intocables los tramos con una factura que vale |
| Factura del trabajo (y qué ofrece) | todas las de su presupuesto | las que valen |
| Partes, gastos y albaranes | su marca, que solo se soltaba en parte al anular | la misma marca, que ahora se suelta al anular y al rectificar entera |

Partes, gastos, albaranes y cantidades del libro se sueltan en la **misma transacción** que anula o rectifica
(`soltarLoFacturado.ts`), y lo soltado queda escrito en su fila de auditoría: si no se puede escribir, no se anula ni se
rectifica. La ficha del trabajo lo lee, dentro del negocio, para seguir enseñando la factura vieja y su rectificativa.

**No cambian** la factura vieja ni su rectificativa (ni una columna), su PDF, su registro, la numeración, el sellado ni el esquema.

## La que ya estaba cobrada

Se libera igual. El cobro apuntado se queda en la vieja. Al emitir la nueva no sale nada solo: ni WhatsApp, ni correo, ni enlace de
pago. El **recordatorio automático** no la recuerda mientras no tenga cobro enlazado (`chargeId`), que solo se lo pone el envío del
enlace de pago (`sustitutasSinEnviar.ts`); solo quita del lote, nunca añade.

- 🟠 **El correo no enlaza cobro.** Si la nueva se envía solo por correo, sigue sin recordarse sola. La de siempre no cambia.
- **Ante la duda, calla** (decisión del orquestador, 24-dic). La que no viene de un presupuesto solo se sigue por su fila de auditoría. Si
  faltara, no se recuerda sola ninguna factura posterior a la rectificativa, del mismo negocio y cliente, que no tenga enlace de pago. En
  ese caso raro puede callarse un recordatorio legítimo. Enviar a mano no cambia.
- La nueva sí sale como pendiente en Inicio, informes, resumen semanal del profesional y portal del cliente.
- **Rectificar recalcula lo cobrado del trabajo** (SCRUM-2195e, abajo): con la nueva aún pendiente, ese dinero ya no cuenta como cobrado.
- Sin presupuesto (parte, gasto o albarán), el recálculo que entra por la rectificativa encuentra sus trabajos en la auditoría, porque las
  marcas ya se soltaron. Lo vigilan ⑧ y `scrum2016c`, que se queda como estaba.

## SCRUM-2195e · al rectificar, el trabajo recalcula lo cobrado

Permiso del fundador, 26-dic-2026 (17:59:23Z, uuid `4742dde1-f5d7-4885-ad17-957679a9bdad`, c.24937): «sí, que al rectificar una factura
cobrada el trabajo recalcule lo cobrado, y ajusta esa prueba».

Una llamada en `/rectify`, después de la transacción y del sellado: `recalcJobCobradoForInvoice` de la rectificativa, sin esperarla y con
el error capturado. No cambian la transacción, el sellado, la numeración, la respuesta ni la factura original.

- «Cobrado» pasa a ser lo cobrado de las facturas que siguen valiendo. Si el cliente ya pagó la vieja, el trabajo dirá «Pendiente» o
  «Parcial» hasta que se marque cobrada la nueva.
- Los trabajos con una rectificada de antes no se corrigen solos: lo harán cuando algo suyo se recalcule.
- **Prueba ajustada:** ⑧ de `scrum2195` ya no llama al recálculo, lo hace la ruta. Sigue vigilando que el otro trabajo no se mueva.

## Una rectificada entera ya no se anula

409 con el código y el texto que ya existían (`invoice_rectified`), antes y dentro de la transacción; la ficha deja de ofrecer
«Anular factura…». Rectificada en parte: como siempre.

## Pruebas

- `tests/scrum2195-volver-a-facturar.test.mjs` (24) y `tests/scrum2195-pantalla-volver-a-facturar.test.mjs` (4).
- `docs/master/evidencias/SCRUM-2195/cruce.mjs`, contra un Postgres desechable en la propia máquina: 49 casos, 49 bien.

- **Cambiadas por permiso** (c.24898): `scrum2014f` ② y `scrum1233u` (sus dos primeras), que pedían que el presupuesto de una anulada no se
  pudiera facturar: «y cambia las pruebas que lo impiden». En `scrum1233u` una mutación cambia por otra: la línea que decía «(anulada)» en el
  presupuesto ya no se alcanza y se quita; la nueva hace que la anulada vuelva a contar para su presupuesto.
- **Sin tocar aserciones:** cuatro dobles de base (`scrum1763`, los dos de `scrum308`, `scrum624y`) conocen las tablas que ahora se
  leen, vacías; y el catálogo de `scrum2163` cambia solo su `de:`, porque la línea que muta se escribe de otra forma (autorizado por el orquestador el 24-dic).
- **Registros:** `_censo-origen-factura` (6 entradas nuevas), `scrum337` (el mismo borrado, en otro fichero) y `_huerfanos-declarados` (una menos).
- **Lectores de la auditoría** (`scrum1509j`): entran `trabajosDeLaSoltada`, `facturasSoltadas` y `sustitutasSinEnviar`. La fila se espera
  dentro de la misma transacción que suelta. Si faltara: no se enseña la factura vieja, no se recalcula el cobrado y, en el recordatorio
  automático, **se calla**. Ninguna abre una puerta de facturar.
- **`scrum219`:** el parámetro de `liberar` (al anular) se tipa como `Prisma.TransactionClient`. Solo el tipo: los tres sitios que la
  invocan le pasan la transacción que abre `$transaction`.

| Aceptación | Dónde se ve |
|---|---|
| Anulada o rectificada entera, se vuelve a facturar una sola vez, con número propio | ② del fichero de servidor; cruce |
| Partes, gastos y albaranes vuelven sin perder el rastro | ③ y ⑤; cruce |
| Si algo falla a mitad, no queda nada a medias | ④; cruce |
| La cobrada se libera sin avisos solos | ⑦; cruce |
| La rectificada entera no se anula | ⑥, y el fichero de pantallas |

## Queda dicho

- **Las anuladas de antes** de este cambio siguen como están: sus partes y gastos conservan la marca. Su presupuesto sí se puede volver a facturar.
- `src/lib/invoicing.ts` (la factura que nace de un cobro) puede encontrar la anulada de un presupuesto. No se toca: es de otro carril.
- Quien ve solo lo suyo deja de ver una factura vieja que solo le llegaba por el parte o el gasto ya soltado.
- Un plan editado que quite un tramo libre situado delante de uno facturado da 409.

**No hecho:** capturas de las dos pantallas ni prueba en yaqu.app; quitar «Emitir factura rectificativa» de la rectificada entera
(fuera de este encargo); ningún texto nuevo.

## SCRUM-2195f · la ficha del presupuesto no cobra ni da por viva una factura sin efecto

**Rama:** `scrum-2195f-presupuesto-factura-sin-efecto` · 27-dic-2026 · pantalla (`quotesDetailView.js` y dos reglas en `styles.css`, lista «Facturas») y un campo de lectura
**Permiso:** el ampliado del fundador, 24-dic-2026 (00:47:20Z, uuid `202e5a87-264d-48ec-8226-1a091c8b3010`).
**Skill UI:** cargada (`yaqu-premium-ui`; 0 tokens nuevos). **Texto nuevo:** uno, «Rectificada», firmado en SCRUM-2195 c.25152.
A9: sin fallo que generalice — dos defectos de una misma lista, vistos en yaqu.app.
Mutaciones: catálogo → `tests/scrum2195f-presupuesto-factura-sin-efecto.test.mjs` (8) y `tests/scrum2195f-tipo-de-factura-por-rol.test.mjs` (2).

- **D1.** «Marcar como pagada», con su método y su fecha, ya no sale en una pendiente rectificada por el importe entero: el servidor la
  rechaza (409). Lo dice el servidor con `vale`, que es lo que llega a esta ficha; para una pendiente es el mismo criterio que
  `rectificadaPorElTotal` en las fichas de factura y de trabajo. Rectificada en parte, o sin el dato: como siempre.
- **D2.** Cada factura dice su estado junto al número con la pieza de la ficha del trabajo (`invoiceStatusMeta` y `.status-pill`):
  PENDIENTE, PAGADA, VENCIDA o ANULADA.
- **La rectificada entera sin cobrar dice «Rectificada»**, en la etiqueta neutra. Es un rótulo: el estado guardado no cambia. La ficha del
  trabajo y la de la factura siguen diciendo «PENDIENTE»: no se tocan aquí.
- **Las filas van separadas** 16 px entre sí y la etiqueta 8 px del número (pasos «md» y «sm» de `DESIGN.md`).
- **La rectificativa dice «Rectificativa»**, sin estado, con las funciones de la ficha del trabajo (`tipoDeFactura`, `jobDetDocLabel`). Para
  eso `GET /admin/quotes/:id` manda el `type` de cada factura. No se mira el total negativo: un plan que suma más del 100 % puede dar una
  factura normal en negativo.
- **El operario se queda como estaba** (regla de SCRUM-1707, decidido por el orquestador el 27-dic-2026): ni etiquetas ni separación en su
  lista, y `type` no le llega. Su respuesta es la de `main` byte a byte, y su lista también salvo D1. La página pública del cliente no usa
  esta lectura.

**Comprobado** en un navegador local con respuestas simuladas, a 390 y 1280: viva, pagada, anulada, rectificada entera sin cobrar, cobrada y
rectificada, rectificada en parte, la rectificativa y un plan de tres tramos con el del medio anulado. **No hecho:** prueba en yaqu.app.
