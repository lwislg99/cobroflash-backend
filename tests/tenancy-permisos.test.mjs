// A12.1 + A12.4 (EXT3 Ola 12) — Tenancy y permisos del rol técnico ("Operario").
//
// A12.1: una sesión ADMIN del merchant B contra rutas con IDs del merchant A
//        (efímero propio, ver P3-9) → SIEMPRE 403/404, jamás datos de A.
// A12.4: una sesión TÉCNICO recorre ADMIN_ONLY_ROUTES (lista única exportada,
//        S1) → 403 SIEMPRE. Ruta sensible nueva = añadirla a esa lista.
//
// P3-9 (SCRUM-78, 22-jul): antes "A" era el merchant demo id=1 — SCRUM-42 lo
// quemó como placeholder inerte (0 filas) y rompió este test. Datos EFÍMEROS
// propios (mismo patrón que SCRUM-23 más abajo en este archivo): nada depende
// ya del estado del demo.
//
// ⚠️ Toca la BD del .env (crea y BORRA sus merchants A+B efímeros + técnico) y
// levanta la app in-process en un puerto efímero. Gateado:
//   QA_DB_TEST=1 WHATSAPP_DRY_RUN=1 npm run test:staging
import './_staging-db.mjs'; // SCRUM-60: fuerza la BD de staging cuando QA_DB_TEST=1 (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // SCRUM-1599m: segundo destino (LIBRO_PG_URL), inerte con el gate de staging
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { diagnosticarAusencia } from './_tenancy-diag.mjs'; // SCRUM-259: (a)filtro/(b)borrado/(c)no-comprobable
import { exigirTodas } from './_evidencia.mjs'; // SCRUM-270: las dos preguntas, en la misma corrida
import http from 'node:http';
import { telefonoPorReloj } from './_telefono-por-reloj.mjs'; // SCRUM-1923: 11 cifras siempre, rango de prueba

// `node:http` sin agente y no `fetch` (SCRUM-1218d): `fetch` contra un servidor propio puede
// abortar el proceso al salir (SCRUM-560). Devuelve lo que este fichero lee de la respuesta de `fetch`
// (status, headers.get, text, json) y, como el `redirect: 'manual'` de antes, no sigue redirecciones.
const pedirSinAgente = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  if (body !== undefined) cabeceras['content-length'] = Buffer.byteLength(body);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({
      status: r.statusCode,
      headers: { get: (n) => { const v = r.headers[n.toLowerCase()]; return v === undefined ? null : [].concat(v).join(', '); } },
      text: async () => d,
      json: async () => JSON.parse(d),
    }));
  });
  req.on('error', mal);
  req.end(body);
});

const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

test('A12.1+A12.4: tenancy (B vs datos de A) y 403 del técnico en admin-only', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async (t) => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  const { ADMIN_ONLY_ROUTES } = await import('../dist/core/http/adminOnlyRoutes.js');

  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  // ── merchants A (víctima) y B (atacante), ambos EFÍMEROS ────────────────
  // P3-9 (SCRUM-78) + SCRUM-79, mismo arreglo desde dos lados: antes "A" era el
  // merchant DEMO (id=1), que SCRUM-42 dejó como placeholder inerte (0 filas) → el
  // test abortaba en "faltan datos seed del demo". Y ese assert iba ANTES del bucle
  // de A12.4, así que la red de seguridad de S1 dejaba de comprobarse ENTERA sin que
  // nadie se enterara. Datos efímeros propios (misma lección que SCRUM-63): nada
  // depende ya del estado del demo.
  const stamp = Date.now();

  // SCRUM-113: A y B, y TODO lo que cuelga de ellos, dentro de withMerchant. Antes nacían
  // fuera del try: el canario, la quote, la factura y el job de A se montaban sin red, y un
  // fallo a media construcción dejaba dos merchants huérfanos.
  //
  // El `.catch()` por operación que tenía el finally NO se pierde: limpiarMerchant aísla
  // igual cada borrado, y además quita los `event` (que cuelgan de charge, no de merchant)
  // antes que los charges — que es el paso que le faltaba a clean-staging-tests.mjs.
  try {
    await withMerchant(prisma, { name: 'QA Tenancy A (víctima)', email: `qa-a-${stamp}@test.local` }, (merchantA) =>
      withMerchant(prisma, { name: 'QA Tenancy B', email: `qa-b-${stamp}@test.local` }, async (merchantB) => {
  const tecnico = await prisma.teamMember.create({
    data: { merchantId: merchantB.id, name: 'QA Técnico', email: `qa-tec-${stamp}@test.local`, role: 'tecnico', status: 'active' },
  });

  // Datos de A que B intentará tocar. El nombre del cliente es un CANARIO: si
  // asomara en CUALQUIER respuesta a B, es fuga de datos entre merchants.
  const CANARIO_A = `FUGA-A-${stamp}`;
  const customerA = await prisma.customer.create({
    data: { merchantId: merchantA.id, name: CANARIO_A, phone: telefonoPorReloj(1, stamp), email: `qa-cli-${stamp}@test.local` },
  });
  // status 'accepted' + lines (vienen de SCRUM-78). Verificado: NO son obligatorios —
  // ni por schema (Quote.status tiene default 'draft') ni por comportamiento actual, ya
  // que POST /admin/quotes/:id/invoice hace findFirst({id, merchantId}) ANTES de mirar
  // el estado, así que la tenancy corta primero igualmente. Se mantienen como fixture
  // REALISTA: si algún día se reordenan las comprobaciones y la regla de negocio pasa
  // delante, un 400/409 enmascararía el assert de tenancy sin que nadie lo note.
  const quoteA = await prisma.quote.create({
    data: {
      merchantId: merchantA.id, customerId: customerA.id, status: 'accepted',
      total: '100.00', currency: 'EUR', lines: [{ concept: 'Servicio QA tenancy', qty: 1, price: 100 }],
    },
  });
  const invoiceA = await prisma.invoice.create({
    data: {
      merchantId: merchantA.id, customerId: customerA.id, quoteId: quoteA.id,
      number: `QA-TEN-${stamp}`, total: '100.00', currency: 'EUR', type: 'F1',
      // status 'paid' + lines (de SCRUM-78): mismo caso que el quote. Ni schema
      // (Invoice.status default 'pending', lines opcional) ni comportamiento actual los
      // exigen — dispute-package también filtra por merchantId primero. Fixture realista
      // por la misma razón defensiva.
      status: 'paid',
      lines: [{ concept: 'Servicio QA tenancy', qty: 1, price: 100 }],
      pdfUrl: 'PENDING_PDF', qrData: 'PENDING_QR',
    },
  });
  const jobA = await prisma.job.create({
    data: { merchantId: merchantA.id, customerId: customerA.id, status: 'pendiente_agendar', titulo: 'Trabajo QA tenancy A' },
  });

  const mkCookie = async (teamMemberId = null) => {
    const token = 'qa12-' + crypto.randomBytes(12).toString('hex');
    await prisma.authSession.create({
      data: { merchantId: merchantB.id, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) },
    });
    const res = await pedirSinAgente(`${base}/auth/verify?token=${token}`, { redirect: 'manual' });
    const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
    assert.ok(cookie.startsWith('pf_session='), 'no se obtuvo cookie de sesión');
    return cookie;
  };

    const cookieAdminB = await mkCookie(null);
    const cookieTecnicoB = await mkCookie(tecnico.id);

    // ── GUARDA DEL CANARIO (SCRUM-108) ──────────────────────────────────────
    // Antes de afirmar que CANARIO_A no sale en ninguna respuesta a B, hay que probar que
    // SÍ sale cuando el dueño lo pide. Si el serializador dejara de emitir el nombre del
    // cliente —o la fixture fallara— el bucle de abajo pasaría EN VACÍO: "no aparece" se
    // cumple igual con el sistema bien que con el canario roto, y una fuga real entre
    // merchants no la vería nadie. Es el fallo que costó el canario '9999.00'.
    const tokenA = 'qa12a-' + crypto.randomBytes(12).toString('hex');
    await prisma.authSession.create({
      data: { merchantId: merchantA.id, token: tokenA, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) },
    });
    const cookieAdminA = ((await pedirSinAgente(`${base}/auth/verify?token=${tokenA}`, { redirect: 'manual' }))
      .headers.get('set-cookie') || '').split(';')[0];
    const propioTxt = await (await pedirSinAgente(`${base}/admin/quotes/${quoteA.id}`, { headers: { cookie: cookieAdminA } })).text();
    assert.ok(
      propioTxt.includes(CANARIO_A),
      `🔴 CANARIO ROTO (no es un pase): "${CANARIO_A}" no aparece ni cuando lo pide su propio\n` +
      `merchant. Mientras siga así, la comprobación de tenancy de abajo no verifica NADA.\n` +
      `Arregla el canario antes de fiarte de este test. (SCRUM-108)`,
    );

    // A12.1 — cada ruta con un id de A y sesión de B debe negar (403/404)
    const tenancyTargets = [
      ['GET', `/admin/quotes/${quoteA.id}`],
      ['GET', `/admin/quotes/${quoteA.id}/pdf`],
      ['POST', `/admin/quotes/${quoteA.id}/send-whatsapp`],
      ['POST', `/admin/quotes/${quoteA.id}/accept`],
      ['POST', `/admin/quotes/${quoteA.id}/reject`],
      ['POST', `/admin/quotes/${quoteA.id}/invoice`],
      ['GET', `/admin/invoices/${invoiceA.id}`],
      ['PUT', `/admin/invoices/${invoiceA.id}/status`, { status: 'paid' }],
      ['GET', `/admin/invoices/${invoiceA.id}/dispute-package`],
      ['POST', `/admin/invoices/${invoiceA.id}/payment-anomaly`, { amount: 1 }],
      ['GET', `/admin/customers/${customerA.id}`],
      ['GET', `/admin/customers/${customerA.id}/detail`],
      ['PATCH', `/admin/jobs/${jobA.id}`, { status: 'en_curso' }],
      ['GET', `/admin/jobs/${jobA.id}`],
      ['DELETE', `/admin/maintenance/999999`],
    ];

    for (const [method, path, body] of tenancyTargets) {
      const res = await pedirSinAgente(base + path, {
        method,
        headers: { cookie: cookieAdminB, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.ok(
        res.status === 403 || res.status === 404,
        `TENANCY ROTA: ${method} ${path} devolvió ${res.status} a un merchant ajeno`,
      );
      // jamás datos de A en el cuerpo (canario)
      const text = await res.text();
      // Guardado arriba: sabemos que CANARIO_A SÍ es visible para su dueño, así que si no
      // aparece aquí es porque la tenancy funciona, no porque el canario dejara de existir.
      assert.ok(!text.includes(CANARIO_A), `TENANCY ROTA: ${method} ${path} filtra datos de A`);
    }
    t.diagnostic(`tenancy: ${tenancyTargets.length} rutas con id ajeno → 403/404 ✓`);

    // A12.4 — el técnico SIEMPRE 403 en la lista admin-only
    for (const r of ADMIN_ONLY_ROUTES) {
      // SCRUM-244 (1b) añadió `/admin/supresion/:merchantId` a la lista y nadie añadió aquí su
      // reemplazo (SCRUM-876: roto y gateado desde el 10-ago-2026). Va el merchant PROPIO del
      // técnico y no un id de mentira: el caso que importa es un técnico pidiendo suprimir SU
      // empresa, y ese tiene que dar 403 por el rol, no 404 por no encontrarla.
      const path = r.path.replace(':invoiceId', '999999').replace(':planId', '999999')
        .replace(':merchantId', String(merchantB.id));

      // SCRUM-155: ningún placeholder puede sobrevivir a la sustitución.
      //
      // Verificado (24-jul): hoy las 48 rutas devuelven 403 REAL y ninguna llega con `:` — el
      // guard NO está ciego. Pero funciona por una coincidencia frágil: la lista declara
      // `:invoiceId` mientras las rutas Express reales usan `:id`. Si alguien "arregla" esa
      // inconsistencia poniendo `:id` en la lista, el replace de arriba dejaría de aplicar, la
      // URL viajaría con el literal `:id` dentro y el 403 se convertiría en otra cosa —
      // debilitando este guard SIN que ningún assert se queje, porque el bucle seguiría
      // recorriendo sus 48 rutas.
      //
      // Este assert lo hace imposible: un placeholder nuevo o renombrado sale ROJO aquí, en el
      // sitio donde se ve el motivo, en vez de degradar en silencio la comprobación de permisos.
      assert.ok(
        !path.includes(':'),
        `🔴 PLACEHOLDER SIN SUSTITUIR: se iba a pedir "${path}" con el literal dentro. ` +
        `Añade su reemplazo arriba (junto a :invoiceId/:planId) — si no, esta ruta deja de ` +
        `comprobar permisos de verdad y el guard se queda flojo sin avisar.`,
      );

      const res = await pedirSinAgente(base + path, {
        method: r.method,
        headers: { cookie: cookieTecnicoB, 'Content-Type': 'application/json' },
        body: r.body ? JSON.stringify(r.body) : undefined,
      });
      assert.equal(
        res.status, 403,
        `PERMISOS ROTOS: técnico obtuvo ${res.status} en ${r.method} ${path} (esperado 403)`,
      );
    }
    t.diagnostic(`permisos: ${ADMIN_ONLY_ROUTES.length} rutas admin-only → 403 para técnico ✓`);
      }));
  } finally {
    // Solo lo que NO es del merchant: el borrado de datos lo garantiza withMerchant, que
    // aísla cada operación igual que hacía el .catch() de aquí (SCRUM-113).
    server.close();
    await prisma.$disconnect();
  }
});

// SCRUM-23 (OPERARIO-2): visibilidad ROW-LEVEL dentro del MISMO merchant — el técnico solo
// ve/accede los Trabajos que originó (operarioId), el admin/owner ve todos. Dimensión que
// A12.1 (cross-merchant) y A12.4 (rutas admin-only) NO cubren.
// Datos EFÍMEROS propios (nada del seed demo — lección de SCRUM-63) y limpieza en el finally.
test('SCRUM-23: el técnico solo ve/accede SUS Trabajos (row-level, mismo merchant)', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async (t) => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');

  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  const stamp = Date.now();

  // SCRUM-113: SEGUNDO bloque test() de este fichero, con su propio merchant. La migración
  // es por bloque, no por fichero (mismo caso que albaran.test.mjs).
  try {
    await withMerchant(prisma, { name: 'QA S23', email: `qa-s23-${stamp}@test.local` }, async (merchant) => {
  const mkTecnico = (tag) =>
    prisma.teamMember.create({
      data: {
        merchantId: merchant.id, name: `QA Tec ${tag}`,
        email: `qa-s23-${tag}-${stamp}@test.local`, role: 'tecnico', status: 'active',
      },
    });
  const tecA = await mkTecnico('A');
  const tecB = await mkTecnico('B');
  const customer = await prisma.customer.create({ data: { merchantId: merchant.id, name: 'Cliente S23' } });
  const mkJob = (operarioId, titulo) =>
    prisma.job.create({
      data: { merchantId: merchant.id, customerId: customer.id, status: 'pendiente_agendar', titulo, operarioId },
    });
  const jobA = await mkJob(tecA.id, 'Trabajo de A');
  const jobB = await mkJob(tecB.id, 'Trabajo de B');

  const mkCookie = async (teamMemberId = null) => {
    const token = 'qa23-' + crypto.randomBytes(12).toString('hex');
    await prisma.authSession.create({
      data: { merchantId: merchant.id, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) },
    });
    const res = await pedirSinAgente(`${base}/auth/verify?token=${token}`, { redirect: 'manual' });
    const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
    assert.ok(cookie.startsWith('pf_session='), 'no se obtuvo cookie de sesión');
    return cookie;
  };

    const cookieTecA = await mkCookie(tecA.id);
    const cookieAdmin = await mkCookie(null); // owner = admin implícito
    const get = (path, cookie) => pedirSinAgente(`${base}${path}`, { headers: { cookie } });

    // (a) la LISTA del técnico A solo trae los suyos
    const listA = await (await get('/admin/jobs', cookieTecA)).json();
    const idsA = listA.map((j) => j.id);
    // SCRUM-259: si el técnico NO ve su Trabajo, el "no lo veo" mudo esconde tres causas que hay que
    // separar — (a) filtro, (b) borrado por debajo, (c) no comprobable. Antes de fallar re-leemos
    // jobA+merchant y dejamos que el mensaje diga cuál. Best-effort: el diagnóstico JAMÁS tumba el
    // test (su propio fallo se captura y se reporta como "no comprobable", no como otra excepción).
    //
    // SCRUM-270 · y las DOS preguntas se responden en la MISMA corrida. Son diagnósticos
    // OPUESTOS —«no veo lo mío» apunta al filtro, «veo lo ajeno» es una fuga— y antes la segunda
    // no llegaba a ejecutarse si caía la primera: la lista ya estaba entera en la mano y su otra
    // mitad se tiraba. El diagnóstico de tres estados de arriba NO se reescribe: se conserva y
    // solo se le pone la otra observación al lado.
    const faltaElPropio = !idsA.includes(jobA.id);
    const diag = faltaElPropio
      ? await diagnosticarAusencia(prisma, {
        jobId: jobA.id, merchantId: merchant.id, idsLen: idsA.length, ahoraIso: new Date().toISOString(),
      }).catch((e) => `(c) diagnóstico no comprobable: el propio diagnóstico lanzó (${e?.message ?? e})`)
      : null;

    exigirTodas(
      [
        {
          nombre: 've SU Trabajo',
          status: faltaElPropio ? 'NO' : 'sí',
          cuerpo: diag ?? `jobA=${jobA.id} presente en idsA (${idsA.length} filas)`,
        },
        {
          nombre: 'NO ve el ajeno',
          status: idsA.includes(jobB.id) ? 'FUGA' : 'ok',
          cuerpo: `jobB=${jobB.id}, idsA=[${idsA.join(',')}]`,
        },
      ],
      (o) => {
        if (o.nombre === 've SU Trabajo' && o.status === 'NO') return `el técnico NO ve su Trabajo — ${o.cuerpo}`;
        if (o.nombre === 'NO ve el ajeno' && o.status === 'FUGA') return 'FUGA: el técnico ve en la lista el Trabajo de otro técnico';
        return null;
      },
      'la lista del técnico debe traer lo suyo y NO lo ajeno',
    );

    // (b) DETALLE por URL directa de un Trabajo ajeno (mismo merchant) → 404
    const cross = await get(`/admin/jobs/${jobB.id}`, cookieTecA);
    assert.equal(cross.status, 404, 'el técnico no debe acceder al Trabajo de otro (esperado 404)');

    // (c) el ADMIN/owner ve ambos y accede al detalle de cualquiera
    const listAdmin = await (await get('/admin/jobs', cookieAdmin)).json();
    const idsAdmin = listAdmin.map((j) => j.id);
    assert.ok(idsAdmin.includes(jobA.id) && idsAdmin.includes(jobB.id), 'el admin debe ver TODOS los Trabajos');
    assert.equal((await get(`/admin/jobs/${jobB.id}`, cookieAdmin)).status, 200, 'el admin accede al detalle de cualquier Trabajo');

    t.diagnostic('row-level: técnico solo sus Trabajos · 404 en el ajeno · admin ve todos ✓');
    });
  } finally {
    // Solo lo que NO es del merchant: el borrado de datos lo garantiza withMerchant.
    server.close();
    await prisma.$disconnect();
  }
});

// SCRUM-1599m (diseño B de SCRUM-1599) · la mutación que tumba el caso de base, CATALOGADA en SCRUM-1599m.
// Va aparte de `MUTACIONES_QUE_ME_TUMBAN` a propósito: el job del meta-guard corre SIN base, el caso sale
// SALTADO en su pasada limpia y eso es CIEGO (PUERTA 1a), no un veredicto. La ejecuta, con el banco PGlite,
// `docs/master/evidencias/SCRUM-1599/mutar-1599i.mjs` (forma de SCRUM-1390e). Cada campo, LITERAL.
export const MUTACIONES_CON_BASE = [
  { fichero: "src/modules/jobs/app/routes/jobs.routes.ts", de: "    // URL el Trabajo de otro → 404 (mismo patrón que la tenancy: no filtra existencia).\n    // SCRUM-147: por capacidad (ver el comentario de GET /admin/jobs y roleCapabilities.ts).\n    if (seesOnlyOwnJobs(req.userRole) && job.operarioId !== req.teamMemberId) {", a: "    // URL el Trabajo de otro → 404 (mismo patrón que la tenancy: no filtra existencia).\n    // SCRUM-147: por capacidad (ver el comentario de GET /admin/jobs y roleCapabilities.ts).\n    if (false) {", cae: "SCRUM-23: el técnico solo ve" },
];
