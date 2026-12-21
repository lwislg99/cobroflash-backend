// SCRUM-2007 (1.ª mitad) · ELIMINAR UN TRABAJO VACÍO — la mitad DETERMINISTA, sin banco.
//
// Los casos de `scrum2007-eliminar-trabajo-vacio.test.mjs` miden la fila de verdad y necesitan
// LIBRO_PG_URL; en la pasada limpia del meta-guard están SALTADOS y una mutación sobre ellos saldría
// CIEGA (#3544). Aquí la misma lógica de `eliminarTrabajoVacio` corre con una `tx` de mentira que anota
// cada llamada, y la puerta del rol se prueba sobre el router compilado. Aquí caen las mutaciones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reqDeSesion } from './_arnes-de-router.mjs';

const { eliminarTrabajoVacio, COPY_TRABAJO_CON_DOCUMENTOS } = await import('../dist/modules/jobs/domain/borradoTrabajo.js');
const modRouter = await import('../dist/modules/jobs/app/routes/borrarTrabajo.routes.js');
const router = modRouter.default?.default ?? modRouter.default; // CommonJS compilado: `exports.default`

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin el comercio en el cerrojo, el jefe de A borra el trabajo vacío de B (regla 2).
    fichero: 'src/modules/jobs/domain/borradoTrabajo.ts',
    de: 'WHERE "id" = ${id} AND "merchant_id" = ${merchantId} FOR UPDATE`',
    a: 'WHERE "id" = ${id} FOR UPDATE`',
    cae: 'SCRUM-2007 · 🔴 el cerrojo: SELECT … FOR UPDATE sobre ESTE trabajo y con el comercio, antes de nada',
  },
  {
    // Sin el comercio en el DELETE, lo mismo por la otra puerta.
    fichero: 'src/modules/jobs/domain/borradoTrabajo.ts',
    de: 'await tx.job.deleteMany({ where: { id, merchantId } });',
    a: 'await tx.job.deleteMany({ where: { id } });',
    cae: 'SCRUM-2007 · 🔴 un trabajo vacío: fotos fuera (con el comercio), trabajo fuera (con el comercio) y su rastro, en ese orden',
  },
  {
    // SCRUM-2007c · T5 vuelve a prometer archivar (la versión de antes de SCRUM-2007 c.23846).
    fichero: 'src/modules/jobs/domain/borradoTrabajo.ts',
    de: "COPY_TRABAJO_CON_DOCUMENTOS = 'Este trabajo ya tiene documentos y no se puede eliminar.';",
    a: "COPY_TRABAJO_CON_DOCUMENTOS = 'Este trabajo ya tiene documentos y no se puede eliminar. Puedes archivarlo.';",
    cae: 'SCRUM-2007 · el texto del 409 es T5, LITERAL (firmado: SCRUM-2006 c.23354, sin archivar desde SCRUM-2007 c.23846)',
  },
  {
    // Sin la comprobación de vacío, se borra un trabajo con documentos.
    fichero: 'src/modules/jobs/domain/borradoTrabajo.ts',
    de: "    if (documentos.length > 0) return { resultado: 'con_documentos', documentos };\n",
    a: '\n',
    cae: 'SCRUM-2007 · 🔴 cada documento de la lista cerrada, SOLO, basta para frenar el borrado (y no se escribe nada)',
  },
  {
    // Sin el rol, el técnico borra.
    fichero: 'src/modules/jobs/app/routes/borrarTrabajo.routes.ts',
    de: "router.delete('/:id', requireRole('admin'), async (req, res) => {",
    a: "router.delete('/:id', async (req, res) => {",
    cae: 'SCRUM-2007 · 🔴 un técnico recibe 403 y no llega a borrar nada',
  },
  {
    // Sin borrar las fotos, quedan bytes huérfanos en `attachments` (T4 dice «con sus fotos»).
    fichero: 'src/modules/jobs/domain/borradoTrabajo.ts',
    de: "const fotos = await tx.attachment.deleteMany({ where: { merchantId, entityType: 'job', entityId: id } });",
    a: 'const fotos = { count: 0 };',
    cae: 'SCRUM-2007 · 🔴 un trabajo vacío: fotos fuera (con el comercio), trabajo fuera (con el comercio) y su rastro, en ese orden',
  },
];

const VACIO = { quoteId: null, totalCobrado: '0.00' };

/** Un cliente de mentira: `$transaction(fn)` llama a `fn(tx)`; `tx` anota y contesta lo que se le diga. */
function banco({ existe = true, job = VACIO, adicionales = 0, partes = 0, albaranes = 0, gastos = 0, fotos = 2 } = {}) {
  const llamadas = [];
  const anota = (nombre, valor) => async (args) => { llamadas.push({ nombre, args }); return valor; };
  // Cualquier modelo que el código toque sin estar aquí revienta con su nombre: así se ve si alguien
  // empieza a leer o escribir FACTURAS desde esta puerta (regla 29).
  const tx = new Proxy({
    $queryRaw: anota('$queryRaw', existe ? [{ id: 7 }] : []),
    job: { findFirst: anota('job.findFirst', job), deleteMany: anota('job.deleteMany', { count: 1 }) },
    quote: { count: anota('quote.count', adicionales) },
    parteTrabajo: { count: anota('parteTrabajo.count', partes) },
    albaran: { count: anota('albaran.count', albaranes) },
    expense: { count: anota('expense.count', gastos) },
    attachment: { deleteMany: anota('attachment.deleteMany', { count: fotos }) },
    auditLog: { create: anota('auditLog.create', { id: 1 }) },
  }, { get: (t, k) => { if (k in t || typeof k === 'symbol' || k === 'then') return t[k]; throw new Error(`modelo no esperado: tx.${String(k)}`); } });
  return { cliente: { $transaction: async (fn) => fn(tx) }, llamadas, nombres: () => llamadas.map((l) => l.nombre) };
}

const ESCRITURAS = ['attachment.deleteMany', 'job.deleteMany', 'auditLog.create'];

test('SCRUM-2007 · 🔴 el cerrojo: SELECT … FOR UPDATE sobre ESTE trabajo y con el comercio, antes de nada', async () => {
  const b = banco();
  await eliminarTrabajoVacio(3, 7, null, b.cliente);
  assert.equal(b.llamadas[0]?.nombre, '$queryRaw', '🔴 lo primero es el cerrojo');
  const sql = b.llamadas[0].args;
  const texto = (sql?.strings ?? []).join('?');
  assert.match(texto, /FROM "jobs"/, 'control: el cerrojo es sobre la tabla de trabajos');
  assert.match(texto, /FOR UPDATE/, '🔴 sin FOR UPDATE, lo que se confirme en medio no se ve');
  assert.match(texto, /"merchant_id"/, '🔴 el cerrojo lleva el comercio (regla 2)');
  assert.deepEqual(sql.values, [7, 3], 'control: el id y el comercio, en ese orden');
  // Todo lo demás, DESPUÉS del cerrojo.
  assert.ok(b.nombres().slice(1).every((n) => n !== '$queryRaw'), 'un solo cerrojo');
});

test('SCRUM-2007 · 🔴 un trabajo vacío: fotos fuera (con el comercio), trabajo fuera (con el comercio) y su rastro, en ese orden', async () => {
  const b = banco({ fotos: 2 });
  const r = await eliminarTrabajoVacio(3, 7, 41, b.cliente);
  assert.deepEqual(r, { resultado: 'borrado', fotos: 2 });
  const escrituras = b.llamadas.filter((l) => ESCRITURAS.includes(l.nombre));
  assert.deepEqual(escrituras.map((l) => l.nombre), ESCRITURAS, '🔴 las fotos antes que el trabajo, y el rastro al final');
  assert.deepEqual(escrituras[0].args, { where: { merchantId: 3, entityType: 'job', entityId: 7 } },
    '🔴 las fotos de ESTE trabajo y de ESTE comercio (T4: «con sus fotos»)');
  assert.deepEqual(escrituras[1].args, { where: { id: 7, merchantId: 3 } }, '🔴 el DELETE lleva el comercio (regla 2)');
  const datos = escrituras[2].args.data;
  assert.equal(datos.action, 'trabajo_eliminado');
  assert.equal(datos.merchantId, 3);
  assert.equal(datos.teamMemberId, 41, 'el rastro dice QUIÉN lo borró');
  assert.equal(datos.entityType, 'job');
  assert.equal(datos.entityId, 7);
});

const DOCUMENTOS = [
  ['presupuesto original (Job.quoteId)', { job: { quoteId: 55, totalCobrado: '0.00' } }, 'presupuesto'],
  ['presupuesto adicional (Quote.jobId)', { adicionales: 1 }, 'presupuesto'],
  ['parte (ParteTrabajo.jobId)', { partes: 1 }, 'parte'],
  ['albarán (Albaran.jobId)', { albaranes: 1 }, 'albaran'],
  ['gasto ligado (Expense.jobId)', { gastos: 1 }, 'gasto'],
  ['cobro (Job.totalCobrado > 0)', { job: { quoteId: null, totalCobrado: '0.01' } }, 'cobro'],
];

test('SCRUM-2007 · 🔴 cada documento de la lista cerrada, SOLO, basta para frenar el borrado (y no se escribe nada)', async () => {
  for (const [nombre, opciones, esperado] of DOCUMENTOS) {
    const b = banco(opciones);
    const r = await eliminarTrabajoVacio(3, 7, null, b.cliente);
    assert.deepEqual(r, { resultado: 'con_documentos', documentos: [esperado] }, `🔴 ${nombre}: no frena`);
    const escritas = b.nombres().filter((n) => ESCRITURAS.includes(n));
    assert.deepEqual(escritas, [], `🔴 ${nombre}: se escribió ${escritas.join(', ')} antes de frenar`);
  }
  // Control positivo: los seis a la vez, y el orden fijo de la lista.
  const todo = banco({ job: { quoteId: 55, totalCobrado: '10.00' }, partes: 2, albaranes: 1, gastos: 3 });
  const r = await eliminarTrabajoVacio(3, 7, null, todo.cliente);
  assert.deepEqual(r.documentos, ['presupuesto', 'parte', 'albaran', 'gasto', 'cobro']);
});

test('SCRUM-2007 · 🔴 regla 29: la factura llega solo por presupuesto, parte, albarán o gasto; esta puerta frena antes y JAMÁS toca `invoice`', async () => {
  // `Invoice` no tiene columna hacia el trabajo (medido en schema.prisma): `Invoice.quoteId`,
  // `ParteTrabajo.invoiceId`, `Albaran.invoiceId` y el gasto facturado. Cada una de esas vías es un
  // documento de la lista, así que un trabajo facturado sale siempre `con_documentos`. Y el doble de
  // `tx` revienta si el código pide `tx.invoice`: esta puerta no lee ni escribe facturas.
  for (const opciones of [{ job: { quoteId: 55, totalCobrado: '121.00' } }, { partes: 1 }, { albaranes: 1 }, { gastos: 1 }]) {
    const b = banco(opciones);
    const r = await eliminarTrabajoVacio(3, 7, null, b.cliente);
    assert.equal(r.resultado, 'con_documentos');
    assert.ok(!b.nombres().some((n) => n.startsWith('invoice')), '🔴 esta puerta ha tocado una factura');
  }
});

test('SCRUM-2007 · de otro comercio o inexistente: «no_existe», y no se cuenta ni se escribe nada', async () => {
  const b = banco({ existe: false });
  const r = await eliminarTrabajoVacio(3, 7, null, b.cliente);
  assert.deepEqual(r, { resultado: 'no_existe' });
  assert.deepEqual(b.nombres(), ['$queryRaw']);
});

// SCRUM-2007c · T5 pierde «Puedes archivarlo.»: archivar no existe (sin `Job.archivedAt`, sin ruta ni
// pestaña), y el 409 le ofrecía al usuario una acción que no puede hacer. Firmado por el orquestador con la
// delegación general (SCRUM-1656) en SCRUM-2007 c.23846, 21-dic-2026. Cuando archivar exista, la frase
// vuelve con su propio cambio.
test('SCRUM-2007 · el texto del 409 es T5, LITERAL (firmado: SCRUM-2006 c.23354, sin archivar desde SCRUM-2007 c.23846)', () => {
  assert.equal(COPY_TRABAJO_CON_DOCUMENTOS, 'Este trabajo ya tiene documentos y no se puede eliminar.');
  // Ninguna versión de T5 puede ofrecer archivar mientras archivar no exista: ni con esta frase ni con otra.
  assert.doesNotMatch(COPY_TRABAJO_CON_DOCUMENTOS, /archiv/i, '🔴 T5 promete archivar, y archivar no existe');
});

// ── La puerta del rol, sobre el router compilado (sin banco: el 403 sale antes de tocar la base) ──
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

// El `req` de sesión lo arma `reqDeSesion` (SCRUM-1344): rol y comercio juntos, como `requireAuth`.
const ENRUTADO = { method: 'DELETE', url: '/7', originalUrl: '/admin/jobs/7', headers: {}, params: {} };

test('SCRUM-2007 · 🔴 un técnico recibe 403 y no llega a borrar nada', async () => {
  const r = await pedirAlRouter(reqDeSesion({ rol: 'tecnico', merchantId: 3, teamMemberId: 41, ...ENRUTADO }));
  assert.equal(r.statusCode, 403, `🔴 el técnico no recibe 403 (${r.statusCode})`);
  assert.equal(r.cuerpo?.required_role, 'admin');
});

test('SCRUM-2007 · control: la ruta EXISTE en el router (un 404 de «no hay ruta» no es un 403)', async () => {
  const r = await pedirAlRouter(reqDeSesion({ rol: 'tecnico', merchantId: 3, ...ENRUTADO, method: 'GET' }));
  assert.equal(r.statusCode, 'next', 'un GET no casa: el router pasa al siguiente');
  const capas = router.stack.filter((l) => l.route?.path === '/:id' && l.route.methods?.delete);
  assert.equal(capas.length, 1, 'DELETE /:id montado una vez');
});
