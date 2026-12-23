# Plantillas de WhatsApp (Meta Cloud API) — Fuente de verdad

Este documento es la **spec canónica** de las plantillas de WhatsApp de YaQu.
El código de envío (`src/integrations/whatsapp.ts` + los sitios que lo llaman)
debe coincidir **exactamente** con esto, y las plantillas creadas en
**Meta → WhatsApp Manager** deben crearse igual. Si algo cambia aquí, cambia en
los dos sitios.

## Inventario medido — LAS SIETE DEL CICLO

> **De dónde sale cada dato, para que el siguiente lector no tenga que fiarse:** los NOMBRES y
> la ESTRUCTURA salen de `src/integrations/whatsappTemplates.ts` (objeto `WA_TEMPLATES` y
> `WA_TEMPLATE_SPECS`), derivados por AST el **8-sep-2026** — no copiados a mano. El estado en
> Meta sale del inventario de **ROAD-51 en WhatsApp Manager, 19-ago-2026**, y por eso lleva su
> fecha: una foto sin fecha es una afirmación sin caducidad.
>
> 🔵 **Leído en Meta el 13-dic-2026 por el MCP oficial de WhatsApp (SCRUM-2049), solo lectura.** Las
> SIETE están **aprobadas y en categoría Utility**, en español; ninguna en Marketing, pausada ni
> rechazada. Variables, botones y cabeceras cuadran con `WA_TEMPLATE_SPECS`. Lo que está mal: las
> cuatro con enlace llevan un `{{1}}` de más en la URL (ver «Reglas comunes»).
>
> 🔴 **Este documento decía que `quote_decision_es` era «la ÚNICA plantilla del ciclo».** Lo era
> en el sentido de COSTE —la única que se paga con ventana-first— pero la frase se leyó como
> inventario y se citó así en tickets vivos (SCRUM-195) y en el propio código. Son siete.

| # | Plantilla | Constante | Vars | Botón URL | Cabecera PDF | La envía |
|---|-----------|-----------|:----:|:---------:|:------------:|----------|
| §1 | `quote_decision_es` | `quoteDecision` | 4 | sí | — | `quotes/domain/sendQuote.service.ts` · `quotes/domain/reminder.service.ts` |
| §2 | `payment_request_es` | `paymentRequest` | 4 | sí | — | `billing/domain/invoiceWhatsApp.service.ts` · `billing/domain/invoiceReminder.service.ts` · `system/app/routes/invoicesAdmin.routes.ts` |
| §3 | `payment_confirmation_es` | `paymentConfirmation` | 4 | — | — | **nadie** (builder de reserva; SCRUM-1596b) |
| §4 | `payment_confirmation_invoice_es` | `paymentConfirmationInvoice` | 4 | sí | — | `integrations/whatsappNotifications.ts` |
| §5 | `merchant_alert_es` | `merchantAlert` | 3 | — | — | `integrations/whatsappNotifications.ts` |
| §7 | `albaran_firmado_es` | `albaranFirmado` | 3 | — | **sí** | `jobs/domain/albaranWhatsApp.service.ts` |
| §8 | `albaran_para_firmar_es` | `albaranParaFirmar` | 3 | sí | — | `jobs/domain/albaranWhatsApp.service.ts` |

**Declaradas y NO conectadas** (no cuentan como del ciclo, y consta por qué):
- `maintenance_proposal_es` — **§6**, alta en Meta pendiente. Hoy la propuesta sale como mensaje
  interactivo de sesión; no hay envío de plantilla, así que J6 queda intacto (regla 28).
- `quote_reminder_es` — **no se usa** y no está en el código: el recordatorio de presupuesto
  reutiliza `quote_decision_es` a propósito (ver el aviso de §1).

**⚠️ DE META POR DEFECTO — NO SON NUESTRAS, no las cuentes:** `hello_world` y
`3p_direct_integration_test_template`. WhatsApp Manager las trae de fábrica. El inventario de
ROAD-51 vio **nueve** plantillas activas: estas dos más las siete de arriba. Quien vuelva a
contar en Meta y vea nueve, que no busque dos plantillas perdidas — son éstas.

> 🔒 **El trinquete:** `tests/scrum527-la-unica-que-eran-siete.test.mjs` deriva `WA_TEMPLATES`
> por AST y falla si alguna plantilla que el producto ENVÍA no aparece en este documento. La
> octava no podrá entrar en silencio, que es como entró la séptima.

---

## Reglas comunes
- **Categoría:** UTILITY
- **Idioma:** `es`
- **Variables:** numeradas (`{{1}}`, `{{2}}`…), en el orden indicado.
- **Botones URL dinámica — en WhatsApp Manager el campo URL se escribe SIN `{{1}}`:** «Tipo de
  URL: Dinámico» y, en el campo, la base acabada en `/` (p. ej. `https://yaqu.app/albaran/`). El
  código envía como parámetro del botón **solo el sufijo** (el token), no la URL completa.
  **Al terminar tiene que quedar UN SOLO `{{1}}`, al final.** Si hay un `{{1}}` escrito a mano en
  el campo, ése es el que sobra. Las cuatro con enlace (tabla de SCRUM-1632 c.21201):

  | plantilla | campo URL (Dinámico) | abre |
  | --- | --- | --- |
  | `albaran_para_firmar_es` | `https://yaqu.app/albaran/` | `/albaran/<token>` |
  | `quote_decision_es` | `https://yaqu.app/pay/quote/` | `/pay/quote/<token>` |
  | `payment_request_es` | `https://yaqu.app/pay/invoice/` | `/pay/invoice/<token>` |
  | `payment_confirmation_invoice_es` | `https://yaqu.app/recibo/` | `/recibo/<token>` |

  > ⚠️ **Por qué se corrigió esta regla (29-oct-2026, SCRUM-1632).** Hasta ese día decía «la URL
  > base termina en `/{{1}}`», y lo mismo decían la skill `yaqu-wa-templates` y
  > `SPEC_SCRUM47_ALBARAN_FIRMADO_WA.md:63,137`. Eso es lo que pide la **API** de Meta (en
  > `message_templates` el `url` lleva el `{{1}}` al final: «Supports 1 variable, appended to the
  > end of the URL string»), pero nosotros **no creamos plantillas por API**: no hay ni una llamada
  > a `message_templates` en el repo. Se dan de alta a mano en el **editor** de WhatsApp Manager, y
  > guías de terceros (Jotform y otras; **no Meta**) dicen que el editor añade él el `{{1}}` al
  > elegir «Dinámico». Si es así, escribirlo deja un `{{1}}` literal delante del token:
  > `/albaran/%7B%7B1%7D%7D<token>`, que es exactamente el enlace roto de SCRUM-1236 (18-oct) y
  > de **P3-1** (`docs/BUGS.md:1172`: `/pay/quote/{{1}}23` en junio, `/pay/invoice/{{1}}0` el
  > 22-jul). El «arreglo de raíz» de P3-1 (`BUGS.md:1174`) volvía a escribir la base con `{{1}}`.
  > Un arreglo cuyo camino por defecto sigue mal vuelve a crear el defecto.
  >
  > 🔴 **La prueba que vale:** mandar un mensaje real con la plantilla al móvil del fundador,
  > **mantener pulsado el botón → copiar el enlace** y pegarlo. Si lleva `%7B%7B1%7D%7D` (o
  > `{{1}}`), la plantilla está mal. **Abrir el panel y mirar NO vale:** es lo que se hizo en
  > julio (`docs/ERRORES_ASESOR.md` #3), se vio «dinámico y correcto» comparándolo con esta misma
  > regla, que pedía el `{{1}}`, y el defecto volvió.
  >
  > ❓ **Lo que sólo Meta resuelve, y no está verificado:** que el editor añada el `{{1}}` solo lo
  > dicen terceros; ninguna sesión ve el panel. La regla de «un solo `{{1}}`, al final» vale en
  > los dos casos; la prueba del móvil dice cuál es el nuestro.
  >
  > ✅ **Resuelto el 13-dic-2026 (SCRUM-2049, leído por MCP):** las cuatro guardan en Meta
  > `https://yaqu.app/<ruta>/%7B%7B1%7D%7D{{1}}`: el `{{1}}` escrito a mano más el que añade el
  > editor. Es la causa del enlace sucio. Editarlas exige el sí del fundador y nueva revisión de Meta.
  >
  > 🔵 **Decidido (SCRUM-1632 c.21220) y hecho en SCRUM-1632c:** el camino del presupuesto y el de
  > la firma (`albaranPublic.routes.ts`) toleran el `{{1}}` sobrante con `parseToken`
  > (`src/core/utils/utils.ts`). `/pay/invoice` y `/recibo`, desde el 13-dic-2026 (SCRUM-2049). Esto no cambia
  > la regla de arriba: con la plantilla bien, el enlace no trae nada que limpiar.
  >
  > ⛔ Editar una plantilla aprobada la manda otra vez a revisión de Meta y es STOP del fundador.
- El número de variables del cuerpo y de botones debe cuadrar **exacto** o Meta
  rechaza el envío (error #132000 / #132001).

---

## A5.1 — Auditoría de coste por ciclo (estrategia de ventana, Ola 5)

**La regla del dinero:** una plantilla se paga SIEMPRE; un mensaje dentro de la
**ventana de servicio de 24 h** (abierta por CUALQUIER mensaje entrante del cliente,
incluido el tap a un botón *quick reply*) cuesta **0 €**. Un botón de **URL no abre
ventana** (el cliente no envía nada); un **quick reply sí**.

Costes usados (España, constante J1 del código `WA_UTILITY_COST_ES`): plantilla
**Utility ~0,023 €** · mensaje en ventana **0 €**. Las siete son Utility (leído por MCP el
13-dic-2026, P3-3 cerrado); hasta entonces esta tabla contaba §4 y §5 como Marketing, ~0,06 €.

### El ciclo completo, mensaje a mensaje

| # | Momento | Mensaje | HOY (canal → coste) | CON VENTANA-FIRST (A5.2/A5.3) |
|---|---------|---------|---------------------|-------------------------------|
| 1 | Envío del presupuesto | `quote_decision_es` (§1) | Plantilla Utility → **0,023 €** | Igual: **la única que se PAGA** en el ciclo feliz — es la que abre la conversación, y las demás pasan a ventana. **NO es la única que existe: son SIETE** (ver «Inventario medido»). → 0,023 € |
| 2 | Recordatorio 24 h sin respuesta | `quote_decision_es` (§1, reuso) | Plantilla Utility → 0,023 € | Ventana si el cliente escribió/tocó botón (<24 h) → **0 €**; si no, plantilla |
| 3 | Aviso al PRO (aceptado/rechazado) | `merchant_alert_es` (§5) | Texto si ventana PRO abierta, si no plantilla Utility → 0–0,023 € | Igual (ya es ventana-first desde J1); el PRO que usa el bot casi siempre tiene ventana → **~0 €** |
| 4 | Cobro (enlace de pago) | `payment_request_es` (§2) | Plantilla Utility → 0,023 € | **Ventana-first**: texto con enlace si ventana abierta → **0 €**; plantilla solo si expiró |
| 5 | Recordatorios de cobro 7/14 d | `payment_request_es` (§2, reuso) | Plantilla Utility → 0,023 €/ud | Ventana-first (rara vez abierta a 7 días) → normalmente plantilla |
| 6 | Pago confirmado + recibo/reseña | `payment_confirmation_invoice_es` (§4) | Plantilla Utility → 0,023 € | **Ventana-first SIEMPRE** (A5.3): el pago llega minutos después de una interacción → texto con enlace `/recibo/:id` → **0 €** |
| 7 | Aviso al PRO (te ha pagado) | `merchant_alert_es` (§5) | Texto o plantilla Utility → 0–0,023 € | Igual que #3 → **~0 €** |
| — | Bot entrante (menú, pagar pendiente, solicitud) | listas/textos interactivos | Ventana SIEMPRE (responde a un entrante) → **0 €** | Igual → 0 € |

### Total por ciclo feliz (sin recordatorios)

| Escenario | Plantillas pagadas | Coste |
|-----------|--------------------|-------|
| **Todo por plantilla** (las siete en Utility) | #1 + #4 + #6 (+ #3/#7 si ventana PRO cerrada) | **~0,07–0,12 €** |
| **VENTANA-FIRST (gate Ola 5)** | Solo #1 | **~0,023 €** |

### Qué hace falta para cerrarlo

1. **Código (Claude, A5.2/A5.3/A5.4):** registrar entrantes (`type:'inbound'` en el log
   WA-0b) → helper "¿ventana abierta?" → envíos #4/#5/#6 prueban ventana antes de gastar
   plantilla, registrando `type:'service'` (0 €) para medir el ahorro.
2. **Meta (fundador, con la WABA de producción — FASE B):** al recrear las plantillas,
   añadir **botones quick reply** a `quote_decision_es` (p. ej. «👍 Lo miro ahora») y a
   `payment_request_es` (p. ej. «✅ Voy a pagarlo»): cada tap abre ventana y convierte el
   resto del ciclo en gratis. ⚠️ Cambio de plantillas = acción del fundador (regla AA1).
3. ✅ **Meta (P3-3):** §4/§5 ya están en Utility (leído por MCP el 13-dic-2026).

---

## 1. `quote_decision_es`
Envío de un presupuesto al cliente para que lo vea, acepte o rechace.

> 🛑 **NO LA REUTILICES PARA UN PRESUPUESTO ADICIONAL.** Ésta es la plantilla que **abre la
> conversación**: volver a mandarla le llega al cliente **como el mensaje de antes**, y ésa es
> la receta del *«pero si esto ya lo firmé»* — justo la disputa que un presupuesto adicional
> viene a evitar. Con la ventana cerrada es MEJOR NO MANDAR y avisar al profesional.
> **Decisión 3 de SCRUM-195** (fundador, 28-jul-2026), implementada en
> `sendQuoteWhatsAppToCustomer({ sinPlantilla: true })`.
>
> ⚠️ Este aviso **no caduca con el recuento**. Lo que era falso es que fuese «la única»; que
> reenviarla confunde al cliente sigue siendo cierto, y es lo que hay que conservar.

- **Cuerpo — 4 variables (en orden):**
  1. `{{1}}` = nombre del cliente
  2. `{{2}}` = nombre del negocio (merchant)
  3. `{{3}}` = nº de presupuesto
  4. `{{4}}` = total con moneda (p. ej. `350.00 EUR`)
- **Texto sugerido:**
  > Hola {{1}} 👋
  > {{2}} te ha preparado un presupuesto:
  > Presupuesto #{{3}}
  > Total: {{4}}
  > Tócalo para verlo y responder 👇
- **Pie:** `Enviado con YaQu` (leído en Meta el 13-dic-2026; aquí ponía «Yaqu»)
- **Botones — 1 (URL dinámica):**
  - Texto: `Ver presupuesto`
  - Campo URL (Dinámico, **sin `{{1}}`**, ver «Reglas comunes»): `https://yaqu.app/pay/quote/`
    → abre `/pay/quote/<token>` · variable = **Quote.decisionToken**
    (SCRUM-95: token opaco, antes el id — mismo patrón que `payment_request_es` §2. La
    URL base aprobada por Meta NO cambia, solo el valor que se sustituye en `{{1}}`;
    no requirió re-aprobación, igual que en 74/85/90).
  - La página `/pay/quote/:token` muestra el detalle y permite Aceptar/Rechazar.

**Código que lo envía:**
- `src/modules/system/app/routes/quotesAdmin.routes.ts` (POST `/:id/send-whatsapp`) — **A5.5:
  ventana-first**: si la ventana de 24 h está abierta (p. ej. presupuesto nacido de una solicitud
  del bot), sale como TEXTO de sesión (0 €, texto oficial en master K1) con esta plantilla de
  fallback; se registra `type:'service'` + `templateName:'quote_decision_es'` (métrica A5.4).
- `src/modules/quotes/domain/reminder.service.ts` (recordatorio 24h, reusa la misma — plantilla
  directa a propósito: a las 24 h la ventana está al filo)

---

## 2. `payment_request_es`
Envío de la factura con enlace de pago.

- **Cuerpo — 4 variables (en orden):**
  1. `{{1}}` = nombre del cliente
  2. `{{2}}` = nombre del negocio
  3. `{{3}}` = nº de factura
  4. `{{4}}` = importe con moneda
- **Título:** `Tu factura está lista`
- **Texto sugerido:**
  > Hola {{1}} 👋
  > ¡Gracias por aceptar! {{2}} te ha emitido la factura:
  > Factura #{{3}}
  > A pagar: {{4}}
  > Paga de forma segura desde el botón de abajo.
- **Pie:** `Pago seguro · YaQu` (leído en Meta el 13-dic-2026; aquí ponía «Yaqu»)
- **Botones — 1 (URL dinámica):**
  - Texto: `Pagar ahora`
  - Campo URL (Dinámico, **sin `{{1}}`**, ver «Reglas comunes»): `https://yaqu.app/pay/invoice/`
    → abre `/pay/invoice/<token>` (SIN CAMBIOS — la BASE aprobada en Meta es la misma) → variable = **token OPACO del cobro** (`Charge.receiptToken`, SCRUM-85; antes
    era el `chargeId`, cambiado por IDOR/RGPD — misma fuga y mismo fix que
    `payment_confirmation_invoice_es` en SCRUM-74, ver §4). Meta aprueba la URL BASE fija + la
    POSICIÓN del sufijo dinámico, no el formato del valor sustituido en runtime — por eso este
    cambio tampoco requiere re-aprobación de la plantilla.
  - La página `/pay/invoice/:token` (mismo token que `/recibo`, `/pay/card`, `/pay/bizum`,
    `/pay/bank` y `/pay/mp` — SCRUM-90 cierra la quinta y última puerta) muestra los métodos
    (tarjeta + transferencia + Mercado Pago), todos ya tokenizados.

**Código que lo envía:**
- `src/modules/system/app/routes/invoicesAdmin.routes.ts` (resend-whatsapp y send-reminder)
- `src/modules/billing/domain/invoiceWhatsApp.service.ts` (envío inicial de la factura)
- `src/modules/billing/domain/invoiceReminder.service.ts` (recordatorios 7/14 días)
- `src/modules/whatsappBot/domain/botFlow.service.ts` (bot — "pagos pendientes")

---

## 3. `payment_confirmation_es`
Confirmación al cliente cuando se recibe el pago. **Sin botones.**

- **Cuerpo — 4 variables (en orden):**
  1. `{{1}}` = nombre del cliente
  2. `{{2}}` = importe con moneda
  3. `{{3}}` = nº de factura
  4. `{{4}}` = nombre del negocio
- **Título:** `Pago confirmado`
- **Texto sugerido:**
  > Hola {{1}} 👋
  > Hemos confirmado tu pago de {{2}} de la factura #{{3}}.
  > ¡Gracias por confiar en {{4}}!
  > Un saludo.
- **Pie:** `Recibo disponible · YaQu` (leído en Meta el 13-dic-2026; aquí ponía «Yaqu»)
- **Botones:** ninguno.

**Código que lo envía:** ninguno. Los webhooks de pago (`psp.routes.ts`, `mpWebhook.routes.ts`)
mandan la §4 (`payment_confirmation_invoice_es`), y el helper que mandaba ésta,
`sendPaymentConfirmation()`, se quedó sin llamadores y se retiró en SCRUM-1596b (fundador, Jira
c.20602). El builder `buildPaymentConfirmation` sigue en `src/integrations/whatsappTemplates.ts`.

---

## 4. `payment_confirmation_invoice_es`  ✅ Approved en Meta (15-jun) · CONECTADA · ESTRUCTURA EXACTA
> **Conectada el 15-jun (J1):** sustituye a `payment_confirmation_es` en los webhooks de pago
> (`psp.routes.ts` y `mpWebhook.routes.ts`) vía `sendPaymentConfirmationInvoice()`. En
> categoría **Utility** en Meta (leído por MCP el 13-dic-2026; P3-3 cerrado).

Igual que `payment_confirmation_es` (confirmación de pago al cliente) **pero CON un botón de
URL dinámica "Ver documento"** que abre la página donde el cliente ve y descarga su documento
de cobro. **Sustituirá** a `payment_confirmation_es` cuando esté aprobada.

> **Copy NEUTRO a propósito** (decisión 12-jun): una sola plantilla sirve para **factura**
> (post-SIF) y para **justificante de cobro** (pre-SIF, merchant ES real con
> `INVOICING_ES_ENABLED=off`). Por eso NO usa la palabra "factura": dice "documento de cobro"
> y el botón es "Ver documento". Post-SIF se puede crear una variante con "factura" si se quiere.
>
> **Nota Meta (14-jun):** Meta rechaza variables al **principio o final** del cuerpo. El body
> termina con texto fijo ("Puedes ver tu recibo en el botón de abajo.") tras `{{4}}`. La
> estructura de abajo es la EXACTA dada de alta en Meta.

- **Categoría:** UTILITY · **Idioma:** `es`
- **Cuerpo — 4 variables (en orden):**
  1. `{{1}}` = nombre del cliente — ej. `María`
  2. `{{2}}` = importe con moneda — ej. `350,00 EUR`
  3. `{{3}}` = nº del documento (factura `2026-CF-001` o justificante `J-20260611-AB3C`) — ej. `2026-CF-001`
  4. `{{4}}` = nombre del negocio — ej. `Fontanería García S.L.`
- **Título (header):** `Pago confirmado`
- **Cuerpo (body) — EXACTO en Meta:**
  > Hola {{1}} 👋
  > Hemos confirmado tu pago de {{2}} (documento de cobro {{3}}).
  > ¡Gracias por confiar en {{4}}!
  > Puedes ver tu recibo en el botón de abajo.
- **Pie (footer):** `Recibo disponible · YaQu`
- **Botones — 1 (URL dinámica):**
  - Texto: `Ver documento`
  - Tipo: URL **dinámica**
  - Campo URL (Dinámico, **sin `{{1}}`**, ver «Reglas comunes»): `https://yaqu.app/recibo/`
    → abre `/recibo/<token>` (SIN CAMBIOS — la BASE aprobada en Meta es la misma) → variable = **token OPACO del recibo** (`Charge.receiptToken`, SCRUM-74; antes era
    el `chargeId`, ej. `42` — cambiado por IDOR/RGPD: el id era enumerable). Mismo mecanismo que
    el botón de `albaran_para_firmar_es` (**§8**, SCRUM-49): Meta aprueba la URL BASE fija + la
    POSICIÓN del sufijo dinámico, no el formato del valor que se sustituye en runtime — por eso
    este cambio NO requiere re-aprobación de la plantilla en Meta.
  - La página `/recibo/:token` (✅ existe, pública) muestra el recibo y el enlace de descarga.

**Builder:** `buildPaymentConfirmationInvoice()` en `src/integrations/whatsappTemplates.ts`
(4 vars de cuerpo + sufijo del botón = `urlToken`, el token opaco; el texto fijo vive en Meta,
no en el builder).
**Disparadores (CONECTADO 15-jun):** pago confirmado — `psp.routes.ts` y `mpWebhook.routes.ts`
vía `sendPaymentConfirmationInvoice()`. `payment_confirmation_es` (§3) queda como builder de
reserva (ya no se dispara desde los webhooks).

---

## 5. `merchant_alert_es`  ✅ Approved en Meta (15-jun) · CONECTADA · ESTRUCTURA EXACTA
> **Conectada (J1):** fallback del aviso al PRO en `psp.routes.ts` / `mpWebhook.routes.ts`
> (pago, 15-jun) y en `quotes.routes.ts` (decisión aceptado/rechazado, 16-jun), vía el helper
> genérico `notifyMerchantAlert()` (opción 1: se intenta texto libre; si `sendWhatsAppText`
> devuelve `{ok:false}` por ventana 24 h cerrada, se envía esta plantilla). `notifyMerchantPaid()`
> queda como atajo (action "te ha pagado").
> En categoría **Utility** en Meta (leído por MCP el 13-dic-2026; P3-3 cerrado).

Aviso al **PROFESIONAL** (no al cliente). Las notificaciones al PRO viajan como *service
message* gratis si su ventana de 24 h está abierta; **cuando está cerrada** (no respondió en
24 h) Meta no permite texto libre → se usa esta plantilla Utility como fallback.

> **Nota Meta (14-jun):** el body NO puede empezar ni terminar en variable. Empieza con
> "Hola 👋 Tienes novedades de " y termina con texto fijo. Estructura EXACTA dada de alta abajo.

- **Categoría:** UTILITY · **Idioma:** `es`
- **Disparadores:** los eventos PRO-facing que hoy van como texto libre y se perderían con la
  ventana cerrada:
  - **Decisión de presupuesto** por el cliente (aceptado / rechazado).
  - **Pago recibido** (tarjeta/Bizum/transferencia/Mercado Pago).
- **Cuerpo — 3 variables (en orden):**
  1. `{{1}}` = nombre del cliente — ej. `María García`
  2. `{{2}}` = qué ha pasado — ej. `te ha pagado` · `ha aceptado tu presupuesto` · `ha rechazado tu presupuesto`
  3. `{{3}}` = importe y/o referencia — ej. `450,00 € · Factura F-2026-014` · `Presupuesto #128`
- **Título (header):** *(ninguno)*
- **Cuerpo (body) — EXACTO en Meta:**
  > Hola 👋 Tienes novedades de {{1}}: {{2}} {{3}}.
  > Entra en tu panel de YaQu para gestionarlo.
  >
  > (ej.: "Hola 👋 Tienes novedades de María García: te ha pagado 450,00 € · Factura F-2026-014. Entra en tu panel de YaQu para gestionarlo.")
- **Pie (footer):** `YaQu`
- **Botones:** **1 botón de URL ESTÁTICA** (no dinámica, sin variable):
  - Texto: `Abrir YaQu` · URL fija: `https://yaqu.app/dashboard/`
  - (Al ser estática no lleva parámetro en runtime; el builder NO envía componente de botón.)

**Builder:** `buildMerchantAlert()` en `src/integrations/whatsappTemplates.ts` (3 vars de
cuerpo; el texto fijo y el botón estático viven en Meta, no en el builder).
**Disparadores:** pago — `psp.routes.ts` / `mpWebhook.routes.ts` ✅ CONECTADO (15-jun).
Decisión de presupuesto (aceptado/rechazado) — `quotes.routes.ts` ✅ CONECTADO (16-jun) vía
`notifyMerchantAlert()`. **Mecanismo (opción 1, sin schema):** se intenta el texto libre y se
cae a plantilla si falla; NO se registra `lastInboundAt` (no justificaba un cambio de schema).

---

## 7. `albaran_firmado_es`  (SCRUM-47) · CABECERA DE DOCUMENTO (PDF)
Copia **firmada** del albarán al cliente, con el PDF en la cabecera.

- **Cuerpo — 3 variables** · **Sin botón de URL dinámica** · **Cabecera: documento (PDF)**
  (`hasDocumentHeader: true` en `WA_TEMPLATE_SPECS` — el validador exige su `media_id` ANTES
  de llamar a Meta; sin él, el fallo sólo aparecería allí como #132012).
- El quick-reply es **estático**: no viaja como componente en el envío. En Meta dice «Recibido», sin
  👍 (leído el 13-dic-2026); el webhook lo reconoce igual.
- **Pie (footer):** `Enviado con YaQu` (leído en Meta por MCP el 13-dic-2026).
- **Código que lo envía:** `src/modules/jobs/domain/albaranWhatsApp.service.ts`
  (también la nombran `jobs/app/routes/albaranes.routes.ts` y el webhook entrante), y
  `src/modules/jobs/domain/parteWhatsApp.service.ts` para el **parte** firmado (SCRUM-1688): el número
  es el del parte (PT-…).

> ⚠️ **El TEXTO exacto no se transcribe aquí.** Está aprobado en Meta y es del fundador
> (regla 30); esta sección documenta la ESTRUCTURA, que es lo que el código puede afirmar.
> Para el literal, WhatsApp Manager manda.

---

## 8. `albaran_para_firmar_es`  (SCRUM-49)
Enlace «para firmar» a distancia: el cliente firma el albarán desde su móvil.

- **Cuerpo — 3 variables** · **Botón URL dinámica** «Ver y firmar» · campo URL (Dinámico, **sin
  `{{1}}`**, ver «Reglas comunes»): `https://yaqu.app/albaran/` → abre `/albaran/<token>`
  (`Albaran.firmaToken`) · **Sin cabecera**.
- Mismo mecanismo de token que §2 y §4: Meta aprueba la **URL base fija** y la POSICIÓN del
  sufijo dinámico, no el formato del valor — por eso cambiar el token no exige re-aprobación.
- **Pie (footer):** `Enviado con YaQu` (leído en Meta por MCP el 13-dic-2026).
- **Código que lo envía:** `src/modules/jobs/domain/albaranWhatsApp.service.ts`.

> ⚠️ Mismo aviso que §7: aquí va la estructura, no el copy.

---

## Cómo probar (cuando Meta las apruebe)

Script de prueba manual: `scripts/wa-prueba.mjs`. Envía UNA plantilla a UN número de
test con la misma estructura que la app. No toca la base de datos.

```bash
# Ver el payload sin enviar:
node scripts/wa-prueba.mjs quote_decision 34600111222 --dry

# Enviar de verdad (necesita credenciales WA en .env o inline):
WHATSAPP_PHONE_NUMBER_ID=yyy WHATSAPP_ACCESS_TOKEN=xxx \
  node scripts/wa-prueba.mjs quote_decision 34600111222
node scripts/wa-prueba.mjs payment_request 34600111222 --num=F-2025-014 --id=42
node scripts/wa-prueba.mjs payment_confirmation 34600111222
```

```bash
# Las nuevas (pendientes de alta en Meta):
node scripts/wa-prueba.mjs payment_confirmation_invoice 34600111222 --num=2026-CF-001 --id=42 --dry
node scripts/wa-prueba.mjs merchant_alert 34600111222 --name="María García" --action="te ha pagado" --detail="450,00 € · Factura F-2026-014" --dry
```

Plantillas válidas: `quote_decision`, `payment_request`, `payment_confirmation`,
`payment_confirmation_invoice`, `merchant_alert`.
Opciones: `--name --biz --num --amount --id --action --detail --lang=es --dry`.
Si Meta responde **#132000** = el nº de variables/botones no coincide con la plantilla
aprobada; **#132001** = nombre/idioma de plantilla no encontrado.

## Notas
- El envío real requiere que las plantillas estén **Approved** en Meta con esta
  estructura exacta y que los botones URL estén configurados con la base indicada.
- **§4 y §5 ✅ Approved y CONECTADAS** (pago 15-jun; decisión de presupuesto 16-jun).
  Las dos en categoría **Utility** (leído por MCP el 13-dic-2026; P3-3 cerrado).
- `quote_reminder_es` (si existe en Meta) **no se usa**: el recordatorio de
  presupuesto reutiliza `quote_decision_es` — ver «Inventario medido» y el aviso de §1.

## §6 · maintenance_proposal_es (OPCIONAL — MANT-1, Ola 15 EXT3) 🔒 alta en Meta pendiente
La propuesta de mantenimiento AL PRO sale hoy como **mensaje interactivo de sesión**
(3 botones de respuesta: Aprobar y enviar · Posponer 30d · Cancelar plan). Los mensajes
de sesión solo entregan con la ventana 24h del PRO abierta; si el pro no ha escrito al
número en 24h, el envío falla CON DIGNIDAD (el borrador queda en Presupuestos y la
ficha 360 registra el evento). Para cubrir también fuera de ventana:

- **Nombre:** `maintenance_proposal_es` · **Idioma:** es · **Categoría:** Utility
- **Body:** `🔧 Toca {{1}} de {{2}}. ¿Enviar presupuesto de {{3}}? Entra en tu panel para aprobarlo o posponerlo.`
  ({{1}} título p. ej. "revisión de caldera" · {{2}} nombre del cliente · {{3}} importe "120,00 €")
- **Botones:** Quick Reply ×3 — "Aprobar y enviar" · "Posponer 30d" · "Cancelar plan"
  (los quick replies devuelven payload; el webhook ya enruta `mant_ok|later|cancel_{plan}_{draft}`)
- Al aprobarla en Meta: añadir el builder en `whatsappTemplates.ts` y usarla como
  fallback en `runMaintenanceProposals` (patrón ventana-first A5.2). Hasta entonces
  NO hay envío de plantilla: cero riesgo de spam (regla 28 — J6 intacto).
