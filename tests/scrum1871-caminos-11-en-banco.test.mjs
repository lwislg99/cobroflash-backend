// tests/scrum1871-caminos-11-en-banco.test.mjs — SCRUM-1871 (a) y (b): los caminos nuevos de la 1.1, con el
// manejador MONTADO (`dist/app.js`, HTTP de verdad) contra el banco DESECHABLE de `LIBRO_PG_URL`.
//
// (a) Los CINCO caminos presupuesto → factura que congelan las formas de pago (SCRUM-1805 ②③):
//     C3 `POST /admin/quotes/:id/invoice` · C4 `…/:id/invoice-manual` · C1 `POST /quote/:token/decision`
//     · C2 `POST /admin/jobs/:id/collect-rest` · C7 `POST /admin/albaranes/:id/convertir-en-factura`.
//     Por camino: con lista en el presupuesto → ESA lista en la FILA de `Invoice` (`['card']`, que el
//     comercio no tiene activa: si saliera, solo puede venir del presupuesto); sin lista → las activas
//     para el importe de esa factura (`['bizum', 'transfer']`). Y las puertas de alrededor: repetir sobre
//     un plan agotado → 409 sin segunda factura y SIN número consumido (la siguiente emisión del mismo
//     comercio lleva el número siguiente), con control positivo del tramo que SÍ emite; operario → 403
//     en las rutas de admin; otro comercio → 404.
//     Lo que añade sobre `scrum1805-congelar-desde-presupuesto` (que extrae por AST el objeto que cada
//     ruta pasa a la emisión): aquí corren las PUERTAS PREVIAS de cada manejador y los `select`/`include`
//     reales contra Postgres; su registro dice que eso no lo medía.
// (b) Cancelar un cobro (SCRUM-1532b / 1808): el espejo en Postgres de `scrum1532b-cancelar-cobro`, que
//     usa un prisma falso. Feliz (la fila pasa a `cancelled` y queda UNA fila `cobro_cancelado`), repetido
//     (200 `yaEstaba`, sin reescribir ni duplicar la auditoría), otro comercio → 404 y operario → 403,
//     sin tocar la fila en ninguno de los dos.
//
// Regla 38: SOLO LEE el camino de emisión. No exporta nada ni cambia ninguna firma: monta la app compilada.
// Sin `LIBRO_PG_URL` se SALTA con su motivo; con una URL que no sea loopback + `*_test`, `_banco-libro.mjs`
// LANZA al cargar (fail-closed). Con un gate de staging puesto, también se salta: este fichero emite
// facturas y no va contra staging.
import './_staging-db.mjs'; // SCRUM-60: fuerza staging (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable; asigna DATABASE_URL antes de cualquier dist/
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

const ENABLED = URL_BANCO !== '';

// `node:http` sin agente (SCRUM-1218g / SCRUM-560), como `scrum178-emision-manual`.
const pedir = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  const cuerpo = body === undefined ? undefined : JSON.stringify(body);
  if (cuerpo !== undefined) { cabeceras['content-type'] = 'application/json'; cabeceras['content-length'] = Buffer.byteLength(cuerpo); }
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    const trozos = [];
    r.on('data', (t) => { trozos.push(t); });
    r.on('end', () => {
      const texto = Buffer.concat(trozos).toString('utf8');
      let json = null;
      try { json = JSON.parse(texto); } catch { /* no es JSON */ }
      ok({ status: r.statusCode, cookie: [].concat(r.headers['set-cookie'] || []).join(';'), json, texto });
    });
  });
  req.on('error', mal);
  req.end(cuerpo);
});

let entorno = null;
async function arrancar() {
  if (entorno) return entorno;
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  entorno = { prisma, server, base: `http://127.0.0.1:${server.address().port}` };
  return entorno;
}
after(async () => { if (entorno) await new Promise((r) => entorno.server.close(r)); });

// El comercio: facturación ES encendida POR MERCHANT (como `scrum178` / `scrum814`), con IBAN y Bizum manual
// y sin Connect. Sus activas son Bizum y transferencia; la tarjeta NO (`card` solo puede venir de una lista).
const COMERCIO = {
  country: 'ES', taxId: 'B12345678', llevaLibrosPorSii: false, defaultCurrency: 'EUR',
  iban: 'PT50000201231234567890154', bizumPhone: '+34600111222', connectStatus: 'none', stripeAccountId: null,
  flags: { INVOICING_ES_ENABLED: true, PAYMENTS_CONNECT_ENABLED: false, BIZUM_MANUAL_ENABLED: true, BIZUM_AUTO_ENABLED: false },
};
const CON_LISTA = ['card'];
const ACTIVAS = ['bizum', 'transfer'];
const PLAN = [{ label: 'Anticipo', percentage: 0.5 }, { label: 'Final', percentage: 0.5 }];
const LINEAS = [{ concept: 'Cambio de bajante', qty: 1, price: 100, tax: 0.21 }];

const sello = () => `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
const numeroFinal = (n) => Number(String(n).match(/(\d+)$/)?.[1] ?? NaN);

/** Cookie de sesión del dueño (o de un miembro del equipo) por magic link, como `scrum178` y `tenancy-permisos`. */
async function sesion(e, merchantId, teamMemberId = null) {
  const token = 'qa1871-' + crypto.randomBytes(12).toString('hex');
  await e.prisma.authSession.create({ data: { merchantId, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
  const r = await pedir(`${e.base}/auth/verify?token=${token}`);
  const cookie = r.cookie.split(';').find((c) => c.trim().startsWith('pf_session=')) || '';
  assert.ok(cookie, `no se obtuvo cookie de sesión (verify → ${r.status})`);
  return cookie.trim();
}
const operario = (e, merchantId) => e.prisma.teamMember.create({
  data: { merchantId, name: 'QA Operario 1871', email: `qa-op1871-${sello()}@test.local`, role: 'tecnico', status: 'active' },
});
const post = (e, ruta, cookie, body) => pedir(`${e.base}${ruta}`, { method: 'POST', headers: cookie ? { cookie } : {}, body });
const facturasDe = (e, quoteId) => e.prisma.invoice.findMany({ where: { quoteId }, orderBy: { id: 'asc' } });

function conComercio(nombre, fn) {
  return async () => {
    const e = await arrancar();
    await withMerchant(e.prisma, { name: nombre, email: `qa1871-${sello()}@test.local`, ...COMERCIO }, async (m) => {
      await withMerchant(e.prisma, { name: `${nombre} (otro)`, email: `qa1871-otro-${sello()}@test.local` }, async (otro) => {
        const cliente = await e.prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1871' } });
        await fn({ e, m, cliente, otro });
      });
    });
  };
}

const presupuesto = (e, m, cliente, extra = {}) => e.prisma.quote.create({
  data: { merchantId: m.id, customerId: cliente.id, status: 'accepted', currency: 'EUR', total: '121.00', lines: LINEAS, ...extra },
});

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// (a) C3 · POST /admin/quotes/:id/invoice — un tramo por petición
// ═══════════════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1871 a C3 · /:id/invoice: con lista congela ESA lista en cada tramo; agotado el plan, 409 sin factura ni número', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C3', async ({ e, m, cliente }) => {
  const cookie = await sesion(e, m.id);
  const q = await presupuesto(e, m, cliente, { customBillingPlan: PLAN, payMethods: CON_LISTA });

  const r1 = await post(e, `/admin/quotes/${q.id}/invoice`, cookie);
  assert.equal(r1.status, 201, `el Anticipo debía emitirse: ${r1.status} ${r1.texto.slice(0, 200)}`);
  // Control positivo: el tramo que SÍ cambia. La segunda petición emite el «Final», no repite el «Anticipo».
  const r2 = await post(e, `/admin/quotes/${q.id}/invoice`, cookie);
  assert.equal(r2.status, 201, `el Final debía emitirse: ${r2.status} ${r2.texto.slice(0, 200)}`);
  const emitidas = await facturasDe(e, q.id);
  assert.deepEqual(emitidas.map((f) => f.stageLabel), ['Anticipo', 'Final'], 'un tramo por petición, en orden');
  for (const f of emitidas) assert.deepEqual(f.payMethods, CON_LISTA, `🔴 ${f.stageLabel}: la fila no congela la lista del presupuesto`);

  // Idempotencia: el plan agotado no emite otra, y la serie ni se entera.
  const r3 = await post(e, `/admin/quotes/${q.id}/invoice`, cookie);
  assert.equal(r3.status, 409, `con el plan agotado debía dar 409: ${r3.status} ${r3.texto.slice(0, 200)}`);
  assert.equal((await facturasDe(e, q.id)).length, 2, '🔴 el plan agotado ha emitido otra factura');
  const sinLista = await presupuesto(e, m, cliente, { customBillingPlan: PLAN, payMethods: null });
  const r4 = await post(e, `/admin/quotes/${sinLista.id}/invoice`, cookie);
  assert.equal(r4.status, 201, `la del presupuesto sin lista debía emitirse: ${r4.status}`);
  const [siguiente] = await facturasDe(e, sinLista.id);
  assert.equal(numeroFinal(siguiente.number), numeroFinal(emitidas[1].number) + 1, `🔴 el 409 consumió número: ${emitidas[1].number} → ${siguiente.number}`);
}));

test('SCRUM-1871 a C3 · /:id/invoice: sin lista congela las activas del comercio para ese importe', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C3b', async ({ e, m, cliente }) => {
  const cookie = await sesion(e, m.id);
  const q = await presupuesto(e, m, cliente, { customBillingPlan: PLAN, payMethods: null });
  const r = await post(e, `/admin/quotes/${q.id}/invoice`, cookie);
  assert.equal(r.status, 201, `${r.status} ${r.texto.slice(0, 200)}`);
  const [f] = await facturasDe(e, q.id);
  assert.deepEqual(f.payMethods, ACTIVAS, '🔴 sin lista, la fila no congela las activas');
}));

test('SCRUM-1871 a C3 · /:id/invoice: el operario recibe 403 y otro comercio 404, sin factura', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C3c', async ({ e, m, cliente, otro }) => {
  const q = await presupuesto(e, m, cliente, { customBillingPlan: PLAN, payMethods: CON_LISTA });
  const tec = await operario(e, m.id);
  const rOp = await post(e, `/admin/quotes/${q.id}/invoice`, await sesion(e, m.id, tec.id));
  assert.equal(rOp.status, 403, `el operario no factura: ${rOp.status}`);
  assert.ok(otro, 'suelo: no se pudo crear el otro comercio');
  const rOtro = await post(e, `/admin/quotes/${q.id}/invoice`, await sesion(e, otro.id));
  assert.equal(rOtro.status, 404, `otro comercio no ve el presupuesto: ${rOtro.status}`);
  assert.equal((await facturasDe(e, q.id)).length, 0, '🔴 una petición prohibida ha emitido');
  // Control positivo: el dueño, con el mismo presupuesto, SÍ emite.
  const rOk = await post(e, `/admin/quotes/${q.id}/invoice`, await sesion(e, m.id));
  assert.equal(rOk.status, 201, `el dueño sí factura: ${rOk.status}`);
}));

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// (a) C4 · POST /admin/quotes/:id/invoice-manual — un documento por presupuesto
// ═══════════════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1871 a C4 · /:id/invoice-manual: con lista congela ESA lista; repetir da 409 sin factura ni número', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C4', async ({ e, m, cliente }) => {
  const cookie = await sesion(e, m.id);
  const q = await presupuesto(e, m, cliente, { paymentTerms: 'MANUAL', payMethods: CON_LISTA });
  const r1 = await post(e, `/admin/quotes/${q.id}/invoice-manual`, cookie);
  assert.equal(r1.status, 201, `${r1.status} ${r1.texto.slice(0, 200)}`);
  const r2 = await post(e, `/admin/quotes/${q.id}/invoice-manual`, cookie);
  assert.equal(r2.status, 409, `la segunda debía dar 409: ${r2.status} ${r2.texto.slice(0, 200)}`);
  const emitidas = await facturasDe(e, q.id);
  assert.equal(emitidas.length, 1, '🔴 la emisión manual repetida ha emitido otra');
  assert.deepEqual(emitidas[0].payMethods, CON_LISTA, '🔴 la fila no congela la lista del presupuesto');
  // Control positivo del que SÍ emite, y prueba de que el 409 no consumió número.
  const sinLista = await presupuesto(e, m, cliente, { paymentTerms: 'MANUAL', payMethods: null });
  const r3 = await post(e, `/admin/quotes/${sinLista.id}/invoice-manual`, cookie);
  assert.equal(r3.status, 201, `${r3.status}`);
  const [siguiente] = await facturasDe(e, sinLista.id);
  assert.deepEqual(siguiente.payMethods, ACTIVAS, '🔴 sin lista, la fila no congela las activas');
  assert.equal(numeroFinal(siguiente.number), numeroFinal(emitidas[0].number) + 1, `🔴 el 409 consumió número: ${emitidas[0].number} → ${siguiente.number}`);
}));

test('SCRUM-1871 a C4 · /:id/invoice-manual: el operario recibe 403 y otro comercio 404, sin factura', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C4c', async ({ e, m, cliente, otro }) => {
  const q = await presupuesto(e, m, cliente, { paymentTerms: 'MANUAL', payMethods: CON_LISTA });
  const tec = await operario(e, m.id);
  const rOp = await post(e, `/admin/quotes/${q.id}/invoice-manual`, await sesion(e, m.id, tec.id));
  assert.equal(rOp.status, 403, `el operario no factura: ${rOp.status}`);
  assert.ok(otro, 'suelo: no se pudo crear el otro comercio');
  const rOtro = await post(e, `/admin/quotes/${q.id}/invoice-manual`, await sesion(e, otro.id));
  assert.equal(rOtro.status, 404, `otro comercio no ve el presupuesto: ${rOtro.status}`);
  assert.equal((await facturasDe(e, q.id)).length, 0, '🔴 una petición prohibida ha emitido');
  const rOk = await post(e, `/admin/quotes/${q.id}/invoice-manual`, await sesion(e, m.id));
  assert.equal(rOk.status, 201, `el dueño sí factura: ${rOk.status}`);
}));

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// (a) C1 · POST /quote/:token/decision — el cliente final acepta y se emite el primer tramo
// ═══════════════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1871 a C1 · /quote/:token/decision: aceptar congela la lista; aceptar otra vez no emite otra', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C1', async ({ e, m, cliente }) => {
  // Token HEX de 32 como el real: `parseToken` se queda solo con hex (lección de `scrum814-carrera-de-tramos-postgres`).
  const q = await presupuesto(e, m, cliente, { status: 'sent', decisionToken: crypto.randomBytes(16).toString('hex'), customBillingPlan: PLAN, payMethods: CON_LISTA });
  const r1 = await post(e, `/quote/${q.decisionToken}/decision`, null, { decision: 'accept' });
  assert.ok(r1.status < 300, `la aceptación debía salir bien: ${r1.status} ${r1.texto.slice(0, 200)}`);
  const r2 = await post(e, `/quote/${q.decisionToken}/decision`, null, { decision: 'accept' });
  assert.ok(r2.status < 300, `la segunda aceptación es idempotente: ${r2.status}`);
  assert.equal(r2.json?.status, 'already_accepted', `la segunda dice que ya estaba: ${r2.texto.slice(0, 200)}`);
  const emitidas = await facturasDe(e, q.id);
  assert.deepEqual(emitidas.map((f) => f.stageLabel), ['Anticipo'], '🔴 aceptar dos veces no puede emitir dos');
  assert.deepEqual(emitidas[0].payMethods, CON_LISTA, '🔴 la fila no congela la lista del presupuesto');
  // Control negativo de la puerta: un token que no existe no acepta ni emite nada.
  const r404 = await post(e, `/quote/${crypto.randomBytes(16).toString('hex')}/decision`, null, { decision: 'accept' });
  assert.equal(r404.status, 404, `token inexistente: ${r404.status}`);
}));

test('SCRUM-1871 a C1 · /quote/:token/decision: sin lista congela las activas para el importe del tramo', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C1b', async ({ e, m, cliente }) => {
  const q = await presupuesto(e, m, cliente, { status: 'sent', decisionToken: crypto.randomBytes(16).toString('hex'), customBillingPlan: PLAN, payMethods: null });
  const r = await post(e, `/quote/${q.decisionToken}/decision`, null, { decision: 'accept' });
  assert.ok(r.status < 300, `${r.status} ${r.texto.slice(0, 200)}`);
  const [f] = await facturasDe(e, q.id);
  assert.ok(f, '🔴 aceptar no emitió el primer tramo');
  assert.deepEqual(f.payMethods, ACTIVAS, '🔴 sin lista, la fila no congela las activas');
}));

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// (a) C2 · POST /admin/jobs/:id/collect-rest — cobrar el resto de un Trabajo terminado
// ═══════════════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1871 a C2 · /admin/jobs/:id/collect-rest: con lista congela ESA lista; agotado el plan, 409 sin factura ni número', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C2', async ({ e, m, cliente }) => {
  const cookie = await sesion(e, m.id);
  const q = await presupuesto(e, m, cliente, { customBillingPlan: PLAN, payMethods: CON_LISTA });
  const job = await e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, status: 'terminado' } });
  const r1 = await post(e, `/admin/jobs/${job.id}/collect-rest`, cookie);
  assert.ok(r1.status < 300, `el primer tramo debía emitirse: ${r1.status} ${r1.texto.slice(0, 200)}`);
  const r2 = await post(e, `/admin/jobs/${job.id}/collect-rest`, cookie);
  assert.ok(r2.status < 300, `control positivo: el tramo siguiente SÍ se emite: ${r2.status} ${r2.texto.slice(0, 200)}`);
  const emitidas = await facturasDe(e, q.id);
  assert.deepEqual(emitidas.map((f) => f.stageLabel), ['Anticipo', 'Final'], 'un tramo por petición, en orden');
  for (const f of emitidas) assert.deepEqual(f.payMethods, CON_LISTA, `🔴 ${f.stageLabel}: la fila no congela la lista del presupuesto`);
  const r3 = await post(e, `/admin/jobs/${job.id}/collect-rest`, cookie);
  assert.equal(r3.status, 409, `con todo cobrado debía dar 409: ${r3.status} ${r3.texto.slice(0, 200)}`);
  assert.equal((await facturasDe(e, q.id)).length, 2, '🔴 el plan agotado ha emitido otra factura');
  const sinLista = await presupuesto(e, m, cliente, { customBillingPlan: PLAN, payMethods: null });
  const job2 = await e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, quoteId: sinLista.id, status: 'terminado' } });
  const r4 = await post(e, `/admin/jobs/${job2.id}/collect-rest`, cookie);
  assert.ok(r4.status < 300, `${r4.status}`);
  const [siguiente] = await facturasDe(e, sinLista.id);
  assert.deepEqual(siguiente.payMethods, ACTIVAS, '🔴 sin lista, la fila no congela las activas');
  assert.equal(numeroFinal(siguiente.number), numeroFinal(emitidas[1].number) + 1, `🔴 el 409 consumió número: ${emitidas[1].number} → ${siguiente.number}`);
}));

test('SCRUM-1871 a C2 · /admin/jobs/:id/collect-rest: el operario recibe 403 y otro comercio 404, sin factura', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C2c', async ({ e, m, cliente, otro }) => {
  const q = await presupuesto(e, m, cliente, { customBillingPlan: PLAN, payMethods: CON_LISTA });
  const job = await e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, status: 'terminado' } });
  const tec = await operario(e, m.id);
  const rOp = await post(e, `/admin/jobs/${job.id}/collect-rest`, await sesion(e, m.id, tec.id));
  assert.equal(rOp.status, 403, `el operario no cobra el resto: ${rOp.status}`);
  assert.ok(otro, 'suelo: no se pudo crear el otro comercio');
  const rOtro = await post(e, `/admin/jobs/${job.id}/collect-rest`, await sesion(e, otro.id));
  assert.equal(rOtro.status, 404, `otro comercio no ve el Trabajo: ${rOtro.status}`);
  assert.equal((await facturasDe(e, q.id)).length, 0, '🔴 una petición prohibida ha emitido');
  const rOk = await post(e, `/admin/jobs/${job.id}/collect-rest`, await sesion(e, m.id));
  assert.ok(rOk.status < 300, `el dueño sí cobra: ${rOk.status}`);
}));

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// (a) C7 · POST /admin/albaranes/:id/convertir-en-factura — el parte firmado, a los precios del presupuesto
// ═══════════════════════════════════════════════════════════════════════════════════════════════
const LINEAS_C7 = [{ concept: 'Tubo multicapa 16mm', qty: 3, price: 12.5, tax: 0.21 }];
async function trabajoConParte(e, m, cliente, payMethods) {
  const q = await e.prisma.quote.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'accepted', currency: 'EUR', total: '45.38', lines: LINEAS_C7, payMethods } });
  const job = await e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, status: 'terminado' } });
  const albaran = await e.prisma.albaran.create({
    data: {
      merchantId: m.id, jobId: job.id, numero: `ALB-1871-${crypto.randomBytes(3).toString('hex')}`, estado: 'firmado', firmadoAt: new Date(),
      lineas: [{ concepto: 'Tubo multicapa 16mm', cantidad: 3, unidad: 'm', quoteLineIndex: 0 }],
    },
  });
  return { q, job, albaran };
}

test('SCRUM-1871 a C7 · convertir-en-factura: con lista congela ESA lista y el libro apunta lo facturado; sin lista, las activas', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C7', async ({ e, m, cliente }) => {
  const cookie = await sesion(e, m.id);
  const { q, albaran } = await trabajoConParte(e, m, cliente, CON_LISTA);
  const r1 = await post(e, `/admin/albaranes/${albaran.id}/convertir-en-factura`, cookie);
  assert.ok(r1.status < 300, `el parte firmado debía convertirse: ${r1.status} ${r1.texto.slice(0, 300)}`);
  const emitidas = await facturasDe(e, q.id);
  assert.equal(emitidas.length, 1, 'una conversión, una factura');
  assert.deepEqual(emitidas[0].payMethods, CON_LISTA, '🔴 la fila no congela la lista del presupuesto');
  // Lo que sostiene la idempotencia de este camino es el LIBRO (`albaranLineaFacturada`), no `albaran.invoiceId`.
  const libro = await e.prisma.albaranLineaFacturada.findMany({ where: { albaranId: albaran.id } });
  assert.deepEqual(libro.map((l) => [l.lineaIndex, Number(l.cantidad)]), [[0, 3]], `el libro apunta lo facturado: ${JSON.stringify(libro)}`);
  const otroParte = await trabajoConParte(e, m, cliente, null);
  const r2 = await post(e, `/admin/albaranes/${otroParte.albaran.id}/convertir-en-factura`, cookie);
  assert.ok(r2.status < 300, `el parte del presupuesto sin lista se convierte: ${r2.status}`);
  const [sinLista] = await facturasDe(e, otroParte.q.id);
  assert.deepEqual(sinLista.payMethods, ACTIVAS, '🔴 sin lista, la fila no congela las activas');
}));

// 🔴 CAÍA, Y ERA UN DEFECTO DEL CAMINO, NO DEL TEST (medido el 28-nov-2026): el libro guarda `cantidad`
// como Decimal, `num()` de `albaranAFactura.ts` solo convertía strings, el apunte se descartaba y el mismo
// parte se facturaba otra vez (201 y una segunda factura). Curado en SCRUM-1883 (carril S1, «GO 1883» del
// fundador, c.23047): se le quitó el `todo` y este caso es su rojo-primero.
test('SCRUM-1871 a C7 · convertir-en-factura: convertir OTRA VEZ el mismo parte da 409, sin segunda factura ni número', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C7i', async ({ e, m, cliente }) => {
  const cookie = await sesion(e, m.id);
  const { q, albaran } = await trabajoConParte(e, m, cliente, CON_LISTA);
  const r1 = await post(e, `/admin/albaranes/${albaran.id}/convertir-en-factura`, cookie);
  assert.ok(r1.status < 300, `el parte firmado debía convertirse: ${r1.status} ${r1.texto.slice(0, 300)}`);
  const r2 = await post(e, `/admin/albaranes/${albaran.id}/convertir-en-factura`, cookie);
  assert.equal(r2.status, 409, `🔴 la segunda conversión del MISMO parte debía dar 409: ${r2.status} ${r2.texto.slice(0, 200)}`);
  const emitidas = await facturasDe(e, q.id);
  assert.equal(emitidas.length, 1, '🔴 convertir dos veces ha emitido dos facturas (regla 29: no se borran)');
  const otroParte = await trabajoConParte(e, m, cliente, null);
  const r3 = await post(e, `/admin/albaranes/${otroParte.albaran.id}/convertir-en-factura`, cookie);
  assert.ok(r3.status < 300, `control positivo: otro parte SÍ se convierte: ${r3.status}`);
  const [siguiente] = await facturasDe(e, otroParte.q.id);
  assert.equal(numeroFinal(siguiente.number), numeroFinal(emitidas[0].number) + 1, `🔴 el 409 consumió número: ${emitidas[0].number} → ${siguiente.number}`);
}));

test('SCRUM-1871 a C7 · convertir-en-factura: el operario recibe 403 y otro comercio 404, sin factura', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C7c', async ({ e, m, cliente, otro }) => {
  const { q, albaran } = await trabajoConParte(e, m, cliente, CON_LISTA);
  const tec = await operario(e, m.id);
  const rOp = await post(e, `/admin/albaranes/${albaran.id}/convertir-en-factura`, await sesion(e, m.id, tec.id));
  assert.equal(rOp.status, 403, `el operario no factura: ${rOp.status}`);
  assert.ok(otro, 'suelo: no se pudo crear el otro comercio');
  const rOtro = await post(e, `/admin/albaranes/${albaran.id}/convertir-en-factura`, await sesion(e, otro.id));
  assert.equal(rOtro.status, 404, `otro comercio no ve el parte: ${rOtro.status}`);
  assert.equal((await facturasDe(e, q.id)).length, 0, '🔴 una petición prohibida ha emitido');
  const rOk = await post(e, `/admin/albaranes/${albaran.id}/convertir-en-factura`, await sesion(e, m.id));
  assert.ok(rOk.status < 300, `el dueño sí convierte: ${rOk.status}`);
}));

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// (b) POST /admin/charges/:id/cancel — cancelar un cobro (1532b; auditoría `cobro_cancelado`, 1808)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
const cobro = (e, m, cliente) => e.prisma.charge.create({
  data: { merchantId: m.id, customerId: cliente.id, concept: 'Cobro QA 1871', amount: '60.50', currency: 'EUR', method: 'bizum', status: 'pending' },
});
const auditoriasDe = (e, m, id) => e.prisma.auditLog.findMany({ where: { merchantId: m.id, action: 'cobro_cancelado', entityId: id } });
/** `recordAudit` es fire-safe y no se espera: se le da un margen corto, y se mide al final del margen. */
async function auditoriasTrasMargen(e, m, id) {
  for (let i = 0; i < 20; i += 1) {
    if ((await auditoriasDe(e, m, id)).length > 0) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  await new Promise((r) => setTimeout(r, 150));
  return auditoriasDe(e, m, id);
}

test('SCRUM-1871 b · cancelar cobro: la fila pasa a cancelled con UNA auditoría; repetir da 200 yaEstaba sin duplicarla', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 B', async ({ e, m, cliente }) => {
  const cookie = await sesion(e, m.id);
  const c = await cobro(e, m, cliente);
  const r1 = await post(e, `/admin/charges/${c.id}/cancel`, cookie);
  assert.equal(r1.status, 200, `${r1.status} ${r1.texto.slice(0, 200)}`);
  assert.equal(r1.json?.status, 'cancelled');
  assert.equal(r1.json?.yaEstaba, undefined, 'la primera cancela de verdad');
  const tras1 = await e.prisma.charge.findUnique({ where: { id: c.id } });
  assert.equal(tras1.status, 'cancelled', '🔴 la fila no ha cambiado');
  assert.equal((await auditoriasTrasMargen(e, m, c.id)).length, 1, '🔴 cancelar no deja su fila cobro_cancelado');

  const r2 = await post(e, `/admin/charges/${c.id}/cancel`, cookie);
  assert.equal(r2.status, 200, `repetir es idempotente: ${r2.status} ${r2.texto.slice(0, 200)}`);
  assert.equal(r2.json?.yaEstaba, true, 'la segunda dice que ya estaba');
  const tras2 = await e.prisma.charge.findUnique({ where: { id: c.id } });
  assert.equal(tras2.updatedAt.getTime(), tras1.updatedAt.getTime(), '🔴 repetir ha vuelto a escribir la fila');
  assert.equal((await auditoriasTrasMargen(e, m, c.id)).length, 1, '🔴 repetir ha duplicado la auditoría');
}));

test('SCRUM-1871 b · cancelar cobro: otro comercio recibe 404 y el operario 403, y el cobro sigue pendiente', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 Bc', async ({ e, m, cliente, otro }) => {
  const c = await cobro(e, m, cliente);
  assert.ok(otro, 'suelo: no se pudo crear el otro comercio');
  const rOtro = await post(e, `/admin/charges/${c.id}/cancel`, await sesion(e, otro.id));
  assert.equal(rOtro.status, 404, `otro comercio no ve el cobro: ${rOtro.status}`);
  const tec = await operario(e, m.id);
  const rOp = await post(e, `/admin/charges/${c.id}/cancel`, await sesion(e, m.id, tec.id));
  assert.equal(rOp.status, 403, `el operario no cancela: ${rOp.status}`);
  assert.equal((await e.prisma.charge.findUnique({ where: { id: c.id } })).status, 'pending', '🔴 una petición prohibida ha cancelado el cobro');
  assert.equal((await auditoriasTrasMargen(e, m, c.id)).length, 0, '🔴 una petición prohibida ha dejado auditoría');
  // Control positivo: el dueño SÍ cancela ese mismo cobro.
  const rOk = await post(e, `/admin/charges/${c.id}/cancel`, await sesion(e, m.id));
  assert.equal(rOk.status, 200, `el dueño sí cancela: ${rOk.status}`);
}));

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// (c) La costura servidor → vista del candado del parte (SCRUM-1822). `scrum1822-candado-explicado` ya pinta,
// byte a byte, el motivo del DOMINIO (`puedeEditarContenido('firmado').motivo`) inyectado con la forma
// `{ ok, motivo }`. Lo que faltaba es la otra mitad: que `GET /admin/partes/:id` sirva ESA forma y ESE motivo.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
const parte = (e, m, estado) => e.prisma.parteTrabajo.create({
  data: { merchantId: m.id, numero: `PT-1871-${crypto.randomBytes(3).toString('hex')}`, fecha: new Date(), lineas: [], estado },
});

test('SCRUM-1871 c · GET /admin/partes/:id sirve el candado del firmado con el motivo del dominio, letra a letra, y el borrador sin candado', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1871 C', async ({ e, m }) => {
  const { puedeEditarContenido } = await import('../dist/modules/jobs/domain/parteTrabajo.js');
  const motivo = puedeEditarContenido('firmado').motivo;
  assert.ok(typeof motivo === 'string' && motivo.length > 0, 'suelo: el dominio da un motivo para el firmado');
  const cookie = await sesion(e, m.id);
  const firmado = await parte(e, m, 'firmado');
  const borrador = await parte(e, m, 'borrador');
  const rF = await pedir(`${e.base}/admin/partes/${firmado.id}`, { headers: { cookie } });
  assert.equal(rF.status, 200, `${rF.status} ${rF.texto.slice(0, 200)}`);
  const cuerpoF = rF.json?.parte ?? rF.json;
  assert.deepEqual(cuerpoF?.puedeEditarContenido, { ok: false, motivo }, '🔴 el servidor no sirve el candado del firmado con la forma y el motivo que la vista pinta');
  const rB = await pedir(`${e.base}/admin/partes/${borrador.id}`, { headers: { cookie } });
  assert.equal(rB.status, 200, `${rB.status}`);
  const cuerpoB = rB.json?.parte ?? rB.json;
  assert.deepEqual(cuerpoB?.puedeEditarContenido, { ok: true, motivo: null }, '🔴 el borrador llega con candado');
}));

// Las mutaciones de este fichero, CON BASE: van aparte de `MUTACIONES_QUE_ME_TUMBAN` a propósito, como en
// `scrum178-emision-manual` — el job del meta-guard corre SIN banco, estos casos salen SALTADOS en su pasada
// limpia y eso es CIEGO (PUERTA 1a), no un veredicto. Las ejecuta, con el banco y con base limpia por grupo,
// `docs/master/evidencias/SCRUM-1871/mutar.mjs`. Cada campo, LITERAL.
export const MUTACIONES_CON_BASE = [
  // Grupo F · las formas congeladas, una por camino: el presupuesto deja de llegar al ayudante.
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: 'presupuesto: quote, merchant: quote.merchant, importe: Number(tramo.invoiceAmount)', a: 'presupuesto: null, merchant: quote.merchant, importe: Number(tramo.invoiceAmount)', cae: 'SCRUM-1871 a C3 · /:id/invoice: con lista congela ESA lista' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: 'presupuesto: quote, merchant: quote.merchant, importe: Number(invoiceAmount)', a: 'presupuesto: null, merchant: quote.merchant, importe: Number(invoiceAmount)', cae: 'SCRUM-1871 a C4 · /:id/invoice-manual: con lista congela ESA lista' },
  { fichero: 'src/modules/quotes/app/routes/quotes.routes.ts', de: 'presupuesto: quote, merchant: quote.merchant, importe: Number(invoiceAmount)', a: 'presupuesto: null, merchant: quote.merchant, importe: Number(invoiceAmount)', cae: 'SCRUM-1871 a C1 · /quote/:token/decision: aceptar congela la lista' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'presupuesto: quote, merchant: quote.merchant, importe: Number(tramo.amount)', a: 'presupuesto: null, merchant: quote.merchant, importe: Number(tramo.amount)', cae: 'SCRUM-1871 a C2 · /admin/jobs/:id/collect-rest: con lista congela ESA lista' },
  { fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts', de: 'presupuesto: quote, merchant, importe: Number(total)', a: 'presupuesto: null, merchant, importe: Number(total)', cae: 'SCRUM-1871 a C7 · convertir-en-factura: con lista congela ESA lista' },
  // … y el comercio deja de llegar: sin lista, las activas ya no salen (los casos «sin lista»).
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: 'presupuesto: quote, merchant: quote.merchant, importe: Number(tramo.invoiceAmount)', a: 'presupuesto: quote, merchant: {}, importe: Number(tramo.invoiceAmount)', cae: 'SCRUM-1871 a C3 · /:id/invoice: sin lista congela las activas' },
  { fichero: 'src/modules/quotes/app/routes/quotes.routes.ts', de: 'presupuesto: quote, merchant: quote.merchant, importe: Number(invoiceAmount)', a: 'presupuesto: quote, merchant: {}, importe: Number(invoiceAmount)', cae: 'SCRUM-1871 a C1 · /quote/:token/decision: sin lista congela las activas' },
  // Grupo S · el `select` real de C7: sin `payMethods`, la lista del presupuesto no llega aunque se pase.
  { fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts', de: 'discountGlobalAmount: true, payMethods: true }', a: 'discountGlobalAmount: true }', cae: 'SCRUM-1871 a C7 · convertir-en-factura: con lista congela ESA lista' },
  // Grupo P · las puertas: idempotencia de C4, rol de C3, y las tres de cancelar.
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: "if (existingInvoices.length > 0) {\n      return res.status(409).json({\n        error: 'already_invoiced',", a: "if (false) {\n      return res.status(409).json({\n        error: 'already_invoiced',", cae: 'SCRUM-1871 a C4 · /:id/invoice-manual: con lista congela ESA lista' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: "router.post('/:id/invoice', requireRole('admin'), async", a: "router.post('/:id/invoice', async", cae: 'SCRUM-1871 a C3 · /:id/invoice: el operario recibe 403' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: "router.post('/:id/invoice-manual', requireRole('admin'), async", a: "router.post('/:id/invoice-manual', async", cae: 'SCRUM-1871 a C4 · /:id/invoice-manual: el operario recibe 403' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: "router.post('/:id/collect-rest', requireRole('admin'), async", a: "router.post('/:id/collect-rest', async", cae: 'SCRUM-1871 a C2 · /admin/jobs/:id/collect-rest: el operario recibe 403' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: "const job = await prisma.job.findFirst({ where: { id, merchantId: req.merchantId } });\n    if (!job) return res.status(404).json({ error: 'not_found' });\n    if (job.status !== 'terminado') {\n      return res.status(409).json({ error: 'job_not_finished', message: 'Marca el trabajo como terminado para cobrar el resto.' });", a: "const job = await prisma.job.findFirst({ where: { id } });\n    if (!job) return res.status(404).json({ error: 'not_found' });\n    if (job.status !== 'terminado') {\n      return res.status(409).json({ error: 'job_not_finished', message: 'Marca el trabajo como terminado para cobrar el resto.' });", cae: 'SCRUM-1871 a C2 · /admin/jobs/:id/collect-rest: el operario recibe 403 y otro comercio 404' },
  { fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts', de: "router.post('/:id/convertir-en-factura', requireRole('admin'), async", a: "router.post('/:id/convertir-en-factura', async", cae: 'SCRUM-1871 a C7 · convertir-en-factura: el operario recibe 403' },
  // SCRUM-1883 · `num()` vuelve a no leer el Decimal del libro: el mismo parte se factura dos veces.
  { fichero: 'src/modules/jobs/domain/albaranAFactura.ts', de: "typeof v === 'object' && v != null ? Number(v) : (v as number);", a: '(v as number);', cae: 'SCRUM-1871 a C7 · convertir-en-factura: convertir OTRA VEZ el mismo parte da 409' },
  // Grupo del parte (c) · el servidor deja de resolver el candado por el estado del parte.
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'el que se equivoca es el de la pantalla.\n    puedeEditarContenido: puedeEditarContenido(parte.estado as EstadoParte),', a: "el que se equivoca es el de la pantalla.\n    puedeEditarContenido: puedeEditarContenido('borrador' as EstadoParte),", cae: 'SCRUM-1871 c · GET /admin/partes/:id sirve el candado' },
  { fichero: 'src/modules/billing/app/routes/chargesAdmin.routes.ts', de: "if (charge.status === 'cancelled') return res.json({ ok: true, status: 'cancelled', yaEstaba: true });", a: '', cae: 'SCRUM-1871 b · cancelar cobro: la fila pasa a cancelled' },
  { fichero: 'src/modules/billing/app/routes/chargesAdmin.routes.ts', de: "action: 'cobro_cancelado',", a: "action: 'cobro_cancelado_no',", cae: 'SCRUM-1871 b · cancelar cobro: la fila pasa a cancelled' },
  { fichero: 'src/modules/billing/app/routes/chargesAdmin.routes.ts', de: 'En la misma lectura del cobro.\n    const charge = await prisma.charge.findFirst({\n      where: { id, merchantId: req.merchantId },', a: 'En la misma lectura del cobro.\n    const charge = await prisma.charge.findFirst({\n      where: { id },', cae: 'SCRUM-1871 b · cancelar cobro: otro comercio recibe 404' },
];
