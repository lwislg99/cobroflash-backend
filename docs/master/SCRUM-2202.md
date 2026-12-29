# SCRUM-2202 — Un envío cada vez

**Puesto:** S1 · **Rama:** `scrum-2202-un-envio-cada-vez` · 28-dic-2026
**Medido contra:** `origin/main` = `4278f08befb41186b6c2e63198fb608dd2a49474` · 2026-12-28T07:47:29Z
A9: comprobación → `tests/scrum2202b-lo-que-se-compara.test.mjs`
Mutaciones: catálogo → `tests/scrum2202-un-envio-cada-vez.test.mjs` y `tests/scrum2202b-lo-que-se-compara.test.mjs`
**Skill UI:** cargada (yaqu-premium-ui; en `public/` sólo cambia qué aviso, ya aprobado, enseña el alta; ni estilos ni componentes)

El mismo documento, al mismo destino y por la misma vía sale una vez cada dos minutos. Pasados, «Reenviar» vuelve a salir.
Vale para el presupuesto por WhatsApp y por correo, el albarán para firmar y el albarán firmado.

## Cómo

`src/modules/messaging/domain/unEnvioCadaVez.ts`: antes de mandar reserva una fila en `whatsapp_messages` bajo un cerrojo corto por
negocio (espacio 1760), y habla con el proveedor ya fuera de él. Es el modelo del parte (SCRUM-1688), que se queda como está.

| Qué pasó con el primero | Qué contesta la repetición |
|---|---|
| Salió | Lo mismo que él, sin mandar ni apuntar otra vez |
| Se aceptó y después el proveedor avisa de que no llegó | Deja de contar: «Reenviar» sale sin esperar |
| No salió, y es seguro | Se puede volver a enviar en el momento |
| No se sabe | «No está confirmado»; no manda otro |
| El proceso murió | Igual que «no se sabe», hasta que pasan los dos minutos |

- **Sólo cuenta el último** de ese documento, a ese destino y por esa vía. Si después salió otro contenido, volver al de antes es otro envío.
- **Contenido cambiado:** la clave lleva una huella de lo que el cliente recibe, dato a dato y nunca una fila entera. En el presupuesto
  (`contenidoQueSeEnvia`): lo que imprime el papel, las fotos que lleva y su texto, lo que se ve al abrir el enlace y, en el correo, qué
  papel lleva adjunto. En el albarán firmado (`contenidoDelAlbaran`): lo que imprime su papel. En el de firmar: su `version`, el número y los nombres.
- **Las listas no se quedan cortas en silencio:** no compilan si el papel gana un dato y aquí falta. Y `tests/scrum2202b-lo-que-se-compara.test.mjs`
  cambia una a una todas las columnas, pinta el PDF y mira la clave.
- **Un fallo claro lo cuentan igual los dos:** el motivo se guarda con la reserva, y quien esperaba contesta el mismo.
- **Lo que no entra en la huella:** lo que el cliente no ve. El estado, las fechas, las llaves de los enlaces, los contadores y las notas internas.
- **Fallo después de empezar a mandar:** no se sabe si salió, así que no sale otro. Antes de empezar, se puede repetir en el momento.
- **La reserva no es un envío.** Nace sin cliente, sin documento (`related_type` = `reserva`, con el negocio en `related_id`) y sin número, que es por donde buscan las listas, el chip de entrega,
  la ficha del cliente y el paquete de disputa. No es plantilla: no gasta tope ni entra en la tasa de entrega. Las métricas de ventana
  la apartan. No se borra ninguna: la que ya no cuenta se vuelve a usar, así que no se acumulan.
- **Se buscan por el índice que ya existía** `(related_type, related_id)`. Con un millón de filas, la consulta tarda 0,03 ms, y 60 envíos a la
  vez del mismo negocio salen todos.
- **Sin cambio de esquema** y sin ningún envío ni reintento automático nuevo.

## Aceptación → dónde se ve

| Aceptación | Dónde |
|---|---|
| Dos y siete a la vez, un envío | el test, y con procesos distintos `docs/master/evidencias/SCRUM-2202/procesos-a-la-vez.mjs` |
| Dentro de dos minutos no sale; pasados, sí | «repetir antes de dos minutos…» |
| Avisan de que no llegó: se reenvía, y sale uno | «si el proveedor avisa de que no llegó…», y con procesos distintos |
| Documento cambiado o destino corregido: sale | «si el documento ha cambiado…», «a otro destino, sale» |
| Volver al contenido de antes: sale | «volver al contenido de antes…», y con procesos distintos |
| Fotos, logo, empresa, condiciones o firma cambiados: sale | «si cambian las fotos…», «si cambia lo que el papel dice…» |
| Dos a la vez con un fallo claro: el mismo motivo | «con un fallo claro, quien esperaba…» |
| Enviar, o lo que el cliente no ve, no cambia la clave | `scrum2202b`, y con procesos distintos (el segundo, de 0 a 3.000 ms después) |
| Ni tope, ni métricas, ni chip | «nadie lee la reserva como un envío» |
| Sin respuesta no se dice que ha fallado | «el albarán sin respuesta…», y en la pantalla `scrum993` («si no se sabe si salió…») |

## Decisiones

- **El correo reserva también en `whatsapp_messages`,** no en `email_messages`: `scrum508` fija qué escrituras puede tener esa tabla
  y la reserva pediría más. La fila del correo se sigue escribiendo igual.
- **Texto sin respuesta:** el albarán usa la frase ya aprobada del parte, palabra por palabra. El presupuesto conserva las suyas
  (`ENVIO_NO_SALIO`), que tampoco dicen que haya fallado.

## Límites

- El paso de ventana a plantilla sigue como estaba: con la ventana abierta y el texto sin respuesta, puede salir además la plantilla.
- Un WhatsApp que no llega a conectar cuenta como «no se sabe» y espera los dos minutos. En el correo sí se distingue.
- Si el PDF con fotos no se puede rehacer (por ejemplo, por un fallo de disco), el correo sale sin él y no se repite en esos dos minutos.
  Si lo que falla es leer el PDF guardado, también sale sin él, y se puede reenviar en cuanto se lea.
- Si entre dos envíos se edita la ficha del negocio, del cliente o de la obra, el documento puede volver a salir aunque su papel no cambie.
- Un cambio de logo o de dirección no manda otro aviso de «para firmar» en esos dos minutos: el enlace ya enseña lo nuevo.
- La prueba con Postgres se lanza a mano; no corre en el CI (pediría una línea en el inventario de `scrum419`).
- La fila de un proceso muerto queda en la tabla, sin que nadie la lea, hasta el siguiente envío de ese negocio.

## 28-dic-2026 · SCRUM-2202d · La llave del enlace del presupuesto se pone una vez

**Medido contra:** `origin/main` = `6a0a74a59542fee25095883fb9ff5d5d4b49aa06` · 2026-12-28T13:20:52Z
**Rama:** `scrum-2202d-llave-del-enlace`
A9: comprobación → `tests/scrum2202d-la-llave-del-enlace.test.mjs`

`ensureQuoteDecisionToken` pone la llave con la condición dentro de la escritura, igual que `ensurePortalToken` y `asegurarLlaveDeEspera`.
Todos los que piden el enlace reciben la llave guardada, que es la que abre. Una llave que ya existe no se toca: los enlaces ya enviados siguen valiendo.
Sin cambio de esquema ni de textos.

Con Postgres y dos procesos: `docs/master/evidencias/SCRUM-2202/la-llave-del-enlace.mjs`, 40 presupuestos, los dos con la llave guardada en los 40. Se lanza a mano.
Mutaciones: catálogo → tests/scrum2202d-la-llave-del-enlace.test.mjs

## 28-dic-2026 · SCRUM-2202c · El parte se puede reenviar si no llegó, y la llave de firma del albarán se pone una vez

**Medido contra:** `origin/main` = `6a0a74a59542fee25095883fb9ff5d5d4b49aa06` · 2026-12-28T13:59:46Z
**Rama:** `scrum-2202c-parte-y-llave-del-albaran`
A9: comprobación → `tests/scrum2202c-parte-y-llave-del-albaran.test.mjs`

- **Parte:** si el proveedor avisa de que no llegó, deja de constar como enviado y se puede reenviar a ese teléfono, también cuando el aviso
  entra mientras se cierra el envío. Cuando la fila del envío no se ha podido escribir, la constancia lleva el identificador del mensaje, para
  que el aviso la encuentre. Si llegó, no sale otro.
- **Llave de firma del albarán:** la condición va dentro de la escritura, como en el presupuesto. Todos los enlaces enviados llevan la llave
  guardada, y una que ya existe no se toca.
- Sin envíos ni reintentos automáticos nuevos, sin cambio de esquema y sin textos nuevos.

Con Postgres y dos procesos: `docs/master/evidencias/SCRUM-2202/parte-y-llave-del-albaran.mjs`. Se lanza a mano.

**Límites**
- Un aviso que llega antes de que haya constancia con el identificador del mensaje no se puede apuntar: el parte sigue constando como enviado.
- Los partes que ya constan como enviados por una constancia anterior, sin identificador, se quedan como están.

Mutaciones: catálogo → tests/scrum2202c-parte-y-llave-del-albaran.test.mjs

## 28-dic-2026 · SCRUM-2202f · Se factura el plazo que se está viendo

**Medido contra:** `origin/main` = `c09ea5948e41c1ba063281a19bfbba1d60036c5c` · 2026-12-28T16:32:01Z
**Rama:** `scrum-2202f-solo-el-plazo-que-se-ve`
A9: comprobación → `tests/scrum2202f-solo-el-plazo-que-se-ve.test.mjs`
**Skill UI:** cargada (yaqu-premium-ui; en `public/` sólo cambia lo que se manda; ni textos, ni estilos, ni componentes)

**Autorización:** Luis, en la ventana del orquestador, 2026-12-28T16:16:49.478Z, uuid `e32a2a50-fd59-4ec2-835a-270f179d6b92`:
«sí, que YaQu solo facture el plazo que se está viendo, también desde el presupuesto, y súbelo con sus pruebas nuevas».

La pantalla manda el plazo que enseña y el servidor lo compara con el que toca, con el cerrojo de serie tomado, después de recontar y
antes de pedir número. Si es el mismo, factura; si no, contesta 409, no factura y no gasta número, y la pantalla se vuelve a leer.

| Desde | Manda | Si el plazo ya es otro |
|---|---|---|
| La ficha del presupuesto (`POST /admin/quotes/:id/invoice`) | `{ tramo, importe }`, de `nextStage` | 409 `version_superada` |
| La ficha del trabajo y la lista de trabajos (`POST /admin/jobs/:id/collect-rest`) | `{ quoteId, tramo, importe }`, de `siguienteCobro` | 409 `trabajo_cambiado` |

- **`siguienteCobro`** es nuevo en la respuesta del trabajo: el plazo que facturaría «Cobrar el resto», elegido como lo elige la ruta, también
  cuando es de un presupuesto adicional. Al operario le llega vacío.
- **Por qué va también el importe:** cambiar los plazos no mueve la posición del que toca. El importe lo compara la misma función que lo puso en la pantalla.
- **Sin decir el plazo** se factura el que toca, como hasta ahora: así siguen valiendo las pestañas abiertas de antes. Mal formado: 400 `invalid_tramo`.
- No cambian el cálculo, el número, la huella ni el sellado. Sin cambio de esquema, sin textos nuevos y sin envíos nuevos.

Con Postgres, dos y cuatro peticiones a la vez del mismo plazo: `tests/scrum2202f-solo-el-plazo-que-se-ve-postgres.test.mjs`, en el check obligatorio.

**Límites**
- Si sólo cambia el nombre del plazo y no su importe, se factura con el nombre nuevo.
- Si ya no queda ningún plazo, la respuesta y su frase son las de siempre.
- Fuera de aquí, porque no facturan un plazo: la factura entera a mano (`invoice-manual`), la factura del trabajo, la del parte y las del albarán.

Mutaciones: catálogo → tests/scrum2202f-solo-el-plazo-que-se-ve.test.mjs

## 28-dic-2026 · SCRUM-2202b · En la pantalla, «no se sabe» no es «ha fallado»

**Puesto:** S5 · **Rama:** `scrum-2202b-no-se-sabe-no-es-fallo` · 28-dic-2026
**Medido contra:** `origin/main` = `c09ea5948e41c1ba063281a19bfbba1d60036c5c` · 2026-12-28T16:14:27Z
A9: comprobación → `tests/scrum2202e-no-se-sabe-no-es-fallo.test.mjs`
Mutaciones: catálogo → `tests/scrum2202e-no-se-sabe-no-es-fallo.test.mjs`
**Skill UI:** cargada (yaqu-premium-ui; el ámbar es el `.alert.warning` y el aviso flotante `warn` que ya existen; ni un texto ni un estilo nuevo)

Sin respuesta (red cortada o plazo vencido), o con un 5xx sin frase, no se sabe si el envío salió. Se lee la frase ya aprobada de ese
documento, en ámbar y sin «Reintentar WhatsApp». El botón de siempre queda usable. Un no claro del servidor sigue en rojo, con su motivo.

| Pantalla | El servidor dice que no se sabe | Sin respuesta a tiempo | Sin red, o 5xx sin frase |
|---|---|---|---|
| Albarán nuevo, «Entregar y enviar a firmar» | ya estaba | hecho | hecho |
| Ficha del trabajo, «Enviar para firmar» | ámbar | hecho | hecho |
| Ficha del albarán, los dos WhatsApp | ámbar, sin reintentar | hecho | sin red, hecho · 5xx sin frase, **pendiente** |
| Hoja de revisar y enviar un presupuesto, WhatsApp y correo | ámbar | no tiene plazo | hecho |
| Ficha del presupuesto, WhatsApp y correo | ámbar, sin reintentar | no tiene plazo | hecho |
| Ficha del presupuesto, el correo de la barra | deja de decir «Email falló» | hecho | hecho |

**Decidido por el fundador** el 2026-12-28T16:07:16.599Z, en la ventana del orquestador (mensaje 4f101859-54fa-40e7-860b-830c4ebd4d61): «sí, que
YaQu diga que no sabe si el envío ha salido cuando se corta la red, cambia esas cuatro pruebas y súbelo». Las cuatro son `scrum1233o`,
`scrum1233p`, `scrum1762bf` y `scrum1233k`, y cambian solo en los casos que envían. Que no se lea la tripa del sistema lo siguen exigiendo igual.

**Pendiente: el 5xx sin frase en la ficha del albarán.** Sigue diciendo «No se ha podido completar la acción. Vuelve a intentarlo.» Lo exige
`scrum1762az` ⑥, que no está entre esas cuatro.

- **Quién lo decide:** `envioSinRespuestaClara` (`api.js`). Un 4xx, o cualquier respuesta con frase, no entra.
- **En el presupuesto,** `whatsapp_send_failed` y `email_send_failed` son su «no se sabe» (`ENVIO_NO_SALIO`). En el albarán
  `whatsapp_send_failed` es un no claro, y su «no se sabe» es `envio_sin_confirmar`.
- **Si ya se ha salido de la ficha,** el aviso flotante también va en ámbar.
- **Albarán para firmar desde su ficha, si sale:** «✓ Enviado al cliente para firmar.», el aviso que ya daba la ficha del trabajo. Solo con
  `sent === true`. Firmado por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2202 comentario 25344).
- **La prueba se llama `scrum2202e`** porque `scrum2202b`, `c` y `d` ya eran de otras piezas.
- **Fuera:** facturas y clientes. La barra compartida solo cambia si quien envía lo marca, y hoy lo marca el presupuesto.

## 28-dic-2026 · SCRUM-2202g · La ficha del albarán tampoco lo sabe con un 5xx sin motivo

**Puesto:** S5 · **Rama:** `scrum-2202g-albaran-tampoco-lo-sabe` · 28-dic-2026
**Medido contra:** `origin/main` = `7129f1ac69a4a1e266ddf3fcebf60fd52ce928d4` · 2026-12-28T19:00:06Z
A9: comprobación → `tests/scrum2202e-no-se-sabe-no-es-fallo.test.mjs`
Mutaciones: catálogo → `tests/scrum2202e-no-se-sabe-no-es-fallo.test.mjs`
**Skill UI:** cargada (yaqu-premium-ui; ni un texto ni un estilo nuevo)

**Decidido por el fundador** el 28-dic-2026, hacia las 18:58Z, en la ventana del orquestador: «sí, que la ficha del albarán también diga que no
sabe si el envío ha salido cuando el servidor falla sin explicarlo, cambia esas dos pruebas y súbelo». Las dos son `scrum1762az` ⑥ y `scrum1233k`.

Cierra lo que SCRUM-2202b dejó pendiente. Con un 5xx sin motivo, «Enviar para firmar» y «Enviar por WhatsApp» dicen «Este envío todavía no está
confirmado. Espera unos minutos y vuelve a mirar.», en ámbar y sin «Reintentar WhatsApp».

- **Un rechazo claro sigue en rojo:** un 4xx, cualquier respuesta con motivo, y el `whatsapp_send_failed` del albarán.
- **Emitir, facturar, duplicar y subir una foto** siguen con su texto de siempre.

## 28-dic-2026 · SCRUM-2202h · La duda va en ámbar también en el parte y en el presupuesto rápido, y se quita cuando se resuelve

**Puesto:** S5 · **Rama:** `scrum-2202h-la-duda-en-ambar` · 28-dic-2026
**Medido contra:** `origin/main` = `0bb6c708a1e5c2f2ada1e64494c54fffdbe5a473` · 2026-12-28T19:37:14Z
A9: comprobación → `tests/scrum2202h-la-duda-en-ambar.test.mjs`
Mutaciones: catálogo → `tests/scrum2202h-la-duda-en-ambar.test.mjs`
**Skill UI:** cargada (yaqu-premium-ui; el ámbar es el `.alert.warning` que ya existe; ni un texto ni un estilo nuevo)

Tres restos que vio el QA en yaqu.app:

- **Ficha del trabajo, «Enviar para firmar»:** cuando el envío sale, el aviso «Este envío todavía no está confirmado…» se quita.
- **Parte firmado, por WhatsApp:** la misma frase va en ámbar, no en rojo.
- **Presupuesto rápido:** «…no sabemos si el WhatsApp ha salido…» va en ámbar dentro de la ventana.

Un rechazo claro del servidor sigue en rojo en los tres.

**Pendiente:** si la ventana del presupuesto rápido ya se ha cerrado, esa duda sale en el aviso flotante, y ahí sigue en rojo: lo exige
`scrum1762bf` ⑨.

## 29-dic-2026 · SCRUM-2202i · Un «no» seguro del presupuesto no se cuenta como duda, y el aviso del parte respira

**Rama:** `scrum-2202i-el-no-seguro` · 29-dic-2026
**Medido contra:** `origin/main` = `b89f2909a6c3dac9239397480356ad72c61b6399` · 2026-12-29T09:53:02Z
A9: comprobación → `tests/scrum2202i-el-no-seguro.test.mjs`
Mutaciones: catálogo → `tests/scrum2202i-el-no-seguro.test.mjs`
**Skill UI:** cargada (yaqu-premium-ui; el rojo y el ámbar son los que ya existen; ni un texto nuevo; la separación es `spacing.sm` de DESIGN.md)

- **Presupuesto por WhatsApp:** cuando la puerta de envíos (`corteDeEnvioACliente`) no lo deja salir, se sabe que no ha salido. La ruta contesta
  `whatsapp_no_salio` y la ficha y la hoja de revisar y enviar lo pintan en rojo; la ficha ofrece otra vez «Reintentar WhatsApp». La constancia no cambia.
- **Frase:** «No se pudo enviar por WhatsApp. Copia el enlace y mándaselo por SMS o llámale.», la que ya da el albarán en ese mismo caso
  (`SEND_FAILURE_MESSAGES`). Sin texto nuevo.
- **La duda sigue igual:** `whatsapp_send_failed` en el presupuesto es «no se sabe», en ámbar y sin reintentar.
- **Parte firmado:** el aviso del envío queda a 8 px de su botón (antes, 0), medido en un navegador a 390 y a 1280. No cambia nada más de esa caja.

**Pendiente:** el rechazo claro del proveedor sigue con la frase de la duda en el presupuesto. Lo exige `scrum1465b`, y cambiarlo lo decide el fundador.

## 29-dic-2026 · SCRUM-2202j · Si WhatsApp rechaza el presupuesto, se dice que no ha salido

**Rama:** `scrum-2202j-rechazado-no-sale` · 29-dic-2026
**Medido contra:** `origin/main` = `2f28082b3db0da3d4d8e77b993d975b2732d9f17` · 2026-12-29T16:22:09Z
A9: comprobación → `tests/scrum2202j-rechazado-no-sale.test.mjs`
Mutaciones: catálogo → `tests/scrum2202j-rechazado-no-sale.test.mjs`

**Autorización:** Luis, en la ventana del orquestador, 2026-12-29T16:12:39Z, uuid `1518e370-7542-4c36-a085-71d8be2cc231`, transmitida por el
orquestador: «sí, que el presupuesto diga que no ha salido cuando WhatsApp lo rechaza, cambia la prueba que espera la frase de la duda y súbelo».

Cierra lo que SCRUM-2202i dejó pendiente.

| Qué pasó | Código | Se lee |
|---|---|---|
| WhatsApp lo rechazó | `whatsapp_no_salio` | «No se pudo enviar por WhatsApp. Copia el enlace y mándaselo por SMS o llámale.» |
| No hubo respuesta, o no se llegó a mandar | `whatsapp_send_failed` | «No sabemos si el WhatsApp ha salido…», como hasta ahora |
| Baja, topes y cuenta demo | los suyos | sus frases de siempre |

- **Con dos intentos (texto y plantilla):** si uno quedó sin respuesta, no se sabe, aunque el otro traiga un motivo.
- **Una repetición** contesta lo que se sabe del primero.
- **Pantallas:** sin tocar. La ficha y la hoja de la lista lo pintan en rojo, y la ficha ofrece reintentar; el presupuesto rápido lo dice en su aviso flotante.
- **Sin textos nuevos.** Es la frase del diccionario compartido; ficha: `docs/microcopy/2026-10-06-SCRUM-1465-envio-que-no-sale.md`.
- **Prueba cambiada:** `scrum1465b`, sólo en los casos del rechazo. Los dobles de «dice que no» y «no contesta» llevan ahora su `desenlace`, como los envíos de verdad.
- **Pendiente de decisión:** cuando no se llega a mandar se sigue leyendo la frase de la duda. Lo que corta la puerta de envíos sigue como lo dejó
  SCRUM-2202i.

## 29-dic-2026 · SCRUM-2202k · Al cobrar un trabajo, sin respuesta clara se dice que no se sabe

**Puesto:** S5 · **Rama:** `scrum-2202k-cobro-sin-respuesta` · 29-dic-2026
**Medido contra:** `origin/main` = `2f28082b3db0da3d4d8e77b993d975b2732d9f17` · 2026-12-29T16:24:25Z
A9: comprobación → `tests/scrum2202k-el-cobro-sin-respuesta.test.mjs`
Mutaciones: catálogo → `tests/scrum2202k-el-cobro-sin-respuesta.test.mjs`
**Skill UI:** cargada (yaqu-premium-ui; el ámbar es el `.alert.warning` y el aviso flotante `warn` que ya existen; ni un estilo nuevo)

**Decidido por el fundador** el 29-dic-2026 a las 16:15:32.387Z, en la ventana del orquestador (uuid `4245b0e7-9eee-4b0b-a95a-c72b94e31c76`): «sí, que
al cobrar un trabajo diga que no sabe si ha salido cuando se corta la conexión, cambia las pruebas que esperan la frase de antes y súbelo».

«Cobrar el resto», en la ficha del trabajo y en la lista de trabajos. Con la conexión cortada, el plazo vencido o un fallo del servidor sin motivo dice, en
ámbar, «No sabemos si el cobro ha salido. Míralo en Cobros antes de volver a intentarlo.» Texto: `docs/microcopy/2026-12-29-SCRUM-2202-cobro-sin-respuesta.md`.

- **Con motivo del servidor** se lee ese motivo, en rojo, como antes. Un rechazo sin frase (4xx) sigue también como estaba.
- **Lo que se manda no cambia**, y la pregunta de antes de cobrar sale siempre.
- **En la lista**, esta duda dura lo que duraría un error con ese texto (más de 5 s). Los demás avisos ámbar siguen en 3 s.
- **El botón** vuelve a su rótulo con el importe, como tras cualquier fallo (`scrum1762ao` ③, `scrum2174`).
- **Pruebas cambiadas:** el caso «cobrar el resto» de `scrum1762az` ① ② y de `scrum1762bj` ① ②.
- **`scrum1986m`** cuenta también los avisos ámbar y sigue exigiendo un solo aviso y ninguna recarga. Lo autoriza el fundador el 29-dic-2026 a las
  16:55:21.435Z (uuid `1e225d4a-1390-4f60-8066-252a70501f6e`): «sí, que esa prueba del cobro cuente también los avisos en ámbar, y sube el aviso del cobro».
