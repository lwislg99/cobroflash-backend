# YAQU — Backlog de bugs y mejoras
**Generado tras la prueba E2E del 8 jun 2026.** Orden de prioridad: P0 (bloquea cobrar) → P4 (no tocar aún).

## Reglas de trabajo (Claude Code, leer antes de empezar)
- Arregla de **uno en uno**. Commit + push entre cada item.
- Verifica cada arreglo en **yaqu.app** (no en localhost).
- No empieces P1 hasta cerrar los dos P0.
- No toques la sección **"NO TOCAR AÚN"**.
- Marca cada item con `[x]` cuando esté hecho y verificado, y deja una línea de "causa raíz / qué se cambió".

---

## P0 — CRÍTICO: bloquea cobrar y entregar factura

> **🔒 Auditoría de seguridad (7-jul-2026, Claude).** Tres routers legacy `srcNew/` estaban
> montados en el BLOQUE PÚBLICO de `app.ts` (antes de `requireAuth`) y se saltaban el modelo
> multi-tenant + de integridad de pagos.
>
> **✅ ARREGLADO 7-jul (OK del fundador).** Nuevo guard `requireInternalSecret`
> (`core/http/internalAuth.ts`, secreto aleatorio por-proceso; override `INTERNAL_API_SECRET`
> si hay >1 réplica) en `/webhooks/psp` y `/charges` → el exterior recibe 404; `/dev` solo se
> monta si `NODE_ENV!=='production'`. Los 6 llamadores internos (webhooks Stripe/MP/Connect,
> confirm-bizum, receipt, dev) añaden `internalHeaders()`. **Re-auditado en runtime:** externo
> → 404 en los 3; con secreto → el pago real sigue atravesando (charge_not_found). Build + 84
> tests verdes.

### [x] P0-SEC-1 · `/webhooks/psp` marca cualquier cobro como PAGADO sin firma ni auth
- **Exploit:** `POST https://yaqu.app/webhooks/psp` con `{"event":"payment.confirmed","charge_id":N}`
  marca el cobro N como **pagado** (emite factura/justificante, notifica al pro "te ha pagado",
  email al cliente) SIN pago real y SIN autenticación. Los `charge_id` son enteros secuenciales
  → enumerables. Atajo aún más fácil: `POST /dev/sim/pay/:id` (también público).
- **Causa raíz:** `psp.routes.ts` (`POST /`) NO valida firma (solo Stripe/Stripe-Connect/WhatsApp
  la validan) y `app.ts:128` lo monta público. Es el MISMO handler del pago real (el webhook de
  Stripe le reenvía por HTTP internamente — ver P0-3).
- **Arreglo:** que `/webhooks/psp` no sea alcanzable desde fuera. Correcto: extraer "confirmar
  pago" a un servicio de dominio y llamarlo DIRECTO desde los webhooks Stripe/MP (sin self-HTTP),
  y quitar el mount público. Mitigación rápida: exigir un secreto compartido que solo conozcan
  los llamadores internos.
- **Done cuando:** un `POST /webhooks/psp` externo sin secreto → 401/404; el pago real (Stripe/MP)
  sigue marcando pagado en yaqu.app.

### [x] P0-SEC-2 · `/dev/*` público en producción (simular pagos, emitir/emailar facturas)
- **Exploit:** `dev.routes.ts` montado público (`app.ts:145`): `POST /dev/sim/pay|fail|expire/:id`
  (fuerza estados de pago), `POST /dev/issue-invoice/:chargeId` (emite factura de cualquier cobro),
  `POST /dev/email-invoice/:chargeId` (emite + EMAILEA la factura al cliente de cualquier cobro).
  Todo sin auth.
- **Causa raíz:** router de simulación `srcNew/` en el bloque público, sin gate de entorno.
- **Arreglo:** quitar `/dev` en producción (gate `NODE_ENV!=='production'` o flag
  `DEV_ROUTES_ENABLED` default OFF). No tiene uso legítimo en prod.
- **Done cuando:** `/dev/*` → 404 en yaqu.app.

### [x] P0-SEC-3 · `/charges` público → fuga cross-tenant + creación/envío de cobros
- **Exploit:** `charges.routes.ts` público (`app.ts:129`): `GET /charges` (últimos 20 cobros de
  TODOS los merchants: importe, referencia, moneda, fecha), `GET /charges/:id` (cualquier cobro:
  importe, merchant_id, customer_id, referencias bancarias de reconciliations), `POST /charges`
  (crear cobro para cualquier merchant_id + crear cliente), `POST /charges/:id/send` (disparar
  envío con teléfono destino a elección). Sin auth ni filtro por merchant.
- **Causa raíz:** router legacy `srcNew/` (usa n8n, prohibido por regla 1) en el bloque público.
  La funcionalidad real multi-tenant vive en `/admin/charges` (chargesAdmin, con `requireAuth`).
- **Arreglo:** refactorizar el ÚNICO llamador legítimo (`invoiceWhatsApp.service.ts:50` hace
  `POST /charges` por HTTP) para crear el cobro con una función de dominio directa, y quitar el
  mount público de `/charges`.
- **Done cuando:** `/charges*` → 404 público; el envío de factura por WhatsApp sigue creando el cobro.

### [x] P0-SEC-4 · `/invoice/:id/paid-webhook` marca cualquier factura como PAGADA sin auth (auditoría 2ª pasada, 7-jul)
- **Exploit:** `POST https://yaqu.app/invoice/<id>/paid-webhook` marca la factura `<id>` como
  **pagada** (`status:'paid'`, `paidAt`) SIN pago real, firma ni auth; devuelve además datos del
  merchant/cliente (nombre, taxId, dirección, teléfono, email) → fuga cross-tenant. Hermano:
  `POST /invoice/issue` emite factura de cualquier `charge_id`. Ids enteros secuenciales → enumerables.
- **Causa raíz:** `invoice.routes.ts` (router legacy de la época **n8n**, comentario "pensada para
  n8n / WhatsApp") montado público en `app.ts` (`/invoice`) fuera de `/admin`, sin ningún guard.
  Se me pasó al cerrar P0-SEC-1/2/3. NINGÚN llamador interno (grep: solo la definición y el mount;
  los `/pay/invoice/` son otro router).
- **Arreglo:** `app.use('/invoice', requireInternalSecret, invoiceRouter)` — mismo candado que
  `/charges` y `/webhooks/psp` (externo sin secreto → 404), sin romper nada (no hay llamadas internas).
- **Done cuando:** `POST /invoice/*` externo → 404 en yaqu.app. ✅ (build limpio; sin regresiones en tests).

### [x] P1-SEC-5 · `/quote/create` sin login + confía en el `merchant_id` del body → creación cross-tenant (auditoría 2ª pasada, 7-jul)
- **Exploit:** `POST /quote/create` estaba montado SOLO con `requireActivePlan`, que **no autentica**
  (sin cookie `pf_session` hace `next()`). El handler tomaba `merchant_id`/`customer_id` del **body**
  sin atarlos a la sesión → cualquiera podía crear presupuestos **sin login** y en la cuenta de **otro
  merchant** (dispara aviso WhatsApp al pro, genera PDF e **incrementa la numeración** del merchant víctima).
- **Causa raíz:** `authMiddleware.ts` `requireActivePlan` solo mira el vencimiento del plan; no fija
  `req.merchantId`. El endpoint (usado por el BO: `homeView.js`/`quotesView.js`, que ya mandan su
  propio `merchant_id`) nunca comprobó pertenencia.
- **Arreglo:** `app.post('/quote/create', requireAuth, requireActivePlan)` + en el handler
  `if (req.merchantId == null || merchant_id !== req.merchantId) → 403` y el cliente se busca
  `findFirst({ id, merchantId: req.merchantId })`. Transparente para el BO (va autenticado).
- **Done cuando:** `POST /quote/create` sin sesión → 401; con sesión y `merchant_id` ajeno → 403;
  el BO sigue creando presupuestos igual. ✅ (build limpio; tests sin regresiones).

### [~] P1-SEC-6 · `/quote/:id/accept` y `/reject` — IDOR: aceptar/rechazar presupuestos ajenos por id (auditoría 3ª pasada, 7-jul)
- **Exploit:** las decisiones públicas del cliente (`POST /quote/<id>/accept` y `/reject`) usan
  SOLO el `id` (autoincrement **global** de toda la plataforma, el de `/pay/quote/:id`) — sin token,
  firma ni auth. Enumerable → un atacante puede `reject` en masa TODOS los presupuestos de todos los
  merchants (sabotaje: ventas perdidas) o `accept` presupuestos ajenos (incluso en `draft` sin enviar
  → dispara creación de Trabajo + email al pro). No había rate limit en estos endpoints.
- **Causa raíz:** el modelo `Quote` no tiene token/slug no adivinable; el enlace es el id secuencial.
  El `rateLimit` existía pero solo en login/registro/verify/IA, no en las decisiones del cliente.
- **Arreglo (2 capas):**
  - **(a) Mitigación DESPLEGADA:** `rateLimit` por IP (20/min) en `/:id/accept` y `/:id/reject`
    (defensa en profundidad contra abuso masivo desde una fuente). Build limpio.
  - **(b) Fix COMPLETO — PENDIENTE de decisión del fundador (STOP):** añadir un token no adivinable
    por presupuesto y exigirlo en accept/reject. Toca la **estructura del enlace embebida en las
    plantillas de Meta aprobadas** (`quote_decision_es` → botón `/pay/quote/{{id}}`) → re-aprobar
    plantillas = STOP condition. Requiere: columna `Quote.accessToken`, generarlo, y cambiar los
    enlaces (plantillas + landing + bot). Alternativa sin token: exigir estado `sent` para decidir
    (reduce, no cierra) — pero eso toca la máquina de estados L (también cerrada).
- **Done cuando:** decisión del fundador sobre la capa (b). La mitigación (a) ya limita el abuso.

### [x] P0-SEC-7 · `/recibo/:chargeId[/pdf]` enumerable → facturas/recibos ajenos sin login (SCRUM-74, 22-jul, nace de SCRUM-72 D5)
- **Exploit:** `GET /recibo/:chargeId/pdf` (y también `GET /recibo/:chargeId` — la página HTML, que
  es el enlace que REALMENTE se manda por WhatsApp — y `POST /recibo/:chargeId/feedback`) eran
  públicas por diseño (el cliente final no tiene login) pero identificadas por `Charge.id`, **entero
  autoincremental**. Cualquiera, sin login, podía recorrer `/recibo/1`, `/recibo/2`… y ver/descargar
  el NIF del emisor, nombre/email/teléfono del cliente final, importes y el QR VeriFactu de OTROS
  merchants. Misma clase de fuga que SCRUM-72 (PDFs enumerables), otra puerta — SCRUM-72 (decisión
  D5) la dejó explícitamente fuera para abrirla aparte.
- **Causa raíz:** `Charge.id` sin ningún secreto/token asociado; el único gate era `status==='paid'`.
- **Arreglo (decisión del fundador — opción 1, clona el patrón de `Albaran.firmaToken` de
  SCRUM-49):** `Charge.receiptToken` (token opaco, `crypto.randomBytes(16).hex`, `@unique`,
  generado perezosamente por `ensureChargeReceiptToken()`). Los 3 endpoints del router
  (`GET /:token`, `GET /:token/pdf`, `POST /:token/feedback`) pasan a `findUnique({ where:
  { receiptToken } })` — el id numérico ya no resuelve NADA. Alcance ampliado a los 3 endpoints
  (no solo `/pdf` como decía el ticket literal) tras un STOP explícito: la página HTML es el
  enlace real que llega por WhatsApp y necesita conocer el token para enlazar al PDF protegido;
  dejarla en `chargeId` habría dejado la fuga abierta por la puerta principal.
  Generadores de enlace actualizados para usar el token (no el id): `whatsappNotifications.ts`
  (confirmación de pago), Stripe `success_url`/`cancel_url` (`payCard.routes.ts`), redirects
  post-pago (`payInvoice.routes.ts`, `payBizum.routes.ts`), rutas `/dev/*` (no-producción) y el
  `receipt_url` legacy de `charges.routes.ts` (router n8n-era, ya gateado por
  `requireInternalSecret`/P0-SEC-1). El botón dinámico de la plantilla Meta
  `payment_confirmation_invoice_es` **NO requirió re-aprobación**: la URL BASE aprobada
  (`https://yaqu.app/recibo/{{1}}`) no cambia, solo el valor que sustituye `{{1}}` en runtime
  (mismo mecanismo ya probado por el token de `albaran_para_firmar_es`, SCRUM-49) —
  ver `docs/WHATSAPP_TEMPLATES.md` §4.
- **Schema:** `db execute` (no `db push`, falso positivo del `@unique` sobre columna nueva) aplicado
  a STAGING con host-check + GO del fundador — ver `docs/MIGRATIONS_PENDING.md`. PROD pendiente
  del merge.
- **Compatibilidad:** los enlaces `/recibo/:chargeId` ya enviados dejan de funcionar (asumido —
  no hay clientes reales todavía, igual que SCRUM-72).
- **Done cuando:** `GET/POST /recibo/<id numérico>` → 404 sin fuga de datos en el body (probado);
  `/recibo/:token` (los 3 endpoints) sirve solo el cobro dueño de ESE token. Test:
  `tests/scrum74-recibo-token.test.mjs` (gateado).

### [x] P1-SEC-8 · `/pay/card/:id`, `/pay/bizum/:chargeId`, `/pay/invoice/:chargeId` — MISMO patrón enumerable (hallazgo en SCRUM-74, 22-jul; corregido en SCRUM-85)
- **Síntoma:** al arreglar `/recibo/:chargeId` (P0-SEC-7) se confirmó que el selector de pago
  (`payInvoice.routes.ts`, `GET /pay/invoice/:chargeId`) y los métodos concretos
  (`payCard.routes.ts` `GET /pay/card/:id`, `payBizum.routes.ts` `GET /pay/bizum/:chargeId` y
  `POST /pay/bizum/:chargeId/claimed`) seguían usando el `Charge.id` autoincremental como
  identificador de RUTA (no solo como destino de redirect, que ya se había corregido en SCRUM-74).
  Exponían importe, concepto, nombre/logo del merchant y (en Bizum) su móvil — menos sensible que
  NIF/email del cliente (P0-SEC-7) pero mismo patrón IDOR de fondo. Era la TERCERA puerta de la
  misma fuga (SCRUM-72 → SCRUM-74 → esta).
- **Corregido en SCRUM-85:** reutiliza `Charge.receiptToken` (ya existía desde SCRUM-74, SIN
  schema nuevo) en los 3 endpoints. Alcance real MUCHO más amplio que "3 archivos de ruta" — todo
  generador de estos enlaces tuvo que actualizarse para no romper el flujo: `whatsappTemplates.ts`
  (`buildPaymentRequest`), `invoiceWhatsApp.service.ts` (envío inicial), `invoiceReminder.service.ts`
  (recordatorios 7/14d), `botFlow.service.ts` (bot "pagos pendientes"), `invoicesAdmin.routes.ts`
  (resend-whatsapp + send-reminder), `customerPortal.routes.ts` (botón "Pagar ahora" del portal
  `/cliente/:token`), `charges.routes.ts` (legacy n8n, ya gateado), `jobs.routes.ts` (API del
  detalle de Trabajo) — y el **frontend del dashboard** (`invoiceDetailView.js`,
  `jobDetailView.js`): el botón "Enlace de pago" y la barra de fallback de WhatsApp fallido
  construían `/pay/invoice/${chargeId}` client-side; sin arreglarlos habrían quedado rotos
  (404) tras tokenizar la ruta — no una fuga, pero sí una regresión funcional real que se
  detectó y corrigió como parte del mismo cierre. El botón dinámico de `payment_request_es`
  tampoco requirió re-aprobación en Meta (mismo razonamiento que SCRUM-74 §4) —
  `docs/WHATSAPP_TEMPLATES.md` §2 actualizado.
- **NO corregido — ver P1-SEC-9:** `/pay/bank/:id` y `/pay/mp/:id[/result]` comparten el mismo
  patrón y NO se tocaron (fuera del alcance de "card, bizum, invoice" pedido explícitamente).

### [x] P1-SEC-9 · `/pay/bank/:id` y `/pay/mp/:id[/result]` — MISMO patrón enumerable (hallazgo en SCRUM-85, 22-jul; corregido en SCRUM-90)
- **Síntoma:** al cerrar P1-SEC-8 (tokenizar `/pay/card`, `/pay/bizum`, `/pay/invoice`) se
  confirmó que `payBank.routes.ts` (`GET /pay/bank/:id`) y `payMp.routes.ts` (`GET /pay/mp/:id`,
  `GET /pay/mp/:id/result`) compartían EXACTAMENTE el mismo patrón: `Charge.id` autoincremental
  sin token en la ruta. `/pay/bank` era potencialmente el MÁS sensible de los cinco: exponía el
  **IBAN o CLABE bancaria del PROFESIONAL** (no solo importe/concepto/logo) además de la
  referencia de pago exacta — enumerable habilitaba recolectar cuentas bancarias de TODOS los
  merchants de la plataforma, riesgo de fraude por suplantación ("cambio de cuenta" en factura
  falsa).
- **Corregido en SCRUM-90 (la QUINTA y última puerta de la familia 72/74/85/87/90):** mismo
  patrón `Charge.receiptToken` (SIN schema nuevo, ya existía desde SCRUM-74) aplicado a las 2
  rutas. Alcance del todo más pequeño que SCRUM-85 (6 archivos, no 16): `payBank.routes.ts`,
  `payMp.routes.ts` (2 endpoints), `mercadopago.ts` (`createMpPreference`: nuevo param
  `payToken` para los `back_urls`, `chargeId` se conserva SOLO para `external_reference`,
  reconciliación interna del webhook de Mercado Pago — no es superficie pública), y los 3
  generadores ya identificados en SCRUM-85 (`payInvoice.routes.ts`'s `transfer.href`,
  `receipt.routes.ts`'s `payBtns`, `charges.routes.ts`'s `paybank_url`/`paymp_url` legacy).
  Sin frontend afectado esta vez (ni `/pay/bank` ni `/pay/mp` se enlazan desde el dashboard).
  Ningún botón de plantilla Meta apunta a estas rutas → sin re-aprobación que verificar.
- **Con esto quedan cerradas las CINCO puertas de la misma fuga** (SCRUM-72 estático público →
  SCRUM-74 `/recibo` → SCRUM-85 `/pay/card`+`/pay/bizum`+`/pay/invoice` → SCRUM-90
  `/pay/bank`+`/pay/mp`).

### [x] P2-SEC-10 · `/pay/card` miraba Stripe ANTES de resolver el token: el 501 tapaba el 404 y enterraba el assert de tenancy de scrum85 (hallazgo en la suite gateada de SCRUM-113, 23-jul; corregido en SCRUM-119)
- **Encuadre:** NO es «el IDOR está abierto» — no hay fuga probada. Es «el aislamiento NO estaba VERIFICADO»: una comprobación que no se ejercía y otras dos que ni corrían.
- **Raíz (en el HANDLER, no en el test):** `payCard.routes.ts` hacía `if (!stripe) return 501` ANTES del `findUnique` del token. Sin `STRIPE_SECRET_KEY`, un token válido y un id numérico recibían la MISMA respuesta (501) → ningún assert podía distinguir _IDOR cerrado_ de _Stripe ausente_. Era la única de las 4 rutas de pago que miraba su integración antes de resolver el recurso (`/pay/mp`, `/pay/bank`, `/pay/bizum` resuelven primero → su 404 sigue siendo informativo aunque falte la integración). Evidencia directa: el numérico devolvía **501, no 404**.
- **Impacto colateral (peor que el síntoma):** `node:test` aborta el bloque en el primer assert que falla. El de `/pay/card` numérico (`scrum85:71`, `501 !== 404`) tumbaba TODO lo de debajo: `/pay/card` por token, `/pay/bizum`, y **el cruce A/B de tenancy (líneas 90-95)** — el assert de aislamiento entre inquilinos del fichero. Una ruta caída se llevaba por delante la comprobación de fuga.
- **Fix (raíz, no parche):** SCRUM-119 mueve `if (!stripe)` DEBAJO del `findUnique`+404+redirect. Un identificador inexistente da 404 (recurso) esté Stripe configurado o no; el 501 (estado del servidor) deja de adelantarse. Alinea `/pay/card` con sus tres hermanas y el bloque deja de abortar → bizum y el cruce A/B vuelven a ejecutarse. **Bonus correcto:** un cobro ya PAGADO sin Stripe ahora redirige a `/recibo` en vez de 501.
- **Honestidad (criterio SCRUM-121):** el lado del token ya aceptaba `[303, 501]`; se añade un `t.diagnostic` EN VOZ ALTA cuando es 501 — sin `STRIPE_SECRET_KEY` el redirect real a Stripe Checkout NO se ejerce; el cierre del IDOR SÍ (numérico 404 ≠ token 501, testigo de «mecanismo vivo»). Ni verde fingido ni skip mudo.
- **Verificado** en el entorno donde se reprodujo (staging sin Stripe): `scrum85` pasa ENTERO (antes abortaba en :71), el diagnóstico se oye y el cruce A/B corre. `npm test` 242 · 209 pass · 0 fail. Sin schema.
- **Lo que NO tocó:** `/pay/bank` y `/pay/mp` (scrum90, verde, ya con guarda de presencia) y `/recibo` (scrum74, aserciones de contenido) — la falsa garantía vivía en el ORDEN del handler de card, no en la estructura del test copiada.

### [x] P2-SEC-11 · `/pay/card` caía a la cuenta de PLATAFORMA para un merchant real sin Connect (hallazgo en el recon SCRUM-124 → r23; guard en SCRUM-130, 24-jul)
- **Encuadre:** prohibición sin mecanismo. La regla 23 dice «PSP = cuenta conectada del merchant o NADA» y C1-2 la especifica («tarjeta deshabilitada para reales salvo demo»), pero el backend NO lo verificaba: sin Connect, `payCard.routes.ts` creaba la Checkout Session en la cuenta de PLATAFORMA para CUALQUIER merchant. Solo lo tapaba el selector de la UI (no ofrece tarjeta sin Connect) — justo el «seguro por disciplina» que el recon SCRUM-124 vino a cazar.
- **Por qué importa:** dinero de clientes finales en la cuenta Stripe equivocada (la de plataforma) es un problema REGULATORIO (regla 23: el merchant es merchant-of-record), no una fuga de datos.
- **Guard (SCRUM-130):** función PURA `cardChargeDecision({useConnect, isDemo})` → `connect` (Connect activo) · `demo_platform` (sin Connect pero es el demo, regla 18) · `refuse` (real sin Connect → **409**, NO cae a plataforma). Va DEBAJO del `if (!stripe) 501` a propósito → solo muerde donde hay Stripe (producción); staging y scrum85 no cambian de comportamiento hoy. Test PURO propio (`scrum130-card-charge-connect`, `npm test` normal, patrón `demoSendBlocked`); `scrum85` actualizado (el token de su fixture —merchant real sin Connect— ahora acepta `[303,501,409]`, sigue probando el IDOR). Sin schema.
- **INERTE en producción HOY:** ningún merchant real tiene Stripe LIVE todavía (**SCRUM-41 abierta**), así que el camino de plataforma no se ejerce con dinero real. Es defensa PREVENTIVA: el día que se active Stripe, este guard es lo que impide que el **primer** cobro con tarjeta de un merchant sin Connect caiga en la cuenta de plataforma. Del tipo de protección que se agradece tarde.

### [x] P2-N8N-1 · `POST /charges/:id/send` tenía n8n VIVO (viola la regla nº1) + falso éxito — retirado + guard estructural (SCRUM-129, 24-jul)
- **Hallazgo (otra sesión, lineage del recon SCRUM-124):** `charges.routes.ts` tenía `POST /:id/send` con `axios.post` a la URL de webhook de n8n — n8n VIVO en una ruta de COBROS, violando la regla nº1 (WhatsApp = Meta Cloud API DIRECTA, jamás n8n/WATI/Zoko).
- **Y con FALSO ÉXITO:** `if (url) { axios.post... }` — sin la URL configurada (lo esperable, n8n está prohibido) se saltaba el envío pero IGUAL creaba el `Event type:'sent'` y respondía `{ok:true, status:'sent'}`. Mentía sobre un envío que nunca salió. Y esquivaba TODOS los guards de `whatsapp.ts` (topes J6, opt-out J3, dry-run, registro WA-0b) — la misma clase de riesgo que r28.
- **Verificado SIN callers** (grep del repo entero: dashboard, tests, scripts, docs) → el fix es RETIRAR, no migrar. Código muerto que viola la regla 1 y miente no se mantiene.
- **Alcance real (más que el endpoint):** todo el n8n del repo era muerto — `src/integrations/n8n.ts` (`emitToN8n`, nunca llamado) + las 5 env vars de n8n en `env.ts`. Se retiró TODO (endpoint + módulo + env vars); sin ello el guard no podría quedar limpio (o falla, o allowlistea justo lo que vigila).
- **Guard estructural (`tests/scrum129-n8n-guard.test.mjs`, `npm test` normal):** ningún fichero de código del repo declara el prefijo de env var de n8n. Calca el guard de r28 (SCRUM-124): walk de TODO el repo, self-exclusión por ruta (SCRUM-125), sin allowlist (nada legítimo lo usa). Vigila el MECANISMO (la config que enchufa n8n), no la palabra "n8n" en prosa histórica.
- **Nota meta:** el guard de r28 cazó a mi guard de n8n en el primer intento (mi comentario mencionaba el host de Meta como analogía) — la trampa de auto-referencia de SCRUM-125, ahora CRUZADA entre dos guards. Reescrito sin el literal. Sin schema.
### [x] P2-TPL-1 · Seleccionar una plantilla abría OTRA (off-by-one) + una huérfana pre-rellenaba un presupuesto nuevo (SCRUM-134, 24-jul)
- **Síntoma (Javier):** al pulsar «Usar» en una plantilla, el editor abría el borrador pendiente u OTRA plantilla, nunca la seleccionada.
- **Causa RAÍZ — orden invertido en el escritor** (`templatesView.js`): hacía `renderAppView('quotes-new')` y DESPUÉS `sessionStorage.setItem('pf_load_template', …)`. El lector corre SÍNCRONO dentro de esa navegación (`renderQuotesView` NO es async → `loadInitialData()` llega al `getItem` sin ningún `await` por delante), así que leía SIEMPRE el valor de la vez anterior. Off-by-one puro.
- **Control natural que lo probó sin ejecutar:** hay DOS escritores de la misma clave — «Duplicar» (`quotesDetailView.js`) hace `setItem` → navegar (correcto, nunca se reportó roto) y «Usar plantilla» lo hacía al revés. Mismo lector, resultados opuestos: el lector estaba bien, el bug era el ORDEN del escritor.
- **Segundo bug (destapado en el recon, sobrevive al swap):** el valor escrito no se consumía en ese ciclo y solo hay un `removeItem` (en la lectura) → la plantilla quedaba HUÉRFANA en `sessionStorage` y el siguiente **«+ Nuevo presupuesto» normal** aparecía con líneas que nadie pidió, suprimiendo además la restauración del borrador. Líneas = dinero.
- **Fix:** (1) SWAP del orden en `templatesView.js` (queda simétrico con «Duplicar»); (2) sello de frescura `_ts` en ambos escritores + el lector acepta SOLO plantillas selladas y recientes (<15 s) — una clave sin sello o vieja se descarta, lo que además neutraliza las huérfanas que ya viven en la sesión de quien usó el build roto; (3) `templatePending` pasa a ser `true` solo si de verdad se cargaron líneas (antes lo era aunque la plantilla viniera vacía, suprimiendo el borrador para nada).
- **Colateral (precedencia de estado, mismo diagnóstico):** en `loadDraft` el IVA por defecto se restauraba DESPUÉS de crear las líneas, así que las líneas sin IVA propio heredaban el defecto anterior. Ahora `vatDefault` se restaura ANTES del `forEach`.
- **Verificado EN VIVO contra staging** (mismo script, mismas fixtures, solo cambian los 3 JS): antes → paso1 vacío, paso2 mostraba A, paso3 mostraba B huérfana; después → paso1 A, paso2 B, paso3 vacío. Fixtures efímeras `QA-134-*` creadas y borradas (2/2).
- **NO tocado — es SCRUM-132:** el IVA de las líneas de plantilla. Verificado que `addLine` lee `initial.vat` y que al guardar plantilla se escribe `tax: vatPerc/100` → **doble desajuste de clave (`tax` vs `vat`) y de unidad (0,21 vs 21)**: hoy AMBOS caminos de carga descartan el IVA de la plantilla y aplican el defecto. Por eso `tax: (l.tax || 0)` (`:2009`) es código muerto y pasarlo «crudo» no arreglaría nada. Sin schema.

### [x] P0-AUTH-1 · Un operario no puede volver a entrar: `/auth/login` solo buscaba en `Merchant` (hallazgo 22-jul; corregido en SCRUM-92)
- **Síntoma:** `requestMagicLink` (`auth.service.ts`) resolvía la cuenta con
  `prisma.merchant.findUnique({ where: { email } })` y salía por un `return` silencioso si no
  encontraba nada — un Operario es un `TeamMember`, no un `Merchant`, así que nunca se creaba
  token ni se enviaba email. `POST /auth/login` respondía igual el 200 genérico ("recibirás el
  enlace en breve") mintiendo: no había nada que esperar.
- **Alcance:** afectaba a TODOS los operarios a partir del **segundo** acceso. El primer acceso
  funciona (va por `inviteTeamMember`, otro camino) — el fallo aparece al volver: cerrar sesión,
  cambiar de móvil, que caduque la cookie. Sin arreglo, el único camino era que el Admin
  reenviara la invitación desde Configuración → Equipo, y nadie sabía que hacía falta.
  Bloqueaba el plan Equipo (su valor depende de que el operario pueda volver a entrar solo).
- **Corregido en SCRUM-92:** `requestMagicLink` ahora también busca en `TeamMember` si no
  encuentra `Merchant`, y emite el mismo `AuthSession {merchantId, teamMemberId,
  type:'magic_link'}` que ya crea `inviteTeamMember` — `verifyMagicLink`/`getSession`/
  `authMiddleware.ts` quedan **intactos** (ningún archivo de auth aparte de `auth.service.ts`
  se tocó), así que el rol/tenancy de la sesión resultante no es lógica nueva. Verificado
  end-to-end en el test gateado: token real → `GET /auth/verify` real → cookie real →
  `getSession` con `merchantId`/`teamMemberId`/`role` correctos → **403 real** en una ruta
  admin-only con esa sesión (el operario NO puede colarse como admin por este camino nuevo).
  `suspended` recibe el mismo trato que "no existe" (sin token, sin email, pero SÍ logueado en
  servidor); `invited` se deja pasar a propósito (se activa al canjear el link, igual que
  aceptar la invitación — comportamiento ya existente de `verifyMagicLink`, sin cambios). La
  respuesta 200 genérica de `/auth/login` no cambia (regla anti-enumeración intacta).
- **Decisiones de las preguntas abiertas del ticket, resueltas contra el schema real:**
  multi-merchant es estructuralmente imposible (`TeamMember.email` es `@unique` GLOBAL);
  colisión Merchant/TeamMember con el mismo email es posible pero rara (gana el Merchant, se
  comprueba primero); rate-limit (`loginLimiter`) ya cubre la rama nueva sin cambios (envuelve
  toda la ruta `/auth/login`, antes de llamar a `requestMagicLink`).
- **Hallazgo colateral — CORREGIDO en SCRUM-94 (23-jul-2026):** `registerMerchant` (`/auth/register`)
  solo comprobaba `Merchant.email`, nunca `TeamMember.email` — un operario podía "registrarse" con su
  propio email y crear un Merchant nuevo bajo el mismo email (la misma colisión, pero auto-inducida),
  perdiendo su acceso como operario. Fix (opción 1): si el email es un `TeamMember` no suspendido y no
  es Merchant → **409 `email_belongs_to_team`** con mensaje claro pero genérico (sin revelar la
  empresa), sin crear merchant fantasma. Ver la entrada de SCRUM-94 en `YAQU_MASTER.md`.

### [x] P1-ROL-1 · `PATCH /admin/jobs/:id` no gatea por rol: un OPERARIO puede alterar el tratamiento FISCAL (hallazgo SCRUM-89, 24-jul; resuelto en SCRUM-120, 23-jul)
- **Síntoma:** `router.patch('/:id')` en `jobs.routes.ts` NO lleva `requireRole('admin')`. Un Técnico (operario) puede enviar `{ tipoOperacion }` y cambiar la bandera que decide CÓMO SE FACTURA el Trabajo (`OPERACIONES_SUELTAS` = recapitulativa mensual · `TRABAJO_UNICO` = factura al concluir). Un operario cambiándola por error altera el tratamiento fiscal (mes natural de la recapitulativa, SCRUM-17).
- **Descubierto:** durante SCRUM-89 (botones muertos por rol). SCRUM-89 solo cubre el FRONT (deshabilitar los botones de dinero de jobDetailView/jobsView con explicación); este es un gap de BACKEND, fuera de su alcance → de ahí este ticket aparte.
- **No es escalada de privilegios de datos** (el operario solo toca SUS Trabajos, SCRUM-23); es un problema de INTEGRIDAD FISCAL y de coherencia de permisos.
- **Análisis — qué campos del PATCH gatear** (el handler mezcla campos de técnico y de admin, así que un `requireRole` a nivel de RUTA rompería lo legítimo del operario; hace falta gate POR CAMPO en el handler):
  - **Técnico ✅ (trabajo de campo):** `status` (agendar/empezar/terminar — su día a día), `scheduledAt` (agendar), `notes`.
  - **Admin-only ❌ (a gatear):** `tipoOperacion` (bandera FISCAL — el motivo del hallazgo); `assignedUserId` (reasignar el Trabajo a otro operario = supervisión/gestión de equipo, coherente con S1 "equipo = admin").
  - **Decidido (SCRUM-120) → ADMIN:** `status: 'cerrado'` ("Cerrar trabajo") es administrativo, no operativo: es la ÚNICA transición IRREVERSIBLE de la FSM y además MATA la vía de "Cobrar el resto" (cierra el cobro). El operario ya tiene `terminado` (marca que acabó el trabajo de campo); `cerrado` = "este trabajo está liquidado", y esa decisión sobre el dinero del jefe no la toma un operario.
- **Resuelto (SCRUM-120, 23-jul):** gate POR CAMPO en el handler `PATCH /admin/jobs/:id` (no `requireRole` de ruta, que rompería lo legítimo del operario). Si `req.userRole !== 'admin'` y el body trae `tipoOperacion`, `assignedUserId` o `status:'cerrado'` → **403** `{error:'forbidden', required_role:'admin', field}`. **FAIL-CLOSED:** si un campo admin-only viene MEZCLADO con campos legítimos, se rechaza el PATCH ENTERO (nada se aplica) — en zona fiscal no se aplica parcialmente. Front: el selector "Tipo de trabajo · Cambiar" se muestra DESHABILITADO con explicación para el técnico (no dejar botón muerto; misma norma que SCRUM-89 — un gate nuevo que deja UI huérfana se arregla en el MISMO PR). Test gateado propio `tests/scrum120-patch-job-roles.test.mjs` (a nivel de CAMPO; A12.4 es a nivel de ruta): técnico `{tipoOperacion}`/`{assignedUserId}`/`{status:'cerrado'}`/mezcla → 403 y nada aplicado; técnico `{notes}`/`{status:'terminado'}` → 200; admin todo → 200. Sin schema.

### [x] P0-1 · Pago con tarjeta devuelve 401 Unauthorized
- **Síntoma:** al pulsar "Pagar con tarjeta" en `/pay/invoice/:id` navega a `/pay/card/:id` y devuelve 401 (body "Unauthorized"). El cliente no puede pagar.
- **Causa probable:** la ruta `/pay/card/:id` tiene middleware de autenticación (la usa el cliente NO logueado), o `STRIPE_SECRET_KEY` mal configurada / falla la creación de la Checkout Session.
- **Arreglo:** `/pay/card/:id` debe ser **pública** igual que `/pay/invoice/:id` y `/pay/quote/:id`. Si el 401 viene de Stripe, verificar keys de test y la creación de sesión.
- **Done cuando:** un cliente sin sesión llega a Stripe Checkout y paga en modo test sin 401.
- **CAUSA RAÍZ (9 jun):** la ruta YA era pública (verificado en yaqu.app: `/pay/card/abc`→400, `/pay/card/999999999`→404). El 401 nacía en **Stripe al crear la Checkout Session** (clave rechazada) y se filtraba crudo porque el handler no tenía try/catch. Commit `110913b`: try/catch que **loguea el motivo real de Stripe** (visible en Railway) y muestra una página 503 clara en vez de "Unauthorized". **PENDIENTE para cerrar:** poner una `STRIPE_SECRET_KEY` de test VÁLIDA (`sk_test_…`) en Railway y verificar el pago real. No marcado `[x]` hasta verificarlo end-to-end.

### [x] P0-2 · "Abrir PDF" devuelve not_found
- **Síntoma:** en el detalle de factura, "Abrir PDF" va a `/dashboard/PENDING_PDF` y devuelve `{"error":"not_found"}`.
- **Causa:** el campo del PDF de la factura vale literalmente `PENDING_PDF` — el PDF nunca se generó.
- **Arreglo:** investigar por qué la generación se queda en `PENDING_PDF` (¿storage/credenciales? ¿job async que no corre? ¿síncrono que falla?). Que el PDF se genere de verdad. Mientras esté pendiente, el botón debe mostrar "Generando…" o disparar la generación, **nunca** enlazar a un estado.
- **Done cuando:** "Abrir PDF" abre un PDF real de la factura.
- **CAUSA RAÍZ (9 jun):** `generateInvoicePdf` **funciona** (probado en local: PDF válido de 5 KB; el código no está roto). El problema: la factura nace con `pdfUrl='PENDING_PDF'` al aceptar y el PDF solo se generaba en el pago (`ensureInvoiceForCharge`), y el front enlazaba a ese `pdfUrl` crudo. Además el fs de Railway es **efímero** (se pierde al redeploy). Commit `04f4886`: nueva ruta `GET /admin/invoices/:id/pdf` que **genera bajo demanda** si está PENDING o el fichero no existe, y lo sirve; el botón "Abrir PDF" apunta ahí (nunca al `pdfUrl` crudo). Ruta verificada montada+protegida en prod (401 sin sesión). **PENDIENTE:** abrir "Abrir PDF" en una factura real (sesión admin) y comprobar que sale el PDF.

### [x] P0-3 · La factura no se marca como PAGADA tras el pago
- **Síntoma:** el pago con tarjeta se confirma (página "Pago confirmado" + WhatsApp de confirmación enviado), pero la factura CF000007 sigue en PENDIENTE en el dashboard.
- **Pista clave:** el WhatsApp de confirmación SÍ se envía → el handler de "pago confirmado" se ejecuta, pero no actualiza el estado. Buscar ahí.
- **Arreglo:** en el flujo de pago confirmado (Stripe webhook `checkout.session.completed` / `payment_intent.succeeded`, o el handler que dispara la confirmación), marcar la **factura como PAGADA** y el **cobro como pagado**. Verificar que `STRIPE_WEBHOOK_SECRET` está configurado y que el evento se procesa.
- **Done cuando:** tras pagar, la factura pasa a PAGADA automáticamente.
- **CAUSA RAÍZ (9 jun):** el handler de pago confirmado (`POST /webhooks/psp` `payment.confirmed`, al que reenvía el webhook de Stripe) solo marcaba la factura pagada si `ensureInvoiceForCharge()` devolvía `invoiceId`, y esa función **genera el PDF**; al fallar el PDF (P0-2) lanzaba → `invoiceId` null → factura PENDIENTE pese al cobro pagado (y el confirm caía al fallback `#cobro` → P1-6). Commit `c7c3298`: tras confirmar el cobro se localiza la factura ligada (por `invoice.chargeId` o vía `Quote.chargeId`→`invoice.quoteId`) y se marca `paid`+`paidAt` **independiente del PDF**. **PENDIENTE:** verificar con un pago de tarjeta nuevo (depende de la clave Stripe de P0-1). La CF000007 ya pagada no se auto-corrige (su evento ya pasó); marcarla a mano o re-test.

### [x] P0-4 · La factura no llega al cliente (ni WhatsApp ni email)  — email ✅ (WhatsApp link → P3-4)
- **Síntoma:** dice "la factura se enviará por WhatsApp y email automáticamente", pero no llega por ningún canal. El cliente paga y no recibe su factura.
- **Depende de:** P0-2 (primero el PDF tiene que generarse de verdad).
- **Arreglo:** email → enviar la factura en PDF adjunto usando el mailer existente. WhatsApp → opción MVP recomendada: que el mensaje de confirmación de pago lleve un botón/enlace "Ver factura" que abra el PDF/página de la factura (mismo patrón que "Ver presupuesto"/"Pagar ahora"). Opción completa (más adelante): plantilla con cabecera de documento para adjuntar el PDF en el chat.
- **Done cuando:** tras pagar, el cliente recibe la factura por email (si tiene) y por WhatsApp (enlace o PDF).
- **CAUSA RAÍZ (9 jun):** el email no llegaba porque `sendInvoiceEmail` usaba nodemailer/SMTP; sin `SMTP_URL` (prod usa Resend) caía a `streamTransport` → solo escribía un `.eml` a disco, **no enviaba**. Commit `0bf44f7`: ahora envía por **Resend** con el PDF en base64 adjunto; helper `ensureInvoicePdf` genera el PDF si falta; el email post-pago se intenta SIEMPRE (psp/mp). **WhatsApp PENDIENTE:** entregar la factura por WhatsApp necesita un botón "Ver factura" (URL dinámica) en una plantilla de confirmación → **alta/re-aprobación en Meta** (no se puede añadir botón a una plantilla aprobada sin re-aprobarla). El código del builder se añadirá cuando exista la plantilla. **VERIFICAR:** tras un pago, que llegue el email con PDF (requiere `RESEND_API_KEY` ok + cliente con email).

### [ ] P0-SEC-8 · `/recibo/:token?mail=saved&eml=…` mete un href SIN VALIDAR EL ESQUEMA (SCRUM-807, 7-sep-2026)
- **🔴 MEDIDO, no supuesto.** `receipt.routes.ts:115` pinta `<a href="${esc(emlParam)}">` con `emlParam = req.query.eml` en crudo. `esc()` escapa HTML y hace bien lo suyo; un href no se defiende escapando HTML sino **validando el esquema**, y en `javascript:alert(1)` no hay nada que escapar.
- **Llegan al atributo las SEIS cargas probadas** — `javascript:`, `JaVaScRiPt:` (mayúsculas), `data:text/html,…`, `vbscript:`, con espacio delante y partida por un salto de línea. **CORRIJO MI PROPIA CIFRA:** el primer informe dijo «5 de 6» porque la sexta la mandé mal codificada; con `encodeURIComponent` llega también. Medido las dos veces.
- **Y SE EJECUTA, comprobado en Edge de verdad** (no razonado): con el ancla tal cual se emite —lleva `target="_blank"`— Edge **no** lo ejecutó; **sin** el target y por navegación directa a ese mismo href, **sí**: corrió código en el origen de la aplicación. Otros navegadores NO medidos.
- **Alcance medido:** la página **no tiene CSP** (ni `X-Frame-Options` ni `X-Content-Type-Options`). A favor: la cookie de sesión es `HttpOnly; SameSite=Lax` (+`Secure` en producción), así que no se puede leer desde JS. Hace falta un `receiptToken` válido, o sea que quien **manda** el enlace del recibo controla también la carga.
- **Lo que lo hace evitable del todo:** el ÚNICO productor legítimo de `?mail=saved&eml=` es `dev.routes.ts:99-100`, y `/dev` sólo se monta si `NODE_ENV!=='production'` (`app.ts:354`). En producción **nadie** genera ese banner y la página lo sigue pintando a quien se lo pida. El texto dice «(modo dev)» pero el código no lo comprueba.
- **De regalo, en la misma línea:** es el único `target="_blank"` del fichero **sin** `rel="noopener"` — las otras tres anclas sí lo llevan. Con una URL externa eso da acceso a `window.opener`.
- **NO SE HA ARREGLADO A PROPÓSITO:** el encargo manda parar y avisar antes de construir. Arreglo propuesto y no hecho: **validar el esquema donde se construye el href** (no dentro de `esc()`: darle dos trabajos garantiza que un día haga mal uno de los dos), y/o poner el banner tras el mismo gate de entorno que su único productor.
- **Done cuando:** `?eml=javascript:…` no produce un href con ese esquema, y un `https://` legítimo sigue funcionando. Verificado en yaqu.app.
- **✅ ARREGLADO EN SCRUM-807 (segunda parte), PENDIENTE DE VERIFICAR EN yaqu.app.** Sigue en `[ ]` a propósito: la regla de este fichero exige verificarlo en producción y desde el árbol de trabajo no se puede.
  - **Qué se cambió, tres cosas en la misma línea:** ① el href pasa por `hrefSeguro()` —lista blanca de esquemas, en `core/utils/utils.ts` **al lado de `esc` y no dentro**—; ② el banner queda tras `config.NODE_ENV !== 'production'`, el MISMO gate que su único productor (`/dev`), con lo que el código cumple lo que su rótulo «(modo dev)» ya prometía; ③ `rel="noopener"`, que era el único `target="_blank"` del fichero sin él.
  - **Antes y después, pegados:** llegaban **6 de 6**, ahora llegan **0 de 6** (todas salen `#`), y el `.eml` real del flujo de dev y un `https://` legítimo siguen pasando intactos. Con el gate: en producción simulada el banner NO se pinta; en dev sí.
  - **Guard:** `tests/scrum807-esquemas-del-href.test.mjs` (6 tests). Retirar cualquiera de las cuatro defensas lo pone en rojo — comprobado mutándolas una a una y restaurando byte a byte.

### [ ] P0-SEC-8b · NOTA de lo que se midió y NO era vulnerable (mismo censo)
- `googleReviewUrl` (`receipt.routes.ts:255` y `:261`, más el perfil público) **NO es inyectable por su puerta real**: las 6 cargas dan `PUT /admin/merchant` → **400** y no se guarda nada; un `https://` legítimo → 200 y se pinta. Lo para el `z.preprocess` que antepone `https://` a todo lo que no empiece por http, que rompe cualquier otro esquema antes de `.url()`. Censados TODOS los escritores de la columna: sólo hay uno de usuario, y es ése.
- Queda escrito porque una defensa que funciona **por un efecto lateral** (el prefijo se puso para tolerar `g.page/r/…` sin protocolo, no para bloquear esquemas) es una defensa que alguien puede quitar sin saber lo que sujetaba.

---

## P1 — Bugs visibles al cliente / datos incorrectos

### [x] P1-1745 · en un móvil de 390 la hoja «Editar albarán» no deja leer el concepto y sus controles no llegan al pulgar; en «Agendar», tampoco (17-nov-2026, fila 29 del recorrido H6 de SCRUM-1686; arreglado en SCRUM-1745 y visto en yaqu.app)
- **Población:** todo el que edita o crea un albarán desde la ficha del trabajo en un móvil, y todo el que agenda o reagenda un trabajo.
- **Qué pasa:** en la hoja, con precios, el campo Concepto mide 30 px de ancho y enseña 4 px de un texto de 182; sin precios enseña 118 de 182. Los campos de cada línea miden 36 px de alto, las casillas 13×13 y el «✕» de quitar línea 34 de ancho. En el modal, «Cancelar» y el botón principal miden 30 px y la fecha 38.
- **Medido, no supuesto:** en yaqu.app a 390 (recorrido H6). El guard da las mismas cifras contra el `styles.css` descargado de producción el 17-nov-2026: 12 de 18 casos en rojo, los 12 de móvil.
- **Causa raíz:** cada línea del editor es una sola fila con cinco campos y un botón, y el JS reparte el ancho con `flex` en línea: a 390 al Concepto le toca lo que sobra. Los campos, las casillas y los botones de `.btn-sm` heredan su alto de escritorio.
- **Qué se cambió (SCRUM-1745):** un bloque de CSS sólo para móvil (≤ 768 px), sin tocar JS. Cada línea pasa a dos renglones (Concepto con su «✕»; debajo cantidad, unidad, precio e IVA), los campos y los botones miden 44 px y las casillas reciben el toque en 45. A 1280 nada cambia. Ni un texto nuevo. Detalle en `docs/master/SCRUM-1745.md`.
- **Guard:** `npm run guard:hojas-del-trabajo-44` (`scripts/guard-hojas-del-trabajo-44.mjs`, de navegador): 18 de 18 en verde con el arreglo, a 390×844, 320×568 y 1280×800.
- **No medido:** la hoja de alta del albarán y los demás modales de Trabajos (reciben el mismo CSS, el guard no los abre), Safari, y el teclado en pantalla.
- **Visto en yaqu.app tras el merge (regla 42, 17-nov-2026 17:33Z, `/health` = `e5145bc54e9709de09ac362a6d6c4d156bb32ac4`):** el `styles.css` que sirve producción es idéntico byte a byte al de `main`, y el guard contra ese fichero descargado da 18 de 18. En la cuenta QA, hoja «Editar albarán» de dos borradores (AB260008 con precios, AB260003 sin precios) y modal «Agendar» desde la lista de Trabajos. A 390 y a 320: el Concepto mide 292 y 222 px y se lee entero, cada campo y cada botón mide 44 px, las casillas reciben el toque en 46×45 y nada se sale de lado; en «Agendar», fecha, «Cancelar» y «Agendar» a 44 px. A 1280 siguen como estaban (campos de 34, botones del modal de 30). Detalle en `docs/master/SCRUM-1745.md`, «Regla 42». No medido en producción: la hoja de un albarán emitido (su ficha no ofrece «Editar líneas»), «Reagendar», el rol técnico, Safari y el teclado en pantalla.

### [x] P3-1745c · en un móvil de 320 el Concepto de la hoja «Editar albarán» se queda 2 px corto con la letra del panel, y el guard no lo veía porque medía con la letra de cada máquina (17-nov-2026, CI de `main`, run 44131850649; arreglado en SCRUM-1745c y visto en yaqu.app el 18-nov-2026)
- **Población:** quien edita o crea un albarán desde la ficha del trabajo en una pantalla de menos de 360 px. A 360 y a 390 no pasaba.
- **Qué pasa:** con Inter, un concepto de 31 letras («(prueba) Revisión de la caldera») pide 198,1 px y el campo enseñaba 196.
- **Medido, no supuesto:** `guard:hojas-del-trabajo-44` daba 18 de 18 en Windows y 4 hallazgos en el runner de CI («enseña 196 px de 211») con el mismo árbol. Montando la página con `/fonts/inter.css`, las dos máquinas miden lo mismo: 4 hallazgos, «196 de 198».
- **Causa raíz:** dos. Del producto: a 320 el renglón del Concepto mide 222 px y su relleno lateral se lleva 24. Del guard: enlazaba `tokens.css` y `styles.css` a mano, sin la hoja de la letra, y medía el texto con la de reserva (la familia de SCRUM-1603).
- **Qué se cambió (SCRUM-1745c):** por debajo de 360 px el relleno lateral del Concepto baja de 12 a 8 (enseña 204 px); a partir de 360 nada cambia. El guard monta las hojas del índice con su letra, espera las caras, sale CIEGO si no llegan y dice con qué letra midió; control nuevo G (sin el bloque, C tiene que ver Conceptos cortados).
- **Guard:** `npm run guard:hojas-del-trabajo-44`: 18 de 18 con Inter; cuatro mutaciones (letra en 404, hoja de la letra en 404, C que no mira, letras servidas como texto) salen 2, y sin la regla nueva sale 1.
- **No medido:** que el runner dé las mismas cifras con Inter (lo dirá el CI), un móvil de 320 de verdad, Safari. Regla 42 pendiente.
- **Visto en yaqu.app (regla 42, 18-nov-2026, 07:43Z, `main` en `6881a0d27`):** la hoja de estilos que sirve producción es la de `main` (mismo blob, `cd9a9d64`). Con ella, `guard:hojas-del-trabajo-44` da 18 de 18 con «LETRA: Inter». En la página real (cuenta +qa, trabajo #84, hoja «Editar albarán AB260008» a 320): «Concepto ve 220 de 220», 17 controles, toque mínimo 44,6 px, nada fuera de norma. Que el CI de `main` quedara en verde lo midió el orquestador, no esta sesión. Sigue sin medir: un móvil de 320 de verdad y Safari. Detalle en `docs/master/SCRUM-1745.md`.

### [x] P1-1742 · en un móvil de 390 el pad de firma del parte no cabe: el recuadro del cliente empieza fuera de la pantalla y «Confirmar firma» queda cortado (16-nov-2026, filas 14, 15 y 16 del recorrido H6 de SCRUM-1686; arreglado en la misma rama)
- **Población:** toda firma de un parte desde un móvil, la del técnico y la del cliente. Peor cuanto más resumen lleva el parte: el del cliente enseña las líneas encima del recuadro.
- **Qué pasa:** a 390×844 el pad mide más que la ventana (técnico 901 px, cliente 1.195 px). El recuadro del cliente empieza en y=925 y «Confirmar firma» queda en y=1129. Se puede desplazar, pero el dedo sobre el recuadro dibuja en vez de desplazar. Además «Borrar», «Cancelar» y «Confirmar firma» miden 30 px de alto, y «Nombre de quien firma» nace vacío para el técnico aunque el parte ya diga quién es.
- **Medido, no supuesto:** en yaqu.app, 16-nov-2026, recorrido H6 (apéndice H6b de `docs/master/SCRUM-1686.md`). El guard reproduce las mismas cifras sobre `main` (11 de 11 casos en rojo; recuadro del cliente y=925–1115, «Confirmar» y=1129–1159, botones 30/30/30).
- **Causa raíz:** la tarjeta del pad no tenía tope de alto ni zona propia de desplazamiento: todo su contenido (título, quién firma, resumen, recuadro y botones) crecía en una sola columna. Los botones heredaban el alto de `.btn-sm`.
- **Qué se cambió (SCRUM-1742):** la tarjeta tiene tres pisos (cabeza, cuerpo y pie) y sólo el cuerpo se desplaza; `.firma-pad` se limita al alto de la ventana; el recuadro baja de 190 a 150 px en ventanas de menos de 700 px de alto; los tres botones del pie miden 44 px con regla acotada (`.btn-sm` global no se toca). El pad del técnico nace con su nombre sólo si el parte nombra a UN técnico; el del cliente no cambia (SCRUM-300). Ni un texto nuevo. Detalle en `docs/master/SCRUM-1742.md`.
- **Guard:** `npm run guard:pad-de-firma-cabe` (`scripts/guard-pad-de-firma-cabe.mjs`, de navegador): 11 de 11 en verde con el arreglo, técnico y cliente a 390×844, 390×664, 320×568 y 1280×800. Y `tests/scrum1229-firma-del-tecnico-viaje.test.mjs` (9 de 9; 4 nuevos).
- **Visto en yaqu.app tras el merge (regla 42, 17-nov-2026 08:15Z, `/health` = `4566832477aa7b101588984765887369d6d0f024`):** parte #23 PT-2026-015 de la cuenta QA, en borrador y sin firmar, técnico y cliente. A 390×844 recuadro y=560–750 y «Confirmar firma» y=764–808, dentro de 844, sin desplazar (antes del despliegue, el mismo día y sobre el mismo parte: técnico «Confirmar» hasta y=865; cliente recuadro en y=925 y «Confirmar» en y=1129). A 1280×800, recuadro y=516–706 y «Confirmar» y=720–764. «Borrar», «Cancelar» y «Confirmar firma», 44 px en las cuatro pasadas. Detalle en `docs/master/SCRUM-1742.md`, «Regla 42». No medido: móvil apaisado, teclado en pantalla y Safari.

### [x] P1-1722c · en un móvil de 390 el parte de trabajo se sale 61 px por la derecha y no se puede desplazar (16-nov-2026, hallazgo del recorrido H6 de SCRUM-1686; P0 para el PILOTO-1; arreglado en la misma rama)
- **Población:** todo parte cuya «Obra y referencia» sea una dirección larga. Desde SCRUM-1674 el parte hereda la dirección del trabajo, así que es cualquier parte abierto desde un trabajo con dirección. Medido con `Calle Mayor 14, 3º B, 28801 Alcalá de Henares` (45 caracteres): +61 px en el parte PT-2026-014 y +114 px con la misma obra inyectada en PT-2026-011. Sin obra no pasa.
- **Qué pasa:** la hoja mide 451 px en una ventana de 390. `html, body` llevan `overflow-x: clip`, así que no hay barra: el borde derecho de «Salida», «Kilómetros», «Ordenar en líneas» y los recuadros de firma queda fuera de la pantalla.
- **Medido, no supuesto:** en yaqu.app, con rol de operario simulado, con rol de admin y sin emulación de móvil (los tres igual). Vaciando en el DOM vivo el resumen de «Obra y referencia» la hoja vuelve a 390; vaciando los otros tres, no. Evidencias: `docs/evidencias/scrum1722c/antes-salida.txt` (3 de 18 pasadas en rojo) y `despues-salida.txt` (0 de 18).
- **Causa raíz:** regresión de SCRUM-1722 (12-nov). La regla que centra la hoja (`max-width` + `margin-inline: auto`) no le pedía ancho; dentro de `.main` (flex en columna) un hijo con márgenes `auto` deja de estirarse y mide lo que su contenido. SCRUM-1722b lo arregló sólo desde 1024.
- **Qué se cambió (SCRUM-1722c):** `width: 100%` en esa regla de `styles.css`. Y la sonda del parte, que el 12-nov dio «desborde 0» porque medía `html.scrollWidth` (0 bajo `clip`) sobre partes sin obra: ahora mide el borde derecho real, lleva la obra larga como control positivo y sale con código 1.
- **Guard:** `tests/scrum1722c-la-hoja-del-parte-pide-su-ancho.test.mjs`; rojo sobre el CSS de `main` (1 de 6), verde con el arreglo (6 de 6).
- **Visto en yaqu.app (regla 42, 16-nov-2026, de 17:15Z a 17:18Z; SCRUM-1722, comentario 21954):** yaqu.app sirve el `styles.css` de `main` (mismo sha256; el de antes del merge da otro). La sonda sin servir CSS local, 7 casos × 390, 1024 y 1280: **21 pasadas, 0 con desborde, 0 ciegas**. El caso real en borrador es ahora el parte PT-2026-015 (el PT-2026-014 se firmó en el recorrido). Control positivo, sirviendo el CSS de antes: el borrador mide 451 px (+61) y el PT-2026-014 ya firmado mide 533 px (+143), que era la fila 26 del recorrido; con el CSS de producción los dos miden 390.

### [ ] P1-1646c · con un `'` en el nombre del negocio, «Firmar y aceptar» del presupuesto no hace nada (12-nov-2026, hallazgo de la vara de SCRUM-1646c; arreglado en la misma rama)
- **Población:** todo negocio cuyo `legalName` (o `name`, si no hay) lleve un apóstrofo — `D'Ángelo Reformas`, `Can Pep's`… —. Medido con `Fontanería & Hijos <Sur> 'Pepe'`: el error nombra el identificador que sigue al `'`, así que el que rompe es el apóstrofo (`&` y `<>` iban en el mismo nombre). Las comillas dobles NO se midieron en main.
- **Qué pasa:** en la página `/pay/quote/:token`, el cliente firma, pulsa el botón y no ocurre nada: ni POST, ni éxito, ni aviso. El presupuesto no se acepta.
- **Medido, no supuesto:** el HTML de `main` (`95265b07c`) con ese nombre, compilado script a script con `vm.Script` → `#1 ok · #2 ok · #3 SyntaxError: Unexpected identifier 'Pepe'`, en la cara de un precio y en la de tres opciones. Y en navegador con la CSP aplicada: 10 de 26 capturas distintas, todas «tras pulsar». Evidencias: `docs/master/evidencias/SCRUM-1646c/capturas.salida.txt` y `compilar-en-linea.mjs.txt`.
- **Causa raíz:** el enlace de compartir por WhatsApp se metía con `encodeURIComponent` dentro de un literal JS de comilla simple del tercer `<script>` en línea; `encodeURIComponent` no escapa `'`, así que el apóstrofo cerraba el literal.
- **Qué se cambió (SCRUM-1646c):** el script en línea desaparece; el guion se sirve desde `'self'` y todo lo que iba interpolado (incluido el nombre y el enlace) viaja en un `<script type="application/json">`, que no se ejecuta. Un `'` en un dato ya no puede tocar código.
- **Guard:** `tests/scrum1646c-presupuesto-sin-script-en-linea.test.mjs`, «ARREGLO · un nombre de negocio con «'»…»: firma, POST y éxito con el nombre tal cual. Mutante que lo tumba SÓLO a él (8/9): entidad-escapar el `'` del texto de confirmación.
- **Sigue en `[ ]`:** falta verlo en yaqu.app tras el merge (un negocio de QA con `'` en el nombre).

### [x] P1-1317 · la pantalla de Productos del OPERARIO sale con la lista vacía: `renderProductsView` lanza al cablear el margen (1-oct-2026, hallazgo de SCRUM-1317; arreglado en la misma rama)
- **Qué pasa:** con sesión de operario, abrir Productos lanza `TypeError: Cannot read properties of
  null (reading 'addEventListener')` en `cablearMargen` (`productsView.js:604`, llamado desde
  `:643`). El formulario se pinta, pero `refresh()` no llega a correr y la tabla se queda sin filas.
- **Medido, no supuesto:** en Edge, con el panel de `origin/main` `bee39d3b51e300ff4efdda3befcb1eff4626f988`
  y `/admin` simulado: operario → 0 filas con 1 producto en el servidor, y el error de arriba; admin →
  1 fila y ningún error. Y en el banco de vistas, montando la vista con `rol: 'tecnico'`.
- **Causa raíz:** SCRUM-597 le retira al operario los campos «Coste» y «Margen %» del alta
  (`retirarEconomiaSiNoLaVe`), y unas líneas después se cablean los tres campos sin mirar si siguen
  ahí. El modal de edición sí se protegía (`:349`); el alta, no.
- **Qué se cambió:** `if (costI && margenI) cablearMargen(…)`. Para el admin los dos campos existen,
  así que su pantalla no cambia (lo fija `tests/scrum1317-productos-del-operario.test.mjs`, que
  además teclea un coste y comprueba que el margen se sigue calculando).
- **Por qué no lo cazó nadie:** ningún test monta Productos con rol de operario. El banco de vistas
  usa `admin` por defecto, así que toda pantalla que se bifurca por rol sólo se mide por una rama.
- **Quedaba abierto, y lo cierra SCRUM-1338 (1-oct-2026):** el botón «Crear producto» del alta no se le vetaba al operario, aunque
  `POST /admin/products` exige admin desde SCRUM-614. Ahora va deshabilitado y con su nota (`docs/master/SCRUM-1338.md`).

### [x] P1-1303 · una anulación que pierde la carrera contra un cobro deja la factura `paid` CON su eslabón de anulación sellado (1-oct-2026, residual de SCRUM-1303; resuelto en SCRUM-1314b, 24-oct-2026)
- **Resuelto en SCRUM-1314b (24-oct-2026), con el GO del fundador sobre el camino de emisión
  (SCRUM-1314 c.20754):** el sellado y el paso a `annulled` son ahora UNA sola `update`, con `pending`
  en el `where`, dentro de la transacción y el cerrojo del sellado, y la liberación de albaranes va en
  esa misma transacción. Si el cobro gana, no casa ninguna fila (P2025), se deshace todo y no queda
  eslabón. Y una factura que ya tiene `vfAnulHash` no se vuelve a sellar (antes un reintento tras un
  500 pisaba la huella). El caso «RESIDUAL CONOCIDO» del test de abajo pasa a afirmar que el eslabón
  huérfano NO existe. **Lo que no cierra:** las filas que ya pudieran haber quedado así (el recuento
  P3 de c.20754 es de sólo lectura y aparte), ni el alta, R1, la remisión o el XML, que el GO no cubre.
  Registro: `docs/master/SCRUM-1314.md`, tramo 1314b.
- **Qué pasa:** `POST /admin/invoices/:id/annul` sella la anulación (`applyVeriFactuAnulacion`, que
  escribe `vfAnulHash`/`vfAnulPrevHash`/`vfAnulTimestamp` y extiende la cadena) ANTES de escribir el
  estado, en su propia transacción. Si un cobro entra mientras se sella, desde SCRUM-1303 la escritura
  del estado ya no pisa la factura (`pending` va en el `where`) y la ruta contesta el 409
  `invoice_not_pending` de siempre. Pero el eslabón de anulación **ya está sellado**: la factura queda
  `paid` **y** con `vfAnulHash`.
- **No lo introdujo SCRUM-1303:** antes de él, la misma carrera dejaba el mismo eslabón y además
  escribía `annulled` sobre la factura cobrada. El arreglo deja el estado verdadero; el eslabón,
  igual que estaba.
- **Lo que el profesional no sabe:** el 409 reusado («Solo se anula una factura pendiente. Si ya se
  cobró, hay que rectificarla (R1), no anularla.») es cierto pero calla que se selló una anulación. Si
  emite la R1, la cadena lleva las dos.
- **Sin constancia:** no se escribe `factura_anulada` (no se anuló) ni ningún evento nuevo (la unión
  es cerrada, regla 5). Sólo queda un `console.error` con el número, y **un `console.error` NO es
  constancia**.
- **Por qué no se arregló allí:** cerrarlo exige tocar el sellado (reordenarlo o un estado intermedio
  que la Parte L no declara): STOP, reglas 5 y 40. Decide el fundador. Tampoco se repara nada ya
  escrito: primero hay que medir si alguna factura quedó así.
- **Fijado por un test:** `tests/scrum1303-estado-dentro-del-where.test.mjs`, caso «RESIDUAL
  CONOCIDO». Si alguien cambia este comportamiento, cae y remite aquí. *(Desde SCRUM-1314b ese caso
  afirma lo contrario: «tras B′ NO queda eslabón de anulación».)*

### [ ] P1-WA-TASA · La tasa de entrega de WhatsApp lee **100 %** con 9 de 10 mensajes FALLIDOS (15-sep-2026, hallazgo colateral de SCRUM-530)
- **Medido sobre el servicio real**, con la base doblada y filas fabricadas (ni una base, ni una
  clave, ni un byte de red). `getWhatsAppMetrics`, ventana de 7 días:

  | filas de la semana | `sample` | `deliveryRate7d` | `alert.active` |
  |---|---|---|---|
  | 1 entregado + 2 fallidos | **1** | **100** | false |
  | **1 entregado + 9 fallidos** | **1** | **100** | false |
  | 20 enviados, 10 entregados | 20 | 50 | true |

- **Causa raíz, con fichero y línea.** En `src/modules/messaging/domain/whatsappLog.service.ts`:
  `SENT_OR_MORE = {sent, delivered, read}` y `DELIVERED_OR_MORE = {delivered, read}`. El estado
  `failed` **no está en ninguno de los dos**, así que un mensaje fallido no entra en el
  denominador. La «tasa de entrega» no mide entregas sobre envíos: mide entregas sobre **los que
  no fallaron**, y por construcción no puede bajar por culpa de un fallo.
- **La víctima.** Es la misma de SCRUM-530 y es peor de lo que decía el ticket: al fontanero cuyos
  mensajes fallan no sólo no le salta la alerta — **la pantalla le enseña un 100 %**. Y explica por
  qué bajar el umbral de 10 no habría arreglado nada: con 9 fallos, `sample` sigue valiendo 1.
- **Por qué NO se arregla en SCRUM-530.** Cambiar el denominador cambia **a quién se avisa**, y eso
  es decisión de producto (regla 9, otro carril). Además el mes SÍ cuenta los fallos por separado
  (`month.failed`), así que puede que la separación fuera deliberada y haya que leer por qué antes
  de uniformar.
- **Tampoco se ha pinchado en un test**, a propósito: un límite declarado y fijado con un assert
  deja de ser una advertencia y pasa a ser un permiso (SCRUM-827). Queda aquí, sin `[x]`.
- **Done cuando:** se decida si `failed` entra en el denominador, y —si entra— se mida a cuántos
  merchants empieza a alertar. Una alerta que salta para todos se apaga, y entonces no protege a nadie.
- **ARREGLADO EN CÓDIGO (16-sep-2026, SCRUM-862) — pero NO marcado `[x]`.** La regla de este
  fichero dice `[x]` cuando está *hecho **y verificado*** en `yaqu.app`, y esa comprobación es de
  producción: desde una sesión no se toca. Queda a medias a propósito, no por olvido.
  - **Causa raíz / qué se cambió:** el denominador de las dos tasas (7 días y por plantilla) pasa a
    contar INTENTOS con `esIntentoDeEntrega` = `SENT_OR_MORE` ∪ `{failed}`. **No** se metió
    `failed` dentro de `SENT_OR_MORE`, que era lo obvio: ese conjunto alimenta `month.sent` y la
    tarjeta habría enseñado «Enviados 10 · Fallidos 9» contando los mismos nueve dos veces.
  - **Medido:** 1 entregado + 9 fallidos pasa de `sample 1 · 100 % · alerta apagada` a
    `sample 10 · 10 % · alerta ACTIVA`. 20/10 sigue en 50 % y todo-entregado sigue en 100 % sin
    alerta, así que **no empieza a alertar a todo el mundo**: lo que se movió es lo que estaba mal.
  - **Falta:** verlo en `yaqu.app` con datos reales, y entonces marcar `[x]`.

### [x] P1-BIZUM-PAIDVIA · El webhook de Connect grava `method:'card'` a fuego: un Bizum se registraría como tarjeta
- **✅ ARREGLADO 28-jul-2026 (SCRUM-191, con la decisión del fundador):** se añade `bizum_auto` al conjunto cerrado de la regla 22 —`bizum_manual` sería falso (nadie confirmó a mano) y `card` era el bug— y el webhook **lee** el método real (`payment_method_details.type` del cargo, expandiendo `latest_charge`). Si no se puede resolver, se OMITE en vez de inventarlo. **Apareció una hermana** que no estaba en el diagnóstico: el camino de `payment_intent.payment_failed` fijaba el método igual, y la cazó el guard, no la vista.
- **Encontrado:** 28-jul-2026, al ir a hacer visible el Bizum automático en el selector (SCRUM-3 / W4). **Bloquea ese cambio**, no es un hallazgo lateral.
- **Dónde:** `src/modules/payments/connect/connectWebhook.routes.ts:54` — en `checkout.session.completed` se manda `method: 'card'` **literal**, sin mirar con qué pagó el cliente. Hoy no miente porque ese checkout solo acepta tarjeta; en cuanto la capability `bizum_payments` esté activa, el MISMO checkout aceptará Bizum (dynamic payment methods) y todo Bizum entrará al sistema etiquetado como tarjeta.
- **Qué rompe:** la **regla 22** — *«`paid_via` se registra en el 100 % de los cobros»*. No falla por omisión sino por **atribución falsa**, que es peor: el dato existe, parece bueno y es mentira. Arrastra a la columna «Método (paid_via)» del CSV de exportación (el paquete que se entrega al asesor o a una inspección) y al desglose `paidVia` de métricas.
- **El dato SÍ está disponible:** la `Checkout.Session` trae `payment_method_types` y el `PaymentIntent` trae `payment_method_details.type` (`card` | `bizum`). No hay que adivinarlo, hay que leerlo.
- **🚨 POR QUÉ NO SE ARREGLA DE PASO:** el arreglo técnico es de tres líneas, pero **el valor que hay que escribir no lo decido yo**. La regla 22 enumera el conjunto CERRADO `card / bizum_manual / transfer / cash`. Un Bizum automático no es ninguno de los cuatro: `bizum_manual` es falso (no es manual) y `card` es el bug. **Añadir `bizum_auto` es cambio de máster (reglas 5 y 27) → decisión del fundador.**
- **Mientras tanto no hay daño:** `BIZUM_AUTO_ENABLED` está OFF y la capability `bizum_payments` no está activa. **El daño empieza el día que se active la capability**, que es una acción de Dashboard y NO pasa por este repo — o sea que nada del código avisará.

### [x] P1-1 · Botón "Firmar y aceptar presupuesto" sale en ROJO
- **CAUSA RAÍZ (9 jun):** `brandOverrideCss` repintaba `.btn-accept`/`.btn-tier` con el `brandColor` del merchant. Commit `110c73f`: el color de marca va solo en acentos (avatar, bordes, badges, enlaces); el CTA aceptar/firmar es SIEMPRE verde. Verificado en prod: `/pay/quote/24` ya no lleva override en el botón.
- **Síntoma:** en la landing del presupuesto #24 el botón de aceptar y el avatar salen rojos; en #23 era verde. Mismo merchant.
- **Causa probable:** el CTA primario hereda el color de acento del negocio (que puede salir rojo) en vez del verde fijo de marca.
- **Arreglo:** el botón primario (aceptar/firmar) **siempre verde de marca**. El rojo solo para rechazar. El avatar puede tener color propio; el CTA no.
- **Done cuando:** el botón de aceptar es verde en cualquier presupuesto.

### [x] P1-2 · Texto duplicado en la pantalla de pago
- **Síntoma:** `/pay/invoice` muestra "Factura CF000006 · Factura CF000006" (dos veces).
- **Arreglo:** mostrar el nº de factura una sola vez.
- **CAUSA RAÍZ (9 jun):** el `charge.concept` ya era "Factura CFxxxx" y la página añadía otra vez la referencia. Commit `9ef6671`: si el concepto ya incluye el nº de factura, se muestra una sola vez.

### [x] P1-3 · No se guarda el motivo de rechazo real del cliente
- **Síntoma:** el detalle del presupuesto rechazado muestra "Motivo de rechazo: Rechazado desde enlace WhatsApp" (texto genérico hardcodeado), no el motivo (dropdown) ni el comentario que eligió el cliente en el formulario.
- **Arreglo:** persistir el **motivo y el comentario reales** del formulario de rechazo y mostrarlos en el detalle. Si vienen vacíos, dejar vacío, no un texto fijo.
- **Done cuando:** al rechazar eligiendo motivo + comentario, el detalle muestra exactamente eso.
- **CAUSA RAÍZ (9 jun):** (1) el router `/pay` se monta antes del `express.urlencoded` global → el POST del form de rechazo llegaba con `req.body` vacío; ahora la ruta parsea su propio body. (2) la landing reenviaba un comentario combinado con fallback genérico; ahora mapea el código del dropdown a su etiqueta y reenvía `reason`+`comment` por separado, sin texto fijo. Commit `9c28055`.

### [x] P1-4 · Gramática en la confirmación de aceptación
- **Síntoma:** "¡Presupuesto **aceptada y firmada**!" (femenino).
- **Arreglo:** "¡Presupuesto **aceptado y firmado**!".
- **CAUSA RAÍZ (9 jun):** adjetivos hardcodeados en femenino. Commit `d13313a`: concordancia de género según el sustantivo del locale (presupuesto=masc, cotización=fem).

### [x] P1-5 · Terminología "cotización" en el demo de España
- **Síntoma:** la confirmación de rechazo dice "rechazo de la **cotización** #24"; el resto del demo (España) usa "presupuesto".
- **Arreglo:** en el demo ES usar "presupuesto" en todos los textos del cliente. (No tocar i18n LATAM aún — solo unificar el demo ES.)
- **CAUSA RAÍZ (9 jun):** "de la cotización" hardcodeado. Commit `d13313a`: usa el término del locale del merchant (`presupuesto` en ES) con su artículo (del/de la); también el reset del botón de aceptar. No se tocó i18n LATAM.

### [x] P1-6 · WhatsApp de confirmación: "factura ##4" (doble # y nº incorrecto)
- **Síntoma:** dice "tu pago de 109.00 EUR de la factura ##4". Doble "#" y usa el **id del cobro** (4) en vez del **nº de factura** (CF000007).
- **Arreglo:** mostrar el nº de factura real ("CF000007") sin doble #.
- **CAUSA RAÍZ (9 jun):** se pasaba `#${chargeId}` (la plantilla ya antepone "#"). Commit `3d64887`: usa el nº de factura real sin "#" (de la factura emitida o de la ligada al cobro, P0-3). Aplicado en psp y mpWebhook.

### [x] P1-7 · WhatsApp de confirmación usa el nombre de cuenta, no el del negocio
- **Síntoma:** dice "Gracias por confiar en Electricista prueba", pero el resto de mensajes al cliente usan "Demo ES S.L.".
- **Arreglo:** usar el nombre del negocio (el que aparece en presupuesto/factura/landing) de forma consistente en todos los mensajes al cliente.
- **CAUSA RAÍZ (9 jun):** usaba `merchant.name` (nombre de cuenta). Commit `3d64887`: usa `legalName||name`, como presupuesto/factura/landing. Aplicado en psp y mpWebhook.

### [ ] P1-PORTAL-PDF · El botón «📄 Ver PDF» del portal PÚBLICO apunta a una URL bajo `requireAuth`
- **ARREGLADO EN SCRUM-806, PENDIENTE DE VERIFICAR EN yaqu.app.** Sigue en `[ ]` a propósito: la regla de arriba dice que se verifica en yaqu.app, y desde el árbol de trabajo no se puede. Quien mezcle ese PR y lo abra en producción, que lo tache.
  - **Qué se cambió:** el botón deja de derivar de `q.pdfUrl` y apunta a `/pay/quote/<decisionToken>/pdf`, ruta pública nueva en el router que YA resolvía por ese token. Sin `:id` (SCRUM-95). No se acuña ningún token: se lee el que la fila ya tiene; si no lo tiene, el botón no se pinta.
  - **Medido con servidor y dos merchants:** el cliente sin sesión recibe `200 application/pdf` y es SU documento; el profesional lo sigue viendo y es EL MISMO texto; y contra la ruta nueva, el id de otro merchant → 404, el propio → 404, un token inventado → 404, un byte cambiado → 404, 40 ids enumerados → 0 PDFs.
  - **Lo que NO cierra:** el botón hermano «📄 Descargar factura» (`customerPortal.routes.ts:347-350`) sigue igual — pasa por `ensureInvoicePdf`, camino de emisión, SCRUM-762.
- **Encontrado:** 6-sep-2026, midiendo SCRUM-799 (hallazgo colateral: ese ticket era MEDIR el PDF que cambia). **No se arregla ahí.**
- **Dónde:** `customerPortal.routes.ts:302-305` construye el href como `BASE_URL + quote.pdfUrl`, y el portal es **público** (`app.use('/cliente', …)`, `src/app.ts:139`, montado 220 líneas antes del `requireAuth` de la 359).
- **Por qué el valor es malo:** `quotes.pdf_url` lo escribe la propia ruta del PDF con su valor de retorno (`quotesAdmin.routes.ts:548`), y ese valor es **`/admin/quotes/<id>/pdf`** — MEDIDO, no deducido: el generador devolvió `publicUrlPath = "/admin/quotes/362/pdf"`. El cliente acaba pinchando una ruta de admin.
- **Hoy está LATENTE:** los 15 presupuestos de dev tienen `pdf_url = NULL` y el botón no se pinta (`btnPdf = pdfUrl ? … : ''`). **Se activa en cuanto el profesional abre UNA vez el PDF desde el panel**, porque esa apertura escribe la columna.
- **La casa YA LO SABE, en otro sitio:** `email.service.ts:145` deriva la ruta del adjunto del nombre canónico y NO de `quote.pdfUrl`, y explica el motivo — «que ahora apunta al endpoint auth» (SCRUM-72). El correo se enteró; el portal no.
- **Ya pasó una vez:** es el mismo error que P0-2 (línea 284) cerró para la FACTURA —enlazar el `pdfUrl` crudo en vez de una ruta que sirva el documento—, reaparecido en la cara del cliente.
- **Lo mismo hay que mirar en la factura del portal:** `customerPortal.routes.ts:347-350` («📄 Descargar factura») repite el patrón con `inv.pdfUrl`. En dev las 5 facturas están en `PENDING_PDF`, así que tampoco se pinta: **no medido en producción**.
- **Done cuando:** desde `/cliente` (sin sesión de admin) el botón o lleva a un documento que se ve, o no se pinta. Verificado en yaqu.app, no en localhost.

### [ ] P1-GUARD-601-LINEA · SCRUM-601 se pone ROJO si alguien inserta UNA LÍNEA en `invoicesView.js`
- **Encontrado:** 7-sep-2026, midiendo SCRUM-755. **Es un guard MÍO**, de SCRUM-601, y por eso lo registro yo.
- **Dónde:** `tests/scrum601-copy-del-documento-vs-flag.test.mjs:102` ancla a `public/dashboard/js/invoicesView.js` **línea 223** a pelo — `en('public/dashboard/js/invoicesView.js', 223)`.
- **Medido, tres casos y su control:** con el árbol sin tocar sale VERDE; insertando (a) un COMENTARIO, (b) un `const` cualquiera sin marcador, o (c) un uso del marcador, sale **ROJO en los tres**. O sea que no detecta lo que dice detectar: detecta que se ha movido su ancla.
- **Y el mensaje ENGAÑA:** dice «no se encuentra el rótulo «+ Nuevo justificante» donde se midió», que suena a que el rótulo desapareció de la pantalla. Quien lo lea irá a buscar un defecto de producto que no existe.
- **Por qué importa más de lo que parece:** es exactamente el antipatrón que la casa tiene escrito —en el censo de SCRUM-243 y en el de SCRUM-402— con estas palabras: anclar a fichero-y-línea pone el guard en rojo cada vez que alguien añade un import diez líneas más arriba, y un guard que grita sin motivo se acaba puenteando igual que uno que no grita nunca. Lo escribí y lo incumplí en el mismo repo.
- **NO se arregla aquí:** SCRUM-755 va de contadores de microcopy. Tocar el censo de 601 de paso es cómo se cuela el siguiente defecto.
- **Done cuando:** insertar una línea inocua en `invoicesView.js` NO pone rojo a SCRUM-601, y lo que ese test sí quiere sujetar —que el rótulo deriva del flag— sigue sujeto.

---

### [ ] P3-CONT-1136b · el importador no reconoce como «exacta» una cabecera con el nombre del campo en camelCase
- **Síntoma:** `proponerMapeo` normaliza la cabecera a minúsculas (`normalizarCabecera`) y la compara
  con el nombre del campo TAL CUAL. Para `billingAddress`, `billingCity`, `billingPostalCode`,
  `billingProvince`, `billingCountry` y `taxId` eso no casa nunca: una columna titulada
  `billingAddress` sale «sin reconocer». `taxId` se salva porque `taxid` está entre sus sinónimos;
  los cinco `billing*`, no.
- **Impacto:** bajo. Un CSV de un profesional trae `DIRECCION`, `CP`, `PAIS`…, y ésas sí se
  reconocen por sinónimo. Afecta a quien reimporte un fichero con los nombres internos; y aun así
  la columna no se pierde: sale el aviso «No sabemos qué es esta columna» y se puede elegir a mano.
- **Encontrado** en SCRUM-1136 (28-sep-2026) al escribir su test. **No arreglado allí**: es del
  servidor, y el ticket era la pantalla. Arreglo probable: comparar con `normalizarCabecera(campo)`.

---

### [x] P2-CONT-1126b · fusionar un cliente que tenga direcciones de obra falla con un 500 (razonado desde el esquema, NO ejecutado contra una base)
- **Resuelto en SCRUM-1291 (30-sep-2026):** reproducido (500, y 500 también al reintentar) y arreglado: la fusión mueve `customer_sites` en la misma transacción. Sin índice único: una dirección repetida no choca. Registro: `docs/master/SCRUM-1291.md`.
- **Síntoma esperado:** `fusionarClientes` (`src/modules/system/domain/fusionClientes.ts`) reasigna
  nueve tablas del fusionado al principal y al final lo borra con `desvincularYBorrar`. **`customer_sites`
  (SCRUM-1014, direcciones de obra) no está entre las nueve**: `customerSite` no aparece ni una vez en
  el fichero. Su relación en `prisma/schema.prisma` es `customer Customer @relation(fields: [customerId],
  references: [id])` **sin `onDelete`**, que en Prisma es RESTRICT. Un fusionado con al menos una
  dirección de obra haría fallar el `DELETE` final → la transacción entera vuelve atrás → la ruta
  responde `500 internal_error`.
- **Impacto:** no se pierde nada (todo o nada), pero la fusión es IMPOSIBLE para ese cliente y la
  pantalla de SCRUM-1126 dice el genérico «No se ha podido completar la acción. Vuelve a intentarlo.»:
  reintentar no sirve nunca, y nada le dice al profesional por qué.
- **Vivo o latente:** según `docs/MIGRATIONS_PENDING.md` (entrada de SCRUM-1014, fechada el
  25-sep-2026), `customer_sites` no estaba en ninguna base; si sigue así, es latente hasta que se
  aplique. **Ese registro no se ha re-medido aquí.**
- **Cobertura:** `scrum1057b-fusion-clientes-postgres.test.mjs` no crea direcciones de obra, así que no
  lo puede ver.
- **Encontrado** en SCRUM-1126 (29-sep-2026) al comprobar qué mueve la fusión para el texto de la
  previsualización. **No arreglado allí**: es del servidor (carril de S1, equipo de Luis) y el ticket
  era la pantalla. Decisión pendiente para quien lo arregle: ¿las direcciones pasan al principal (como
  las otras nueve) o bloquean la fusión con su propio motivo? Si se mueven, la frase firmada `todoPasa`
  de SCRUM-1126 tendrá que nombrarlas.

---

### [x] P1-CONT-19b · el alta de cliente RECHAZA un cliente sin email (y sin teléfono)
- **CERRADO (28-sep-2026, SCRUM-1161):** el modal omite `phone` y `email` vacíos (`|| undefined`, la
  regla de `mobile`). Lo sujeta `tests/scrum1161-alta-sin-correo.test.mjs` (modal real → puerta real,
  rojo verificado con el modal anterior), y SCRUM-590b ya deja el email vacío. **Queda fuera:** vaciar
  no borra (la decisión de abajo sigue abierta) y el alta rápida de `homeView.js` manda `phone: null`
  (carril S2, reportado en el ticket).
- **Síntoma:** en el modal de Clientes, guardar un cliente dejando el **email** vacío devuelve
  **400 `validation_error`**. Con el **teléfono** vacío, igual. El profesional ve «Error guardando
  cliente: …» y no puede dar de alta a alguien de quien sólo tiene el nombre y un número.
- **Causa raíz:** `customersView.js` construye el payload con `email: fieldEmail.input.value.trim()`
  y `phone: telefonoCompleto()`, que devuelven **cadena vacía** cuando el campo está vacío. Los dos
  esquemas los declaran `.optional()` pero NO `.nullable()`, así que Zod recibe `""` y lo rechaza:
  `email` por formato y `phone` por `min(5)`. **Medido ejecutando `customerCreateSchema`:**
  `""` RECHAZA · `null` RECHAZA · **ausente ACEPTA**.
- **Cómo se destapó:** el test de SCRUM-590b recorre el alta por el camino REAL (modal → payload →
  esquema → guardado) y chocó con esto. Ningún test lo veía porque los de formulario comprobaban el
  payload, no la puerta.
- **Arreglo:** omitir la clave cuando el valor está vacío, que es lo que YA hace la ficha 360
  (`if (phone) payload.phone = phone;`) y lo que hace `mobile` desde SCRUM-590b. **No se arregló de
  paso a propósito:** cambia el comportamiento de dos campos que aquel ticket no tenía encargados,
  y la casa prohíbe los arreglos «de paso» sin registrar.
- **⚠️ Y hay una decisión detrás, no es sólo un `if`:** con la clave omitida, **vaciar** un email o
  un teléfono que ya existen no los borra (ausente = «no toques»). Borrarlos de verdad pide
  `.nullable()` en el esquema, y eso son los TRES campos a la vez (`phone`, `email`, `mobile`).
- **Done cuando:** desde el modal se guarda un cliente con sólo nombre y teléfono, y otro con sólo
  nombre y email, sin error; y el test de SCRUM-590b puede dejar el email vacío.

### [ ] P1-825 · `#invoices-new` abre la página de crear factura a un merchant que no puede emitir (modo `receipt`)
- **Síntoma:** un merchant español con `INVOICING_ES_ENABLED` apagado (`appDocumentoSuelto = 'no'`)
  que abre `/dashboard/#invoices-new` (un enlace guardado, o recargando en esa ruta) ve la página
  del documento suelto con «Nueva factura» y «Emitir factura». Al pulsar, el servidor le contesta
  409 «En este modo no se emiten facturas.». El botón de la lista sí se escondía; la ruta no.
- **Medido, no deducido** (28-sep-2026, SCRUM-825 D1): con el banco de vistas la página sale idéntica
  con `'factura'` y con `'no'`, 121 nodos y los mismos dos rótulos
  (`tests/banco-scrum825/medir-pagina-por-modo.mjs`). **Previo a D1:** con los ficheros de `main`
  (d216084a) sale igual. Antes de SCRUM-1027 esa persona leía «justificante» y podía emitir uno.
  Desde 1027 lee «factura» y no puede emitir nada: 1027 arregló la emisión y dejó la puerta pintada.
- **Causa raíz:** `'invoices-new'` está en `HASH_VIEWS` (`app.js`) y su `case` del router no miraba
  el modo. `renderDocumentoSueltoView` tampoco, y no debe: `scrum776` exige que la página no decida
  por su cuenta.
- **Arreglo** (rama `scrum-825-rotulos-rama-muerta`): el `case 'invoices-new'` falla cerrado. En
  `'no'` pinta Facturas y cambia `view`, igual que el `default` pinta Inicio. Sin textos nuevos y sin
  tocar el servidor, que ya contestaba 409. ⚠️ **NO lo cubre la firma del fundador de D1** (SCRUM-825
  comentario 17446): lo autoriza el orquestador como arreglo de pantalla del carril de J3.
- **Guards:** `scrum600b` ejecuta el `case` real con `'no'` (pinta Facturas) y con `'factura'` (pinta
  la página, como control). `scrum601` exige las dos puertas del flujo: el botón y la ruta.
- **Done cuando:** en yaqu.app, un merchant en `receipt` que abre `#invoices-new` ve la lista de
  Facturas y no la página de crear factura.

### [ ] P1-PARTE-1266 · Corregir la descripción de una línea del parte y luego su cantidad deshace la corrección
- **Síntoma:** en la tabla de un parte en borrador, el técnico corrige la descripción de una línea (se
  guarda) y después cambia su cantidad, o la de otra línea: el segundo guardado manda la descripción
  VIEJA y la base vuelve a ella. La pantalla sigue enseñando la corregida, así que nadie lo ve hasta
  reabrir el parte, y con la firma queda congelado lo que el técnico ya había corregido.
- **Causa raíz:** `parteDetailView.js`, escuchador de `[data-linea-unds],[data-linea-desc]`: cada
  guardado armaba la lista desde `parte.lineas` **tal y como vino al abrir** y sólo cambiaba la
  casilla tocada; lo guardado no se apuntaba nunca. Medido EJECUTANDO la vista de `main` contra la
  ruta real (`tests/scrum1266b-…`, «editar la cantidad DESPUÉS…»): la base acaba con
  `'Detector volumétrico'` en vez de `'Detector volumétrico doble'`.
- **Los otros tres guardados de la misma tabla tenían el mismo defecto** (medido igual, con el guardado
  lento como en un móvil en obra): «×» en otra línea, «Añadir línea» y «Añadir estas líneas» del dictado,
  justo después de corregir una descripción, la devolvían a la de antes.
- **Arreglo** (rama `scrum-1266b-aviso-y-es-correcto`, junto con «Es correcto», que lo sufría igual
  y habría deshecho la corrección al limpiar la marca): la lista sale de lo que hay en pantalla, lo
  guardado se apunta con la respuesta del servidor y los cinco guardados de líneas van en orden
  (`enOrdenDelParte`).
- **Otras tablas (leído, no ejecutado):** el editor de líneas del albarán (`jobDetailView.js`), el plan
  de cobro del presupuesto y los precios de la oficina (`parteOficinaView.js`) leen el DOM al pulsar
  «Guardar» y releen después: no guardan casilla a casilla desde una copia, que es lo que fallaba aquí.
- **Done cuando:** en yaqu.app, corregir una descripción, cambiar la cantidad y reabrir el parte
  enseña la descripción corregida.

### [ ] P1-1179C · Pulsar una fila de la lista de Facturas no abre la factura: `cb is not defined`
- **Síntoma:** en la lista de Facturas la fila se anuncia pulsable (`cursor: pointer`) y al pulsarla
  no pasa nada. La consola da `Uncaught ReferenceError: cb is not defined`. La fila no tiene otro
  control que abra la factura, así que desde la lista no se llega al detalle.
- **Medido, no deducido** (29-sep-2026, SCRUM-1179-C): banco de listas con el DOM real, clic en la
  celda del número → `__errores = ["Uncaught ReferenceError: cb is not defined"]` y cero navegaciones.
  El `invoicesView.js` que sirve yaqu.app ese día lleva el mismo código.
- **Causa raíz:** `invoicesView.js`, el clic de la fila hace `if (e.target === cb) return;`, pero desde
  b7adfd68 (SCRUM-845, 9-sep) `const cb` se declara DENTRO de `if (window.sePuedeMarcarPagadaEnLote(inv))`.
  Fuera de ese bloque no existe, y el handler revienta antes de `renderAppView('invoice-detail')`, en
  TODAS las filas, tengan casilla o no.
- **Arreglo:** de carril de front (lo reparte el orquestador). No se arregla aquí «de paso».
- **Instrumento:** `censo:clics-del-80` lo pintaba como «Facturas: NO navega» porque no leía los
  errores de la página. Desde SCRUM-1179-C los lee y sale con 1 («una fila revienta al pulsarla»).
- **Done cuando:** en yaqu.app, pulsar una fila de Facturas abre su detalle, y `censo:clics-del-80`
  sale con 0 y dice «Facturas: sí → invoice-detail».

---
## P2 — Mejoras de producto / UX

### [x] P2-1 · Acciones sobre presupuestos rechazados
- **Mejora:** mostrar el motivo del cliente (depende de P1-3) y hacer visible **"Duplicar"** (o "Duplicar y editar") para revisar y reenviar. NO construir versionado/reapertura todavía — Duplicar es suficiente para el MVP.
- **CERRADO (9 jun):** ya implementado — el detalle muestra "Motivo de rechazo" + "Comentario" (correctos desde P1-3) y el botón "⎘ Duplicar" está siempre visible en la cabecera (carga las líneas/tiers en un presupuesto nuevo, `duplicateQuote`). Sin código nuevo; lo desbloqueaba P1-3.
- **CORREGIDO (2-nov-2026, SCRUM-1651): «/tiers» era FALSO.** `duplicateQuote` (`quotesDetailView.js`) mete `tiers` en la plantilla, pero el editor que la recibe (`renderQuotesView`, `quotesView.js`) no tiene opciones y sólo carga `lines` —su propio comentario: «`tiers` y `currency` viajan en la plantilla y NO se restauran aquí»—. Y en un presupuesto de 3 opciones `lines` son las de la recomendada (`quotes.routes.ts`, «líneas del tier recomendado como referencia»). Duplicar uno así abre el editor con UNA opción y pierde las otras dos sin avisar. El defecto vive en SCRUM-1651; esta línea no se borra para que se vea qué afirmaba.

### [x] P2-2 · Feedback al enviar presupuesto
- **Mejora:** el aviso "Presupuesto enviado por WhatsApp" es muy discreto. Tras enviar, redirigir al detalle del presupuesto (muestra SENT + timeline) o mostrar un toast claro con enlace "Ver presupuesto".
- **CERRADO (9 jun):** commit `11ebdc6` — tras enviar desde la quick-quote, navega al **detalle** del presupuesto (estado SENT + timeline) con toast acorde al locale.

### [x] P1-8 · Facturas desde aceptación pública nacían SIN líneas (sin desglose IVA, cuota VeriFactu 0,00)
- **Síntoma (E2E V0-1, 11 jun):** el PDF de la factura 2026-CF-001 salía sin tabla de líneas ni desglose de IVA (solo el total), y la huella VeriFactu se calculaba con cuota 0,00.
- **Causa raíz:** el `tx.invoice.create` del flujo público (`quotes.routes.ts /:id/decision`) no copiaba `lines` (el flujo admin sí); además usaba `quote.total` pre-actualización (con tiers habría facturado el total antiguo).
- **CERRADO (11 jun):** commit `59ce535` — copia `updatedQuote.lines` escaladas al % facturado y usa `updatedQuote.total`. Verificado con segunda factura E2E.

### [x] P1-9 · Presupuesto inexistente mostraba el formulario de firma VACÍO; 404 de cobro/recibo en texto plano
- **Síntoma (E2E V0-1):** `/pay/quote/999999` → 200 con canvas de firma y botón "Firmar y aceptar" sin negocio/líneas/total; `/pay/invoice/999999` → "Cobro no encontrado" en texto crudo. Viola N3 (diseño digno SIEMPRE).
- **CERRADO (11 jun):** commit `0408155` — `src/core/http/publicNotFound.ts` (página digna con el copy oficial N3) usada por la landing de decisión (aceptar y rechazar) y los 5 routes de cobro/recibo.
- **PENDIENTE relacionado — CERRADO (13 jun, `e57eed4`):** quote en estado `rejected` ya muestra página digna (copy oficial N3 decidido por el fundador: "Rechazaste este presupuesto el [fecha]. ¿Has cambiado de opinión? Pídele uno nuevo a [Negocio] 👇" + botón WhatsApp), nunca el formulario de firma.

### [x] P2-4 · Microcopy fuera de N5: "Acepto sin dibujar firma"
- **CERRADO (11 jun):** commit `e80a825` — alineado al oficial N5/regla 30: "Acepto sin firmar" (checkbox y mensaje de error).

### [x] P2-5 · Landing /pay/quote a 390px: columna Total recortada
- **Síntoma (E2E V0-1, captura `docs/evidencias/v01-pay-quote-28-movil.png`):** en viewport 390px los importes de la tabla de líneas quedan cortados ("250…", "90.00 E…").
- **CERRADO (13 jun, `e57eed4`):** `lines-table` con `table-layout:fixed` + anchos fijos para Cant. (44px) y Total (100px / 92px <420px), `white-space:nowrap` y tabular-nums en el importe, `overflow-wrap:break-word` en concepto. El total ya no se recorta. (Pendiente la verificación en dispositivos reales de V0-5.)

### [x] P2-3 · Iconos PWA rotos: los .png eran SVG renombrados (A2HS no instalable)
- **Síntoma:** `public/icons/icon-192.png` e `icon-512.png` contenían texto SVG con extensión .png (523 bytes); el manifest declara `image/png` → Chrome no cumple criterios de instalación y el icono A2HS sale roto. Detectado en el check Y1 de DOCS-F1.
- **Causa raíz (11 jun):** los .png se crearon copiando los .svg con otra extensión. Además `icon-512.svg` tenía viewBox de 512 pero el dibujo a coordenadas de 192 (icono en la esquina superior izquierda).
- **CERRADO (11 jun):** corregido `icon-512.svg` (dibujo a escala 512) y generados PNG reales (10 KB / 51 KB) renderizando los SVG con Edge headless a tamaño exacto. Verificado visualmente ambos.

---

## P-PERCEPCIÓN — Code-review V0-5 de la landing (15-jun, contra Parte N)
> Hallazgos de la revisión de código de `/pay/quote` y `/pay/invoice` ANTES del bug-bash en
> dispositivos reales (V0-5). Regla 1: bug visible en la landing = P0 de percepción.

### [x] PC-B · `/pay/quote`: IVA incoherente entre líneas y Total
- **Síntoma:** las líneas normales mostraban el importe SIN IVA (`qty*price`) mientras las
  líneas de tier lo mostraban CON IVA (`qty*price*(1+tax)`), y el "Total" (`quote.total`, con
  IVA) no llevaba desglose ni etiqueta. El cliente que suma las líneas no llega al Total.
- **CAUSA RAÍZ (16-jun):** dos fórmulas distintas para el importe de línea (net en la tabla,
  bruto en los tiers) y un Total bruto sin desglose. Arreglado: ambas tablas muestran el
  importe NET (`qty*price`, columna "Importe"); bajo las líneas, desglose Base imponible + IVA
  por tipo vía `calcVatBreakdown` (helper canónico, mismo que factura/VeriFactu); Total con
  etiqueta "Total · IVA incluido". Sin cuota (LATAM/exento) → Total plano. Tiers: línea NET +
  nota "IVA incluido". 76 tests verdes.

### [x] PC-A · `/pay/quote`: falta el botón "💬 Tengo una duda"
- **Síntoma:** N1 exige un botón al WhatsApp del PRO (`wa.me/<tel>?text=…sobre el presupuesto #N…`)
  en la pantalla de aceptar (draft/sent). Solo existía en el estado `rejected`.
- **CAUSA RAÍZ (16-jun):** añadido en draft/sent reusando el patrón del estado rejected:
  `wa.me/<whatsappPhone>?text=Hola, tengo una duda sobre el {presupuesto} #N`. Botón secundario
  `.btn-duda` (no verde, respeta la Regla de Una Sola Voz). Sin whatsappPhone → no se muestra
  (degradación digna). `whatsappPhone` ya venía en `loadQuote`.

### [x] PC-C · `/pay/quote` estado `accepted`: sin fecha ni siguiente paso (N3)
- **Síntoma:** N3 pide "Ya aceptaste este presupuesto el [fecha] + siguiente paso"; mostraba
  solo "ya fue aceptado" (el estado `rejected` sí lleva fecha → inconsistente). Pulido.
- **CAUSA RAÍZ (16-jun):** copy alineado a N3 con `quote.acceptedAt` formateado (es-ES):
  "Ya aceptaste este {presupuesto} el [fecha]. El profesional te informará de los siguientes pasos."

### [x] PC-E · `/pay/quote`: animaciones sin `prefers-reduced-motion` + faltaba anillo de foco (AB6)
- **Síntoma:** la celebración (confeti + pop del check + transición del CTA) se disparaba siempre,
  ignorando `prefers-reduced-motion` (lo exige la skill yaqu-premium-ui / checklist AB6), y los
  elementos enfocados por teclado no mostraban el anillo de Foco de DESIGN.md.
- **CAUSA RAÍZ (16-jun):** añadido `@media (prefers-reduced-motion: reduce)` (sin confeti/pop/
  transición) + guard en `fireConfetti()` (`matchMedia`), y regla `:focus-visible` con el anillo
  Foco (`0 0 0 3px rgba(34,197,94,.30)`) para todo elemento enfocado por teclado.

### [x] PC-F · `/pay/bank`: microcopy de copia fuera de N5
- **Síntoma:** los botones decían "Copiar" genérico; N5 oficial: "Copiar IBAN" / "Copiar referencia".
- **CAUSA RAÍZ (16-jun):** etiquetas alineadas a N5 ("Copiar IBAN" / "Copiar CLABE" en MX /
  "Copiar referencia"); `copyText()` ahora restaura el texto de cada botón vía `data-label`
  tras el "¡Copiado!" (antes reseteaba todos a "Copiar").

### [x] PC-G · `/pay/quote`: faltaba la política de señal (V8/N1)
- **Síntoma:** N1 pide la política de señal junto a las condiciones de pago; no se mostraba.
- **CAUSA RAÍZ (16-jun):** cuando el presupuesto es a señal (`FIFTY_FIFTY`), se muestra el texto
  por defecto "🔒 La señal no es reembolsable." bajo el badge de condiciones. El texto
  configurable por merchant queda para CONNECT-1 (V8).

### [x] PC-H · `/recibo`: el recibo pagado no mostraba fecha ni método (N3)
- **Síntoma:** N3 pide "Pagado → recibo verde, cifra grande, Descargar factura, **fecha/método**".
  El recibo mostraba héroe + importe + descarga, pero NO la fecha del pago ni el método al cliente.
- **CAUSA RAÍZ (16-jun):** añadida línea `.status-meta` en el héroe ("Pagado el [fecha] · [método]")
  cuando `status==='paid'`: fecha del evento `paid` (es-ES) + método legible (Tarjeta/Bizum/
  Mercado Pago/Transferencia) desde `charge.method`.

### [x] PC-I · 400 "ID inválido" en texto plano + código muerto (N3)
- **Síntoma:** `/recibo/abc`, `/pay/invoice/abc` y `/pay/bank/abc` respondían `"ID inválido"`
  en texto crudo (viola N3: diseño digno SIEMPRE; el 404 ya usaba `documentNotFoundHtml`).
  Además `/recibo` calculaba un `statusBadge` que no se renderizaba nunca (código muerto).
- **CAUSA RAÍZ (16-jun):** el 400 (id no numérico) ahora devuelve `documentNotFoundHtml()` en
  las tres rutas; eliminado el `statusBadge` muerto en `receipt.routes.ts`.

### [x] PC-J · Barrido de Foco AB6 en el resto de pantallas del cliente
- **Síntoma:** PC-E añadió el anillo de Foco solo a `/pay/quote`; `/recibo`, `/pay/invoice` y
  `/pay/bank` no mostraban anillo de Foco accesible al navegar por teclado (checklist AB6).
- **CAUSA RAÍZ (16-jun):** regla `:focus-visible` con el anillo Foco de DESIGN.md
  (`0 0 0 3px rgba(34,197,94,.30)`) añadida a las tres pantallas.

### [x] PC-K · `/recibo`: estilos inline con hex sueltos → clases/tokens (skill AB)
- **Síntoma:** los banners de estado, el banner de email y el botón de email usaban `style="…"`
  inline con hex sueltos (#fef9c3, #dcfce7, #fee2e2, #e5e7eb, #e0f2fe…), contra la regla de la
  skill yaqu-premium-ui ("cero estilos inline aleatorios; clases/tokens compartidos").
- **CAUSA RAÍZ (16-jun):** banners movidos a clases semánticas `.note` + `.note-ok/-warn/
  -danger/-muted/-info` (tokens DESIGN.md, alineadas con los patrones de la landing de
  presupuesto) y el botón de email a `.btn-email`. Los bloques **dev-only** (simulación,
  "Ver JSON") se dejan como están (gated `NODE_ENV`, no los ve el cliente). 76 tests verdes.

### [x] PC-D · `/pay/quote` confirmación de aceptación fuera de N5
- **Síntoma:** N5 oficial: "¡Presupuesto aceptado y firmado! [Negocio] ya tiene tu confirmación."
  El subtexto decía "El profesional te informará de los siguientes pasos." (regla 30). Pulido.
- **CAUSA RAÍZ (16-jun):** subtexto de la pantalla de éxito alineado al oficial N5:
  "{Negocio} ya tiene tu confirmación." (nombre escapado, JS-safe).

---

## P3 — Técnico / raíz (registrar, abordar después de P1)

### [x] P3-PAIDAT-BO · El botón individual "marcar pagada" del BO (`PUT /admin/invoices/:id/status`) no acepta fecha de cobro declarada, a diferencia de `bulk-paid` (23-sep-2026, hallazgo colateral de SCRUM-1055)
- **No es de SCRUM-1055** — se registra aparte porque SCRUM-1055 (el criterio de caja/RECC) está
  parado esperando al asesor (Q-C6/QC6, `docs/legal/PREGUNTAS_ASESOR.md`, sin cita todavía —
  confirmado hoy contra el mapa fresco de `docs/master/SCRUM-1023.md`, que la deja fuera de las 17
  ya resueltas). Esto es un hallazgo aparte, no fiscal, sin GO pendiente: no decide qué fecha manda
  el periodo, sólo si el operador puede DECLARARLA.
- **Medido, no supuesto** (PASO 0 de SCRUM-1055 pedía fabricar los casos reales antes de creerse el
  defecto):
  - Automático (Stripe `psp.routes.ts`, MercadoPago `mpWebhook.routes.ts`): `paidAt = new Date()`
    en el instante del webhook. **Correcto** — para un pago automático ese instante SÍ es (o está a
    segundos de ser) el cobro real; así lo documenta ya `criterioCaja.ts`.
  - Manual EN LOTE (`POST /admin/invoices/bulk-paid`): usa `resolverFechaDeCobro(req.body.paidAt)`
    — acepta la fecha que declara la persona, y sólo cae a `new Date()` si no se declaró ninguna.
    **Correcto desde SCRUM-397** (10-ago-2026, firmado por el fundador).
  - Manual de UNA factura, el botón individual del BO (`PUT /admin/invoices/:id/status`, comentario
    de la propia ruta: "lo usa el botón del BO") → `updateInvoiceStatusAdmin()`
    (`src/modules/system/invoiceAdmin.ts:206-268`): la firma es
    `(id, status, merchantId?, paidVia?)` — **sin parámetro de fecha** — y el cuerpo hace
    `paidAt = new Date()` a fuego en cuanto `status === 'paid' && !existing.paidAt`. **No hay forma
    de declarar la fecha real por este camino.**
  - R1 (rectificativa, `invoicesAdmin.routes.ts:1059-1060`): `paidAt: new Date()` al emitirse.
    **Correcto** — una R1 no tiene un evento de cobro aparte que registrar, se salda al emitirse.
- **Causa raíz:** SCRUM-397 corrigió el marcado EN LOTE (`bulk-paid`) pero no tocó su hermano de UNA
  factura (`PUT /:id/status`), que hace exactamente la misma acción real de negocio — conciliar a
  mano un cobro ya recibido, típicamente con fecha pasada — sin heredar el mecanismo ya aprobado.
- **Impacto medido, y lo que NO es:** hoy `paidAt` de una factura marcada por este botón no
  alimenta ninguna liquidación fiscal (`criterioCaja.ts`/`devengoPorCaja.ts` no tienen llamadores:
  el RECC no está activado para ningún merchant y el 303 sigue declarando por `createdAt`/emisión).
  **Sí alimenta** `metrics.service.ts`, `reports.routes.ts` y `weeklyDigest.service.ts`, que agrupan
  ingresos por `paidAt`: una transferencia conciliada varios días después, marcada por este botón,
  puede aparecer en el informe/resumen semanal del periodo equivocado. No es un problema fiscal hoy;
  sí es un dato de negocio incorrecto hoy.
- **Arreglo (no ejecutado, fuera de este ticket):** reutilizar `resolverFechaDeCobro` en
  `updateInvoiceStatusAdmin`, igual que ya hace `bulk-paid` — mecanismo ya firmado por el fundador,
  no una decisión fiscal nueva. Es del carril de J1 (fiscal/facturación), donde vive SCRUM-1055.
- **Done cuando:** `PUT /admin/invoices/:id/status` acepte un `paidAt` opcional en el cuerpo con el
  mismo contrato que `bulk-paid` (rechaza fecha futura, sin límite hacia atrás), y sin cuerpo se
  comporte exactamente igual que hoy.
- **CERRADO (26-oct-2026, SCRUM-1609, rama `scrum-1609-fecha-de-cobro-de-una-en-una`; el número del PR
  lo abre el bot al empujar y va en el ticket):** la ruta resuelve `paidAt` con `resolverFechaDeCobro` y la
  zona del merchant, igual que el lote, y se la pasa a `updateInvoiceStatusAdmin`; sin `paidAt`, la llamada
  es la de siempre. Lo sujeta `tests/scrum1609-fecha-de-cobro-de-una-en-una.test.mjs`, por la ruta montada.
  ⚠️ Ninguna pantalla manda `paidAt` todavía (ni este botón ni el del lote): elegir la fecha en el panel
  es UI con texto, otro ticket.

### [ ] P3-NODEOPTS-850B · `scrum850b` filtra `NODE_OPTIONS` a su `node --test` anidado: bajo CI real escribe en el MISMO `tanda.tap` del proceso padre (16-sep-2026, hallazgo colateral de SCRUM-839e)
- **Medido:** en el run `35137040565` (job «build + tests (con banco desechable)»), el TAP combinado
  (`${{ runner.temp }}/tanda.tap`) trae `not ok 1 - ESTE TEST FALLA A PROPOSITO`, en
  `/tmp/tanda850b-…/rojo.test.mjs:3:1` — el canario siempre-rojo que
  `tests/scrum850b-las-formas-que-mienten.test.mjs` monta a propósito en un directorio temporal
  para su propio banco (`bancoDeTanda()`).
- **Causa:** `.github/workflows/ci.yml` inyecta los reporters por `NODE_OPTIONS` (SCRUM-552), no por
  argumento de `node --test` — incluye `--test-reporter-destination=${{ runner.temp }}/tanda.tap`.
  `ENTORNO_LIMPIO` (línea 97 de `scrum850b-las-formas-que-mienten.test.mjs`) sólo borra
  `NODE_TEST_CONTEXT` del entorno que hereda el `node --test` anidado del banco; no borra
  `NODE_OPTIONS`. Bajo CI real ese entorno hereda el mismo `--test-reporter-destination`, y el
  proceso hijo escribe SU tap (con su canario) en el mismo fichero que ya está escribiendo el padre.
- **No es la causa del rojo de este job hoy** (el rojo real es el guard de SCRUM-854, registrado
  aparte y ya con su entrada): el proceso padre no cuenta el fallo del hijo como propio, así que el
  `exit code` de `npm test` no depende de esto. Pero contamina el TAP combinado que lee el paso «Por
  qué cayó» cada vez que la tanda sale roja por CUALQUIER motivo, y sería un `not ok` fantasma más
  en cualquier diagnóstico futuro.
- **Por qué nadie lo vio antes:** sólo se manifiesta con las mismas `NODE_OPTIONS` puestas que CI
  inyecta (SCRUM-552); una sesión que corre `node --test` suelto en local, sin ese entorno, no lo
  reproduce.
- **Done cuando:** `ENTORNO_LIMPIO` (en `bancoDeTanda()`) borre también `NODE_OPTIONS` del entorno
  que hereda el `node --test` anidado — o el banco le fije su propio `--test-reporter-destination`
  a un fichero descartable, para que el canario del banco no pueda volver a aterrizar en el TAP del
  proceso padre.

### [ ] P3-META-859 · `meta-guard` MUDO: el guard de SCRUM-859 no cae ante la mutación que declara (16-sep-2026, hallazgo colateral de SCRUM-888g)
- **No es de SCRUM-888g** — se registra aparte porque es otro carril (regla 37) y **no se toca un
  guard ajeno para que la tanda de esta rama pase**. Ya estaba en `main` antes de abrir
  `scrum-888g-senal-en-la-firma`: `git merge-base --is-ancestor 34317aa7 origin/main` → `YES`. El
  commit `34317aa7` (SCRUM-649, mezclado hoy vía PR #1371) reescribió
  `tests/scrum859-identidad-y-motivo-cerrado.test.mjs` y dejó este guard mudo desde entonces.
- **Lo medido:** el job `meta-guard · los guards caen cuando deben` cae en
  https://github.com/lwislg99/cobroflash-backend/actions/runs/35136653651 con:
  ```
  🔴 GUARDS MUDOS — pasan en verde sobre el defecto que dicen vigilar:
    · scrum859-identidad-y-motivo-cerrado.test.mjs · el guard NO cayó. Test que debía ponerse
      rojo: «SCRUM-859 · 🔴 insertar una entrada en medio NO mueve ninguna clave»
  ```
- **Causa raíz:** el test `SCRUM-859 · 🔴 insertar una entrada en medio NO mueve ninguna clave`
  (línea 135) define su PROPIA función `claves()` local que llama a `identidadDeEntrada()`
  directamente, en vez de usar `entradasTroceadas()` (`tests/scrum267-ancla-de-medicion.test.mjs`,
  exportada justo para eso). La mutación que este guard declara en
  `MUTACIONES_QUE_ME_TUMBAN` (línea 36-40) cambia la línea 326 de `scrum267`, **dentro de**
  `entradasTroceadas()` — una función que ese test concreto nunca ejecuta. La mutación se aplica
  (la cadena es única en el fichero, verificado), pero nunca alcanza el código que el test mide:
  guard mudo por duplicación, no por sintaxis rota.
- **Por qué no se arregla aquí:** el arreglo toca `tests/scrum859-identidad-y-motivo-cerrado.test.mjs`
  y/o `tests/scrum267-ancla-de-medicion.test.mjs` — ningún fichero de SCRUM-888g — y decidir SI la
  reimplementación local se sustituye por `entradasTroceadas()` (compartir lector, como pide el
  canon de SCRUM-649 citado en el propio `34317aa7`) o si es la declaración de la mutación la que
  hay que apuntar a otro sitio, exige mirar por qué se duplicó a propósito (quizá el suelo del test
  necesita una entrada de laboratorio que `entradasTroceadas()` no puede darle) — análisis propio,
  no una edición mecánica de paso.
- **Impacto:** al estar ya en `main`, este check obligatorio sale en rojo en **cualquier PR**
  abierto contra la base actual, no sólo en éste — bloquea el auto-merge de toda la cola hasta que
  se arregle en su propio ticket.
- **Done cuando:** el guard de SCRUM-859 vuelve a caer con la mutación que declara (mutación
  re-ejercida, verde de vuelta al restaurar), sin bajar el ámbito del meta-guard ni excluir este
  test de su barrido.

### [ ] P3-TMPDIR · 24.740 directorios temporales de la casa abandonados en `TMPDIR` (16-sep-2026, hallazgo colateral de SCRUM-858)
- **Medido:** `TMPDIR` (`C:Users…AppDataLocalTemp`) tiene **55.229 entradas**, de las que
  **24.740** llevan prefijo de esta casa: `yaqu*` 15.679 · `scrum723` 3.675 · `scrum385` 1.827 ·
  `scrum778` 1.230 · `scrum670` 880 · `scrum727` 709 · `scrum846` 524 · `scrum861` 120 · `scrum813` 54.
  Son `mkdtempSync` que sus tests no borran en un `finally`.
- **⚠️ NO ralentiza la tanda, y está medido** — se comprobó antes de acusar: el coste de
  `mkdtempSync` de 0 a 55.000 entradas hermanas sube **×1,3** (0,172 → 0,226 ms). Quien lo lea
  buscando la causa de SCRUM-858, no es ésta.
- **Por qué se registra igual:** crece sin techo en la máquina que comparten ~26 worktrees, y un
  día llena el disco o el perfil. Los prefijos dicen exactamente qué tests limpiar.
- **⛔ No se borra desde una sesión:** ese directorio lo comparten todas, y puede haber una
  usándolo en este momento. El barrido lo hace el fundador, o un script con su OK.
- **Done cuando:** los tests con esos prefijos borren su temporal en un `finally` (el patrón ya
  está en la casa, p. ej. `scrum835`), y el barrido de lo ya acumulado se haga una vez.

### [ ] P3-FLAKY-754 · `scrum754b` (el `fs.watch` mudo) cae en TANDA COMPLETA y no se reproduce suelto (15-sep-2026, hallazgo colateral de SCRUM-850)
- **Hermano del P3-FLAKY-451 de aquí abajo**, y se registra aparte porque es OTRO test y otro
  mecanismo. Se reporta, no se arregla: es de otro carril (regla 37) y **no se toca un test para
  que la tanda pase**.
- **Lo medido, las cuatro pasadas, sin redondear:**

  | qué se corrió | resultado |
  |---|---|
  | tanda completa en `scrum-850-la-poblacion-del-instrumento` (base `9b1392b5`), con reporters `spec`+`tap` | **`exit 1` · 1 fail** |
  | **la misma tanda, misma base, sólo reporter `tap`** | **`exit 0` · 0 fail** |
  | tanda completa en `origin/main` limpio (`d9a05138`), reporter `tap` | `exit 0` · 0 fail |
  | `tests/scrum754-el-juez-que-oscila.test.mjs` suelto (en `main` y en la rama) y junto al guard nuevo | 22/22 y 28/28, verde |

  ```
  not ok 5830 - SCRUM-754b · 🔴 con `fs.watch` MUDO (la condición de CI) el control positivo SIGUE pasando
    location: 'tests/scrum754-el-juez-que-oscila.test.mjs:532:1'
    error: 'con la vigilancia en vivo muda el control positivo NO pasa …'  false !== true
  ```

- **Pista, no causa:** el test compara **huellas de `readdir` + `stat` sobre `tests/`**, y el test
  de al lado (`SCRUM-754b · EL CASO QUE DECIDE`) documenta que esta familia era no determinista
  —*«2 fallos de 5 pasadas»*— porque `mkdirSync` y el transitorio pueden caer en el **mismo tic de
  `mtime`**, y lo arregla empujando el directorio al pasado con `utimesSync`. **El que cae no hace
  eso.** No se afirma que sea la causa: no se ha provocado.
- **🔴 Una hipótesis MÍA que se cayó, y queda escrita para que nadie la repita:** propuse que lo
  explicaba el arreglo de SCRUM-824 (temporales fuera de `tests/`, `ef5395bf`), que `main` limpio
  tenía y mi base no. **La segunda pasada sobre esa misma base salió verde**, así que la hipótesis
  no se sostiene: la atribución fue prematura. Lo único que las cuatro pasadas sostienen es que es
  **intermitente**, y el único confundidor que cambió entre la roja y la verde fue el **número de
  reporters** (dos contra uno), no el código.
- **Done cuando:** se provoque el rojo a voluntad —N pasadas con y sin carga de reporters— y se
  decida si es el tic de `mtime` o la carga de E/S. Mientras, **una tanda roja en este test no es
  prueba de nada hasta repetirla**.

### [ ] P3-FLAKY-451 · `scrum451-plazo-de-red` cae ~1 de cada 10 TANDAS COMPLETAS, y no se reproduce suelto (15-sep-2026, hallazgo colateral de SCRUM-824)
- **Medido, no supuesto.** Diez tandas completas seguidas sobre la rama
  `scrum-824-temporales-dentro-del-arbol` (`origin/main` = `07ccd16c`): **nueve verdes y la décima
  roja**, siempre el mismo test.

  ```
  not ok 3086 - SCRUM-451 · el plazo cubre TAMBIÉN el cuerpo, no solo las cabeceras
    tests/scrum451-plazo-de-red.test.mjs:133
    suelo: las cabeceras tenían que haber llegado, o esto no prueba lo del cuerpo
    (1 petición · 0 resueltas · 0 fallidas · 0 colgadas · 1 ABORTADAS · 0 cuerpos entregados)
  ```
- **NO es la carrera de temporales de SCRUM-824, y no lo causa su arreglo.** `scrum451` no importa
  ninguno de los ficheros de ese diff, y hace **cero** `mkdtemp` / `writeFileSync` / `tmpdir`. Es un
  plazo de red, no un fichero.
- **El test se porta BIEN al caer.** No da un veredicto falso: su propio SUELO dice que no pudo
  medir —la petición se abortó antes de que llegaran las cabeceras—. El defecto es que el plazo se
  agota bajo carga, no que el aserto mienta.
- **No se reproduce en aislamiento, y eso es lo que falta por entender:**

  | escenario | fallos |
  |---|---|
  | `scrum451` solo, 30 pasadas | **0 / 30** |
  | `scrum451` con 12 quemadores de CPU, 30 pasadas | **0 / 30** |
  | dentro de la tanda completa (781 ficheros, concurrencia 12) | **1 / 10** |

  La contención de CPU sola NO basta. La sospecha es presión de E/S o de sockets del resto de la
  tanda —en la corrida medida había además un vigía golpeando el sistema de ficheros, que CI no
  tiene—, pero **es una sospecha y no se ha medido**; quien lo coja, que la mida antes de creerla.
- ⛔ **NO se arregla subiendo el plazo a ojo ni reintentando:** un reintento sobre una carrera la
  esconde, y subir el número lo convierte en una foto de la máquina donde se subió. Y NO se baja a
  `skip`: un test saltado se cuenta como pasado (SCRUM-754).
- **Por qué se registra y no se arregla aquí:** SCRUM-824 iba de los temporales dentro del árbol, y
  eso queda cerrado y vigilado por su trinquete. Éste es un tercer rojo intermitente de la misma
  FAMILIA —la tanda no es determinista— con mecánica distinta, igual que el segundo caso del propio
  824 lo era del primero. Arreglarlo de paso sin medirlo sería justo lo que ese ticket prohíbe.

### [x] P3-CENSO-402 · `CENSO` de SCRUM-402 tenia una CLAVE REPETIDA, y JavaScript se comia una
- **Medido el 5-sep-2026** desde la rama de SCRUM-606, sobre `origin/main` = `28b04585` SIN
  ninguna rama encima: `tests/scrum402-marcador-no-se-pinta.test.mjs` salia **ROJO** en R4
  (`invoicesView.js: 1 -> 2`). Causa: la clave `'invoicesView.js'` estaba **dos veces** en el
  objeto —lineas 139 (SCRUM-748) y 578 (SCRUM-648b), a 439 de distancia, asi que git las
  mezclo sin conflicto— y JS se queda con la ultima en silencio: 2 marcadores reales, 1
  declarado. Comprobado con control positivo del instrumento (un marcador en literal cuenta 1;
  el mismo en comentario, 0).
- **CERRADO por SCRUM-751, no por esta entrada.** Se registro aqui como bug ajeno —era de otros
  dos tickets— y `main` lo arreglo el mismo dia, ANTES de que la rama de SCRUM-606 se empujara:
  la entrada duplicada se fundio en una con valor 2 y entro un guard que lo cierra por
  construccion (`tests/_claves-duplicadas.mjs` + `tests/scrum751-clave-duplicada-en-silencio.test.mjs`),
  sobre el FUENTE, porque en ejecucion la clave repetida ya no existe. Registro entero en
  `docs/master/SCRUM-751.md`.
- **Se conserva** porque dos sesiones midieron el mismo defecto por separado y llegaron al
  mismo numero: eso es lo que hace creible el diagnostico, y borrarlo lo perderia.
### [~] P3-9 · Tests que dependen del merchant `id=1` quemado por SCRUM-42 (22-jul, hallazgo en SCRUM-73; 3/5 corregidos en SCRUM-78+SCRUM-80)
- **Síntoma:** varios tests gateados asumen que el merchant `id=1` (demo) tiene
  quotes/invoices/customers reales — SCRUM-42 (12-jul-2026) lo quemó como placeholder INERTE
  `demo-reserved@staging.yaqu`, `status:'suspended'`, **0 filas** en quotes/invoices/customers
  (verificado en staging: `acela.proxy.rlwy.net`). Todos son anteriores a ese cambio y nunca se
  actualizaron a la nueva semántica de `id=1`.
- **Corregidos en SCRUM-78 (22-jul):** los 2 pedidos explícitamente ahora crean su propio
  merchant/customer/quote/invoice/job efímero (mismo patrón que `scrum23`/`scrum73`/`scrum47`
  /`scrum49`/`scrum57`), sin tocar nada de staging compartido:
  - `tests/tenancy-permisos.test.mjs` (`A12.1+A12.4`) — merchant "A" (víctima) + "B" (atacante)
    ambos efímeros ahora. Verificado 100% en solitario y junto a `webhooks-idempotencia.test.mjs`.
  - `tests/webhooks-idempotencia.test.mjs` (`A12.2c`) — merchant+customer efímeros. Al arreglarlo
    apareció un segundo bug latente en el MISMO test, enmascarado hasta ahora por el crash del
    `id=1`: el `fetch(/webhooks/psp)` no llevaba la cabecera `x-internal-secret` que exige
    `requireInternalSecret` (P0-SEC-1) → 404 antes de llegar al handler. Corregido importando
    `internalHeaders()` de `core/http/internalAuth.ts` (mismo patrón que el resto de llamadores
    internos). Limpieza en el `finally` ampliada: la factura auto-generada
    (`ensureInvoiceForCharge`, `AUTO_INVOICE_ON_PAID`) y el `customer_events` que crea
    `recordCustomerEvent` bloqueaban el `customer.deleteMany` por FK RESTRICT.
- **Corregido en SCRUM-80 (22-jul), el más barato de los 3 restantes:**
  - `tests/pdfs.test.mjs` (`A12.5d: regeneración on-demand (R8)`): `quote.findFirst({ where: {
    merchantId: 1 } })` → `null` → `TypeError` en `quote.id`. Mismo patrón que los dos de
    SCRUM-78: merchant+customer+quote efímeros propios. Verificado 4/4 en solitario
    (`node --test tests/pdfs.test.mjs`), reproducido antes y confirmado arreglado después.
- **NO corregidos — `DEMO_SAFE_NUMBERS`/semántica de merchant demo real, más laborioso que un
  simple id ancla; candidatos a tarea propia (ver comentario `⚠️ P3-9` en cada archivo):**
  - `tests/a55-window-quote.test.mjs` (`A5.5`, gateado tras `A55_DB_TEST=1`): `AssertionError:
    cliente seed 34611000001 no encontrado`.
  - `tests/bot-suite.test.mjs` (`A8.4`, gateado tras `BOT_SUITE_TEST=1`): `AssertionError: cliente
    seed no encontrado`.
- **Verificación de la suite COMPLETA (`npm run test:staging`) NO cerrada en SCRUM-80:** al
  correrla tras el fix de `pdfs.test.mjs` salieron 10 fallos nuevos, sin relación con este
  cambio (`The column albaranes.invoice_id does not exist`, entre otros) — confirmado con el
  fundador que staging estaba EN CALIENTE por dos sesiones concurrentes (SCRUM-17 aplicando un
  `db push` que añade `albaranes.invoice_id`, SCRUM-79 limpiando merchants huérfanos). No es una
  regresión de este PR: `pdfs.test.mjs` se verificó siempre EN SOLITARIO, aislado de ese ruido.
  Queda pendiente re-correr `test:staging` completo cuando staging esté quieta para confirmar
  0 fallos con los 3/5 ya corregidos.
- **Alcance:** 3/5 corregidos. Los 2 restantes documentados y anotados en el propio archivo de
  test (comentario `⚠️ P3-9`) para que no se olviden. Arreglo candidato: mismo patrón de datos
  efímeros tras entender qué asumen de `DEMO_SAFE_NUMBERS`, o re-sembrar un merchant "demo con
  datos" en otro id fijo.

### [x] P3-8 · 4 archivos de test gateados NO corren en `npm test` (22-jul, hallazgo en SCRUM-73; corregido en SCRUM-75)
- **Síntoma:** mismo patrón que P3-7 (lista explícita de archivos en `package.json`): existían
  `tests/scrum47-enviar-albaran-wa.test.mjs`, `tests/scrum49-firma-remota.test.mjs`,
  `tests/scrum50-bot-albaranes.test.mjs` y `tests/scrum57-operario-propagacion.test.mjs` en el
  repo (con tests reales, gateados `QA_DB_TEST=1`) pero NINGUNO estaba en la lista del script
  `test` → `npm test` los omitía en silencio. Solo `tests/scrum52-operario.test.mjs` (entre esa
  tanda) sí había quedado registrado. Al investigar en SCRUM-75 apareció un QUINTO huérfano no
  detectado en el hallazgo original: `tests/scrum68-evidencias-firma.test.mjs` (mergeado después
  de que se registrara este bug), mismo patrón exacto.
- **Corregido en SCRUM-75:** los 4 (+1) archivos se ejecutaron primero de forma aislada,
  gateados contra staging — los 4 originales pasan 100% en solitario (scrum47/49/50/57, 1/1 cada
  uno). Root fix aplicado: el script `test` de `package.json` pasó de listar archivos
  explícitamente a `node --test --test-force-exit tests/*.test.mjs` — Node 24 expande el glob
  internamente (confirmado: recoge exactamente los `*.test.mjs` de `tests/`, ignora
  `tests/_staging-db.mjs` por no matchear el sufijo, y NO se sale de `tests/` como sí hace el
  auto-discovery implícito de `node --test` sin argumentos, que además arrastra
  `scripts/wa-test.mjs` por su nombre). Un archivo nuevo en `tests/*.test.mjs` queda cubierto por
  `npm test` sin tocar `package.json` nunca más.
- **Hallazgo colateral (NO corregido, ver P3-10):** correr por primera vez TODA la suite gateada
  junta (antes imposible: cada archivo se ejecutaba suelto en su propia tarea) expuso una
  inestabilidad de concurrencia contra staging, ajena a estos 4 archivos.

### [x] P3-11 · `tests/scrum50-bot-albaranes.test.mjs` roto por el fail-closed de SCRUM-99 (23-jul, hallazgo en SCRUM-69; ticket SCRUM-122; corregido en SCRUM-122)
- **Síntoma:** al correr la suite gateada completa en staging para SCRUM-69 (`QA_DB_TEST=1
  WHATSAPP_DRY_RUN=1 npm run test:staging`), `scrum50-bot-albaranes.test.mjs` falla en el primer
  `assert` («acuse del «Recibido»»). `scrum47-enviar-albaran-wa` y `scrum49-firma-remota` también
  fallaron en el primer intento, pero por un error MÍO de invocación (olvidé `WHATSAPP_DRY_RUN=1`
  en el comando) — al repetir con el flag correcto, esos dos pasan limpio. `scrum50` sigue
  fallando incluso con el flag puesto.
- **Causa raíz:** el test hace `fetch(base + '/webhooks/whatsapp', { method: 'POST', headers: {
  'Content-Type': 'application/json' }, body: ... })` — **sin cabecera `X-Hub-Signature-256`**.
  Nunca la llevó. Hasta SCRUM-99 (esta misma sesión, posterior al 22-jul) el webhook era
  fail-open: sin `WHATSAPP_APP_SECRET` configurado, aceptaba igual. SCRUM-99 invirtió eso a
  fail-closed (`isValidSignature`, `whatsappIncoming.routes.ts`) — correcto y deseado, es el fix
  de seguridad — pero nadie volvió a `scrum50` para firmarle el payload de prueba. El log de la
  ejecución lo confirma explícito: `🚨 [WA webhook] WHATSAPP_APP_SECRET no configurado — payload
  RECHAZADO (fail-closed)`.
- **No es un bug de producción** — el webhook real hace exactamente lo que debe (rechazar sin
  firma válida). Es deuda de test: `scrum50` quedó desincronizado del propio fix de seguridad que
  se supone que debe seguir cubriendo.
- **Arreglo pendiente:** firmar el payload en el test con HMAC-SHA256 (mismo algoritmo que
  `isValidSignature`) usando un `WHATSAPP_APP_SECRET` de prueba fijado en el propio test (o vía
  `_staging-db.mjs`), igual que ya hace SCRUM-99/100 para sus propios tests del webhook.
- **No bloquea SCRUM-69**: ninguno de los archivos que toca (`pendientesFacturar.service.ts`,
  `customerAdmin.ts`, `albaranes.routes.ts`, schema `Customer.tipoDestinatario`, frontend) tiene
  relación con el webhook entrante de WhatsApp.
- **Corregido en SCRUM-122:** `scrum50-bot-albaranes.test.mjs` fija `WHATSAPP_APP_SECRET` de
  prueba y firma cada POST con HMAC-SHA256 (mismo algoritmo que `isValidSignature`) antes de
  enviarlo. Verde en staging.
- **Hallazgo colateral (barrido pedido por el fundador):** `tests/bot-suite.test.mjs` (A8.4,
  gateado por `BOT_SUITE_TEST=1`, distinto de `QA_DB_TEST`) tenía el MISMO patrón — POST sin
  firmar a `/webhooks/whatsapp`. Corregido con el mismo fix. Sigue sin poder pasar en verde de
  punta a punta, pero por una razón DISTINTA y ya registrada: **P3-9** (cliente seed quemado por
  SCRUM-42 en el merchant demo id=1) — confirmado al correrlo: ahora falla en «cliente seed no
  encontrado», no en la firma. `webhooks-idempotencia.test.mjs` (A12.2c) usa `/webhooks/psp` con
  `internalHeaders()` (P0-SEC-1, secreto interno propio) — NO afectado por el fail-closed de
  SCRUM-99, no necesita cambios.

### [x] P2-MET-1 · `reminderEur` (reports x2) contaba como recuperado dinero de recordatorios que FALLARON — histórico sin arreglo limpio (SCRUM-117, 23-jul)
- **Síntoma:** `reports.routes.ts:147` calcula el «€ recuperado por recordatorios» a partir de `reminderXSentAt`, fechas que ANTES de SCRUM-116 se escribían aunque el envío de WhatsApp fallara. La métrica que mide si los recordatorios funcionan contaba los que NO se enviaron — y el sesgo va en la PEOR dirección (los hace parecer más eficaces: un merchant con el WA mal configurado vería dinero «recuperado» que es mentira).
- **Origen ya arreglado:** SCRUM-116 (deploy 2026-07-23 15:22 UTC) — desde ahí `reminderXSentAt` significa «se envió»; un fallo NO lo marca. Los registros nuevos son fiables.
- **Sin arreglo retroactivo limpio:** el dato para distinguir un recordatorio real de uno marcado en falso NUNCA se guardó, y no hay sustituto (los fallos pre-116 no dejaron fila en `WhatsAppMessage` ni `customerEvent`). Nulear las fechas pre-fix está DESCARTADO: `reminderXSentAt` es el candado de idempotencia del cron → nulearlo reenviaría recordatorios de facturas viejas ya pagadas.
- **Medido antes de decidir (COUNT read-only contra prod, 23-jul):** de 3 facturas pagadas con fecha de recordatorio (las 3 pre-fix), **0 contribuyen a `reminderEur`** (ninguna se pagó ≤72h de un aviso) → inflación histórica real = **0 filas / 0,00 €**.
- **Decisión (fundador): opción 1 — documentar, sin cambio funcional.** Montar un suelo de fiabilidad en la lectura para proteger 0 datos infra-reportaría PARA SIEMPRE una era vacía. Queda un comentario en `reports.routes.ts:144` (con la frontera y el resultado del count) para que nadie lea `reminderEur` creyéndolo limpio de un periodo con volumen pre-116. Si algún día lo hay, reabrir con un suelo de LECTURA (`reminderXSentAt >= fecha`), nunca tocando el histórico.
- **Alcance:** solo la lectura de la métrica. Sin schema, sin write, sin cron, sin test (cero cambio de comportamiento).

### [x] P3-13 · Editor de presupuesto ≥768 px: el campo PRECIO se descuadra cuando hay margen (27-jul, hallazgo de la QA visual de SCRUM-139 F2)
- **CERRADO (27-jul, SCRUM-139 F4):** el aviso "Final: X €" deja de colgar bajo el input y pasa
  a vivir DENTRO de la etiqueta de PRECIO (`.quote-line__label`, ahora flex). Así ninguna celda
  es más alta que las demás y el descuadre desaparece **de raíz**, en vez de compensarse con un
  ajuste de alineación. Medido tras el arreglo: **descuadre 0 px** en 768 y 1440 (antes ~15 px).
  Se arregló en F4 y no antes porque F4 rehacía justo esa zona de la línea (margen e IVA a la
  hoja inferior): arreglarlo en F2 habría sido trabajo que F4 tiraba.
- **Síntoma:** en la rejilla de escritorio, una línea con margen > 0 muestra el aviso "Final: X €"
  bajo el precio; ese aviso hace la celda más alta y, con `align-items: end` en `.quote-line`,
  el `input` de PRECIO sube ~15 px respecto a CANTIDAD / MARGEN / IVA. Se ve en la captura de
  escritorio de F2 (línea "Mano de obra", margen 15 %).
- **Alcance:** puramente estético, solo con margen > 0 y solo ≥768 px. No afecta a móvil (la
  tarjeta apila), ni a los importes, ni al payload.
- **Viene de SCRUM-139 F1** (la línea pasó de `<tr>` a tarjeta en rejilla); no es una regresión
  de F2 — F2 es la fase que lo ha DESTAPADO al hacer por fin la QA renderizada.
- **NO se arregla aquí a propósito:** SCRUM-139 **F4** mueve margen % e IVA a una hoja inferior
  y rehace justo esa zona de la línea, incluido dónde vive el aviso "Final:". Arreglar la
  alineación ahora es trabajo que F4 tira. Si F4 se cayera del plan, este bug se arregla solo.

### [ ] P3-12 · `scrum116-recordatorio-candado.test.mjs` requiere `WHATSAPP_DRY_RUN` SIN poner — conflicto con los tests que sí lo necesitan (23-jul, hallazgo colateral en SCRUM-122)
- **NO es un bug — es una nota de higiene de invocación**, registrada para que nadie la lea como
  regresión: al correr `QA_DB_TEST=1 WHATSAPP_DRY_RUN=1 npm run test:staging` (necesario para
  scrum47/49/50/bot-suite), `scrum116-recordatorio-candado.test.mjs` falla con el mismo mensaje
  que describe («FUGA DE DINERO»). Parece grave — no lo es: en solitario, SIN
  `WHATSAPP_DRY_RUN=1` (solo `QA_DB_TEST=1`), pasa limpio.
- **Causa:** `whatsapp.ts:142` — `if ((!phoneNumberId || !token) && !isDryRun())`. El modo
  dry-run se diseñó a propósito para saltarse ESTE guard (comentario en el propio archivo:
  «WHATSAPP_DRY_RUN=1 los senders pasan TODOS los guards»), y `scrum116` depende exactamente de
  ese guard (`not_configured`) para simular un envío fallido sin credenciales reales. Su propio
  comentario lo explica pero no protege el env var: no fija `WHATSAPP_DRY_RUN` a `''`/`'0'` como
  sí hacen scrum50/bot-suite con LOS SUYOS.
- **La lógica de SCRUM-116 está bien** — se verificó leyendo `invoiceReminder.service.ts`
  completo: el candado (`reminderXSentAt`) solo se escribe si `sendReminderWA` devuelve `true`.
  Confirmado además por la propia ejecución aislada en verde.
- **No arreglado aquí** (fuera del alcance pedido — "el mismo problema" era la firma del
  webhook, esto es otra cosa): si se quiere un fix, el candidato obvio es que `scrum116` fije
  `process.env.WHATSAPP_DRY_RUN = ''` al principio del archivo, igual que ya hacen otros tests
  con sus propios flags.

### [ ] P4 · `guard:marcadores-en-pantalla` (SCRUM-722): la entrada `export: 6` del censo ha caducado (22-sep, hallazgo de S2 en SCRUM-1033/1034, de OTRO carril — se reporta, no se arregla)
- **Síntoma:** `npm run guards:visuales` cae en `guard:marcadores-en-pantalla` con «ENTRADA CADUCA: `export` ya no pinta ningún marcador. BÓRRALA del censo — no la pongas a 0».
- **No es de mi carril:** no toqué `exportView.js` ni `scripts/guard-marcadores-en-pantalla.mjs` en esta rama (`scrum-1033-ficha-datos-y-etiquetas`); el censo `CENSO.export = 6` (`scripts/guard-marcadores-en-pantalla.mjs:58`) ya no coincide con lo que la vista pinta hoy, y es anterior a este PR.
- **No arreglado aquí** (regla: un hallazgo de otro carril se reporta, no se arregla): quien tocó `exportView.js` por última vez decide si los 6 marcadores `[PENDIENTE…]` deberían seguir ahí (y se restauran) o si de verdad ya no hacen falta (y se borra la entrada del censo, `guard-marcadores-en-pantalla.mjs:58`).

### [ ] P4 · `trinquete:zona` (SCRUM-813): `tests/vigia-atascados.test.mjs` (SCRUM-839/840) cambia de veredicto entre zonas horarias y no está censado (26-sep, hallazgo de S? en SCRUM-1048, de OTRO carril — se reporta, no se arregla)
- **Síntoma:** el job «trinquete · ningún test nuevo mide la zona de la máquina» cae con «🔴 EL
  TRINQUETE HABLA» sobre 11 casos de `tests/vigia-atascados.test.mjs` que cambian de veredicto
  entre `Pacific/Kiritimati` y `Pacific/Midway` (los umbrales de edad 24h/72h/168h, el clasificador
  sin checks/sin lista de obligatorios, el control de PR recién empujado, etc.) y que NO aparecen
  en `CENSADAS` (`scripts/_trinquete-de-zona.mjs`, que hoy solo censa 3 casos de SCRUM-592).
  Run: https://github.com/lwislg99/cobroflash-backend/actions/runs/36223325763.
- **No es de mi carril, y es PRE-EXISTENTE en `main`, no algo que este PR introdujera:** el diff de
  `scrum-1048-resumen-trimestre-calculo` toca solo `docs/master/SCRUM-1048.md`,
  `src/modules/reports/app/routes/reports.routes.ts`, `src/modules/reports/domain/resumenTrimestre.ts`
  y `tests/scrum1048-resumen-trimestre.test.mjs` — ninguno roza `scripts/vigia-atascados.mjs` ni
  `tests/vigia-atascados.test.mjs`. Medido con `git merge-base --is-ancestor <sha> origin/main`:
  tanto el censo del trinquete (`7ba206d9`, SCRUM-813, 17-sep-2026) como el vigía de PRs atascados
  (`383aa877`/`d2990977`/`e91a3741`, SCRUM-839/840, 15-sep-2026) YA son ancestros de `origin/main`.
  El defecto vive ahí desde antes de abrir esta rama.
- **Impacto:** es un check obligatorio (el aviso automático lo reporta bajo «build + tests (con
  banco desechable)») — bloquea el merge de CUALQUIER PR que dispare este job, no solo el #1793.
- **No arreglado aquí** (A7 — «un hallazgo de otro carril se reporta, no se arregla»; y regla 41 no
  aplica sobre código ajeno a esta tarea): decidir si se arregla `scripts/vigia-atascados.mjs` (que
  sus umbrales de edad no dependan de ningún componente LOCAL de fecha) o si se censa a propósito en
  `CENSADAS` con el motivo escrito (SCRUM-643 §2·A) es de quien tocó SCRUM-839/840 por última vez, o
  del fundador.

### [x] P3-10 · Suite gateada COMPLETA (`QA_DB_TEST=1 npm test`) era inestable por concurrencia contra staging (22-jul, hallazgo en SCRUM-75; corregido en SCRUM-78)
- **Síntoma:** con los ~19 archivos de test gateados corriendo TODOS a la vez (comportamiento por
  defecto de `node --test` con múltiples archivos: paraleliza por worker), el resultado NO era
  determinista. Tres ejecuciones seguidas de la MISMA suite, mismo código, misma staging:
  - Ejecución 1: 14 fallos (incluye `PrismaClientKnownRequestError: The column tipo_operacion
    does not exist in the current database` en varios `prisma.job.create()` de archivos que
    SIEMPRE pasan en solitario — la columna existe, es un error transitorio).
  - Ejecución 2: 3 fallos, ninguno relacionado con `tipo_operacion`; distinto archivo afectado
    cada vez (`scrum57` falló aquí y no en la 1; otros archivos de la 1 pasaron limpio aquí).
  - Cada uno de los archivos, ejecutado EN SOLITARIO (`node --test --test-force-exit
    tests/<archivo>.test.mjs`), pasaba siempre — incluidos los 4 nuevos de P3-8.
- **Causa raíz:** no confirmada al 100 %, pero el fix de abajo la neutraliza. Candidato más
  probable: contención en el pool de conexiones de Postgres de staging (`acela.proxy.rlwy.net`)
  cuando ~19 `PrismaClient` + servidores HTTP efímeros arrancan a la vez (cada archivo de test es
  un proceso/worker propio de `node --test`); el error `tipo_operacion does not exist` es
  compatible con un problema conocido de Prisma + pooling tipo PgBouncer (prepared statements
  servidos con un plan/caché de esquema obsoleto bajo carga concurrente), no con una migración
  real ausente.
- **Decisión (SCRUM-78, 3 opciones evaluadas, elegida por el fundador):** opción 3 — separar
  `npm test` (rápido, no gateado, sin cambios) de un nuevo `npm run test:staging` (gateado, EN
  SERIE vía `--test-concurrency=1`). Se descartó la opción 2 (aislar datos por test) porque la
  mayoría de archivos YA crean su propio merchant efímero (igual que P3-9) y el síntoma
  (`tipo_operacion` transitorio) no encaja con colisión de datos sino con contención de
  conexiones; y la variante "todo en serie dentro de `npm test`" porque penalizaría siempre el
  ciclo rápido no gateado sin necesidad.
- **Corregido:** `package.json` → `"test:staging": "npm run build && node --test
  --test-force-exit --test-concurrency=1 tests/*.test.mjs"`. Los ~11 archivos gateados que
  documentaban `QA_DB_TEST=1 npm test` en su cabecera se actualizaron a `npm run test:staging`
  (mismo patrón para `A55_DB_TEST=1`/`BOT_SUITE_TEST=1`). Cero cambios en la lógica de los tests.
- **Verificado:** `QA_DB_TEST=1 WHATSAPP_DRY_RUN=1 npm run test:staging` corrido 2 VECES seguidas
  contra staging real → **resultado IDÉNTICO en ambas** (144 tests · 141 pass · 1 fail · 2
  skipped), el único fallo es determinista y de root cause conocido (`A12.5d`, ver P3-9) — cero
  ruido de concurrencia. `npm test` (rápido, no gateado) sigue en 144 · 124 pass · 0 fail · 20
  skipped, sin cambios de comportamiento.

### [x] P3-7 · `tests/albaran.test.mjs` (SCRUM-14) no corre en `npm test` (13-jul, hallazgo en rebase de SCRUM-43/44)
- **Síntoma:** el script `test` de `package.json` lista los archivos de test EXPLÍCITAMENTE y el
  PR #8 (SCRUM-14) creó `tests/albaran.test.mjs` (10 tests: numeración ALB-, congelado, tenancy)
  sin añadirlo a la lista → `npm test` daba verde sin ejecutarlos (103 tests antes y después del
  merge de albaranes).
- **Causa raíz / qué se cambió:** lista explícita de archivos en vez de glob (deuda: valorar
  `node --test tests/` en una tarea propia). Fix de una línea: añadido `tests/albaran.test.mjs`
  al script `test` — registrado aquí y aplicado en la rama `scrum-43-ui-numeracion-confirmacion`
  (regla 6: nada de arreglos de paso sin registrar). Con él, `npm test` = 113 tests.

### [ ] P3-6 · wa.me sin prefijo de país en la landing de decisión (hallazgo A14.3, 6-jul)
- **Síntoma:** "💬 Tengo una duda" y el botón de rejected construyen `wa.me/${whatsappPhone}` con el
  dato crudo del merchant. Si el pro guardó su móvil ES sin `34` (p. ej. `629965893`), el enlace no
  resuelve al chat correcto (wa.me exige internacional). El demo lo tenía así; su DATO ya está
  corregido a `34629965893`, así que en demo funciona — pero cualquier merchant nuevo puede repetirlo.
- **Arreglo propuesto:** misma defensa que el perfil público A14.3 (9 dígitos que empiezan por 6/7 +
  country ES → anteponer `34`), idealmente como helper compartido `waMeDigits(phone, country)` en
  core/utils usado por decisionLanding + customerPortal + perfil. Alternativa de raíz: normalizar al
  GUARDAR whatsappPhone en Configuración/onboarding.
- **Done cuando:** un merchant ES con móvil de 9 dígitos genera enlaces wa.me válidos en todas las
  superficies públicas.

### [ ] P3-1 · Plantillas Meta `quote_decision_es` **y `payment_request_es`**: `{{1}}` sin sustituir  🔒 ACCIÓN EN META (usuario) — código ya robusto
- **Síntoma:** el botón genera `/pay/quote/{{1}}23` (el `{{1}}` no se sustituye). Ya hay un workaround en el backend que hace funcionar el flujo.
- **Arreglo de raíz:** en WhatsApp Manager, el botón de URL debe ser **"Tipo de URL: Dinámico"**, base `https://yaqu.app/pay/quote/{{1}}`, muestra `https://yaqu.app/pay/quote/abc123`. Revisar también `payment_request_es` por el mismo problema. (Requiere re-aprobación de Meta.)
- **Done cuando:** la URL del botón llega limpia (`/pay/quote/23`) sin depender del workaround.
- **Estado (10 jun):** lado código YA resuelto (workaround robusto `parseNumericId`, commit `a25a1ce`). **Lo único pendiente es la acción en Meta** (tipo de URL dinámica) + re-aprobación — no se puede hacer desde el código. Una vez hecho, opcionalmente quitar el workaround.
- **⚠️ CONFIRMADO TAMBIÉN EN `payment_request_es` (22-jul-2026):** ya no es una sospecha ("revisar también"), está **verificado en producción**. El fundador llegó a `yaqu.app/pay/invoice/%7B%7B1%7D%7D0` → decodificado `/pay/invoice/{{1}}0`, desde el botón de un justificante reenviado por WhatsApp. **No es una previsualización del dashboard**: el front solo construye enlaces limpios (`/pay/invoice/<chargeId>`) y únicamente en la barra de fallback cuando el envío falla (`invoiceDetailView.js:249,265`) → el `{{1}}` solo puede venir del mensaje real de Meta.
  - **El código de envío es correcto** (auditado 22-jul): `buildPaymentRequest` → `urlButton(chargeId)` manda **solo el sufijo** como parámetro del botón (`whatsappTemplates.ts:113-120`), que es el contrato de Meta para URL dinámica. El `chargeId` que se pasa es el real (`invoiceWhatsApp.service.ts:107`). **El defecto está en la configuración del botón en WhatsApp Manager**, que es una URL estática con el literal `{{1}}` y Meta le concatena detrás el parámetro.
  - **El cliente SÍ puede pagar**: la landing usa el mismo workaround (`payInvoice.routes.ts:18` → `parseNumericId`, que elimina `{{...}}` y se queda con los dígitos).
  - **El log NO sirve para auditar esto:** `WhatsAppMessage` (`schema.prisma:504-528`) guarda `templateName`/`status`/`waMessageId`, **no el cuerpo ni la URL**.
  - **Duda abierta:** en ese caso el sufijo resuelto era `0` (`{{1}}0` → `parseNumericId` → `0`) y **no existe ningún `Charge` con id 0** (autoincrement empieza en 1) → ese enlace concreto no abriría. Falta confirmar si fue **truncamiento al copiar la URL** (lo más probable) o un `chargeId` inválido colándose en algún call-site. Si fuese lo segundo, es bug aparte.
  - **Seguimiento:** **SCRUM-77**.
- **⚠️ 29-oct-2026 (SCRUM-1632) · el «arreglo de raíz» de arriba puede ser la causa.** Escribe la
  base CON `{{1}}` (`…/pay/quote/{{1}}`), igual que nuestras guías hasta ese día. En el editor de
  WhatsApp Manager el campo va **sin** `{{1}}` (`https://yaqu.app/pay/quote/`): según guías de
  terceros (no Meta), el editor lo añade solo al elegir «Dinámico», y uno escrito a mano queda
  literal delante del sufijo, que es justo el síntoma de esta entrada. Y en :1178, «URL estática
  con el literal `{{1}}` y Meta le concatena detrás el parámetro» no cuadra: a un botón estático
  Meta no le pega ningún parámetro, así que el botón ERA dinámico y lo que sobraba era el `{{1}}`
  literal. Es lectura, no está verificado contra el panel. Regla corregida, motivo y la prueba
  que vale (copiar el enlace del botón en el móvil; abrir el panel NO vale):
  `docs/WHATSAPP_TEMPLATES.md`, «Reglas comunes». Ha vuelto con el albarán (SCRUM-1236, 18-oct).
- **✅ 13-dic-2026 (SCRUM-2049) · causa CONFIRMADA en Meta, leída por el MCP oficial.** Las CUATRO plantillas
  con enlace guardan `https://yaqu.app/<ruta>/%7B%7B1%7D%7D{{1}}`: un `{{1}}` escrito a mano delante del
  bueno. El código ya lo aguanta en las cuatro rutas (`/pay/quote`, `/albaran` y, desde hoy, `/pay/invoice` y
  `/recibo`, que daban 404). **Sigue abierto:** editar las cuatro URL en Meta, con el sí del fundador.

### [x] P3-2 · Manejo de error en el envío de WhatsApp
- **Mejora:** que `/admin/quotes/:id/send-whatsapp` devuelva un mensaje claro cuando Meta rechaza, nunca un 502. (Verificar si ya está resuelto; el error de Meta ya se loguea.)
- **CERRADO (10 jun):** commit `950d120` — responde 200 `ok:false` con `message` legible (incluye el motivo de Meta), nunca 502; el front (quick-quote y quotesView) lo muestra.

### [ ] P3-4 · Entregar la factura también por WhatsApp (botón "Ver factura")  🔒 ACCIÓN EN META (usuario)
- **Contexto:** P0-4 dejó la entrega de factura por **email** (Resend + PDF). Falta el canal WhatsApp.
- **Arreglo:** crear/re-aprobar en Meta una plantilla de confirmación de pago con un **botón URL dinámica** "Ver factura" → `https://yaqu.app/...` (PDF/página de la factura), mismo patrón que "Ver presupuesto"/"Pagar ahora". Luego añadir el builder en `whatsappTemplates.ts` y enviarla en el flujo de pago confirmado. (Requiere alta/re-aprobación en Meta.)
- **Estado (10 jun):** bloqueado en acción de Meta (usuario). El builder + envío se añaden cuando exista la plantilla aprobada.

### [x] P3-3 · Plantillas en categoría Marketing → Utility
- **Mejora:** recrear `quote_decision_es`, `payment_request_es` y `payment_confirmation_es` como **Utility** (no Marketing) antes de escalar — mejor entregabilidad y coste. No urgente.
- **Estado (10 jun):** acción de Meta (usuario), no hay nada que cambiar en el código (los nombres de plantilla no cambian).
- **CERRADO (13-dic-2026, SCRUM-2049):** leído en Meta por el MCP oficial de WhatsApp, en la cuenta de producción: las
  SIETE plantillas nuestras constan `APPROVED` y `UTILITY`, también `payment_confirmation_invoice_es` y
  `merchant_alert_es`, que eran las que constaban en Marketing. Cuándo cambiaron no consta. Detalle plantilla a
  plantilla: `docs/master/evidencias/SCRUM-2049/plantillas-meta.json`.

### [x] P3-5 · WhatsApp Business en modo restringido: Meta #131030 "Recipient phone number not in allowed list"
- **Síntoma (E2E V0-1, 11 jun):** TODO envío de plantilla a un número fuera de la lista de destinatarios de prueba fallaba con #131030.
- **CERRADO (11 jun, usuario en Meta):** la app de Meta está en modo **PRODUCCIÓN**; los mensajes llegan a números reales y los webhooks funcionan (verificado por el fundador en el E2E móvil de V0-1).
- **Nota:** el manejo de error del código ya era correcto (200 `ok:false` con motivo legible, P3-2 ✅).

### [x] P3-6 · Merchant demo: email en prod era `luislaragranado@gmail.com`, la regla 8 dice `demo@yaqu.app`
- **Síntoma (E2E V0-1):** `merchant.findUnique({ email: 'demo@yaqu.app' })` no encontraba al demo (id=1); su email era el histórico.
- **CERRADO (12 jun):** el fundador decidió alinear con la regla 8 → email del merchant 1 actualizado en prod a `demo@yaqu.app` (script efímero, verificado antes/después; sin conflicto de unicidad).

---

## P-A66 — Hallazgos del barrido visual final A6.6 (5-jul, capturas 390 REALES)

> Contexto: `msedge --headless --screenshot` clampa la ventana a ~500px; el barrido con
> viewport móvil real (`scripts/capture-demo.mjs`) destapó P1 (arreglados en el sprint:
> dinero es-ES `bd5b0a3`, grid blowout `af957e6`/`9019b24`, tablas móvil `483b160`) y estos P2/P3.

### [x] P-A66-1 · /pay/invoice: título y subtítulo del método fluían juntos a 390px
- **Síntoma:** "Pagar con tarjeta Visa · Mastercard · al instante" envolvía a mitad de frase con el chip RECOMENDADO apretando.
- **Causa:** `.method-title`/`.method-sub` eran spans inline (el `margin-top` del sub estaba muerto).
- **CERRADO (5-jul):** display:block en ambos — título en su línea, subtítulo debajo en muted.

### [x] P-A66-2 · /recibo pagado sin PDF aún: mensaje duplicado
- **Síntoma:** el banner verde decía "Estamos generando tu factura; la recibirás…" y justo debajo un <small> repetía "La factura se emitirá y se enviará por WhatsApp y email automáticamente".
- **CERRADO (5-jul):** eliminado el <small> (el banner ya lo dice todo).

### [x] P-A66-3 · Formato de dinero en el BO interno sin unificar
- **Síntoma:** el BO merchant-facing mezclaba "0.00 EUR", "€0.00", "665,50 EUR" y "1.266,87 €".
- **Arreglo:** helper `fmtMoneyEs` global en `api.js` (espejo del servidor) y pasada pantalla a pantalla (Parte AB).
- **CERRADO (5-jul, `43b52c3`→`9c43b51`), 12 pantallas:** creador (totales/línea/hint/picker/preview) · Home (héroe, KPIs, semana, actividad, tops, dropdown QQ) · presupuestos lista+detalle · facturas lista+detalle (incl. doble toque Bizum) · cliente 360 · búsqueda global · gastos · asistente IA · informes (KPIs con símbolo, cuadro IVA, servicios; la tabla P&L queda en números desnudos a propósito) · catálogo · resumen semanal (Configuración) · planes. Sin dinero: proveedores, equipo, plantillas, solicitudes, onboarding. Los inputs numéricos NO se tocaron (siguen siendo números planos).

### [x] SCRUM-1807e · «Duplicar» (y el borrador) convertían una cabecera de apartado en una línea
- **Síntoma (medido el 25-nov-2026 en `origin/main` 2ab4549bd, leyendo el código):** el editor (`quotesView.js`) no conocía la marca `apartado` (SCRUM-655). «Duplicar» (`template.lines.forEach(addLine)`), el borrador (`loadDraft`), las plantillas (`cargarPlantilla`) y la IA montaban la cabecera como una línea normal, con cantidad 1 y precio vacío. El presupuesto copiado perdía sus apartados sin aviso. Ninguna pantalla creaba cabeceras: sólo llegaban por la API.
- **Arreglo:** dentro de SCRUM-1807e (regla 37). `addLine` despacha a `addApartado` cuando llega `apartado: true`, y el borrador, el cuerpo del POST y «Guardar plantilla» la mandan COMO cabecera. Lo cubre `tests/scrum1807e-editor-apartados.test.mjs` (rojo sobre `main`, 1 de 8 verde: el control).

### [x] SCRUM-1883 · El mismo parte firmado se facturaba DOS veces
- **Síntoma (medido el 28-nov-2026 por S3 en SCRUM-1871, banco desechable):** `POST /admin/albaranes/:id/convertir-en-factura` sobre un albarán ya convertido devolvía 201 y emitía una SEGUNDA factura (con número nuevo de la serie) en vez del 409.
- **Causa:** el libro de lo facturado guarda `cantidad` como `Prisma.Decimal` (un objeto). `num()` de `src/modules/jobs/domain/albaranAFactura.ts` solo convertía strings: con el Decimal daba `NaN`, el apunte se descartaba y el parte parecía sin facturar. Venía de `944a9356d` (SCRUM-290); `scrum290-endpoint-convertir` no lo veía porque su prisma falso da números.
- **Arreglo (SCRUM-1883, «GO 1883» del fundador, c.23047):** `num()` lee también un objeto no nulo con `Number(v)`. Nada más del camino. Lo cubre el caso C7 «convertir OTRA VEZ el mismo parte da 409» de `tests/scrum1871-caminos-11-en-banco.test.mjs`, sin su `todo`: rojo (201 y segunda factura) → verde contra el banco.

### [x] SCRUM-1892 · Un producto podía apuntar al proveedor de OTRA empresa (y leer su nombre)
- **Síntoma (medido el 2-dic-2026 contra el banco desechable):** `POST /admin/products` con el `providerId` de un proveedor de otro merchant respondía 201, y `updateProduct` lo aceptaba igual. Como `listProducts` y `getProductById` devuelven `provider: { id, name }`, el nombre del proveedor ajeno quedaba a la vista del que lo coló (regla 2).
- **Causa:** `createProduct` y `updateProduct` (`src/modules/products/domain/products.service.ts`) escribían `providerId` a pelo. La FK garantiza que el proveedor existe, no que sea de este merchant. Es el mismo hueco que SCRUM-135 cerró en gastos.
- **Arreglo:** `ProductRefError` y `assertProviderOwned` en el DOMINIO (patrón de `ExpenseRefError`), en el alta y en la edición. Mismo código para «no existe» y «no es tuyo», para no servir de oráculo. Las rutas `POST /` y `PUT /:id` responden 400 `provider_not_found`. Lo cubre `tests/scrum1892-proveedor-ajeno-en-productos.test.mjs`: rojo (el alta y la edición aceptaban el ajeno; `POST` → 201) → verde contra el banco.

### [x] SCRUM-1906 · La lista de clientes numeraba con el id GLOBAL de la tabla, no por empresa
- **Síntoma (lo vieron el fundador y el PILOTO-1; medido el 2-dic-2026):** la lista de clientes pintaba `"#" + c.id` (`customersView.js:794`). El primer cliente de una empresa nueva salía como «#812»: la numeración parecía de toda la plataforma y delataba su volumen. Lo mismo el desplegable de cliente del trabajo nuevo para un cliente sin nombre (`jobNuevoModal.js:127`).
- **Causa:** no existía número de cliente por empresa; se enseñaba la clave interna. Es el defecto que SCRUM-592 ya quitó a los presupuestos.
- **Arreglo (SCRUM-1906, ALTER aditivo aplicado por el fundador/J — A5):** `Customer.numero` + `@@unique([merchantId, numero])` y el contador `Merchant.nextCustomerNumber`, reservado en la misma transacción que crea el cliente en los tres caminos de alta (panel, cobro, bot). Contador y no numerar al leer: los clientes se borran de verdad, y un número calculado se correría. Las pantallas pintan `#numero`, o «—» si la fila aún no tiene. El `id` no se toca. Lo cubre `tests/scrum1906-numero-de-cliente-por-merchant.test.mjs`: rojo 0/3 (`#812`, `numero` inexistente) → verde 3/3 contra el banco.

### [x] SCRUM-1914 · La precarga del albarán metía las líneas de un parte YA FACTURADO
- **Síntoma (verificado por el orquestador y medido el 2-dic-2026 en banco desechable):** `POST /admin/jobs/:id/albaranes` sobre un trabajo cuyo último parte está firmado **y facturado** creaba el albarán con las líneas de ese parte. Convertido en factura, cobraba dos veces lo mismo.
- **Causa:** el alta (SCRUM-1740) leía del último parte solo `{ id, numero, estado, lineas }` (`jobs.routes.ts`). «Facturado» es `invoiceId` no nulo; el parte sigue `firmado` (B1, SCRUM-1780). `precargaDelParte` miraba el estado y no podía saberlo. Además, `Albaran.parteId` existía en las tres bases y nadie la escribía.
- **Arreglo (SCRUM-1914):** el alta lee `invoiceId`, y `precargaDelParte` salta el parte facturado: el albarán nace vacío, como sin parte. `invoiceId` es obligatorio en `UltimoParte`, así que un lector que no lo pida no compila. El albarán precargado guarda `parteId`. Tampoco precarga el parte cuyo ALBARÁN ya se facturó, por el libro (`convertir-en-factura`) o por `Albaran.invoiceId` (recapitulativa). Esto solo se ve en los albaranes con `parteId`, es decir, desde este cambio: los anteriores no son detectables. Lo cubre `tests/scrum1914-precarga-sin-partes-facturados.test.mjs`: rojo 0/2 → 2/2, y en ④ rojo 1/3 → 3/3.

### [x] SCRUM-1978 · «Leer el ticket» no leía en staging — no era un fallo: la lectura está apagada a propósito
- **Síntoma (el fundador, 8-dic-2026, en staging con un ticket real):** en gastos, «Leer el ticket» no rellenaba nada.
- **Medido el 8-dic-2026 (~17:00Z), contra el despliegue `1d514024d`, igual en staging que en producción:** `POST /admin/expenses/leer-ticket` (cuenta QA de staging, foto válida) → **503 `ai_not_configured`**, y `GET /admin/ia/disponible` → `{"adaptador":"ninguno","tareas":[]}` en los dos entornos. En el modal de staging, con una foto elegida (Chromium headless), «Verla» y «Quitarla» se ven y «Leer el ticket» no (`hidden`, `display:none`). No se llama a `leer-ticket`.
- **Causa:** no es código roto ni una variable que falte en Railway. El motor es Gemini (`lecturaTicket.ts` → `geminiCompleteConModelo`), y desde SCRUM-1919 (merge del 3-dic) su puerta `PUERTA_GEMINI.abierta = false` (`src/integrations/gemini.ts`) lo apaga en todos los entornos, por decisión del fundador (SCRUM-1898 c.23115; SCRUM-1919 c.23123). Con la puerta cerrada, `GEMINI_API_KEY` da igual. Hasta el despliegue de SCRUM-1925 P5 (merge del 8-dic, 16:57Z) el botón seguía pintado y, al pulsarlo, salía el aviso ya firmado «No hemos podido leer este ticket. Escribe los datos a mano.». Ése es el «no lee» que se vio.
- **Arreglo:** ninguno en el código. La degradación honesta ya está en producción y en staging con SCRUM-1925 P5: el botón no se enseña mientras el cerebro no sirva la tarea `gasto.leer_ticket`, y no hay texto nuevo. Volver a leer tickets no es un arreglo: es el re-encendido «con lo nuestro» (registrar `gasto.leer_ticket` en el cerebro propio). Es una decisión y queda fuera de este bug.

### [ ] SCRUM-1986 · El mismo trabajo se factura DOS veces: por el parte y por el albarán que salió de él
- **Síntoma (lectura de S4 en SCRUM-1980; medido el 8-dic-2026 por S1 en banco desechable, por las rutas reales):** con un parte firmado y el albarán precargado desde él (`Albaran.parteId`), cada uno se factura aunque el otro ya lo esté. Hay tres filas y las tres dan 201 y una SEGUNDA factura del mismo importe (F260001 y F260002, 91,96 € cada una). ① El albarán se convierte (`convertir-en-factura`) y luego el parte se factura (`POST /admin/partes/:id/facturar`). ② El albarán está en una recapitulativa (`Albaran.invoiceId`) y luego el parte se factura. ③ El parte se factura primero y después su albarán se convierte. El control sale verde: el parte con su albarán SIN facturar se factura, 201.
- **Causa:** los dos caminos solo miran su propia marca. `facturarParteDeMerchant` (`src/modules/invoicing/domain/facturaDesdeParte.ts`) mira `ParteTrabajo.invoiceId`, y `convertir-en-factura` (`albaranes.routes.ts`) mira el libro y `Albaran.invoiceId`. `albaranes.routes.ts` no nombra el parte ni una vez, así que `facturar-parcial` y `consolidar` tienen el mismo hueco: medido después, ④ y ⑤ dan también 201 y una segunda factura. SCRUM-1914 lo cerró solo en la PRECARGA, no en la emisión.
- **Arreglo, mitad S1 (los albaranes; GO del fundador, SCRUM-1986 c.23258):** `partesYaFacturados` (`albaranDesdeParte.ts`), por merchant. `convertir-en-factura` y `facturar-parcial` responden 409 `albaran_ya_facturado`, con el literal que ya tenía cada una, cuando el parte del albarán ya está facturado. `consolidar` y su vista previa `GET /consolidables` lo descartan con el motivo `ya_facturado`, que ya existía. No hay texto nuevo. ③ ④ ⑤: rojo (201) → 409; los dos controles, verdes. Límite: solo protege los albaranes con `parteId`, como 1914.
- **Arreglo, mitad del parte (SCRUM-1986c, hecha por S1; c.23258 y c.23337):** `facturarParteDeMerchant` responde 409 `parte_ya_facturado` si `algunAlbaranDelParteFacturado`, antes de emitir y otra vez dentro de la transacción. ① ②: rojo (201) → 409, y dejan de saltarse.
- **Arreglo, las dos a la vez y la ruta que faltaba (SCRUM-1986d; permiso del fundador del 24-dic-2026, en docs/master/SCRUM-1986.md):** las cuatro rutas que facturan albaranes vuelven a mirar el parte dentro de su transacción, y la de la ficha del trabajo lo mira también antes de emitir. Si ya está facturado, 409 y se deshacen la factura y su número.
- **Arreglo, el propio albarán (SCRUM-1986f; permiso del fundador del 26-dic-2026, en docs/master/SCRUM-1986.md):** las cuatro rutas vuelven a mirar también si ese albarán se facturó por otra petición. Se cierra cuando esté en main.

### [x] SCRUM-1990 · scrum1939 caía en rojo en cualquier PR cuyo CI corriera entre las 00:00 y las 01:00 de Madrid
- **Síntoma (dos mediciones independientes en el ticket, c.23273; reproducido el 9-dic-2026 con el reloj a las 00:30 de Madrid):** el test «② TENENCIA» de `tests/scrum1939-tiempo-del-parte.test.mjs` fallaba con `post /:id/tramos/parar contestó 400 tramo_pide_hora_de_fin`. A las 12:00, verde. Además dejaba ciego al meta-guard parte 3 en esa franja: la mutación M1 caía por el día, no por la tenencia.
- **Causa:** el test sembraba el tramo con `inicio = ahora − 1 h`. Entre las 00:00 y las 01:00 de Madrid es del día anterior, y la ruta (correcta) pide la hora real de fin a un tramo olvidado de otro día. El defecto era del test, no del producto.
- **Arreglo (solo el test; la ruta no se toca, regla 38):** el inicio se siembra en `max(ahora − 1 h, 00:00 de hoy en Madrid)`, con el dominio que el fichero ya cargaba. Rojo con el test viejo a las 00:30 → verde con el nuevo a las 00:00:00.2, 00:30, 00:59:30, 12:00 y a las 00:30 de verano; M1 vuelve a caer por «sin merchantId». Detalle en `docs/master/SCRUM-1990.md`.

### [ ] SCRUM-2008 (hallazgo) · El candado «asignar técnicos es solo del jefe» no mira `assignedUserIds`
- **Síntoma (S4 lo ha LEÍDO en el código el 10-dic-2026 sobre `origin/main` b0cb7aecb; NO está probado en producción, porque probarlo exige escribir como técnico):** `adminOnlyJobField` (`src/core/http/roleCapabilities.ts:103-112`) rechaza `assignedUserId`, el escalar, pero no mira `assignedUserIds`, la lista. `PATCH /admin/jobs/:id` acepta las dos formas (`jobs.routes.ts:1349-1368`) y la pantalla manda siempre la lista (`jobsView.js:704`, `:1008`; `jobAsignados.js:202`). Un técnico que ve un trabajo podría reasignarlo por la API sin pasar por el jefe. Desde la pantalla no puede: `GET /admin/team` le da 403 y no le sale el control.
- **Causa:** la lista blanca de SCRUM-164 se escribió antes de SCRUM-650 (asignar a varios). Ningún test lo cubre: `tests/scrum164-gate-por-campo.test.mjs` solo prueba `{ assignedUserId: 3 }`.
- **Arreglo (S1, PENDIENTE, sin tocar aquí):** que `adminOnlyJobField` devuelva el campo también con `assignedUserIds`, con rojo-primero en scrum164 y la prueba por ruta como técnico (403). Va ANTES de SCRUM-2008, que abre una puerta propia y estrecha para que el técnico se pase el trabajo (`docs/master/SCRUM-2006.md`).

### [ ] SCRUM-2014 (hallazgo H1) · La factura del trabajo o del parte, una vez emitida, no sale en la ficha del trabajo ni en su dinero
- **Síntoma (MEDIDO en yaqu.app el 10-dic-2026, +qa/46, trabajo 77, solo GET):** el trabajo tiene 72,60 € facturados en F260006, un gasto facturado por «Factura del trabajo». La ficha no la enseña en ninguna pestaña: cero coincidencias en el DOM y en el texto de la página. `GET /admin/jobs/77` trae `invoices: []`, no hay pestaña «Facturas» y el bloque de dinero dice «Te falta por cobrar 1,21 € · Aceptado 1,21 € · Cobrado 0,00 €». Solo la ve `GET /admin/jobs/77/facturable`.
- **Causa (leída en el código sobre `origin/main` 0451d96b5):** la ficha junta las facturas a partir de los presupuestos del trabajo (`jobs.routes.ts:766-768`) y sin presupuesto devuelve `invoices: []` (`:734`). `Invoice` no tiene `jobId`. Las facturas de parte (1780c) y del trabajo (1980 F2, `C7-trabajo`) cuelgan de `ParteTrabajo.invoiceId` y `Expense.invoiceId`, y la ficha no las une.
- **Arreglo (S1, PENDIENTE, sin tocar aquí):** que el detalle del trabajo sume también las facturas cuyos partes o gastos del trabajo apuntan a ellas (lectura, sin esquema, regla 2), sin duplicar las que ya llegan por presupuesto, y que el rail de dinero las cuente. No es camino de emisión. Es la base de la pestaña «Facturas» de SCRUM-2014 (`docs/master/SCRUM-2014.md`).

### [ ] SCRUM-2062 (hallazgo) · El botón verde de WhatsApp de la página del cliente no pasa el contraste AA
- **Síntoma (MEDIDO en navegador el 15-dic-2026 sobre la página REAL de `dist/` con datos falsos, banco `docs/master/evidencias/SCRUM-2062/capturar-recomendar.mjs`, a 390 y 1440):** el texto blanco de `.btn-share` (15 px, peso 700) sobre `#25D366` da **1,98:1**; AA pide 4,5:1 (no es «texto grande»: haría falta 18,66 px en negrita). Es el botón que tras firmar decía «Compartir por WhatsApp» y desde SCRUM-2062 dice «Recomendar a {Negocio}», y el mismo de «Ya aceptaste…». El medidor tiene control: un gris sembrado a 2,3:1 sale rojo en las seis pasadas. Capturas: `panel-yaqu/archivos/recomendar-2062-*.png`.
- **Causa:** `src/modules/system/app/routes/quoteDecisionEstilo.ts`, regla `.btn-share` (`background: #25D366; color: #fff`). El verde de WhatsApp no es un token de `DESIGN.md`; el primario de la casa es `#16a34a` (blanco encima ≈ 3,3:1, que tampoco llega a 4,5 en 15 px).
- **Arreglo (S2, PENDIENTE; el orquestador lo dejó FUERA del PR de SCRUM-2062, c.23618):** decidir el color con `DESIGN.md` (texto oscuro sobre el verde de WhatsApp, o un verde más oscuro con blanco) y medirlo con el mismo banco. Es un cambio visual de una página pública: pasa por la Parte AB.

### [ ] SCRUM-2040 (hallazgo) · A 390 px, la barra fija del editor de «Factura del trabajo» se monta sobre sus propios botones y tapa «+ Nuevo cliente»
- **Síntoma (VISTO en yaqu.app el 16-dic-2026 por S4, +qa/46, trabajo 77, editor abierto desde la tira de SCRUM-2040, sin emitir; captura `D:/MILLONARIO/cobroFlash/qa-capturas/s4/scrum2040b-2-editor-tira-390.png`, fuera del repo):** a 390 px de ancho, en el paso 1 «Cliente», la barra fija de abajo pinta el «TOTAL 25,41 €» encima del botón «Ver documento» (las cifras y el rótulo se cruzan) y la propia barra cubre la fila «+ Nuevo cliente», que queda medio tapada y sin poder pulsarse entera. El botón de ayuda «?» flotante se apoya además sobre «Continuar». Solo se ha visto en esa anchura y en ese paso; no está medido en otras anchuras ni en el presupuesto normal.
- **Causa:** sin medir. Los elementos son el pie del paso (`botonVerDocumento`, `public/dashboard/js/quotesView.js:2570`, con su CSS en `public/dashboard/css/styles.css:2384`, SCRUM-915e2) y el total de la barra fija del editor; a esa anchura no caben en una fila y el contenido no reserva el alto de la barra.
- **Arreglo (PENDIENTE, sin tocar aquí; carril de pantalla, lo reparte el orquestador):** que a 390 px el total y los dos botones no se pisen y que el final del formulario quede por encima de la barra, medido con banco a 390 y 1440 y con la checklist AB6 (targets ≥ 44 px). No pide texto nuevo.

### [ ] SCRUM-2050 (hallazgo) · A 390 px, la vista previa del importador corta «Referencia (SKU)» y el botón de los acentos se sale 2 px
- **Síntoma (VISTO en yaqu.app el 17-dic-2026 por S2, +qa/46, versión `642198d55`, 390 × 844, guion `docs/master/evidencias/SCRUM-2050/qa-pantalla.mjs`):** (1) en «Importar productos», el desplegable de la columna enseña «Referencia (SKU)» cortado por la flecha; la opción se lee entera al abrirlo. (2) «¿Se ven raros los acentos? Probar de otra forma» acaba en x = 368 y la tabla de encima en x = 366: sobresale 2 px de su margen. La página no desborda (0 px medidos). A 1280 no pasa ninguna de las dos.
- **Causa (leída en el CSS, sin medir):** (1) a esa anchura la columna baja a 150 px (`.imp-tabla th, .imp-tabla td`) y `.imp-rol` ocupa el 100 % con 13 px de relleno por lado. (2) `.imp-acentos` solo lleva margen: el botón no parte línea y mide lo que mide su texto. El importador de clientes usa las mismas clases.
- **Arreglo (S2, PENDIENTE; el orquestador lo dejó FUERA del PR de SCRUM-2050f):** que el rótulo quepa y que el botón no pase del ancho del modal, medido a 390 en clientes, productos y proveedores. No pide texto nuevo.

### [x] SCRUM-2112 (hallazgo) → SCRUM-2114 · El aviso de duplicados del alta no mira el móvil del cliente
- **Síntoma (MEDIDO el 21-dic-2026 con el router real de `dist/` y la base doblada, sin base real, sobre `origin/main` ed6421677):** `GET /admin/customers/duplicados?phone=+34010000001` avisa si ese número está en el `phone` de otro cliente (control). Si está **solo en su `mobile`**, da `coincidencias: []`. Las cuatro condiciones que consulta son todas de `phone`.
- **Causa (leída en el código):** la ruta busca solo `{ phone: forma }` (`customersAdmin.routes.ts:96`). `IDENTIFICADORES` (`identificadoresDuplicados.ts`) no tiene `mobile`: su comentario lo dejaba para SCRUM-590, y esa entrada no llegó a ponerse. Además el formulario solo manda el fijo (`customersView.js`, `comprobarDuplicados`).
- **Arreglo (SCRUM-2114, decisión del orquestador por delegación en Jira SCRUM-1656 c.23797, criterio P-CONT-3):** la ruta lee `mobile` y busca las formas del fijo y del móvil en `phone` y en `mobile`; `mobile` entra en `IDENTIFICADORES`; el formulario manda el móvil (con su prefijo) al salir del campo o al cambiar el prefijo. Sigue siendo aviso, sin textos nuevos. Rojo antes: 0 de 18 casos con el número solo en `mobile` → 18 de 18. El caso del 590b que lo prohibía fija ahora la decisión, citándola. Fuera, como hueco declarado: el importador viejo `importarClientes`, sin ruta que lo llame, que no cruza fijo↔móvil (`docs/master/SCRUM-2114.md`).

### [x] SCRUM-1695 (hallazgo) · El reintento de un albarán CON líneas recibía un 409 en vez de su albarán
- **Síntoma (MEDIDO el 23-dic-2026 en banco, Postgres desechable, por `POST /admin/jobs/:id/albaranes`):** repetir el alta con la misma `claveIdempotencia` y el mismo cuerpo respondía 409 `clave_idempotencia_reutilizada` si el albarán llevaba líneas. No se creaba un segundo albarán, pero la cola no podía cerrar su elemento.
- **Causa:** `Albaran.lineas` es `jsonb` y Postgres devuelve las claves de cada línea en su propio orden; `compararAlta` (`albaranIdempotencia.ts`, SCRUM-358) comparaba el JSON tal cual.
- **Arreglo (SCRUM-1695):** `compararAlta` ordena las claves de cada línea antes de comparar. Falta verlo en yaqu.app.

### [x] SCRUM-2201 (hallazgo) · Con el navegador en inglés, «12,50» se guardaba como 1250 sin avisar
- **Síntoma (MEDIDO el 27-dic-2026 en Chrome, guardando en una base desechable):** con el navegador en inglés, las casillas `type="number"` pierden la coma al teclear y al pegar. «12,50» se guardó como 1250 en el importe de un gasto, el precio de un producto, el de una línea de parte y la cantidad y el precio de un presupuesto; «5,5» entra como 55. En español entra bien.
- **Causa:** el navegador filtra la coma según SU idioma, antes de que la pantalla la vea. `navigator.language` no lo delata: puede decir «es» con el navegador en inglés.
- **Arreglo (SCRUM-2201):** un solo oyente en `public/dashboard/js/api.js` mete la coma como punto donde el navegador se la come, y al pegar mira el número entero. Ninguna casilla ni prueba cambiada. Falta verlo en yaqu.app.
- **La cantidad a facturar de un albarán** (`openFacturarParcialSheet`) se arregló aparte, en SCRUM-2201c.
- **Queda PENDIENTE:** `public/admin.html`, que no carga `api.js`. Sin mirar: si alguna cuenta tiene ya importes mal guardados.

### [x] SCRUM-2201e (hallazgo) · Reemplazar un valor y teclear «1.234,56» muy deprisa daba a veces 1,23456
- **Síntoma (MEDIDO el 27-dic-2026 en Chrome, sin pausa entre teclas):** tras Ctrl+A o al llegar con Tab, fallaba entre el 13 % y el 40 % de las veces. A 30 ms por tecla, nunca.
- **Causa:** Chrome entrega el aviso `select` después de la primera cifra, y borraba el apunte de SCRUM-2201b.
- **Arreglo (SCRUM-2201e):** se compara la hora del aviso con la de la primera cifra. Falta verlo en yaqu.app.

### [x] SCRUM-2201b (hallazgo) · «1.234,56» tecleado se guardaba como 1,23, también en español
- **Síntoma (MEDIDO el 27-dic-2026 en Chrome, guardando en una base desechable):** teclear «1.234,56» en el importe de un gasto o en el precio de un producto guardaba 1,23, con el navegador en español y en inglés.
- **Causa:** la casilla `type="number"` toma el primer punto como decimal y tira la coma que viene después.
- **Arreglo (SCRUM-2201b):** el oyente de `public/dashboard/js/api.js` apunta lo que se escribe seguido y, al llegar el otro separador, sabe que lo de antes eran miles. Falta verlo en yaqu.app.
- **Queda PENDIENTE:** «1.234» y «1.234.567» sin decimales tienen dos lecturas o no traen señal, y siguen como estaban.

### [x] SCRUM-2201d (hallazgo) · La consola interna mandaba 1250 por «12,50» con el navegador en inglés
- **Síntoma (MEDIDO el 27-dic-2026 en Chrome, con el envío cortado):** en «Crear presupuesto rápido» de `public/admin.html`, «12,50» viajaba como 1250 y un IVA de «5,2» como 52 %. Un IVA que no era un número viajaba como 0.
- **Causa:** la misma de SCRUM-2201; esta página no carga `api.js`.
- **Arreglo (SCRUM-2201d):** las dos casillas son de texto y la página lee el número. Lo que no se entiende no se envía. Falta verlo en yaqu.app.

### [x] SCRUM-1762ap (hallazgo) · Volver a bajar el PDF de un albarán sin firmar daba el de antes
- **Síntoma (MEDIDO el 27-dic-2026 con las rutas reales de `dist/` y la base doblada, leyendo el texto del PDF):** bajar el PDF, cambiar una línea y volver a bajarlo devolvía la línea vieja. Igual con la dirección y el logo de la empresa. El operario, que baja el papel sin precios, no lo sufría.
- **Causa:** `ensureAlbaranPdf` (`src/modules/jobs/domain/albaran.service.ts`) servía el fichero guardado si existía, y nadie lo invalidaba al editar. Además se escribía sobre el fichero definitivo: otra petición podía leerlo a medias. Y si al firmar fallaba el PDF, quedaba en su sitio el de antes de firmar, que es el que adjunta el WhatsApp.
- **Arreglo (SCRUM-1762ap):** solo se guarda el firmado, y aparece con su nombre cuando ya está entero. Sin firmar se hace en cada petición, en un fichero propio que se borra al servirlo. Falta verlo en yaqu.app.
- **El firmado que se pierde en un despliegue** se rehacía con el logo, la dirección, el teléfono y la zona horaria de la empresa y el NIF del cliente de HOY. Arreglado en SCRUM-1762aq: se guarda en el volumen. Falta verlo en yaqu.app.
- **Queda PENDIENTE:** el PDF del parte firmado, que se rehace en cada descarga con los datos de hoy. *(28-dic-2026, SCRUM-1762ar: los partes que se firmen desde ahora guardan esos datos al firmar; el logo sigue siendo el de hoy.)*

### [x] SCRUM-1762aw (hallazgo) · Una foto o un tiempo podían entrar en un parte recién firmado
- **Síntoma (MEDIDO el 27-dic-2026 con las rutas reales contra un Postgres desechable):** si la firma llegaba mientras se guardaba, se subía, cambiaba o quitaba una foto, y se apuntaba, empezaba, paraba, corregía o quitaba un tiempo, con el parte ya firmado. Las notas, las horas, los técnicos y la lista no lo sufrían, y el dictado no escribe nada.
- **Causa:** las fotos y el tiempo van en otras tablas. `src/modules/jobs/app/routes/partes.routes.ts` miraba que el parte estuviera en borrador y escribía después, sin impedir la firma entre medias. Solo lo impedía el tiempo con clave de envío (SCRUM-2198u).
- **Arreglo (SCRUM-1762aw):** los nueve escriben con el parte cogido (`conElParteAbierto`). Quien pierde el cruce recibe el 409 y la frase de siempre, y no queda nada escrito. Falta verlo en yaqu.app.
- **Queda PENDIENTE:** firmar con un tiempo en marcha que la pantalla no conoce. Sin mirar: si algún parte firmado tiene ya algo añadido después.

---

## P4 — Pre-lanzamiento (registrar, NO ahora)
- [ ] Correr `/security-review` antes de exponer a clientes reales (el producto maneja pagos).
- [ ] Autenticación + multi-tenant real (quitar `merchantId=1` hardcodeado).

---

## NO TOCAR AÚN (fuera de alcance este sprint)
- Fotos del trabajo (bloqueado: faltan credenciales Cloudflare R2).
- i18n LATAM completo (cotización, IVA 16%/19%, OXXO/PSE/Mercado Pago, VeriFactu).
- Métodos de pago extra (transferencia, OXXO…): **solo tarjeta está bien para el MVP**.
- Verificación visual del fix de moneda en los tiers (commit `addfb76`).
