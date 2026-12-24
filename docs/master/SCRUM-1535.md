# SCRUM-1535 · El parte de trabajo deja de declarar el estado `facturado`

**Medido contra:** `origin/main` = `b5aacf7522563fdb4b297609eccb922b7e2088bb` · 2026-12-24T04:03:39Z

Versión: mantenimiento

A9: sin fallo que generalice — los rojos que faltaban por autorizar los dieron las pruebas que ya existen (1500, 1537, 1780i, 2141, 652c, tecnosel).

Mutaciones: una vez → `docs/master/evidencias/scrum1535/mutaciones.mjs`

**Permiso.** El fundador, el 24-dic-2026 a las 03:45:00Z en la ventana del orquestador: «haz el 1535 y el 1591, y cambia esas
listas de pruebas». Según el encargo, aquí «esas listas» son `scrum1194d`, `_huerfanos-declarados.mjs` y la excepción de
`ParteTrabajo.estado` en `scrum1500` (y donde ese cotejo la guarda). La cita llega por el encargo: Jira no estaba disponible en
esta sesión, así que **no se ha leído el ticket**.

🔴 **LA RAMA ESTÁ EN ROJO A PROPÓSITO, y no se puede juntar así.** Quedan una línea de comentario del esquema y cuatro pruebas
que están fuera del permiso. Ver «Lo que falta».

## Lo que cambia

- `ESTADOS_PARTE` es `borrador | firmado`, lo que fija la Parte L.
- `puedeEditarPrecios` cierra por `invoiceId` (mismo motivo de siempre) y por estar en un albarán (`en_albaran`). El estado ya no
  decide; el parámetro se conserva para no tocar a quienes la llaman.
- Comentarios corregidos: el de LOS ESTADOS, el de SCRUM-1780i, el de SCRUM-1226 y los dos de `partes.routes.ts`.

## Nadie escribe `facturado`

Leídas todas las escrituras de `ParteTrabajo` en `src/`: el alta pone `borrador`, las dos firmas ponen lo que da
`estadoTrasFirmar`, el `PATCH` no toca `estado`, y facturar (los dos caminos), reclamar para un albarán, borrar un equipo y
fusionar clientes no lo escriben. En `scripts/` y `docs/sql/` no hay ninguna escritura de esa columna, ni SQL en crudo en `src/`.

## Una fila antigua con `facturado` y sin `invoiceId`

No he podido mirar la base, así que no digo que no exista. Con este código, esa fila:

- tiene el contenido cerrado, como antes (`puedeEditarContenido` solo abre en `borrador`);
- 🔴 **tiene los precios ABIERTOS, y antes los tenía cerrados**, salvo que esté en un albarán;
- admite la firma que le falte, y su estado sigue siendo `facturado`;
- no se puede facturar (`parte_no_firmado`) ni pasar a albarán: los dos caminos exigen `firmado`.

Antes de juntar conviene contar en producción los partes con `estado = 'facturado'` e `invoice_id` nulo. Solo lectura.

## Listas del permiso

| lista | cambio |
|---|---|
| `scrum1194d` | 11 pares de `ESTADOS_PARTE` pierden `facturado`; ni uno más ni uno menos |
| `_huerfanos-declarados.mjs` | sin cambio: `ESTADOS_PARTE` sigue siendo un export sin llamador y su motivo sigue siendo verdad |
| `scrum1500` y `cotejo.cjs` | `PARADOS` queda vacía |

En `scrum1500`, los casos que usaban la excepción viva ahora **plantan** el caso de entonces, con el veredicto sacado del propio
instrumento. Además: `ParteTrabajo.estado` entra en la lista de los que se cotejan; el caso «CAE» agrupa por línea y lista,
porque ese campo comparte línea del máster con `TeamMember.status`; y una mutación del catálogo pasa a nombrar «EL PARADO»,
porque el árbol ya no tiene ese veredicto.

## 652 y 1226, en su propio commit

No están en el permiso por su nombre. Ningún caso se borra.

| prueba | antes | después |
|---|---|---|
| 652, SUELO | `ESTADOS_PARTE` = los tres | = `borrador`, `firmado` |
| 652, «se cierran al FACTURAR» | `puedeEditarPrecios('facturado')` cierra y nombra la factura | `puedeEditarPrecios('firmado', 77)` cierra y nombra la factura |
| 1226, los dos casos: partida | parte en estado `facturado` | parte `firmado` con `invoiceId` |
| 1226, tras la firma | el estado sigue `facturado` | el estado sigue `firmado` **y** conserva su `invoiceId` |
| 1226, lo demás | la segunda firma se guarda; el GET dice precios cerrados; el PATCH da 409; el precio no cambia | igual, sin tocar |

Lo que se pierde: 1226 ya no prueba que una firma respete un tercer estado, porque no lo hay.

## Lo que falta, y pide permiso

`docs/master/evidencias/scrum1535/propuesta-sin-aplicar.diff` lo lleva hecho. **No está aplicado.**

1. `prisma/schema.prisma`, el comentario de `ParteTrabajo.estado`: dice `borrador | firmado | facturado`. Es solo comentario, sin
   ALTER, pero el encargo prohíbe tocar ese fichero. Mientras siga así caen cinco casos de `scrum1500` y uno de `scrum1537`
   (`COMENTARIO_ATRASADO`). Taparlo con una excepción nueva sería ensanchar la lista: no se ha hecho.
2. Cuatro pruebas que preguntan por el estado `facturado`: `tecnosel-precios-tras-firmar` (2 casos), `scrum1780i` (2, y una
   mutación de su catálogo cuyo texto ya no existe: por ella caen también `scrum836` y el paso 4 de `npm run pre-push`), `scrum652c` (1) y `scrum2141` (3). La propuesta las pasa a `firmado` con
   `invoiceId`, sin quitar ninguna.

## Comprobación

- 244 ficheros de alrededor, con Node 24. En `main`: 1 rojo, `SCRUM-876f`. En la rama: ese y los 14 de arriba. Con la propuesta
  aplicada en local: solo `SCRUM-876f`, que ya caía antes de tocar nada.
- `npm run build` y `npm run guards:entrada`: verdes. `npm run pre-push`: 🔴 rojo, solo por el paso 4 de arriba.
- Mutaciones, con la propuesta aplicada: 26 de 26 caen en su caso.
- No comprobado: Jira, la base de datos, las pruebas que piden Postgres (saltan) y la tanda completa.
