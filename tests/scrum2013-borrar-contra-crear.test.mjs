// tests/scrum2013-borrar-contra-crear.test.mjs — SCRUM-2013 (carril S1) · la carrera borrar-contra-crear
//
// SCRUM-2007 dejó escrito lo que su cerrojo NO cubre: `DELETE /admin/jobs/:id` toma `FOR UPDATE` sobre la fila
// del trabajo y cuenta sus hijos; pero parte, albarán, gasto, presupuesto adicional y foto NO tienen FK hacia
// `jobs` y sus creadores no tocan esa fila. Un hijo que confirma entre los recuentos y el COMMIT del borrado
// queda apuntando a un trabajo que ya no existe. Aquí se ABRE esa ventana a propósito y se lanza cada creador
// DENTRO de ella, por HTTP, contra la app compilada.
//
// La ventana: el borrado es el de VERDAD (`eliminarTrabajoVacio`, de `dist/`); a su cliente se le dobla SOLO
// `attachment.deleteMany`, que es su primer paso DESPUÉS de los recuentos, para que espere a que el creador
// conteste o a que pasen 1,5 s. Nada de `src/` existe para el test.
//
// Lo que se exige a cada creador: o nace ANTES (y el borrado lo ve: 409), o no nace (su 404 de siempre). Lo que
// no puede pasar es un hijo huérfano. Y «esperó» es parte de la aceptación: el creador se queda parado en la
// ventana (el cerrojo `FOR KEY SHARE` choca con el `FOR UPDATE` del borrado) y no contesta hasta que el borrado
// confirma — un 404 por llegar tarde a la comprobación previa no probaría nada del cerrojo.
//
// Contra el banco desechable (LIBRO_PG_URL): crea y borra merchants. Los creadores en el camino de emisión
// (el adicional de `convertir-en-factura`) NO están aquí: regla 40, ver docs/master/SCRUM-2013.md.
import './_staging-db.mjs'; // SCRUM-60: fuerza staging (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable; asigna DATABASE_URL antes de cualquier dist/
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs';

const ENABLED = URL_BANCO !== '';

// Lo que me tumba (meta-guard, SCRUM-1387): el catálogo vive en la mitad DETERMINISTA,
// scrum2013-borrar-contra-crear-determinista.test.mjs. Aquí, con los casos SALTADOS en la pasada limpia,
// las mutaciones saldrían CIEGAS (#3544).

// `node:http` sin agente (SCRUM-1218g / SCRUM-560), como `scrum2007-eliminar-trabajo-vacio`.
const pedir = (url, { method = 'GET', headers = {}, body = null } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const datos = body == null ? null : Buffer.from(JSON.stringify(body));
  const h = datos ? { ...headers, 'content-type': 'application/json', 'content-length': datos.length } : headers;
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: h, agent: false }, (r) => {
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
  if (datos) req.write(datos);
  req.end();
});

let entorno = null;
async function arrancar() {
  if (entorno) return entorno;
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  const { eliminarTrabajoVacio } = await import('../dist/modules/jobs/domain/borradoTrabajo.js');
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  entorno = { prisma, eliminarTrabajoVacio, server, base: `http://127.0.0.1:${server.address().port}` };
  return entorno;
}
after(async () => { if (entorno) await new Promise((r) => entorno.server.close(r)); });

const sello = () => `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function sesion(e, merchantId) {
  const token = 'qa2013-' + crypto.randomBytes(12).toString('hex');
  await e.prisma.authSession.create({ data: { merchantId, teamMemberId: null, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
  const r = await pedir(`${e.base}/auth/verify?token=${token}`);
  const cookie = r.cookie.split(';').find((c) => c.trim().startsWith('pf_session=')) || '';
  assert.ok(cookie, `no se obtuvo cookie de sesión (verify → ${r.status})`);
  return cookie.trim();
}

function conComercio(nombre, fn) {
  return async () => {
    const e = await arrancar();
    await withMerchant(e.prisma, { name: nombre, email: `qa2013-${sello()}@test.local` }, async (m) => {
      const cliente = await e.prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 2013' } });
      const job = await e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, titulo: 'Trabajo 2013' } });
      const cookie = await sesion(e, m.id);
      await fn({ e, m, cliente, job, cookie });
    });
  };
}

/**
 * El borrado de VERDAD con la ventana abierta entre sus recuentos y su COMMIT. `lanzar` dispara el creador en
 * la ventana; se espera a que conteste o a que pasen `espera` ms, y el borrado sigue.
 * Devuelve el resultado del borrado, la respuesta del creador y si el creador seguía SIN contestar al cerrar
 * la ventana (`esperó`).
 */
async function carrera(e, merchantId, jobId, lanzar, espera = 1500) {
  let vuelo = null;
  let espero = null;
  const ventana = async () => {
    vuelo = lanzar();
    const quien = await Promise.race([vuelo.then(() => 'contesto', () => 'contesto'), dormir(espera).then(() => 'espera')]);
    espero = quien === 'espera';
  };
  const cliente = {
    $transaction: (fn) => e.prisma.$transaction((tx) => fn(new Proxy(tx, {
      get(t, k) {
        if (k === 'attachment') {
          return { deleteMany: async (args) => { await ventana(); return t.attachment.deleteMany(args); } };
        }
        const v = Reflect.get(t, k, t);
        return typeof v === 'function' ? v.bind(t) : v;
      },
    })), { timeout: 15000 }),
  };
  const borrado = await e.eliminarTrabajoVacio(merchantId, jobId, null, cliente);
  assert.ok(vuelo, '🔴 el banco no llegó a abrir la ventana: el borrado no pasó por sus recuentos');
  const r = await vuelo;
  return { borrado, r, espero };
}

/** Lo común a los cinco: el trabajo se fue, el creador ESPERÓ y dijo que no existe, y no queda huérfano. */
async function exigir(e, job, { borrado, r, espero }, huerfanos, nombre) {
  assert.equal(borrado.resultado, 'borrado', `control: el borrado empezó con el trabajo vacío y debía acabar (${JSON.stringify(borrado)})`);
  assert.equal(await e.prisma.job.count({ where: { id: job.id } }), 0, 'control: el trabajo ya no existe');
  assert.equal(await huerfanos(), 0, `🔴 ${nombre}: quedó un hijo apuntando a un trabajo borrado (respuesta ${r.status} ${r.texto})`);
  assert.equal(espero, true, `🔴 ${nombre}: el creador contestó DENTRO de la ventana (${r.status}) — no esperó al cerrojo del trabajo`);
  assert.equal(r.status === 404 || r.status === 400, true, `🔴 ${nombre}: tras esperar, no dice que el trabajo no existe: ${r.status} ${r.texto}`);
}

test('SCRUM-2013 · 🔴 CARRERA parte: el POST /admin/partes que llega mientras se borra el trabajo espera, y no deja un parte huérfano',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea y borra merchants · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2013 parte', async ({ e, m, job, cookie }) => {
    const res = await carrera(e, m.id, job.id, () => pedir(`${e.base}/admin/partes`, { method: 'POST', headers: { cookie }, body: { jobId: job.id } }));
    await exigir(e, job, res, () => e.prisma.parteTrabajo.count({ where: { merchantId: m.id, jobId: job.id } }), 'parte');
    assert.equal(res.r.json?.error, 'job_not_found', res.r.texto);
  }));

test('SCRUM-2013 · 🔴 CARRERA albarán: el POST /admin/jobs/:id/albaranes que llega mientras se borra el trabajo espera, y no deja un albarán huérfano',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea y borra merchants · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2013 albaran', async ({ e, m, job, cookie }) => {
    const res = await carrera(e, m.id, job.id, () => pedir(`${e.base}/admin/jobs/${job.id}/albaranes`, { method: 'POST', headers: { cookie }, body: {} }));
    await exigir(e, job, res, () => e.prisma.albaran.count({ where: { merchantId: m.id, jobId: job.id } }), 'albarán');
    assert.equal(res.r.json?.error, 'not_found', res.r.texto);
  }));

test('SCRUM-2013 · 🔴 CARRERA gasto: el POST /admin/expenses con jobId que llega mientras se borra el trabajo espera, y no deja un gasto huérfano',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea y borra merchants · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2013 gasto', async ({ e, m, job, cookie }) => {
    const res = await carrera(e, m.id, job.id, () => pedir(`${e.base}/admin/expenses`, {
      method: 'POST', headers: { cookie }, body: { concept: 'Material 2013', amount: 30, jobId: job.id },
    }));
    await exigir(e, job, res, () => e.prisma.expense.count({ where: { merchantId: m.id, jobId: job.id } }), 'gasto');
    assert.equal(res.r.json?.error, 'job_not_found', res.r.texto);
  }));

// De paso (mismo defecto, otra puerta): ENLAZAR un gasto que ya existía a un trabajo es lo mismo que crearlo ahí.
test('SCRUM-2013 · 🔴 CARRERA gasto (enlazar): el PUT /admin/expenses/:id con jobId que llega mientras se borra el trabajo espera, y el gasto no queda apuntando al vacío',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea y borra merchants · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2013 gasto enlazar', async ({ e, m, job, cookie }) => {
    const gasto = await e.prisma.expense.create({ data: { merchantId: m.id, concept: 'Suelto 2013', amount: '12.00' } });
    const res = await carrera(e, m.id, job.id, () => pedir(`${e.base}/admin/expenses/${gasto.id}`, {
      method: 'PUT', headers: { cookie }, body: { jobId: job.id },
    }));
    await exigir(e, job, res, () => e.prisma.expense.count({ where: { merchantId: m.id, jobId: job.id } }), 'gasto enlazado');
    assert.equal(res.r.json?.error, 'job_not_found', res.r.texto);
    assert.equal(await e.prisma.expense.count({ where: { id: gasto.id } }), 1, '🔴 el gasto suelto desapareció');
  }));

test('SCRUM-2013 · 🔴 CARRERA presupuesto adicional: el POST /quote/create con job_id que llega mientras se borra el trabajo espera, y no deja un presupuesto huérfano',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea y borra merchants · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2013 adicional', async ({ e, m, cliente, job, cookie }) => {
    const res = await carrera(e, m.id, job.id, () => pedir(`${e.base}/quote/create`, {
      method: 'POST', headers: { cookie },
      body: { merchant_id: m.id, customer_id: cliente.id, currency: 'EUR', job_id: job.id, lines: [{ concept: 'Adicional 2013', qty: 1, price: 50, tax: 0.21 }] },
    }));
    await exigir(e, job, res, () => e.prisma.quote.count({ where: { merchantId: m.id, jobId: job.id } }), 'presupuesto adicional');
    assert.equal(res.r.json?.error, 'job_not_found', res.r.texto);
  }));

test('SCRUM-2013 · 🔴 CARRERA foto: el POST /admin/jobs/:id/fotos que llega mientras se borra el trabajo espera, y no deja una foto huérfana',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea y borra merchants · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2013 foto', async ({ e, m, job, cookie }) => {
    const data = Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...crypto.randomBytes(8)]).toString('base64');
    const res = await carrera(e, m.id, job.id, () => pedir(`${e.base}/admin/jobs/${job.id}/fotos`, {
      method: 'POST', headers: { cookie }, body: { mime: 'image/jpeg', data },
    }));
    await exigir(e, job, res, () => e.prisma.attachment.count({ where: { merchantId: m.id, entityType: 'job', entityId: job.id } }), 'foto');
    assert.equal(res.r.json?.error, 'not_found', res.r.texto);
  }));

// La otra mitad de la carrera: si el creador toma su cerrojo PRIMERO, el borrado espera y, al soltarse, cuenta
// DESPUÉS y ve el hijo → 409. Es lo que hace que `FOR KEY SHARE` baste: choca con el `FOR UPDATE` del borrado
// en los dos sentidos.
test('SCRUM-2013 · 🔴 CARRERA al revés: con el cerrojo del creador tomado primero, el DELETE espera y contesta 409 con el gasto',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea y borra merchants · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2013 al reves', async ({ e, m, job, cookie }) => {
    const { bloquearTrabajoParaHijo } = await import('../dist/modules/jobs/domain/cerrojoDelTrabajo.js');
    let enVuelo = null;
    await e.prisma.$transaction(async (tx) => {
      await bloquearTrabajoParaHijo(tx, job.id, m.id);
      await tx.expense.create({ data: { merchantId: m.id, concept: 'Material 2013 primero', amount: '9.00', jobId: job.id } });
      enVuelo = pedir(`${e.base}/admin/jobs/${job.id}`, { method: 'DELETE', headers: { cookie } });
      await dormir(400); // el DELETE llega a la base y espera al cerrojo
    }, { timeout: 10000 });
    const r = await enVuelo;
    assert.equal(r.status, 409, `🔴 el DELETE no esperó al creador: ${r.status} ${r.texto}`);
    assert.deepEqual(r.json?.documentos, ['gasto']);
    assert.equal(await e.prisma.job.count({ where: { id: job.id } }), 1, '🔴 el trabajo desapareció con su gasto dentro');
  }));
