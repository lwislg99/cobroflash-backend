# SCRUM-2190 — Una factura anulada no se recuerda ni se vuelve a pedir por WhatsApp (servidor)

**Puesto:** S1 · **Rama:** `scrum-2190-anulada-no-se-recuerda` · 24-dic-2026
**Medido contra:** `origin/main` = `b92d000f11952e08adb6df6d75456cfec06f8b32` · 2026-12-24T00:35:13Z
A9: sin fallo que generalice — dos rutas y una reserva no preguntaban por el estado; lo cierra la pieza que ya usan las pasarelas.
Mutaciones: catálogo → `tests/scrum2190-anulada-no-se-recuerda.test.mjs`

**La sospecha era cierta.** Medido con la app real y una factura anulada, sin mandar nada fuera:

| Sitio | Antes | Ahora |
|---|---|---|
| Recordar pago (`send-reminder`) | salía el WhatsApp | 409 `invoice_annulled`, sin WhatsApp |
| Reenviar (`resend-whatsapp`) | creaba un cobro nuevo | 409 `invoice_annulled`, sin cobro ni WhatsApp |
| Recordatorio automático, anulada de antes | no entraba en el lote | igual |
| Recordatorio automático, anulada a mitad de pasada | se reservaba y salía | ni se reserva ni sale |

**Sin texto nuevo:** el 409 lleva solo su código, como ya hacía `invoice_already_paid`.

**Sigue igual:** pendiente, vencida y pagada, por las dos rutas. Los otros dos sitios que mandan una factura
(aceptar un presupuesto y cobrar el resto) llaman con la factura recién creada, que nunca está anulada.

**No se toca** ni el código que anula ni el que emite.

**La original con R1 no se ha cambiado.** Medido en una base desechable con
`docs/master/evidencias/SCRUM-2190/pendiente-con-r1.mjs`: una original de 121 € sigue contando 121 € pendientes en
Inicio, en la ficha del cliente y en el resumen semanal, tenga o no rectificativa y sea por el total o parcial. La
decisión se toma en el ticket.

| Aceptación | Dónde se ve |
|---|---|
| Con una anulada, las dos rutas contestan error, no crean cobro y no llaman a WhatsApp | `tests/scrum2190-anulada-no-se-recuerda.test.mjs`, los dos primeros |
| Pendiente, vencida y pagada siguen igual | los dos CONTROL del mismo fichero |
| La pantalla no ofrece esas acciones en una anulada | NO HECHO aquí → S2, `scrum-2190b-anulada-sin-acciones-en-el-trabajo` |
| Pruebas que fallan antes del arreglo | 3 de 6 en rojo antes del arreglo |
# SCRUM-2190 · Una factura anulada no se cobra ni se recuerda

## SCRUM-2190b · S2 · mitad de pantalla · rama `scrum-2190b-anulada-sin-acciones-en-el-trabajo`

**Medido contra:** `origin/main` = `b0f509d668885bfcb5d99091012d6152cbc3a30c` · 2026-12-23T23:10Z

**Skill UI:** cargada

**GO del fundador:** «sube el 2190», en la ventana del orquestador (uuid `c8aa5dfe-2a35-44e1-9e83-6f827a6f2bf4`, 2026-12-24T00:44:02.719Z, leído en su origen por S2). La mitad del servidor la sube S1 aparte.

A9: sin fallo que generalice — es la familia de SCRUM-153 (`!paid` no significa «pendiente»), y el caso ③ ata la fila al registro de la ficha de factura.

Mutaciones: catálogo → `tests/scrum2190b-anulada-no-se-cobra-ni-se-recuerda.test.mjs`

### Qué pasaba

Con una factura anulada de más de 7 días, el botón principal del trabajo era «Recordar pago». Su fila ofrecía «Marcar como PAGADA»,
«Recordar pago», «Reenviar por WhatsApp», «Enlace de pago» y «Cancelar cobro».

### Qué cambia

- `jobNextAction.js`: una anulada no se recuerda, y no tapa a la pendiente que venga detrás. Lo leen la ficha y la lista de Trabajos.
- `jobDetailView.js`: la fila de una anulada no ofrece ninguna acción, igual que la ficha de factura (`invoiceActionsRegistry.js`,
  columna `annulled`).
- Pendiente, vencida y pagada ofrecen lo mismo que antes. **Ningún texto nuevo.**

### Lo que queda fuera

- La original rectificada con R1: se decide con el dato que dé S1 en el ticket.
- El enlace de pago que el cliente ya tenga de una factura que luego se anula: contado en SCRUM-2190.

### Aceptación → dónde se ve

| aceptación | dónde se ve |
|---|---|
| Con una anulada, las dos rutas contestan error, no crean cobro y no llaman a WhatsApp | NO HECHO → S1, SCRUM-2190 |
| Pendiente, vencida y pagada siguen igual | `tests/scrum2190b-anulada-no-se-cobra-ni-se-recuerda.test.mjs`, caso ④ |
| La pantalla no ofrece esas acciones en una anulada | el mismo, casos ① y ② |
| Pruebas que fallan antes del arreglo | casos ① y ②, en rojo sin el arreglo |

## SCRUM-2190c — Una original rectificada por el importe entero no se debe

**Puesto:** S1 · **Rama:** `scrum-2190c-bloque-dinero` · 24-dic-2026
**Medido contra:** `origin/main` = `3a0520fd146e920a5abd1de84b3e79880fa1bdcb` · 2026-12-24T03:01:03Z
A9: sin fallo que generalice — la consulta de lo pendiente miraba solo el estado, y rectificar no lo cambia.
Mutaciones: catálogo → `tests/scrum2190c-rectificada-entera-no-se-debe.test.mjs`

Decidido por el orquestador (24-dic, delegación de SCRUM-1656 c.21978). **«Entera»** es una R1 pagada, del mismo
negocio, por el total de la original en negativo, o por el de su propio desglose negado (SCRUM-1763: 15,13 → −15,12).

| Original de 121 € sin cobrar | Antes | Con R1 entera | Con R1 parcial (−40) |
|---|---|---|---|
| Pendiente en Inicio, ficha, resumen semanal e informe | 121 | 0 | 121, como antes |
| Globo del operario y lista de Facturas «pendientes» | sale | no sale | sale, como antes |
| Lista de Facturas «todas» | sale | sale | sale |
| Recordatorio automático (7 y 14 días) | sale | no sale | sale, como antes |
| Recordar a mano | WhatsApp | 409 `invoice_rectified`, sin WhatsApp | WhatsApp, como antes |

La factura no se toca: conserva su estado. YaQu no emite rectificativas parciales; su única ruta va por el total.

**Lo cobrado** (commit aparte). La R1 nace pagada y en negativo, así que ya restaba 121 € de lo cobrado aunque la
original no se hubiera cobrado. Ahora no resta mientras su original siga sin cobrar; cobrada, antes o después de la R1,
resta como siempre. Vale para Inicio, ficha del cliente, resumen semanal e informes. Parcial: igual que antes.
Exportaciones, libros, métricas de equipo y emisión: sin tocar. Prueba: `tests/scrum2190c-la-r1-no-resta-lo-no-cobrado.test.mjs`.

**Qué lee la persona** si pulsa «Recordar pago» en una de éstas: «Error al enviar el recordatorio.» en la factura y en la
fila del trabajo, o «No se pudo completar la acción» en el botón principal del trabajo. Son los avisos que ya había, los
mismos que con una anulada; el código no se enseña. Ningún texto nuevo.

**Para S3:** en +qa no hay ninguna R1 por el importe entero y no se emite para probar. Se mira en yaqu.app que Inicio,
una ficha de cliente e Informes dan las mismas cifras que antes, y que la lista «pendientes» no cambia. El caso con R1 se
simula en el navegador o vale por las pruebas.

| Aceptación | Dónde se ve |
|---|---|
| Con R1 entera: ni pendiente, ni en la lista «pendientes», ni se recuerda | `tests/scrum2190c-rectificada-entera-no-se-debe.test.mjs` |
| R1 parcial, de otro negocio o sin pagar: como antes | el mismo y `tests/scrum2190c-la-r1-no-resta-lo-no-cobrado.test.mjs` |
| La R1 no resta de lo cobrado mientras su original siga sin cobrar | el segundo |
| Reenviar por WhatsApp y página de pago de una rectificada | NO HECHO aquí → SCRUM-2190d |

## SCRUM-2190d — Una rectificada por el importe entero no se reenvía ni se paga

**Puesto:** S1 · **Rama:** `scrum-2190d-rectificada-no-se-paga` · 24-dic-2026
**Medido contra:** `origin/main` = `30528cce9724cdf48442ffbec9b6276f0ecb4f75` · 2026-12-24T04:44:31Z
A9: sin fallo que generalice — faltaban por preguntar dos puertas de las que 2190c ya declaró pendientes.
Mutaciones: catálogo → `tests/scrum2190d-rectificada-entera-no-se-paga.test.mjs`

Mismo camino que la anulada. «Entera» es lo que ya decidió 2190c (`rectificadaEntera.ts`).

| Original sin cobrar | Antes | Con R1 entera | Con R1 parcial |
|---|---|---|---|
| Reenviar por WhatsApp | creaba el cobro y lo mandaba | 409 `invoice_rectified`, sin cobro ni WhatsApp | como antes |
| `/pay/invoice`, `/pay/card`, `/pay/bank`, `/pay/bizum`, `/pay/mp` y `/recibo` pendiente | dejaban pagar | el 404 de la anulada | como antes |
| «Pagar» en el bot | la ofrecía | no la ofrece (comparte la pregunta; `whatsappBot` sin tocar) | como antes |

**La R1 copia el presupuesto de su original y nace pagada y sin cobro**, así que mantenía vivo el pago: no cuenta como
viva. Tampoco cierra nada ella sola: si la rectificada se cobraba por otro cobro del mismo presupuesto, éste se sigue
pagando. Una original ya cobrada se reenvía como siempre.

**Qué lee el profesional** al reenviar: la ficha pintaba el código del error. Ahora la ruta manda su frase, una para la
anulada y otra para la rectificada (ficha en `docs/microcopy/`). El código del error no cambia ni la pantalla se toca.

**Lo que no cambia:** enviarla por correo sigue mandando el documento, igual que con una anulada. Un pago que ya llegó
no se esconde. No se toca ni el código que emite ni el que anula.

Doce pruebas de otras tareas tenían un doble de la base sin `findMany`: se les añade, sin cambiar lo que exigen. El del bot (2191b) aprende la pregunta nueva.

| Aceptación | Dónde se ve |
|---|---|
| Con R1 entera no se reenvía pidiendo el pago | `tests/scrum2190d-rectificada-entera-no-se-paga.test.mjs` |
| Su página no deja pagar, por ninguna de las seis puertas | `tests/scrum2191-anulada-no-se-paga.test.mjs` |
| Parcial, de otro negocio, cobrada o con otra factura viva: como antes | el primero |
| Pruebas que fallan antes del arreglo | 9 de 24 en rojo |
| Comprobado en yaqu.app | NO HECHO → en +qa no hay R1 y no se emite para probar |

## SCRUM-2190e · S2 · lo que ya no se cobra no ofrece copiar el enlace ni reintentar

**Medido contra:** `origin/main` = `5d961faea3dc062d712c11bca036562fc12b9f70` · 2026-12-24T05:41:56Z (hora de GitHub).

A9: sin fallo que generalice — es el resto que vio S3 al mirar 2190d (c.24755).

Mutaciones: catálogo → `tests/scrum2190e-sin-copiar-ni-reintentar.test.mjs`

**Skill UI:** cargada

**Qué pasaba.** Al reenviar una factura anulada, o rectificada por el importe entero, el servidor contesta «ya no hay nada
que cobrar». Debajo seguían «Copiar enlace», que lleva a una página que no se abre, y «Reintentar WhatsApp».

**Qué cambia** (decidido por el orquestador por delegación, c.24762). Con ese rechazo, la barra solo deja «Enviar por email».
Vale en la ficha de la factura y en la del trabajo. Lo decide lo que contesta el servidor, porque la pantalla no recibe el
importe de la rectificativa y no puede saber si es por el total. Ficheros: `public/dashboard/js/api.js`,
`public/dashboard/js/invoiceDetailView.js` y `public/dashboard/js/jobDetailView.js`. Ni un texto nuevo; las peticiones no cambian.

**Lo que queda.** Si el reenvío falla por la red, no hay respuesta y salen las tres opciones de siempre: al reintentar, el
servidor contesta y desaparecen. Y en la ficha del trabajo, el «Enlace de pago» del menú de una rectificada entera sigue: no
está en esta decisión.

| aceptación | dónde se ve |
|---|---|
| Anulada o rectificada entera: sin copiar ni reintentar, con el correo | `tests/scrum2190e-sin-copiar-ni-reintentar.test.mjs`, los dos primeros casos |
| En las demás no cambia nada | los dos controles de la misma prueba |
| Visto en yaqu.app | NO HECHO → S3, al servirse |
## SCRUM-2190f — La ficha del trabajo sabe que una factura está rectificada por el total (servidor)

**Puesto:** S1 · **Rama:** `scrum-2190f-la-ficha-sabe-que-esta-rectificada` · 24-dic-2026
**Medido contra:** `origin/main` = `3b45ddc1155f99d52bd378df32bc7ed39589fb5f` · 2026-12-24T06:00:55Z
A9: sin fallo que generalice — era un dato que la ficha no recibía.
Mutaciones: catálogo → `tests/scrum2190f-la-ficha-sabe-que-esta-rectificada.test.mjs`

- Cada factura de `GET /admin/jobs/:id` lleva `rectificadaPorElTotal`: `true` solo si sigue sin cobrar y una R1 pagada
  del mismo negocio se llevó su importe entero. Sale de `rectificadasSinCobrar`; no hay otra copia de la regla.
- Una rectificación parcial, una factura ya cobrada, la propia R1 y una normal dan `false`.
- Solo lectura, una consulta más, y ninguna si todo lo del trabajo está cobrado.
- **Se toca una prueba que ya existía**, `tests/scrum2016c-facturas-de-albaran-en-la-ficha.test.mjs`, autorizado por el
  orquestador el 24-dic-2026: enseñar a su base de mentira a leer un filtro no cambia lo que la prueba exige. Solo
  `casa()` aprende `rectifies: { is: {…} }`; ninguna aserción, cifra ni dato cambia, lo desconocido sigue lanzando y un
  caso nuevo lo prueba.

| aceptación | dónde se ve |
|---|---|
| La ficha recibe el dato | `tests/scrum2190f-la-ficha-sabe-que-esta-rectificada.test.mjs` |
| «Enlace de pago» fuera del menú | NO HECHO → S2 (SCRUM-2190 c.24769) |

## SCRUM-2190g · S2 · sin «Enlace de pago» en una factura rectificada por el total

**Medido contra:** `origin/main` = `d114d27220c9a9da397e7e41eea7a66eb54d3bfb` · 2026-12-24T06:36:04Z (hora de GitHub).

A9: sin fallo que generalice — es la mitad de pantalla que SCRUM-2190f dejó escrita.

Mutaciones: catálogo → `tests/scrum2190g-sin-enlace-de-pago-en-la-rectificada.test.mjs`

**Skill UI:** cargada

**Qué pasaba.** En el trabajo, el menú de una factura rectificada por su importe entero seguía ofreciendo «Enlace de pago»,
aunque esa página ya contesta 404 (SCRUM-2190d).

**Qué cambia.** En `public/dashboard/js/jobDetailView.js`, el enlace no se pinta si el servidor dice `rectificadaPorElTotal`,
ni para el administrador ni para el técnico. Si el campo falta, como siempre. Ni un texto nuevo. Fotos a 390 y 1280, con su
control: en la rectificada quedan «Recordar pago», «Reenviar por WhatsApp» y «Cancelar cobro».

**Lo que queda, sin tocar.** Las demás acciones de esa fila siguen: qué hace el servidor con cada una se ha pasado al orquestador.

| aceptación | dónde se ve |
|---|---|
| Rectificada por el total: sin «Enlace de pago» | `tests/scrum2190g-sin-enlace-de-pago-en-la-rectificada.test.mjs`, caso 1 |
| Sin el campo, como hoy | la misma prueba, caso 2 |
| Visto en yaqu.app | NO HECHO → S3, al servirse |

## SCRUM-2190h · S2 · el trabajo ya no ofrece cobrar una factura rectificada por el total

**Medido contra:** `origin/main` = `09c4b48c0d10a02a88a134f3f564f28f2e892329` · 2026-12-24T07:01:41Z (hora de GitHub).

A9: sin fallo que generalice — es la mitad de pantalla que quedaba de la 2190g.

Mutaciones: catálogo → `tests/scrum2190h-la-rectificada-ya-no-se-cobra.test.mjs`

**Skill UI:** cargada

**Qué cambia.** Si el servidor dice que una rectificativa se llevó el importe entero (`rectificadaPorElTotal`), la fila de esa
factura en `public/dashboard/js/jobDetailView.js` deja de ofrecer «Marcar como PAGADA», «Recordar pago» y «Reenviar por
WhatsApp», y ya no pregunta cómo ni cuándo se cobró. Se quedan «Cancelar cobro» y «Confirmar Bizum recibido». El botón
principal (`public/dashboard/js/jobNextAction.js`) tampoco propone recordarla. Sin textos nuevos. Decidido por el
orquestador, no por Luis (SCRUM-2190 c.24806).

**De qué depende.** La ficha del trabajo ya recibe el campo. La lista de Trabajos no, hasta la 2190j de la S1: mientras, su
botón principal sigue como estaba. *(24-dic: la 2190j ya está en `main`.)*

| aceptación | dónde se ve |
|---|---|
| Fuera las tres acciones; se quedan las dos | `tests/scrum2190h-la-rectificada-ya-no-se-cobra.test.mjs`, casos 1 a 3 |
| El botón principal no la recuerda | la misma prueba, caso 4 |
| En la lista de Trabajos | el servidor ya manda el campo (2190j, servida); la pantalla lee el mismo `jobNextAction` |
| Visto en yaqu.app | NO HECHO → S3, al servirse |

**Permiso.** Luis, en la ventana del orquestador, 2026-12-24T12:34:01Z (uuid 06b71c42-a8b8-41cf-b4e9-d72d85ca0d5f): «sí, sube los
cuatro arreglos pequeños de facturas y cambia esas pruebas: mensajes al anular y rectificar, nombre del cliente en la copia de
datos, por qué no entra un presupuesto, y los botones de la rectificada». Aquí, la última parte.

**Dos casos de `tests/scrum2190g-sin-enlace-de-pago-en-la-rectificada.test.mjs` cambian, con ese permiso.** Exigían los botones
que se quitan. El 1 comprueba que ve la fila buscando «Cancelar cobro», no «Reenviar por WhatsApp». El 3 espera la lista de
siempre menos «Enlace de pago», «Marcar como PAGADA», «Recordar pago» y «Reenviar por WhatsApp», con la misma comparación exacta.

## SCRUM-2190i — Una rectificada por el importe entero no se marca como cobrada

**Medido contra:** `origin/main` = `6188c46754ad2059cd17badd708dd945c1ebab68` · 2026-12-24T06:44:35Z (hora de GitHub).

A9: sin fallo que generalice — es la misma regla de 2190c y 2190d en las dos puertas que faltaban.

Mutaciones: catálogo → `tests/scrum2190i-rectificada-no-se-marca-cobrada.test.mjs`

**Medido en un Postgres desechable** con `docs/master/evidencias/SCRUM-2190/marcar-cobrada-anulada-y-rectificada.mjs`:
un trabajo de 121 €, su factura y su cobro pendientes.

| puerta | factura | antes | ahora |
|---|---|---|---|
| `PUT /admin/invoices/:id/status` | anulada | 409 `unpay_not_allowed`; nada cambia | igual |
| `PUT /admin/invoices/:id/status` | rectificada por el total | 200: factura y cobro pasan a `paid` y se apunta un cobro de 121 € | 409 `invoice_rectified`; nada cambia |
| `POST /admin/invoices/bulk-paid` | anulada | se salta (`updated: 0`) | igual |
| `POST /admin/invoices/bulk-paid` | rectificada por el total | se marca, con su cobro y su apunte | se salta (`updated: 0`) |
| las dos | rectificada en parte, o sin rectificar | se cobra | igual |

La regla es `rectificadasSinCobrar`, sin copia. El `message` del 409 es el literal firmado de 2190d (c.24771), ahora en
una constante. Decisión del orquestador, por delegación: se comporta igual que la anulada, en las dos puertas.

Un pago que YA entró se sigue registrando por sus puertas (`confirm-bizum` y los webhooks), que no pasan por aquí.

**Visto de paso, sin tocar:** `bulk-paid` no recalcula lo cobrado del trabajo. En el control, la factura y el cobro quedan
`paid` y el trabajo sigue en 0 € cobrados; de una en una sí sube a 121 €.

**No hecho:** los botones de la pantalla son de la S2 (2190h). No se ha visto en yaqu.app.

## SCRUM-2190j · S1 · la lista de Trabajos y la ficha de la factura dicen `rectificadaPorElTotal`

**Medido contra:** `origin/main` = `09c4b48c0d10a02a88a134f3f564f28f2e892329` · 2026-12-24T07:07:29Z (hora de GitHub).

A9: sin fallo que generalice — es el campo de SCRUM-2190f llevado a las otras dos pantallas.

Mutaciones: catálogo → `tests/scrum2190j-la-lista-y-la-factura-lo-dicen.test.mjs`

**Qué pasaba.** Solo la ficha del trabajo sabía que una factura está rectificada por el importe entero. La lista de Trabajos
y la ficha de la factura no lo sabían, y podían ofrecer cobrar lo que ya no se debe.

**Qué cambia.** `GET /admin/jobs` lo manda en cada `invoices[]`, y también lo que contestan crear y editar un trabajo;
`GET /admin/invoices/:id` lo manda en la raíz. Es la regla de `rectificadasSinCobrar`, no otra copia. Solo lectura.

**Cuántas consultas.** La lista hace UNA para todos los trabajos. La ficha del trabajo sigue haciendo una, y ninguna si todo
está cobrado: el serializador y el detalle comparten la lectura de la petición (`rectificadasDelTrabajo`). La ficha de la
factura hace una, y ninguna si está cobrada. Al operario `invoices` le sigue llegando vacío.

| aceptación | dónde se ve |
|---|---|
| La lista lo dice, sin consulta por fila | `tests/scrum2190j-la-lista-y-la-factura-lo-dicen.test.mjs`, casos 1, 2 y 3 |
| La ficha de la factura lo dice | la misma prueba, caso 4 |
| Lo que hace la pantalla con el campo | NO HECHO → S2 (SCRUM-2190h) |

## SCRUM-2190l — Marcar cobradas por lote recalcula lo cobrado del trabajo

**Medido contra:** `origin/main` = `9f6fcdcb9f81f4ab6b3b194d7ed93dfd4b1c151e` · 2026-12-24T07:23:18Z (hora de GitHub).

A9: sin fallo que generalice — son dos puertas para lo mismo y a una le faltaba el último paso; ahora las dos usan la misma función.

Mutaciones: catálogo → `tests/scrum2190l-lote-recalcula-el-trabajo.test.mjs`

**Medido en un Postgres desechable** con `docs/master/evidencias/SCRUM-2190/marcar-cobrada-anulada-y-rectificada.mjs`:

| puerta | «Cobrado» del trabajo, antes | ahora |
|---|---|---|
| `PUT /admin/invoices/:id/status`, factura de 121 € | 121 € | igual |
| `POST /admin/invoices/bulk-paid`, factura de 121 € | 0 € | 121 € |
| `POST /admin/invoices/bulk-paid`, con una R1 de −40 € | sin medir | 81 €, lo mismo que de una en una |
| las dos, anulada o rectificada por el total | 0 € | igual |

En `job.service.ts` se separa «a qué trabajos toca esta factura» de «recalcular». Las funciones que ya existían conservan
su firma, y `recalcJobCobradoForInvoices` junta los trabajos del lote y recalcula cada uno UNA vez. Si una factura no se
puede atar a su trabajo, o un trabajo falla, los demás siguen y las facturas quedan cobradas.

**Cuatro mutaciones reancladas** (3 en `scrum2016-cobrado-del-trabajo`, 1 en `scrum2016c-cobrado-de-albaran`): su texto
apuntaba a líneas que este cambio movió. Visto bueno del orquestador antes de tocarlas. Cada una apaga lo mismo que antes,
no cambia ninguna aserción ni cifra, y las 19 de los dos ficheros mueren en el fichero real.

**Los trabajos ya guardados con la cifra mal no se tocan** (decisión del orquestador): cada uno se corrige con el siguiente
cobro. Si hiciera falta, está `scripts/recalcular-cobrado-2016.mjs`: corre dentro de Railway, en seco por defecto, y
excluye la 47. Hoy su población no incluye las facturas de presupuesto, que son las del lote: habría que ampliarla.

**No hecho:** no se ha visto en yaqu.app.
## SCRUM-2190m · S2 · la ficha de la factura no reclama una rectificada por el total

**Medido contra:** `origin/main` = `72a703e392a56c0cf7b0a3d847d23691db762ee2` · 2026-12-24T08:03:23Z (hora de GitHub).

**Skill UI:** cargada

A9: sin fallo que generalice — es el criterio de SCRUM-2190g llevado a la ficha de la factura.

Mutaciones: catálogo → `tests/scrum2190m-la-ficha-no-reclama-la-rectificada.test.mjs`

**Qué pasaba.** Con `rectificadaPorElTotal` en la respuesta (2190j), la ficha de la factura seguía ofreciendo «Enviar
recordatorio de pago», «Enviar por WhatsApp» y «Marcar como cobrada». El servidor rechaza las tres.

**Qué cambia** (criterio: c.24806). Esas tres no se ofrecen. Se quedan «Cancelar cobro» y «Cobrar por Bizum». Lo decide
`destinoDeAccionFactura` (`invoiceAccion.js`); la tabla de acciones no cambia, ni ningún texto.

- **Sin teléfono** el WhatsApp no pasa por la tabla: va dentro del aviso «no tiene teléfono». Ese aviso tampoco sale.
- **Sin Bizum** no queda botón principal: «Descargar PDF» y el «⋯», igual que en una anulada.

| aceptación | dónde se ve |
|---|---|
| Rectificada por el total, pendiente o vencida: ninguna de las tres, y «Cancelar cobro» sigue | caso ① |
| Normal y rectificada EN PARTE: lo de siempre | caso ② |
| Con Bizum encendido se puede apuntar el que entró | caso ③ |
| Sin teléfono, con correo o sin él | caso ④ |

**No hecho:** «Enviar por correo» y «Anular factura…» se siguen ofreciendo en la rectificada por el total: el encargo no los
nombra. Sin fotos y sin ver en yaqu.app.
