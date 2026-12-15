// tests/scrum2010-volver-a-en-curso-b2.test.mjs — SCRUM-2010 B2 (S1, servidor): «Volver a en curso»
//
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// `terminado → en_curso` (reabrir), MIENTRAS NO ESTÉ CERRADO. GO del fundador, con su localizador:
// `panel-yaqu/eventos.log`, tarjeta `go-2010-reabrir`, «go», 2026-12-11T07:16:35.528Z. La tarjeta dice
// lo que pasa con el cobro y el fundador lo aceptó así: «mientras el trabajo vuelve a estar en curso,
// desaparece "Cobrar el resto", y vuelve cuando lo marcas otra vez terminado».
//
// Lo que este test fija:
//   ① LA FSM (sin base): `terminado → en_curso` existe; `cerrado` sigue sin salida; y NINGUNA otra
//     transición cambia (la tabla entera, par a par, contra la de antes de B2 + la nueva).
//   ② LA RUTA (base DESECHABLE, `LIBRO_PG_URL`): `PATCH /admin/jobs/:id {status:'en_curso'}` sobre un
//     terminado → 200 y en curso, con su fecha intacta; sobre un cerrado → 409 `invalid_transition`;
//     otro comercio → 404, sin tocarlo.
//   ③ EL DINERO (base DESECHABLE): con un tramo ya pedido (y luego pagado), reabrir NO mueve nada.
//     «Cobrar el resto» (`collect-rest`) se niega en curso (409 `job_not_finished`, sin factura) y
//     vuelve al marcarlo terminado: emite el tramo que QUEDA, nunca otra vez el ya emitido; con el
//     plan agotado, reabrir y volver a terminar da 409 sin segunda factura.
//
// Regla 38: ③ SOLO LEE el camino de emisión: monta la app compilada y llama a la ruta de siempre.
// Sin `LIBRO_PG_URL`, ② y ③ se SALTAN con su motivo; con una URL que no sea loopback + `*_test`,
// `_banco-libro.mjs` LANZA al cargar (fail-closed).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
import './_staging-db.mjs'; // SCRUM-60: fuerza staging (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable; asigna DATABASE_URL antes de cualquier dist/
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

/** Lo que el meta-guard muta (scripts/meta-guard-mutaciones.mjs). `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/jobs/domain/job.service.ts',
    de: "terminado: ['cerrado', 'en_curso'],",
    a: "terminado: ['cerrado'],",
    cae: 'SCRUM-2010 B2 · ① la FSM: terminado → en_curso existe, cerrado sigue sin salida, y nada más cambia',
  },
  {
    fichero: 'src/modules/jobs/domain/job.service.ts',
    de: 'cerrado: [],',
    a: "cerrado: ['en_curso'],",
    cae: 'SCRUM-2010 B2 · ① la FSM: terminado → en_curso existe, cerrado sigue sin salida, y nada más cambia',
  },
];

const ESTADOS = ['pendiente_agendar', 'agendado', 'en_curso', 'terminado', 'cerrado'];
/** La FSM de ANTES de B2 (main 5b11edba9), más la ÚNICA arista nueva. Lo demás, idéntico. */
const ESPERADA = {
  pendiente_agendar: ['agendado', 'en_curso'],
  agendado: ['agendado', 'pendiente_agendar', 'en_curso'],
  en_curso: ['terminado'],
  terminado: ['cerrado', 'en_curso'], // ← SCRUM-2010 B2
  cerrado: [],
};

// ── ① LA FSM ────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2010 B2 · ① la FSM: terminado → en_curso existe, cerrado sigue sin salida, y nada más cambia', async () => {
  const { canTransition, JOB_STATES } = await import('../dist/modules/jobs/domain/job.service.js');
  assert.deepEqual([...JOB_STATES], ESTADOS, 'los estados no cambian (Parte L, cerrados)');
  assert.equal(canTransition('terminado', 'en_curso'), true, '🔴 «Volver a en curso» desde terminado');
  for (const a of ESTADOS) assert.equal(canTransition('cerrado', a), false, `🔴 cerrado no sale a ${a}: nunca desde cerrado`);
  // La tabla entera, par a par: la única arista nueva es la de B2.
  for (const de of ESTADOS) {
    for (const a of ESTADOS) {
      assert.equal(canTransition(de, a), ESPERADA[de].includes(a), `${de} → ${a}`);
    }
  }
});

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// ② y ③ · con la app montada y el banco desechable (los mismos ayudantes que `scrum1871`)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
const ENABLED = URL_BANCO !== '';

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

const COMERCIO = {
  country: 'ES', taxId: 'B12345678', llevaLibrosPorSii: false, defaultCurrency: 'EUR',
  iban: 'PT50000201231234567890154', bizumPhone: '+34600111222', connectStatus: 'none', stripeAccountId: null,
  flags: { INVOICING_ES_ENABLED: true, PAYMENTS_CONNECT_ENABLED: false, BIZUM_MANUAL_ENABLED: true, BIZUM_AUTO_ENABLED: false },
};
const PLAN = [{ label: 'Anticipo', percentage: 0.5 }, { label: 'Final', percentage: 0.5 }];
const LINEAS = [{ concept: 'Cambio de bajante', qty: 1, price: 100, tax: 0.21 }];
const sello = () => `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

async function sesion(e, merchantId, teamMemberId = null) {
  const token = 'qa2010-' + crypto.randomBytes(12).toString('hex');
  await e.prisma.authSession.create({ data: { merchantId, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
  const r = await pedir(`${e.base}/auth/verify?token=${token}`);
  const cookie = r.cookie.split(';').find((c) => c.trim().startsWith('pf_session=')) || '';
  assert.ok(cookie, `no se obtuvo cookie de sesión (verify → ${r.status})`);
  return cookie.trim();
}
const post = (e, ruta, cookie, body) => pedir(`${e.base}${ruta}`, { method: 'POST', headers: cookie ? { cookie } : {}, body });
const patch = (e, ruta, cookie, body) => pedir(`${e.base}${ruta}`, { method: 'PATCH', headers: cookie ? { cookie } : {}, body });
const facturasDe = (e, quoteId) => e.prisma.invoice.findMany({ where: { quoteId }, orderBy: { id: 'asc' } });

function conComercio(nombre, fn) {
  return async () => {
    const e = await arrancar();
    await withMerchant(e.prisma, { name: nombre, email: `qa2010-${sello()}@test.local`, ...COMERCIO }, async (m) => {
      await withMerchant(e.prisma, { name: `${nombre} (otro)`, email: `qa2010-otro-${sello()}@test.local` }, async (otro) => {
        const cliente = await e.prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 2010' } });
        await fn({ e, m, cliente, otro });
      });
    });
  };
}

// ── ② LA RUTA ───────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2010 B2 · ② PATCH: terminado → en_curso 200 con su fecha; cerrado → 409; otro comercio 404', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 2010 B2 ruta', async ({ e, m, cliente, otro }) => {
  const cookie = await sesion(e, m.id);
  const cita = new Date('2026-12-09T08:00:00.000Z');
  const terminado = await e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'terminado', scheduledAt: cita } });
  const r = await patch(e, `/admin/jobs/${terminado.id}`, cookie, { status: 'en_curso' });
  assert.equal(r.status, 200, `reabrir: ${r.status} ${r.texto.slice(0, 200)}`);
  const fila = await e.prisma.job.findUnique({ where: { id: terminado.id } });
  assert.equal(fila.status, 'en_curso');
  assert.equal(fila.scheduledAt.toISOString(), cita.toISOString(), 'la cita no se pisa al reabrir');
  // Y se puede volver a terminar: el ida y vuelta cierra.
  const r2 = await patch(e, `/admin/jobs/${terminado.id}`, cookie, { status: 'terminado' });
  assert.equal(r2.status, 200, `volver a terminar: ${r2.status}`);

  const cerrado = await e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'cerrado', scheduledAt: cita } });
  const rc = await patch(e, `/admin/jobs/${cerrado.id}`, cookie, { status: 'en_curso' });
  assert.equal(rc.status, 409, `desde cerrado, nunca: ${rc.status}`);
  assert.deepEqual(rc.json, { error: 'invalid_transition', from: 'cerrado', to: 'en_curso' });
  assert.equal((await e.prisma.job.findUnique({ where: { id: cerrado.id } })).status, 'cerrado');

  const ro = await patch(e, `/admin/jobs/${terminado.id}`, await sesion(e, otro.id), { status: 'en_curso' });
  assert.equal(ro.status, 404, `otro comercio: ${ro.status}`);
  assert.equal((await e.prisma.job.findUnique({ where: { id: terminado.id } })).status, 'terminado', 'regla 2: el ajeno no lo toca');
}));

// ── ③ EL DINERO ─────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2010 B2 · ③ con un tramo ya pedido y pagado, reabrir no mueve dinero: «Cobrar el resto» se va y vuelve sin repetir tramo', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 2010 B2 dinero', async ({ e, m, cliente }) => {
  const cookie = await sesion(e, m.id);
  const q = await e.prisma.quote.create({
    data: { merchantId: m.id, customerId: cliente.id, status: 'accepted', currency: 'EUR', total: '121.00', lines: LINEAS, customBillingPlan: PLAN },
  });
  const job = await e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, status: 'terminado', scheduledAt: new Date() } });

  // Se pide el primer tramo, y el cliente lo paga.
  const r1 = await post(e, `/admin/jobs/${job.id}/collect-rest`, cookie);
  assert.ok(r1.status < 300, `el primer tramo: ${r1.status} ${r1.texto.slice(0, 200)}`);
  const [anticipo] = await facturasDe(e, q.id);
  await e.prisma.invoice.update({ where: { id: anticipo.id }, data: { status: 'paid', paidAt: new Date() } });

  // Reabrir: «Cobrar el resto» se niega, y no se emite nada.
  assert.equal((await patch(e, `/admin/jobs/${job.id}`, cookie, { status: 'en_curso' })).status, 200);
  const enCurso = await post(e, `/admin/jobs/${job.id}/collect-rest`, cookie);
  assert.equal(enCurso.status, 409, `en curso no se cobra el resto: ${enCurso.status}`);
  assert.equal(enCurso.json?.error, 'job_not_finished');
  const tras = await facturasDe(e, q.id);
  assert.equal(tras.length, 1, '🔴 en curso se ha emitido una factura');
  assert.equal(tras[0].status, 'paid', 'lo pagado sigue pagado: reabrir no lo toca');

  // Terminar otra vez: vuelve, y emite el tramo que QUEDA (Final), no otra vez el Anticipo.
  assert.equal((await patch(e, `/admin/jobs/${job.id}`, cookie, { status: 'terminado' })).status, 200);
  const r2 = await post(e, `/admin/jobs/${job.id}/collect-rest`, cookie);
  assert.ok(r2.status < 300, `«Cobrar el resto» vuelve al terminar: ${r2.status} ${r2.texto.slice(0, 200)}`);
  assert.deepEqual((await facturasDe(e, q.id)).map((f) => f.stageLabel), ['Anticipo', 'Final'], '🔴 el tramo ya emitido se ha vuelto a emitir');

  // Plan agotado: reabrir y volver a terminar no fabrica otra factura.
  assert.equal((await patch(e, `/admin/jobs/${job.id}`, cookie, { status: 'en_curso' })).status, 200);
  assert.equal((await patch(e, `/admin/jobs/${job.id}`, cookie, { status: 'terminado' })).status, 200);
  const r3 = await post(e, `/admin/jobs/${job.id}/collect-rest`, cookie);
  assert.equal(r3.status, 409, `plan agotado: ${r3.status}`);
  assert.equal((await facturasDe(e, q.id)).length, 2, '🔴 reabrir ha permitido una tercera factura');
}));
