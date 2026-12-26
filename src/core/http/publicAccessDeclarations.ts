// src/core/http/publicAccessDeclarations.ts — SCRUM-98 (Guard A, nace de SCRUM-88 §8)
//
// SCRUM-55 responde "¿quién puede llamar a esta ruta /admin?". Esto responde la
// pregunta que nadie se hacía de forma sistemática en el otro extremo: "¿esta ruta
// PÚBLICA resuelve su recurso por algo verificado, o por un id adivinable?". Las seis
// puertas de la misma fuga (SCRUM-72/74/85/87/90/95) se descubrieron por tropiezo, cada
// fix destapando la siguiente, porque esa pregunta no tenía dueño. Este archivo + el
// test que lo consume (tests/scrum98-public-access-fail-closed.test.mjs) la convierten
// en una comprobación de build: toda ruta bajo PUBLIC_PREFIXES tiene que estar en
// EXACTAMENTE una de PUBLIC_ACCESS_DECLARED / PUBLIC_ACCESS_ROUTER_LEVEL /
// PUBLIC_ACCESS_PENDING, o el test falla nombrándola.
//
// SIN marcador en middleware (a diferencia de requireRole con __requiredRole): no hay
// una comprobación de runtime compartida que 'token' pueda aprovechar — cada handler
// hace su propio findFirst/findUnique. Un marcador ahí sería teatro, no protección; la
// declaración vive SOLO aquí y un humano la revisa en el diff (mismo patrón que
// TECNICO_ALLOWED en adminRouteDeclarations.ts, que tampoco lleva marcador).
//
// LÍMITE HONESTO (igual que SCRUM-55 con la lógica de rol): esto no verifica que un
// handler declarado 'token' valide bien el token, ni que el guard real siga puesto en
// el código. Convierte "nadie se lo planteó" en "alguien lo afirmó y un humano lo
// revisó en el diff". El complemento natural sería un test de comportamiento (GET/POST
// sin token → debe fallar), mismo papel que tenancy-permisos.test.mjs para /admin.

export type PublicAccessKind =
  | 'token'               // resuelve el recurso por un campo opaco único (findFirst/findUnique)
  | 'internal'            // requireInternalSecret, o secreto+allowlist equivalente
  | 'signed-webhook'      // firma/HMAC verificada, FAIL-CLOSED si falta el secreto
  | 'session-gated'       // requireAuth (sesión real) — el problema de id adivinable sin sesión no aplica
  | 'no-sensitive-resource'; // no hay recurso por-tenant detrás, o lo que hay ya está pensado para ser público

export interface PublicAccessDeclaration {
  method: string;
  /** Path relativo al prefijo, tal y como lo registra Express (con sus :params). */
  path: string;
  kind: PublicAccessKind;
  /** Por qué esta categoría es correcta aquí. Una línea. Obligatorio. */
  reason: string;
}

// Prefijos públicos montados en app.ts — antes de requireAuth, o gateados solo por
// requireInternalSecret/firma. ÚNICA fuente de verdad, compartida con
// tests/scrum55-admin-fail-closed.test.mjs (antes vivía duplicada ahí, sin /dev incluido
// porque su 3er test — "todo router montado está identificado" — necesita saber que
// devRouter es un mount público conocido y no un huérfano, ya que se monta también en
// entorno de test vía `if (NODE_ENV !== 'production')`).
//
// /outbox queda FUERA: no es un router con rutas :param, es express.static — lo vigila
// un guard de directorio (SCRUM-96), no este.
export const PUBLIC_PREFIXES = [
  '/pay', '/cliente', '/albaran', '/webhooks/stripe', '/webhooks/stripe-connect',
  '/health', '/auth', '/webhooks/psp', '/charges', '/quote', '/invoice', '/recibo',
  '/webhooks/mp', '/webhooks/whatsapp', '/legal', '/p', '/dev',
  '/avisos', // SCRUM-1646 · las hojas de los avisos públicos (publicNotFound.ts), sueltas en app.ts
  '/webhooks/resend', // SCRUM-475 (fase 2B): entregas y rebotes del correo
  '/public/consultoria', // SCRUM-2003: el formulario de yaqu.app/consultoria/
  '/espera', // SCRUM-2063 ④: la lista de espera del cliente, por la llave de su solicitud
] as const;

// Guard A (este archivo) SÍ excluye /dev de la exigencia de declarar categoría de
// acceso, a diferencia de SCRUM-55 que solo necesita saber que el router existe. Motivo:
// /dev solo se monta si NODE_ENV!=='production' (app.ts) — no es superficie alcanzable
// en producción, así que el problema que ataca este guard (id adivinable en producción)
// no le aplica. Sigue en PUBLIC_PREFIXES arriba porque scrum55 lo necesita para no
// marcarlo huérfano.
export const GUARD_A_EXCLUDED_PREFIXES: ReadonlySet<string> = new Set(['/dev']);

// Rutas registradas directo en `app` (app.get/app.post), no bajo ningún router de
// PUBLIC_PREFIXES — hay que decírselo al enumerador explícitamente.
export const PUBLIC_TOP_LEVEL_PATHS: readonly string[] = [
  '/version', '/privacidad', '/terminos', '/precios', '/public/founding-status',
  // SCRUM-687: montada antes de requireAuth y gateada por SU PROPIO secreto (no el interno).
  '/schema-check',
];

// Prefijos declarados EN BLOQUE (una entrada cubre todo el router, no ruta a ruta).
// Ver PUBLIC_ACCESS_ROUTER_LEVEL más abajo para el motivo y la limitación conocida.
export const ROUTER_LEVEL_PREFIXES: ReadonlySet<string> = new Set(['/webhooks/psp', '/charges', '/invoice']);

export const PUBLIC_ACCESS_DECLARED: ReadonlyArray<PublicAccessDeclaration> = [
  // ── Páginas sin recurso sensible detrás ──
  { method: 'GET', path: '/privacidad', kind: 'no-sensitive-resource', reason: 'HTML legal estático' },
  { method: 'GET', path: '/terminos', kind: 'no-sensitive-resource', reason: 'HTML legal estático' },
  { method: 'GET', path: '/precios', kind: 'no-sensitive-resource', reason: 'HTML de landing estático' },
  { method: 'GET', path: '/public/founding-status', kind: 'no-sensitive-resource', reason: 'contador agregado de plazas, sin PII' },
  { method: 'GET', path: '/version', kind: 'no-sensitive-resource', reason: 'build id, sin caché, sin PII' },
  { method: 'GET', path: '/avisos/css/documento-no-disponible.css', kind: 'no-sensitive-resource', reason: 'CSS constante del 404 de documento, sin datos (SCRUM-1646)' },
  { method: 'GET', path: '/avisos/css/pagina-no-encontrada.css', kind: 'no-sensitive-resource', reason: 'CSS constante del 404 genérico, sin datos (SCRUM-1646)' },
  { method: 'GET', path: '/avisos/css/documento-en-registro.css', kind: 'no-sensitive-resource', reason: 'CSS constante de «factura en proceso», sin datos (SCRUM-1646)' },
  {
    method: 'POST',
    path: '/schema-check',
    kind: 'internal',
    reason: 'SCRUM-687: secreto PROPIO (SCHEMA_CHECK_SECRET), fail-closed a 404 sin él. No publica el esquema: sólo el espejo de las columnas que le mandan',
  },
  { method: 'GET', path: '/health', kind: 'no-sensitive-resource', reason: 'ok/service/version/db, cero PII' },
  { method: 'GET', path: '/legal/alcance-beta', kind: 'no-sensitive-resource', reason: 'markdown legal estático' },
  {
    method: 'GET',
    path: '/p/:slug',
    kind: 'no-sensitive-resource',
    reason: 'slug elegido por el propio merchant para ser público (A14.1); respuesta ya acotada a campos pensados para publicarse',
  },
  {
    method: 'GET',
    path: '/webhooks/whatsapp',
    kind: 'no-sensitive-resource',
    reason: 'handshake de configuración con Meta (compara verify_token), no el POST de mensajes — no expone datos',
  },

  {
    method: 'POST',
    path: '/public/consultoria',
    kind: 'no-sensitive-resource',
    reason: 'SCRUM-2003: formulario de contacto de la consultoría. Solo RECIBE (no lee ningún recurso ni tiene :id); límite por IP y global, tope de 16 KB, campo trampa y lista cerrada de campos',
  },

  // ── /auth ──
  {
    method: 'POST',
    path: '/auth/login',
    kind: 'no-sensitive-resource',
    reason: 'diseño anti-enumeración propio: 200 idéntico exista o no el email; no hay :id en la URL',
  },
  {
    method: 'POST',
    path: '/auth/register',
    kind: 'no-sensitive-resource',
    reason: 'alta con invitación (SCRUM-1685): sólo los correos de REGISTRATION_INVITED_EMAILS crean SU propia cuenta; los demás (y todos con la lista vacía) reciben el mismo 409 registration_closed de SCRUM-1515 sin consultar ninguna cuenta; no hay :id en la URL',
  },
  { method: 'GET', path: '/auth/verify', kind: 'token', reason: 'AuthSession.token, 256 bits, un solo uso' },
  {
    method: 'POST',
    path: '/auth/codigo',
    kind: 'token',
    reason: 'SCRUM-1894: código de 6 cifras que SALE del AuthSession.token del último correo de acceso de ese email (misma fila, 15 min, un solo uso); 401 idéntico exista o no el email; 5 intentos/15 min por IP+correo y 5 por correo',
  },
  {
    method: 'POST',
    path: '/auth/test-login',
    kind: 'internal',
    reason: 'triple cerradura: flag E2E_TEST_LOGIN_ENABLED + secreto timing-safe + allowlist de emails',
  },
  { method: 'POST', path: '/auth/logout', kind: 'no-sensitive-resource', reason: 'revoca solo la cookie propia del llamante' },
  {
    method: 'GET',
    path: '/auth/js/login.js',
    kind: 'no-sensitive-resource',
    reason: 'guion estático de /login.html (SCRUM-1647c): cadena constante, sin datos de la petición ni de ningún merchant; no hay :id en la URL',
  },
  { method: 'GET', path: '/auth/js/alta.js', kind: 'no-sensitive-resource', reason: 'guion constante de /register.html, sin datos (SCRUM-1647d; línea de J3 por excepción firmada en c.21658)' },

  // ── /quote — única ruta pública con sesión real (el resto del router, ver PENDING) ──
  {
    method: 'POST',
    path: '/quote/create',
    kind: 'session-gated',
    reason: 'requireAuth + requireActivePlan en app.ts antes del router — el problema de id adivinable sin sesión no aplica',
  },

  // ── /cliente — portal de autoservicio del cliente final ──
  { method: 'GET', path: '/cliente/:token', kind: 'token', reason: 'Customer.portalToken, opaco 128 bits' },
  { method: 'POST', path: '/cliente/:token/quote-request', kind: 'token', reason: 'Customer.portalToken' },

  // ── /albaran — firma remota del parte de trabajo (SCRUM-49) ──
  { method: 'GET', path: '/albaran/:token', kind: 'token', reason: 'Albaran.firmaToken, opaco 128 bits' },
  { method: 'POST', path: '/albaran/:token/firmar', kind: 'token', reason: 'Albaran.firmaToken + rate-limit adicional' },

  // ── /espera — la lista de espera del cliente (SCRUM-2063 ④). Una llave POR SOLICITUD, nunca la del portal ──
  { method: 'GET', path: '/espera/:token', kind: 'token', reason: 'QuoteRequest.esperaToken, opaco 128 bits; la página del cliente: lo mismo que /datos (vistaDelCliente), sin precios ni datos del cliente + rate-limit' },
  { method: 'GET', path: '/espera/:token/datos', kind: 'token', reason: 'QuoteRequest.esperaToken, opaco 128 bits; solo lo de esa solicitud, sin precios + rate-limit' },
  { method: 'GET', path: '/espera/:token/fotos/:n', kind: 'token', reason: 'QuoteRequest.esperaToken; la foto por POSICIÓN dentro de esa solicitud, nunca por id de adjunto + rate-limit' },
  { method: 'POST', path: '/espera/:token/fotos', kind: 'token', reason: 'QuoteRequest.esperaToken; solo imagen (por contenido), tope 10 + rate-limit' },
  { method: 'POST', path: '/espera/:token/urgente', kind: 'token', reason: 'QuoteRequest.esperaToken; marca o desmarca la urgencia de esa solicitud + rate-limit' },

  // ── /recibo — justificante de cobro (SCRUM-74) ──
  { method: 'GET', path: '/recibo/:token', kind: 'token', reason: 'Charge.receiptToken, opaco 128 bits' },
  { method: 'GET', path: '/recibo/:token/pdf', kind: 'token', reason: 'Charge.receiptToken' },
  { method: 'POST', path: '/recibo/:token/feedback', kind: 'token', reason: 'Charge.receiptToken' },

  // ── /pay — cobro (SCRUM-74/85/90), todos por Charge.receiptToken.
  { method: 'GET', path: '/pay/invoice/:token', kind: 'token', reason: 'Charge.receiptToken' },
  {
    method: 'GET',
    path: '/pay/bank/:token',
    kind: 'token',
    reason: 'Charge.receiptToken — expone IBAN/CLABE del profesional, imprescindible tras el token',
  },
  { method: 'GET', path: '/pay/card/:token', kind: 'token', reason: 'Charge.receiptToken' },
  { method: 'GET', path: '/pay/bizum/:token', kind: 'token', reason: 'Charge.receiptToken' },
  { method: 'POST', path: '/pay/bizum/:token/claimed', kind: 'token', reason: 'Charge.receiptToken' },
  { method: 'GET', path: '/pay/mp/:token', kind: 'token', reason: 'Charge.receiptToken' },
  { method: 'GET', path: '/pay/mp/:token/result', kind: 'token', reason: 'Charge.receiptToken' },
  { method: 'GET', path: '/pay/js/pago.js', kind: 'no-sensitive-resource', reason: 'guion constante de las páginas de pago, sin datos (SCRUM-1647; línea de J2 por excepción firmada en c.21631)' },
  { method: 'GET', path: '/pay/css/pago.css', kind: 'no-sensitive-resource', reason: 'CSS constante de las páginas de pago, sin datos (SCRUM-1723; línea de J2 por excepción firmada en c.21719)' },
  { method: 'GET', path: '/albaran/js/firma.js', kind: 'no-sensitive-resource', reason: 'guion constante de la página pública de firma del parte, sin datos ni token: los datos van en el HTML que autoriza el token (SCRUM-1646)' },
  { method: 'GET', path: '/espera/js/espera.js', kind: 'no-sensitive-resource', reason: 'guion constante de la página de la lista de espera, sin datos ni token: los datos van en el HTML que autoriza la llave (SCRUM-2063)' },
  { method: 'GET', path: '/espera/css/espera.css', kind: 'no-sensitive-resource', reason: 'CSS constante de la página de la lista de espera, sin datos (SCRUM-2063)' },
  { method: 'GET', path: '/albaran/css/firma.css', kind: 'no-sensitive-resource', reason: 'CSS constante de la página pública de firma del parte, sin datos (SCRUM-1723)' },

  // ── /pay/quote y /quote — decisión del cliente (SCRUM-95). Quote.decisionToken,
  // mismo patrón que Charge.receiptToken/Albaran.firmaToken. Antes Quote.id crudo —
  // la sexta puerta de la misma fuga (SCRUM-72/74/85/87/90), la peor: sin auth, sin
  // rate-limit en /decision, y mutaba estado (aceptar/rechazar presupuestos ajenos).
  { method: 'GET', path: '/pay/quote/:token', kind: 'token', reason: 'Quote.decisionToken' },
  { method: 'GET', path: '/pay/quote/:token/accept', kind: 'token', reason: 'Quote.decisionToken (alias de la ruta anterior)' },
  { method: 'GET', path: '/pay/quote/:token/reject', kind: 'token', reason: 'Quote.decisionToken' },
  { method: 'POST', path: '/pay/quote/:token/reject', kind: 'token', reason: 'Quote.decisionToken (reenvía a /quote/:token/decision)' },
  // SCRUM-806 · el PDF que el CLIENTE puede leer. Mismo token que las cuatro de arriba y a
  // propósito: quien lo tiene ya veía este presupuesto entero en la landing, así que servirle
  // además su PDF no expone a nadie nuevo. Sin `:id` —eso es justo lo que cerró SCRUM-95— y
  // sólo LEE: no muta estado ni escribe `quote.pdfUrl`.
  { method: 'GET', path: '/pay/quote/:token/pdf', kind: 'token', reason: 'Quote.decisionToken' },
  { method: 'GET', path: '/pay/quote/js/firma.js', kind: 'no-sensitive-resource', reason: 'guion constante de la página pública de firma del presupuesto, sin datos ni token: los datos van en el HTML que autoriza el token (SCRUM-1646c)' },
  { method: 'GET', path: '/pay/quote/css/firma.css', kind: 'no-sensitive-resource', reason: 'CSS constante de la página pública de firma del presupuesto, sin datos (SCRUM-1646d)' },
  { method: 'GET', path: '/pay/quote/css/opciones.css', kind: 'no-sensitive-resource', reason: 'CSS constante de las opciones de la página de firma del presupuesto, sin datos (SCRUM-1646d)' },
  { method: 'GET', path: '/pay/quote/css/marca/:color', kind: 'no-sensitive-resource', reason: 'CSS del color de marca: seis hexadecimales validados en la ruta, sin token ni datos del cliente; lo demás es 404 (SCRUM-1646d)' },
  // SCRUM-1202 · POST /quote/:token/accept y /reject se RETIRARON: nadie las llamaba desde
  // SCRUM-95 y /accept marcaba `accepted` SIN firma ni sello, reescribiendo paymentTerms y
  // evidence con el cuerpo. La decisión del cliente entra SOLO por /decision.
  {
    method: 'POST',
    path: '/quote/:token/decision',
    kind: 'token',
    reason: 'Quote.decisionToken + decisionLimiter — antes sin ninguno de los dos (la sexta puerta)',
  },

  // ── Webhooks firmados, fail-closed si falta el secreto (nunca "sin validar") ──
  {
    method: 'POST',
    path: '/webhooks/stripe',
    kind: 'signed-webhook',
    reason: 'stripe.webhooks.constructEvent obligatorio; sin STRIPE_WEBHOOK_SECRET → 500',
  },
  {
    method: 'POST',
    path: '/webhooks/stripe-connect',
    kind: 'signed-webhook',
    reason: 'firma propia obligatoria; sin STRIPE_CONNECT_WEBHOOK_SECRET → 500',
  },
  // SCRUM-105: reclasificadas desde PENDING — SCRUM-99 (mergeado) las pasó a fail-closed,
  // mismo patrón que Stripe. Antes aparcadas apuntando a un ticket que ya cerró.
  {
    method: 'POST',
    path: '/webhooks/mp',
    kind: 'signed-webhook',
    reason: 'MP_WEBHOOK_SECRET obligatorio (SCRUM-99); sin él, el payload se rechaza sin procesar',
  },
  {
    method: 'POST',
    path: '/webhooks/whatsapp',
    kind: 'signed-webhook',
    reason: 'isValidSignature() rechaza (401) sin WHATSAPP_APP_SECRET (SCRUM-99; antes fail-open)',
  },
  {
    method: 'POST',
    path: '/webhooks/resend',
    kind: 'signed-webhook',
    reason:
      'SCRUM-475 (2B) · verificarFirmaResend() obligatorio, HMAC-SHA256 sobre el cuerpo CRUDO. Sin ' +
      'RESEND_WEBHOOK_SECRET no pasa nada: 503 y NO_SE_PUDO_COMPROBAR, que es fail-closed y además ' +
      'no se confunde con una firma que no casa. Sin recurso por-tenant adivinable detrás: la fila ' +
      'se resuelve por `provider_id` (UNIQUE, opaco, lo dio el proveedor) y si no existe NO se crea.',
  },
];

export interface PublicAccessRouterLevel {
  prefix: string;
  kind: PublicAccessKind;
  reason: string;
}

// Declaradas EN BLOQUE: una entrada cubre TODO el router, no ruta a ruta — porque
// requireInternalSecret se aplica en el `app.use(prefix, requireInternalSecret, router)`
// de app.ts, antes de que la petición llegue a ninguna ruta interna.
//
// ⚠️ LIMITACIÓN CONOCIDA (mismo nivel de honestidad que el resto de este archivo): esta
// declaración CONFÍA en que app.ts sigue aplicando requireInternalSecret al montaje. Si
// algún día alguien quita ese guard del `app.use(...)` correspondiente, esta declaración
// pasa a MENTIR y nada aquí lo detecta — no hay (todavía) un test que cruce esta lista
// contra el código real de app.ts. Igual que SCRUM-55 no verifica que la lógica de rol
// sea correcta, esto no verifica que el guard de montaje siga puesto.
export const PUBLIC_ACCESS_ROUTER_LEVEL: ReadonlyArray<PublicAccessRouterLevel> = [
  { prefix: '/webhooks/psp', kind: 'internal', reason: 'requireInternalSecret en el montaje (app.ts) — ver limitación conocida arriba' },
  { prefix: '/charges', kind: 'internal', reason: 'requireInternalSecret en el montaje (app.ts) — ver limitación conocida arriba' },
  { prefix: '/invoice', kind: 'internal', reason: 'requireInternalSecret en el montaje (app.ts) — ver limitación conocida arriba' },
];

export interface PublicAccessPending {
  method: string;
  path: string;
  /** Qué falta y por qué no se puede declarar 'segura' todavía. */
  duda: string;
  /** Ticket que lo rastrea. Obligatorio — nada se aparca sin dueño. */
  ticket: string;
}

// SCRUM-95 cerró la familia Quote (7 rutas, ver PUBLIC_ACCESS_DECLARED) y SCRUM-105
// reclasificó los 2 webhooks MP/WhatsApp (SCRUM-99, mergeado) — sin pendientes hoy. El
// ratchet sigue siendo la fuente de verdad: si algo nuevo se aparca, entra aquí con su
// ticket, nunca sin dueño.
export const PUBLIC_ACCESS_PENDING: ReadonlyArray<PublicAccessPending> = [];

/** Tope del ratchet: la lista puede menguar, JAMÁS crecer. Bajarlo al cerrar cada ticket. */
export const PUBLIC_ACCESS_PENDING_MAX = 0; // SCRUM-105: bajado de 2 a 0 (los 2 de MP/WhatsApp ya declarados)

/**
 * Fecha límite. Pasada esta fecha el test FALLA mientras queden aparcadas.
 * Mover esta fecha requiere OK del fundador y queda en el diff — mismo mecanismo que
 * REVISAR_ANTES_DE en adminRouteDeclarations.ts.
 */
export const PUBLIC_ACCESS_REVISAR_ANTES_DE = '2026-09-30';
