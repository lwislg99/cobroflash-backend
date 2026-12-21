// tests/scrum2007-eliminar-trabajo-vacio.test.mjs — SCRUM-2007 (1.ª mitad, carril S1)
//
// D3-A del fundador (SCRUM-2006 c.23354): se borra DE VERDAD solo un trabajo VACÍO; con documentos, 409
// con el texto firmado T5 (la salida será archivar, 2.ª mitad, que aún no existe; por eso T5 ya no lo ofrece,
// SCRUM-2007 c.23846). Solo el jefe. Las fotos se van con él.
// La lista cerrada de «vacío» y lo que el cerrojo cubre y no cubre: `src/modules/jobs/domain/borradoTrabajo.ts`.
//
// Contra el banco desechable (LIBRO_PG_URL): crea una factura de verdad en la tabla.
import './_staging-db.mjs'; // SCRUM-60: fuerza staging (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable; asigna DATABASE_URL antes de cualquier dist/
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs';

const ENABLED = URL_BANCO !== '';

// Lo que me tumba (meta-guard, SCRUM-1387): el catálogo vive en la mitad DETERMINISTA,
// scrum2007-eliminar-trabajo-vacio-determinista.test.mjs. Aquí, con los casos SALTADOS en la pasada
// limpia, las mutaciones saldrían CIEGAS (#3544).

// T5 sin «Puedes archivarlo.» (SCRUM-2007 c.23846, firmado por el orquestador con la delegación de SCRUM-1656).
const T5 = 'Este trabajo ya tiene documentos y no se puede eliminar.';

// `node:http` sin agente (SCRUM-1218g / SCRUM-560), como `scrum1897-eliminar-presupuesto`.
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
  const token = 'qa2007-' + crypto.randomBytes(12).toString('hex');
  await e.prisma.authSession.create({ data: { merchantId, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
  const r = await pedir(`${e.base}/auth/verify?token=${token}`);
  const cookie = r.cookie.split(';').find((c) => c.trim().startsWith('pf_session=')) || '';
  assert.ok(cookie, `no se obtuvo cookie de sesión (verify → ${r.status})`);
  return cookie.trim();
}
const tecnico = (e, merchantId) => e.prisma.teamMember.create({
  data: { merchantId, name: 'QA Técnico 2007', email: `qa-tec2007-${sello()}@test.local`, role: 'tecnico', status: 'active' },
});
const borrar = (e, id, cookie) => pedir(`${e.base}/admin/jobs/${id}`, { method: 'DELETE', headers: cookie ? { cookie } : {} });
const foto = (e, merchantId, entityId, entityType = 'job') => e.prisma.attachment.create({
  data: { merchantId, entityType, entityId, kind: 'photo', url: '', data: new Uint8Array([0xff, 0xd8, 0xff, crypto.randomBytes(1)[0]]), mime: 'image/jpeg', sizeBytes: 4 },
});
const LINEAS = [{ concept: 'Cambio de bajante', qty: 1, price: 100, tax: 0.21 }];

function conComercio(nombre, fn) {
  return async () => {
    const e = await arrancar();
    await withMerchant(e.prisma, { name: nombre, email: `qa2007-${sello()}@test.local` }, async (m) => {
      await withMerchant(e.prisma, { name: `${nombre} (otro)`, email: `qa2007-otro-${sello()}@test.local` }, async (otro) => {
        const cliente = await e.prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 2007' } });
        const trabajo = (extra = {}) => e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, titulo: 'Trabajo 2007', ...extra } });
        await fn({ e, m, otro, cliente, trabajo });
      });
    });
  };
}

test('SCRUM-2007 · un trabajo VACÍO se elimina: 204, sin fotos ni asignados, con su rastro; después 404',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2007 borrar', async ({ e, m, trabajo }) => {
    const job = await trabajo();
    const otroJob = await trabajo({ titulo: 'Trabajo 2007 vecino' });
    const tec = await tecnico(e, m.id);
    await e.prisma.jobAssignee.create({ data: { jobId: job.id, teamMemberId: tec.id } });
    const [f1, f2] = [await foto(e, m.id, job.id), await foto(e, m.id, job.id)];
    const fotoVecina = await foto(e, m.id, otroJob.id);   // control: la foto de OTRO trabajo sigue
    const fotoDeParte = await foto(e, m.id, job.id, 'parte'); // control: mismo id, OTRO tipo — no es del trabajo
    const cookie = await sesion(e, m.id);

    const r = await borrar(e, job.id, cookie);
    assert.equal(r.status, 204, `🔴 el DELETE no elimina el trabajo vacío: ${r.status} ${r.texto}`);
    assert.equal(await e.prisma.job.count({ where: { id: job.id } }), 0, '🔴 la fila sigue en la tabla');
    assert.equal(await e.prisma.attachment.count({ where: { id: { in: [f1.id, f2.id] } } }), 0, '🔴 quedan fotos huérfanas del trabajo');
    assert.equal(await e.prisma.attachment.count({ where: { id: { in: [fotoVecina.id, fotoDeParte.id] } } }), 2,
      '🔴 se llevó fotos que NO eran de este trabajo');
    assert.equal(await e.prisma.jobAssignee.count({ where: { jobId: job.id } }), 0, '🔴 quedan asignados apuntando al vacío');
    assert.equal(await e.prisma.job.count({ where: { id: otroJob.id } }), 1, 'control: el trabajo vecino sigue');
    const rastro = await e.prisma.auditLog.findMany({ where: { merchantId: m.id, action: 'trabajo_eliminado', entityType: 'job', entityId: job.id } });
    assert.equal(rastro.length, 1, '🔴 el borrado no deja rastro');
    assert.deepEqual(rastro[0].meta, { fotos: 2 });

    const despues = await pedir(`${e.base}/admin/jobs/${job.id}`, { headers: { cookie } });
    assert.equal(despues.status, 404, `🔴 tras eliminarlo, el detalle contesta ${despues.status}`);
    const otraVez = await borrar(e, job.id, cookie);
    assert.equal(otraVez.status, 404, `🔴 eliminar dos veces contesta ${otraVez.status}`);
  }));

test('SCRUM-2007 · 🔴 regla 29: un trabajo FACTURADO no entra por esta puerta — 409 con T5, y trabajo, presupuesto y factura siguen igual',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2007 facturado', async ({ e, m, cliente, trabajo }) => {
    const q = await e.prisma.quote.create({
      data: { merchantId: m.id, customerId: cliente.id, status: 'accepted', acceptedAt: new Date(), currency: 'EUR', total: '121.00', lines: LINEAS },
    });
    const job = await trabajo({ quoteId: q.id });
    const fac = await e.prisma.invoice.create({
      data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, number: `QA2007-${sello()}`, total: '121.00', currency: 'EUR', pdfUrl: 'PENDING', qrData: 'QA2007' },
    });
    const antes = await e.prisma.invoice.findUnique({ where: { id: fac.id } });
    const f = await foto(e, m.id, job.id);

    const r = await borrar(e, job.id, await sesion(e, m.id));
    assert.equal(r.status, 409, `🔴 un trabajo facturado se deja borrar: ${r.status} ${r.texto}`);
    assert.equal(r.json?.error, 'trabajo_con_documentos', r.texto);
    assert.equal(r.json?.message, T5, '🔴 el 409 no lleva el texto firmado T5');
    assert.deepEqual(r.json?.documentos, ['presupuesto']);
    assert.equal(await e.prisma.job.count({ where: { id: job.id } }), 1, '🔴 se borró un trabajo facturado');
    assert.equal(await e.prisma.quote.count({ where: { id: q.id } }), 1);
    assert.equal(await e.prisma.attachment.count({ where: { id: f.id } }), 1, '🔴 se llevó las fotos de un trabajo que NO se borra');
    assert.deepEqual(await e.prisma.invoice.findUnique({ where: { id: fac.id } }), antes, '🔴 la factura se tocó');
  }));

// El albarán y el presupuesto adicional, cada uno SOLO, en la mitad determinista (lista cerrada entera).
test('SCRUM-2007 · con parte o con gasto ligado: 409 y nada se toca (un documento cualquiera basta)',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2007 documentos', async ({ e, m, cliente, trabajo }) => {
    const cookie = await sesion(e, m.id);
    const conParte = await trabajo();
    await e.prisma.parteTrabajo.create({ data: { merchantId: m.id, jobId: conParte.id, customerId: cliente.id, numero: `P-2007-${sello()}`, fecha: new Date(), lineas: [], tecnicos: [], estado: 'borrador' } });
    const conGasto = await trabajo();
    const gasto = await e.prisma.expense.create({ data: { merchantId: m.id, concept: 'Material 2007', amount: '30.00', jobId: conGasto.id } });

    for (const [job, esperado] of [[conParte, 'parte'], [conGasto, 'gasto']]) {
      const r = await borrar(e, job.id, cookie);
      assert.equal(r.status, 409, `🔴 con ${esperado}: se deja borrar (${r.status} ${r.texto})`);
      assert.deepEqual(r.json?.documentos, [esperado], r.texto);
      assert.equal(await e.prisma.job.count({ where: { id: job.id } }), 1, `🔴 con ${esperado}: la fila desapareció`);
    }
    const g = await e.prisma.expense.findUnique({ where: { id: gasto.id }, select: { jobId: true } });
    assert.deepEqual(g, { jobId: conGasto.id }, '🔴 el gasto ligado se desvinculó o se perdió');
  }));

// La carrera que el cerrojo SÍ gana: quien escribe la FILA del trabajo en la misma transacción que su
// documento. Es lo que hace abrir el primer parte (`empezarTrabajoAlAbrirParte`: el trabajo pasa a
// «en curso» y el parte nace, juntos). El DELETE llega mientras esa transacción está abierta, espera al
// cerrojo y, al soltarse, cuenta DESPUÉS: ve el parte → 409. (Lo que NO cubre, en el dominio y el registro.)
test('SCRUM-2007 · 🔴 CARRERA: un parte que nace mientras se borra gana — 409, y trabajo y parte siguen',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2007 carrera', async ({ e, m, cliente, trabajo }) => {
    const job = await trabajo({ status: 'agendado' });
    const cookie = await sesion(e, m.id);
    let enVuelo = null;
    await e.prisma.$transaction(async (tx) => {
      await tx.job.updateMany({ where: { id: job.id, merchantId: m.id }, data: { status: 'en_curso' } });
      await tx.parteTrabajo.create({ data: { merchantId: m.id, jobId: job.id, customerId: cliente.id, numero: `P-2007C-${sello()}`, fecha: new Date(), lineas: [], tecnicos: [], estado: 'borrador' } });
      enVuelo = borrar(e, job.id, cookie);
      await new Promise((r) => setTimeout(r, 400)); // el DELETE llega a la base y espera al cerrojo
    }, { timeout: 10000 });
    const r = await enVuelo;
    assert.equal(r.status, 409, `🔴 el DELETE ganó al parte que nacía: ${r.status} ${r.texto}`);
    assert.deepEqual(r.json?.documentos, ['parte']);
    assert.equal(await e.prisma.job.count({ where: { id: job.id } }), 1, '🔴 el trabajo desapareció con su parte dentro');
  }));

test('SCRUM-2007 · de otro comercio → 404; el técnico → 403; un id que no es entero → 400. En los tres, el trabajo y su foto siguen',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2007 puertas', async ({ e, m, otro, trabajo }) => {
    const job = await trabajo();
    const f = await foto(e, m.id, job.id);
    const ajeno = await borrar(e, job.id, await sesion(e, otro.id));
    assert.equal(ajeno.status, 404, `🔴 otro comercio no recibe 404: ${ajeno.status} ${ajeno.texto}`);
    assert.equal(ajeno.json?.error, 'not_found');

    const tec = await tecnico(e, m.id);
    await e.prisma.jobAssignee.create({ data: { jobId: job.id, teamMemberId: tec.id } }); // aunque sea SUYO
    const delTecnico = await borrar(e, job.id, await sesion(e, m.id, tec.id));
    assert.equal(delTecnico.status, 403, `🔴 el técnico no recibe 403: ${delTecnico.status} ${delTecnico.texto}`);

    const raro = await borrar(e, '1.5', await sesion(e, m.id));
    assert.equal(raro.status, 400, `🔴 un id no entero no recibe 400: ${raro.status} ${raro.texto}`);
    assert.equal(raro.json?.error, 'invalid_id');

    assert.equal(await e.prisma.job.count({ where: { id: job.id } }), 1, '🔴 el trabajo desapareció por una puerta que debía estar cerrada');
    assert.equal(await e.prisma.attachment.count({ where: { id: f.id } }), 1, '🔴 su foto desapareció');
  }));
