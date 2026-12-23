// tests/scrum2127-archivar-trabajo.test.mjs — SCRUM-2127 (carril S1, el servidor)
//
// D3-A del fundador (SCRUM-2006 c.23354): un trabajo con papeles NO se borra, se ARCHIVA. Sale de la lista,
// está en `?archivados=1`, se puede desarchivar, y ningún documento cambia.
//
// Contra el banco desechable (LIBRO_PG_URL): crea una factura de verdad en la tabla. Las mutaciones caen en
// la mitad determinista (`scrum2127-archivar-trabajo-determinista.test.mjs`).
import './_staging-db.mjs'; // SCRUM-60: fuerza staging (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable; asigna DATABASE_URL antes de cualquier dist/
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs';

const ENABLED = URL_BANCO !== '';

// `node:http` sin agente (SCRUM-1218g / SCRUM-560), como `scrum2007-eliminar-trabajo-vacio`.
const pedir = (url, { method = 'GET', headers = {} } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers, agent: false }, (r) => {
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
  req.end();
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

const sello = () => `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

async function sesion(e, merchantId, teamMemberId = null) {
  const token = 'qa2127-' + crypto.randomBytes(12).toString('hex');
  await e.prisma.authSession.create({ data: { merchantId, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
  const r = await pedir(`${e.base}/auth/verify?token=${token}`);
  const cookie = r.cookie.split(';').find((c) => c.trim().startsWith('pf_session=')) || '';
  assert.ok(cookie, `no se obtuvo cookie de sesión (verify → ${r.status})`);
  return cookie.trim();
}

function conComercio(nombre, fn) {
  return async () => {
    const e = await arrancar();
    await withMerchant(e.prisma, { name: nombre, email: `qa2127-${sello()}@test.local` }, async (m) => {
      await withMerchant(e.prisma, { name: `${nombre} (otro)`, email: `qa2127-otro-${sello()}@test.local` }, async (otro) => {
        const cliente = await e.prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 2127' } });
        const trabajo = (extra = {}) => e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, titulo: 'Trabajo 2127', ...extra } });
        const ids = async (cookie, query = '') => {
          const r = await pedir(`${e.base}/admin/jobs${query}`, { headers: { cookie } });
          assert.equal(r.status, 200, r.texto);
          return r.json.map((j) => j.id).sort((a, b) => a - b);
        };
        const post = (id, accion, cookie) => pedir(`${e.base}/admin/jobs/${id}/${accion}`, { method: 'POST', headers: { cookie } });
        await fn({ e, m, otro, cliente, trabajo, ids, post });
      });
    });
  };
}

test('SCRUM-2127 · 🔴 EL VIAJE: borrar un trabajo con papeles falla (409); archivarlo va bien, y ni sus papeles ni su dinero cambian',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2127 viaje', async ({ e, m, cliente, trabajo, ids, post }) => {
    const q = await e.prisma.quote.create({
      data: { merchantId: m.id, customerId: cliente.id, status: 'accepted', acceptedAt: new Date(), currency: 'EUR', total: '121.00', lines: [{ concept: 'Cambio de bajante', qty: 1, price: 100, tax: 0.21 }] },
    });
    const job = await trabajo({ quoteId: q.id, status: 'agendado', scheduledAt: new Date(), totalAceptado: '121.00', totalCobrado: '21.00' });
    const vecino = await trabajo({ titulo: 'Trabajo 2127 vecino' });
    const fac = await e.prisma.invoice.create({
      data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, number: `QA2127-${sello()}`, total: '121.00', currency: 'EUR', pdfUrl: 'PENDING', qrData: 'QA2127' },
    });
    const papeles = async () => [
      await e.prisma.invoice.findUnique({ where: { id: fac.id } }),
      await e.prisma.quote.findUnique({ where: { id: q.id } }),
    ];
    // Del trabajo se compara todo menos lo que archivar escribe a propósito.
    const resto = async () => { const { archivedAt, updatedAt, ...r } = await e.prisma.job.findUnique({ where: { id: job.id } }); return r; };
    const [papelesAntes, restoAntes] = [await papeles(), await resto()];
    const cookie = await sesion(e, m.id);
    const ficha = async () => (await pedir(`${e.base}/admin/jobs/${job.id}`, { headers: { cookie } })).json;
    const fichaAntes = await ficha();
    assert.strictEqual(fichaAntes.archivedAt, null);

    const borrado = await pedir(`${e.base}/admin/jobs/${job.id}`, { method: 'DELETE', headers: { cookie } });
    assert.equal(borrado.status, 409, `🔴 un trabajo con papeles se deja borrar: ${borrado.status} ${borrado.texto}`);
    assert.deepEqual(await ids(cookie), [job.id, vecino.id], 'control: antes de archivar, los dos en la lista');

    const r = await post(job.id, 'archivar', cookie);
    assert.equal(r.status, 200, `🔴 no se deja archivar: ${r.status} ${r.texto}`);
    assert.equal(r.json.id, job.id);
    assert.ok(r.json.archivedAt);
    assert.deepEqual(await ids(cookie), [vecino.id], '🔴 el archivado sigue en la lista (y en «Para hoy»)');
    assert.deepEqual(await ids(cookie, '?archivados=1'), [job.id], '🔴 «Archivados» no lo trae, o trae otros');

    // Lo que «Por cobrar» suma viaja igual en «Archivados»: la pantalla puede seguir contándolo.
    const enArchivados = (await pedir(`${e.base}/admin/jobs?archivados=1`, { headers: { cookie } })).json[0];
    for (const campo of ['importeReferencia', 'totalCobrado', 'totalAceptado', 'status']) {
      assert.deepEqual(enArchivados[campo], fichaAntes[campo], `🔴 ${campo} cambió al archivar`);
    }
    const fichaArchivada = await ficha();
    assert.equal(fichaArchivada.archivedAt, r.json.archivedAt, '🔴 la ficha no dice que está archivado');

    const otraVez = await post(job.id, 'archivar', cookie);
    assert.equal(otraVez.json.archivedAt, r.json.archivedAt, '🔴 archivar dos veces mueve la fecha');

    const vuelta = await post(job.id, 'desarchivar', cookie);
    assert.deepEqual([vuelta.status, vuelta.json], [200, { id: job.id, archivedAt: null }]);
    assert.deepEqual(await ids(cookie), [job.id, vecino.id], '🔴 desarchivado, no vuelve a la lista');
    assert.deepEqual(await ids(cookie, '?archivados=1'), []);

    assert.deepEqual(await papeles(), papelesAntes, '🔴 archivar tocó la factura o el presupuesto (regla 29)');
    assert.deepEqual(await resto(), restoAntes, '🔴 archivar tocó algo más que la fecha');
    const rastro = await e.prisma.auditLog.findMany({ where: { merchantId: m.id, entityType: 'job', entityId: job.id }, orderBy: { id: 'asc' }, select: { action: true } });
    assert.deepEqual(rastro.map((f) => f.action), ['trabajo_archivado', 'trabajo_desarchivado'], '🔴 el rastro no cuenta una de cada');
  }));

test('SCRUM-2127 · de otro comercio → 404; el técnico → 403 aunque sea suyo, y su lista tampoco lo trae',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2127 puertas', async ({ e, m, otro, trabajo, ids, post }) => {
    const tec = await e.prisma.teamMember.create({ data: { merchantId: m.id, name: 'QA Técnico 2127', email: `qa-tec2127-${sello()}@test.local`, role: 'tecnico', status: 'active' } });
    const suyo = await trabajo({ operarioId: tec.id });
    const ajeno = await trabajo({ titulo: 'Del jefe' });
    const [jefe, delTecnico, delOtro] = [await sesion(e, m.id), await sesion(e, m.id, tec.id), await sesion(e, otro.id)];
    for (const accion of ['archivar', 'desarchivar']) {
      assert.equal((await post(suyo.id, accion, delOtro)).status, 404, `🔴 ${accion}: otro comercio no recibe 404`);
      assert.equal((await post(suyo.id, accion, delTecnico)).status, 403, `🔴 ${accion}: el técnico no recibe 403`);
    }
    assert.equal(await e.prisma.job.count({ where: { merchantId: m.id, archivedAt: { not: null } } }), 0, '🔴 se archivó por una puerta cerrada');
    assert.deepEqual(await ids(delTecnico), [suyo.id], 'control: antes de archivar, el suyo');
    for (const j of [suyo, ajeno]) assert.equal((await post(j.id, 'archivar', jefe)).status, 200);
    assert.deepEqual(await ids(delTecnico), [], '🔴 el archivado sigue en la lista del técnico');
    assert.deepEqual(await ids(delTecnico, '?archivados=1'), [suyo.id], '🔴 con `?archivados=1` el técnico ve trabajos que no son suyos');
  }));
