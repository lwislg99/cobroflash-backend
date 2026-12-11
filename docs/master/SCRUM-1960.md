# SCRUM-1960 · El bot pasa customerId en sus envíos: el silencio de UN cliente le alcanza (J2)
**Medido contra:** `origin/main` = `ea872fcf29577aa62269bca014d3f0599e1d3777` · 2026-12-11T16:41:22Z

Versión: El banco de la IA (SCRUM-1946)

Puesto: J2 (carril de `src/modules/whatsappBot/**`). Rama `scrum-1960-el-bot-pasa-customerid`. Decisión A de Javier
(silencio total), confirmada en el Puente el 11-dic a las 16:18:51Z y escrita en SCRUM-1960 c.23435 por el orquestador.
El sumidero (`src/integrations/whatsapp.ts`) y la puerta (`src/core/envios/`, S1) no se tocan: solo se leen.

A9: aviso → cicatriz J2 «crucé otra vez el tope del primer empujón (175k), esta vez midiéndome tras cada fichero» — no se pudo comprobar: ningún hook del repositorio lee el contexto a mitad de tanda

Mutaciones: catálogo → `tests/scrum1960-el-bot-respeta-el-silencio.test.mjs`

## Población: 39 envíos del bot → 32 con customerId, 7 sin él

Medido con `grep -rn "sendWhatsApp" src/modules/whatsappBot`: 43 líneas. 2 son imports y 2 son comentarios, así que
quedan 39 llamadas: 13 en `app/routes/whatsappIncoming.routes.ts` y 26 en `domain/botFlow.service.ts`. Después del
arreglo, `grep -c "log: { customerId"` da 8 y 24: son las 32.

La insignia de la ficha se cumple en las 32 que van a un cliente. Las 7 que quedan sin customerId, cada una con su motivo:

| dónde | por qué no lleva customerId |
|---|---|
| ruta, baja de un número desconocido (`sinMerchant: 'remitente-desconocido'`) | no hay ficha. Además, sin merchant la puerta no corta: se guarda POR merchant |
| ruta, confirmación de BAJA (`sinMerchant: 'multi-merchant'`) | la baja vale para todos sus negocios. Sin merchant, la puerta no corta |
| ruta, texto de un número desconocido (`sinMerchant: 'remitente-desconocido'`) | no hay ficha. Sin merchant, la puerta no corta |
| bot, número desconocido (`sinMerchant: 'remitente-desconocido'`) | no hay ficha. Sin merchant, la puerta no corta |
| bot, elegir negocio (`sinMerchant: 'seleccion-de-negocio'`) | lo que falta es justo el merchant. Sin merchant, la puerta no corta |
| ruta, aviso al profesional de «aceptó» | va al teléfono del merchant (`exentoDeLaPuerta: 'aviso-al-merchant'`): no es el cliente |
| ruta, aviso al profesional de «rechazó» | lo mismo: va al teléfono del merchant y está exento |

Tres de las 32 (el acuse del botón de plantilla y las dos respuestas «sin presupuestos» y «varios presupuestos») llevan
el id solo cuando el número es cliente de UN negocio. Con varios negocios van `sinMerchant: 'multi-merchant'`, como
antes, y no hay ningún negocio al que atribuir el silencio.

## Cómo se resuelve el cliente: una vez por mensaje, con la búsqueda que el bot ya hacía

- `handleBotMessage`: es el `customer` que ya se resolvía. Nueva constante `clienteDelMensaje`, que solo vale si la
  ficha es de ESE negocio. El `|| customers[0]` de antes puede caer en la ficha de otro negocio, y entonces pasarla
  dejaría la fila en el negocio equivocado. `sendMenu` recibe el id como cuarto parámetro (6 llamadas).
- `handleQrEntry`: su `findFirst` por negocio y teléfono pasa a una función, `clienteEnElNegocio`, y la ficha recién
  creada da su id. `handleUnsupportedMedia` reutiliza esa misma función cuando la sesión fija el negocio.
- `handleIncomingPhoto`: el `customerId` de la solicitud que ya se leía. Ruta entrante: `quote.customerId`,
  `albaranMsg.customerId` o `customers[0].id`, todos de consultas que ya existían.

De paso (no lo arreglo, se nombra): el `customer` de `handleBotMessage` con `|| customers[0]` también se usa para crear
la solicitud y el evento del cliente. Si alguna vez cae en otro negocio, esas filas quedan cruzadas. No lo he medido
alcanzable: con sesión de QR la ficha se crea en ese negocio.

## Tests

`tests/scrum1960-el-bot-respeta-el-silencio.test.mjs` (lo escribió un subagente antes del arreglo, siguiendo el patrón de 1953):
- Sobre el código de hoy salió **2 de 4 en verde**. Cayeron los dos casos de silencio: el bot contestaba «hola» con
  el menú y el webhook contestaba «qué tal» a un cliente con un presupuesto `sent`. Los dos controles pasaron.
- Con el arreglo sale **5 de 5**: los 4 casos más el que comprueba que el meta-guard lee las dos mutaciones y que cada
  ancla aparece una vez en `HEAD`.
- Graph no se simula con `fetch`: el sumidero sale por `axios`. Se usa `WHATSAPP_DRY_RUN=1` con el buzón
  `__waDryRunOutbox`, que se escribe en la línea donde iría la llamada a Graph, y prisma es un doble en `require.cache`.

Las dos mutaciones del catálogo quitan el customerId de cada vía. Su efecto es el estado de antes del arreglo, y ese
estado salió en rojo. El meta-guard no lo he corrido: sin filtro arranca la pasada entera.

`tsc -p .`, con tipos: salida 0. Cero textos nuevos (regla 39) y nada de esquema.

## El rojo del CI y su arreglo (jv-j2gl)

**Medido contra:** `origin/main` = `bdd3c0322d58b9bcf2e48d0419a58fc6ec1c7ce2` · 2026-12-11T17:45:21Z

El obligatorio del PR #3653 (run 48828453859, Jira c.23452) cayó en 3 de 7.935 casos, y el meta-guard dio
`vivas 642 · mudas 0 · ciegas 1` (la ciega era scrum812). La rama se fundió con ese `origin/main` y `npm run build`
(tsc con tipos) salió 0. `src/` no se ha tocado.

| guard | antes (local, tras el merge) | después |
|---|---|---|
| `tests/scrum812-el-rotulo-declara-su-poblacion.test.mjs` | 5 de 6: «LA COBERTURA HA SUBIDO a 50 (el suelo decía 49)» | 6 de 6, con el suelo en 50; la mutación ④ pasa a `= 50` → `= 49` |
| `tests/scrum921-firmas-con-respaldo.test.mjs` | 13 de 14: «quedan 16 y el trinquete dice 17» | 14 de 14, con `SIN_PROCEDENCIA = 16` |
| `tests/scrum836-ancla-de-mutacion-viva.test.mjs` | 16 de 17: el `de` de M5 de scrum1326 ya no está en el fichero | 17 de 17 |

**921: la que salió de la lista no ganó una firma.** Corrí el mismo censo del test (`censarFirmas` con su marca
canónica) sobre `origin/main`, que da 17, y sobre la rama, que da 16. La que sale es el JSDoc de `sendMenu` en
`src/modules/whatsappBot/domain/botFlow.service.ts` (menú K1, 5-jul-2026). Ese comentario no ha cambiado. Lo que
pasa es que el censo toma como un solo bloque todo lo que hay hasta la siguiente línea en blanco, y ese bloque llega
hasta el cuerpo de `sendMenu`. Ahí el PR puso `log: { customerId }, // SCRUM-1960: …`, y el censo lee esa marca
como si fuera la procedencia de la firma. La bajada parece una mejora, pero el respaldo es de rebote. Queda escrito
en el propio comentario del trinquete. Quitarlo exige tocar `src/` o el censo, que este encargo no cubre: lo decide
el orquestador.

**836: M5 está reanclada.** Su `de` copiaba el envío entero hasta `if (decision === 'accept') {`, y el PR metió
`log: { customerId: … }` dentro de ese envío. Ahora ancla a la condición y la llamada que va justo debajo (el mismo
`de` que M6 y M7, y esa línea aparece una sola vez en el fichero), y su `a` añade `&& false` a la condición. Con eso
cambia lo que prueba. Antes, la ruta trataba la pregunta como una aceptación. Ahora, la ruta se salta la pregunta.
Que «vale» acepte lo sigue cubriendo M1, que cae en el mismo caso.

Mutaciones: catálogo → `tests/scrum1326-vale-pregunta-una-vez.test.mjs`
Mutaciones: catálogo → `tests/scrum812-el-rotulo-declara-su-poblacion.test.mjs`

El script del meta-guard no se puede acotar a un solo guard, así que escribí un driver con sus propias piezas
(`censoDeDeclaraciones`, `correr` y `aplicarUna`). El driver vivió solo en el temporal de la sesión.
- scrum1326: base de 16 pass y 0 fail; resultado, vivas 19, mudas 0, ciegas 0. M5 sale viva.
- scrum812: base de 6 pass y 0 fail; resultado, vivas 5, mudas 0, ciegas 0.

`git status` salió limpio después de cada pasada.

A9: aviso → cicatriz J2 «un PR que añade un guard y toca un fichero anclado mueve tres trinquetes (812, 921, 836): se corren ANTES de empujar» — no se pudo comprobar: ningún guard corre esos tres antes del push; el obligatorio los caza después
