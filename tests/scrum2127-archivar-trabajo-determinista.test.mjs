// SCRUM-2127 · ARCHIVAR UN TRABAJO — la mitad DETERMINISTA, sin banco.
//
// El viaje entero (borrar un trabajo con papeles falla, archivarlo va bien, y ningún documento cambia) se
// mide en `scrum2127-archivar-trabajo.test.mjs` y necesita LIBRO_PG_URL. Aquí, la misma lógica con una `tx`
// de mentira, la puerta del rol sobre el router compilado y el filtro de la lista. Aquí caen las mutaciones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reqDeSesion } from './_arnes-de-router.mjs';

const { archivarTrabajo, desarchivarTrabajo, filtroDeArchivados } = await import('../dist/modules/jobs/domain/archivadoTrabajo.js');
const modRouter = await import('../dist/modules/jobs/app/routes/archivarTrabajo.routes.js');
const router = modRouter.default?.default ?? modRouter.default; // CommonJS compilado: `exports.default`

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin el comercio, el jefe de A archiva el trabajo de B (regla 2).
    fichero: 'src/modules/jobs/domain/archivadoTrabajo.ts',
    de: 'where: { id, merchantId, archivedAt: null },',
    a: 'where: { id, archivedAt: null },',
    cae: 'SCRUM-2127 · 🔴 archivar escribe SOLO `archivedAt`, con el comercio, y su rastro dentro de la transacción',
  },
  {
    // Sin el comercio al desarchivar, lo mismo por la otra puerta.
    fichero: 'src/modules/jobs/domain/archivadoTrabajo.ts',
    de: 'where: { id, merchantId, archivedAt: { not: null } },',
    a: 'where: { id, archivedAt: { not: null } },',
    cae: 'SCRUM-2127 · 🔴 desarchivar vuelve a NULL, con el comercio, y deja su rastro',
  },
  {
    // La lista deja de quitar los archivados.
    fichero: 'src/modules/jobs/domain/archivadoTrabajo.ts',
    de: "return pedido === '1' ? { not: null } : null;",
    a: "return pedido === '1' ? { not: null } : undefined;",
    cae: 'SCRUM-2127 · 🔴 el filtro: por defecto SIN archivados; solo `1` pide los archivados',
  },
  {
    // Sin el rol, el técnico archiva.
    fichero: 'src/modules/jobs/app/routes/archivarTrabajo.routes.ts',
    de: "router.post('/:id/archivar', requireRole('admin'), async (req, res) => {",
    a: "router.post('/:id/archivar', async (req, res) => {",
    cae: 'SCRUM-2127 · 🔴 un técnico recibe 403 al archivar y al desarchivar',
  },
  {
    fichero: 'src/modules/jobs/app/routes/archivarTrabajo.routes.ts',
    de: "router.post('/:id/desarchivar', requireRole('admin'), async (req, res) => {",
    a: "router.post('/:id/desarchivar', async (req, res) => {",
    cae: 'SCRUM-2127 · 🔴 un técnico recibe 403 al archivar y al desarchivar',
  },
];

const YA = new Date('2026-12-01T10:00:00Z');

/** `tx` que anota y contesta. Cualquier modelo no declarado revienta: archivar no lee ni escribe documentos. */
function banco({ tocadas = 1, fila = null } = {}) {
  const llamadas = [];
  const anota = (nombre, valor) => async (args) => { llamadas.push({ nombre, args }); return valor; };
  const tx = new Proxy({
    job: { updateMany: anota('job.updateMany', { count: tocadas }), findFirst: anota('job.findFirst', fila) },
    auditLog: { create: anota('auditLog.create', { id: 1 }) },
  }, { get: (t, k) => { if (k in t || typeof k === 'symbol' || k === 'then') return t[k]; throw new Error(`modelo no esperado: tx.${String(k)}`); } });
  return { cliente: { $transaction: async (fn) => fn(tx) }, llamadas, nombres: () => llamadas.map((l) => l.nombre) };
}

test('SCRUM-2127 · 🔴 archivar escribe SOLO `archivedAt`, con el comercio, y su rastro dentro de la transacción', async () => {
  const b = banco();
  const r = await archivarTrabajo(3, 7, 41, b.cliente);
  assert.equal(r.resultado, 'hecho');
  assert.ok(r.archivedAt instanceof Date);
  assert.deepEqual(b.nombres(), ['job.updateMany', 'auditLog.create']);
  assert.deepEqual(b.llamadas[0].args, { where: { id: 7, merchantId: 3, archivedAt: null }, data: { archivedAt: r.archivedAt } },
    '🔴 ni el estado, ni la cita, ni el dinero: solo la fecha');
  const d = b.llamadas[1].args.data;
  assert.deepEqual([d.action, d.merchantId, d.teamMemberId, d.entityType, d.entityId], ['trabajo_archivado', 3, 41, 'job', 7]);
});

test('SCRUM-2127 · 🔴 desarchivar vuelve a NULL, con el comercio, y deja su rastro', async () => {
  const b = banco();
  assert.deepEqual(await desarchivarTrabajo(3, 7, null, b.cliente), { resultado: 'hecho', archivedAt: null });
  assert.deepEqual(b.llamadas[0].args, { where: { id: 7, merchantId: 3, archivedAt: { not: null } }, data: { archivedAt: null } });
  const d = b.llamadas[1].args.data;
  assert.deepEqual([d.action, d.merchantId, d.teamMemberId, d.entityType, d.entityId], ['trabajo_desarchivado', 3, null, 'job', 7]);
});

test('SCRUM-2127 · repetir no mueve la fecha ni duplica el rastro; de otro comercio o inexistente, «no_existe»', async () => {
  const otra = banco({ tocadas: 0, fila: { archivedAt: YA } });
  assert.deepEqual(await archivarTrabajo(3, 7, null, otra.cliente), { resultado: 'hecho', archivedAt: YA });
  assert.deepEqual(otra.nombres(), ['job.updateMany', 'job.findFirst']);
  const suelto = banco({ tocadas: 0, fila: { archivedAt: null } });
  assert.deepEqual(await desarchivarTrabajo(3, 7, null, suelto.cliente), { resultado: 'hecho', archivedAt: null });
  assert.deepEqual(suelto.nombres(), ['job.updateMany', 'job.findFirst']);
  for (const f of [archivarTrabajo, desarchivarTrabajo]) {
    const b = banco({ tocadas: 0 });
    assert.deepEqual(await f(3, 7, null, b.cliente), { resultado: 'no_existe' });
    assert.deepEqual(b.llamadas[1].args.where, { id: 7, merchantId: 3 }, '🔴 la relectura lleva el comercio (regla 2)');
  }
});

test('SCRUM-2127 · 🔴 el filtro: por defecto SIN archivados; solo `1` pide los archivados', () => {
  assert.deepEqual(filtroDeArchivados('1'), { not: null });
  // `undefined` en un `where` de Prisma es «sin filtro»: saldrían todos. Tiene que ser `null` exacto.
  for (const raro of [undefined, '', '0', 'true', ['1', '1'], {}]) {
    assert.strictEqual(filtroDeArchivados(raro), null, `🔴 ${JSON.stringify(raro)} enseña archivados`);
  }
});

function pedirAlRouter(req) {
  return new Promise((ok, mal) => {
    const res = {
      statusCode: 200, cuerpo: undefined,
      status(c) { this.statusCode = c; return this; },
      json(b) { this.cuerpo = b; ok(this); return this; },
      end() { ok(this); return this; },
      setHeader() {}, getHeader() {},
    };
    router(req, res, (err) => (err ? mal(err) : ok({ statusCode: 'next', cuerpo: undefined })));
  });
}
const peticion = (rol, id, accion) => reqDeSesion({
  rol, merchantId: 3, teamMemberId: 41, method: 'POST', url: `/${id}/${accion}`, originalUrl: `/admin/jobs/${id}/${accion}`, headers: {}, params: {},
});

test('SCRUM-2127 · 🔴 un técnico recibe 403 al archivar y al desarchivar', async () => {
  // Con un id que no cabe: sin la puerta del rol contestaría 400 sin tocar la base, y el test cae igual.
  for (const accion of ['archivar', 'desarchivar']) {
    const r = await pedirAlRouter(peticion('tecnico', 'x', accion));
    assert.equal(r.statusCode, 403, `🔴 ${accion}: el técnico recibe ${r.statusCode}`);
    assert.equal(r.cuerpo?.required_role, 'admin');
  }
});

test('SCRUM-2127 · control: al jefe esas mismas peticiones le contestan 400 (la ruta existe y pasa la puerta)', async () => {
  for (const accion of ['archivar', 'desarchivar']) {
    const r = await pedirAlRouter(peticion('admin', 'x', accion));
    assert.equal(r.statusCode, 400);
    assert.deepEqual(r.cuerpo, { error: 'invalid_id' });
  }
});
