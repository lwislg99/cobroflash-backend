# SCRUM-2049 · Los envíos de WhatsApp, de principio a fin, antes de vender

## SCRUM-2049 · S1 · inventario, siete arreglos y prueba real · rama `scrum-2049-whatsapp-de-punta-a-punta`

**Medido contra:** `origin/main` = `46b22b525c9139b1364e08f22084e86fabd04a52` · 2026-12-13T13:41:39Z

Versión: 5.0

A9: sin fallo que generalice — una expresión regular que sobraba la dio `scrum1325` antes del commit, y el choque del doble apunte lo enseñó el propio test de punta a punta contra Postgres.

Mutaciones: catálogo → `tests/scrum2049-ventana-con-solo-movil.test.mjs`, `tests/scrum2049-aviso-que-falla-tarde.test.mjs`, `tests/scrum2049-ventana-un-solo-apunte.test.mjs`, `tests/scrum1912-recordatorio-en-franja.test.mjs`, `tests/scrum2049-pago-y-recibo-con-marcador.test.mjs`, `tests/scrum2049-nombre-que-firma.test.mjs`, `tests/scrum2049-nombre-que-firma-factura.test.mjs`

**Permiso de subida:** WhatsApp no entra en el permiso fijo. El fundador, tarjeta `go-push-2049`, 2026-12-13T13:53:04Z, botón
«sube»: «si subelo cuando este».

### Excepción de carril (§3.4)

El canal de WhatsApp es del equipo J (`dos-equipos.md`). El fundador, en la tarjeta `carril-whatsapp-javier`,
2026-12-13T13:25:10Z: «nada vamos a cogerlo nosotros de momento cuento este javier lo seguirá él». Lo trasladó el
orquestador, que después incluyó también el cuarto arreglo (D4) y el quinto (D5, misma familia de enlaces).

### Para J2 · lo que se ha cambiado en vuestros ficheros

| | Qué pasaba | Qué se ha hecho | Fichero | Commit |
|---|---|---|---|---|
| D1 | Un cliente con **solo móvil** nos escribía y su ventana de 24 h no se abría: siempre plantilla de pago, y lo que solo va por ventana (reseña, adicional) no salía | Se busca por `phone` y `mobile`, y cuenta solo si es el número AL QUE SE LE ESCRIBE (`canalDeWhatsApp`) | `messaging/domain/whatsappLog.service.ts` | `44bcaa28d` |
| D2 | Aviso al profesional: si Meta acepta el texto y falla DESPUÉS por el webhook (131047), la plantilla no salía y el aviso se perdía | Se recuerda en memoria cómo repetirlo con `merchant_alert_es`, una sola vez y solo con 131047 | `integrations/whatsappNotifications.ts`, `messaging/domain/whatsappLog.service.ts`, nuevo `messaging/domain/rescateDeAvisos.ts` | `2b5775426` |
| D3 (SCRUM-1912) | El recordatorio de presupuestos salía a cualquier hora de la noche | Solo de 09:00 a 21:00 del negocio (J6), con `isQuietHours`. Lo de la noche sale en la primera pasada de las 9 | `quotes/domain/reminder.service.ts` (es de S1, no vuestro) | `da6aa47bd` |
| D4 | Lo que salía por la ventana con botón se apuntaba dos veces; ganaba la fila SIN cliente ni documento | El éxito lo apunta solo `sendWhatsAppWindowFirst` (`elExitoLoApunta`) | `integrations/whatsapp.ts` | `bfb7c3395` |
| D5 | El botón «Pagar ahora» y el «Ver documento» daban **404**: Meta manda `/pay/invoice/%7B%7B1%7D%7D<token>` y `/recibo/%7B%7B1%7D%7D<token>`, y las dos rutas buscaban el token sin limpiar | `parseToken`, como ya hacían el presupuesto y la firma. Solo el token: ni importe, ni estado, ni cobro | `billing/app/routes/payInvoice.routes.ts`, `billing/app/routes/receipt.routes.ts` | `3c41083fe` |
| D6 | El primer envío del presupuesto firmaba con la razón social y su recordatorio con el nombre comercial | Los dos, con el nombre comercial; si no está guardado, la razón social. Cambia el valor de la variable, no el texto de la plantilla | `quotes/domain/sendQuote.service.ts`, `quotes/domain/reminder.service.ts`, nuevo `core/contacto/nombreQueFirma.ts` (son de S1, no vuestros) | `18adedf2c` |
| D7 | En la factura, lo mismo: el primer envío con la razón social y sus recordatorios (7 y 14 días, y el botón) con el nombre comercial | El mismo criterio y la misma función que D6. Solo el mensaje: ni PDF, ni registro, ni XML | `billing/domain/invoiceWhatsApp.service.ts`, `billing/domain/invoiceReminder.service.ts`, `system/app/routes/invoicesAdmin.routes.ts` | el de este tramo |

`whatsappIncoming.routes.ts` y `botFlow.service.ts` no se han tocado: los lleva el PR #3653.

El rojo de D4, antes del arreglo (`scrum2049-ventana-un-solo-apunte`):

```
not ok 1 - por la ventana con botón: UNA fila, con su cliente y su documento
    +   customerId: null,        -   customerId: 55,
    +   relatedId: null,         -   relatedId: 7,
    +   relatedType: null,       -   relatedType: 'quote',
    +   templateName: null       -   templateName: 'quote_decision_es',
ok 2 - el botón-enlace suelto (la reseña) sigue dejando su fila
```

Contra Postgres local, antes: la fila sin cliente en 3 de 3 pasadas. Después: con cliente y presupuesto en 3 de 3.

El rojo de D5 (`scrum2049-pago-y-recibo-con-marcador`), con la URL literal de Meta contra `dist/app.js`:

```
not ok 1 - /pay/invoice/ con el marcador de Meta delante abre el cobro (antes: 404)   expected: 200  actual: 404
not ok 2 - /recibo/ con el marcador de Meta delante abre el cobro (antes: 404)        expected: 200  actual: 404
ok 3 - CONTROL · /pay/invoice/ con el enlace limpio abre igual
ok 4 - CONTROL · /recibo/ con el enlace limpio abre igual
```

`/recibo/:token/pdf` y `/recibo/:token/feedback` siguen sin limpiar: solo se llega a ellas desde los enlaces de la
página, que ya salen limpios.

D6 lo decidió el fundador en la tarjeta `go-push-2049`, 2026-12-13T13:48:17Z, a «Yo pondría el nombre comercial»: «1 hazlo
como dices tú». Lo trasladó el orquestador. Su rojo (`scrum2049-nombre-que-firma`):

```
not ok 1 - los dos firman con el nombre comercial, por plantilla           expected: 'Reformas Comercial 2049'  actual: 'Razón Social 2049 SL'
not ok 3 - sin nombre comercial guardado, los dos firman con la razón social   expected: 'Razón Social 2049 SL'  actual: 'Tu proveedor'
```

D7 lo extendió el orquestador el 13-dic-2026, con el límite de no tocar la emisión. Su rojo (`scrum2049-nombre-que-firma-factura`):

```
not ok 1 - los tres firman con el nombre comercial, por plantilla              expected: 'Reformas Comercial 2049'  actual: 'Razón Social 2049 SL'
not ok 3 - sin nombre comercial guardado, los tres firman con la razón social   expected: 'Razón Social 2049 SL'  actual: 'tu proveedor'
```

### Inventario: qué se manda hoy

Población: las llamadas a `sendWhatsApp*`, `sendPaymentConfirmationInvoice` y `notifyMerchant*` en `src/`, leídas a mano.
«Ventana» = si el cliente escribió en las últimas 24 h sale gratis y sin plantilla. El estado en Meta está **leído por el
MCP oficial de WhatsApp el 13-dic-2026**, solo lectura: no se creó, editó ni envió nada.

| Envío | Plantilla | En Meta (13-dic) | ¿Probado? |
|---|---|---|---|
| Presupuesto al cliente | `quote_decision_es` (o ventana) | aprobada, Utility | **Real: entregado** 13-dic (fila 460). Ventana: en local |
| Recordatorio de presupuesto, 24 h | `quote_decision_es` | aprobada, Utility | En local. El real saldrá solo el 14-dic a las 14:00Z |
| Factura / enlace de pago | `payment_request_es` (o ventana) | aprobada, Utility | Real: entregado 2-dic (fila 458) |
| Recordatorio de cobro, 7 y 14 días | `payment_request_es` (o ventana) | aprobada, Utility | 7 días, real: entregado 10-dic (fila 459). 14 días: sin prueba real |
| Pago confirmado | `payment_confirmation_invoice_es` (o ventana) | aprobada, Utility | Solo en local |
| Reseña tras el pago | ninguna: solo ventana | — | Solo en local |
| Aviso al profesional | texto; si falla, `merchant_alert_es` | aprobada, Utility | Solo en local: el número del negocio de QA es inventado |
| Albarán para firmar | `albaran_para_firmar_es` (o ventana) | aprobada, Utility | Real: entregado 18-oct (fila 453) |
| Albarán ya firmado (PDF) | `albaran_firmado_es` | aprobada, Utility | Solo en local |
| Mantenimiento al profesional | ninguna: solo ventana | — | Solo en local (`maintenance_proposal_es` sigue sin conectar) |
| Respuestas del bot | ninguna: contesta a quien escribe | — | Solo en local |

`payment_confirmation_es` existe (aprobada, Utility) y no la manda nadie (SCRUM-1596b).

**El `{{1}}` de más.** Las cuatro con enlace guardan en Meta `https://yaqu.app/<ruta>/%7B%7B1%7D%7D{{1}}`. Es la causa
de SCRUM-1632, hasta hoy sin confirmar. Con D5 las cuatro rutas lo aguantan. «Entregado» en la tabla dice que llegó el
mensaje, no que el botón abriera: por lo que dice el código, el de `payment_request_es` daba 404.

### Prueba real en la cuenta de QA

Autorización del orquestador (13-dic): solo el cliente #83, máximo 6 mensajes, nada a otro número. **Gastados: 1.**

| Qué | Cuándo | Identificador | Resultado |
|---|---|---|---|
| Presupuesto #20 (id 228, 12,10 €), `quote_decision_es` | 2026-12-13T13:20:38Z | fila 460 de `whatsapp_messages`; el `wamid` no lo enseña ninguna ruta del panel | `delivered` |

La página del enlace contesta 200 y enseña el presupuesto. Se usó `evidencias/SCRUM-2049/envio-qa.mjs`.
**El presupuesto #20 NO se acepta, ni desde el móvil:** la cuenta 46 está en modo fiscal y en QA nadie emite facturas.

### Aceptación → dónde se ve

| Aceptación | Dónde |
|---|---|
| Inventario envío → plantilla → Meta → probado | La tabla de arriba |
| Presupuesto → WhatsApp con botón | Real, fila 460 |
| Abrir → firmar → aviso al profesional | `tests/scrum2049-presupuesto-de-punta-a-punta.test.mjs`: por HTTP, con Postgres y WhatsApp en dry-run |
| Firma a distancia del albarán | `tests/scrum49-firma-remota.test.mjs`, corrido contra Postgres local |
| Cada recordatorio | Presupuesto: `scrum1586` y `scrum1912`. Cobro: `scrum1509j` y la fila 459 real |
| Lo que falla, arreglado y con test | La tabla «Para J2» |
| Plantillas | `evidencias/SCRUM-2049/plantillas-meta.json`: cotejadas con el código (variables, botón, cabecera) y con la spec (texto) |

### Queda abierto

1. **La aceptación real de punta a punta** espera una cuenta de QA sin modo fiscal (la lleva el orquestador).
2. **La franja sale mal si el negocio no tiene zona.** `zonaDelMerchant` da UTC cuando falta, y ninguna ruta la escribe:
   para un negocio español sin zona, «09:00-21:00» son las 10:00-22:00 en invierno y las 11:00-23:00 en verano. Es mejor
   que las 24 h de antes, pero no es J6. UTC es la decisión A del fundador (SCRUM-643): no se toca aquí.
3. **PENDIENTE para cuando se abra el carril de cobros: el «pago confirmado» sigue firmando con la razón social.** Es el valor
   `businessName` en `src/modules/billing/app/routes/psp.routes.ts:339` y `src/modules/billing/app/routes/mpWebhook.routes.ts:217`
   (`legalName || name`); tendría que ser `nombreQueFirma(merchant)`, como D6 y D7. No se toca aquí porque los dos ficheros son
   flujo de cobro y emisión en producción: STOP del fundador (decisión del orquestador, 13-dic-2026). El albarán también firma
   con la razón social, y nadie ha decidido cambiarlo.
4. **Se recuerda un presupuesto archivado** si sigue «enviado». SCRUM-1917 dice que archivar solo lo quita de la lista, así
   que se deja: es una decisión de producto.
5. **Un mensaje que Meta no entrega (131026) gasta el tope de 3 al día** del cliente: visto el 18-oct (filas 451-454).
6. **D2 vive en memoria:** si el servidor se reinicia en los segundos entre el envío y el fallo, ese aviso se pierde como
   antes. Guardarlo pediría una columna. Que Meta mande el 131047 por el webhook está en su documentación; en nuestra
   cuenta no se ha visto.
7. **Meta:** quitar el `{{1}}` de más en las cuatro URL. Pide el sí del fundador y nueva revisión de Meta.
   (P3-3, pasar a Utility, está hecho y cerrado en `docs/BUGS.md`.)
8. **La skill `yaqu-wa-templates`** lista 5 plantillas (son 7) y dice que la URL del botón termina en `/{{1}}`, que es la
   regla retirada en SCRUM-1632. La spec ya está al día.

### Tests tocados que no son nuevos

- `scrum529`: su cliente de mentira no llevaba el número que decía tener; se le añade. Lo que comprueba no cambia.
- `scrum1586` y `scrum1915`: la hora del recordatorio se fija a mediodía, para que no dependan de cuándo se corren.
- `scrum419`: se declara el test nuevo que pide Postgres.
- `scrum1532b`, `scrum1576`, `scrum1787q`, `scrum1787t`, `scrum1787u`, `scrum1800b` (D5): su token de mentira llevaba
  letras que no son hexadecimales y ningún token real las tiene (`randomBytes(16).toString('hex')`). Se pasa a
  hexadecimal; ninguna comprobación cambia. Mismo caso que `scrum68` en SCRUM-1632c (`ec7b9a5f4`).
