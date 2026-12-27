// tests/scrum2198m-postgres.test.mjs — SCRUM-2198m
//
// Traer instalaciones de un Excel contra un Postgres DESECHABLE (`LIBRO_PG_URL`): dos personas a la vez no duplican, un
// fallo a mitad no deja nada, deshacer quita solo lo suyo y 2.500 filas caben. Todos los datos son inventados.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';
import { xlsxDe } from './_xlsx-de-prueba.mjs';

const requiere = createRequire(import.meta.url);

/** Piden el banco: no las ve el meta-guard. Se corren a mano con `LIBRO_PG_URL`. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${INSTALACIONES_LOCK_NS}::int, ${merchantId}::int)`;\n', a: '', cae: 'dos a la vez' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'conCerrojo(merchantId, (tx: Prisma.TransactionClient) => importar(tx, merchantId, plan, ctx))', a: 'importar(prisma as unknown as Prisma.TransactionClient, merchantId, plan, ctx)', cae: 'un fallo a mitad' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '    const deAqui = { merchantId, importLote: lote, createdAt: alta, updatedAt: alta };', a: '    const deAqui = { merchantId, importLote: lote };', cae: 'deshacer' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'i.import_lote, i.created_at, i.updated_at\n', a: 'i.import_lote, now(), now()\n', cae: 'dos a la vez' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '      ORDER BY d.orden', a: '      ORDER BY d.orden DESC', cae: 'dos a la vez' },
];

const cargar = () => import('../dist/core/db/prisma.js');
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

/** Una empresa con su cliente y sus dos listas, y la ruta servida. */
async function conEmpresa(hacer) {
  const { prisma } = await cargar();
  const express = requiere('express');
  const router = requiere('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
  const app = express();
  app.use(express.json({ limit: '2mb' })); // el tope de verdad (`app.ts`)
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: Number(req.headers['x-empresa']) })); next(); });
  app.use('/admin/maintenance', router);
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const sello = `${process.pid}-${Date.now()}`;
  try {
    await withMerchant(prisma, { name: 'QA 2198m', email: `qa-2198m-${sello}@test.local`, country: 'ES', flags: { MAINTENANCE_ENABLED: true } }, async (m) => {
      const pedir = (metodo, ruta, cuerpo) => new Promise((ok, ko) => {
        const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance${ruta}`, method: metodo, agent: false,
          headers: { 'content-type': 'application/json', 'x-empresa': String(m.id) } }, (res) => {
          const trozos = [];
          res.on('data', (c) => trozos.push(c));
          res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
        });
        pet.on('error', ko);
        pet.end(metodo === 'GET' ? undefined : JSON.stringify(cuerpo ?? {}));
      });
      const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente Inventado' } });
      for (const clave of ['alarma_anual', 'alarma_trimestral']) assert.equal((await pedir('POST', '/listas', { clave })).status, 201);
      const vista = async (fichero) => { const v = await pedir('POST', '/import/analizar', { fichero }); assert.equal(v.status, 200, JSON.stringify(v.cuerpo)); return { fichero, huella: v.cuerpo.huella, mapeo: v.cuerpo.mapeo, v: v.cuerpo }; };
      const ejecutar = ({ fichero, huella, mapeo }) => pedir('POST', '/import/ejecutar', { fichero, huella, mapeo });
      const suyo = { where: { merchantId: m.id } };
      const cuantos = async () => [await prisma.equipment.count({ where: { merchantId: m.id, parentId: null } }), await prisma.equipment.count({ where: { merchantId: m.id, parentId: { not: null } } }), await prisma.maintenancePlan.count(suyo)];
      await hacer({ prisma, m, cliente, pedir, vista, ejecutar, cuantos, suyo });
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}
const b64 = (...filas) => Buffer.from(filas.join('\n'), 'utf8').toString('base64');
const FICHERO = b64('Cliente;Alarma;Última revisión;Periodicidad;Detectores', 'Cliente Inventado;Una;15/03/2026;anual;PIR 1, PIR 2', 'Cliente Inventado;Dos;15/03/2026;trimestral;Sirena');

test('CONTRA POSTGRES: dos a la vez no duplican, y otra vez el mismo fichero tampoco; ni avisos, ni presupuestos, ni trabajos',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, m, cliente, vista, ejecutar, cuantos, suyo }) => {
  const visto = await vista(FICHERO);
  // Tres a la vez, con todo por crear: uno las crea y los otros las encuentran.
  const tres = await Promise.all([1, 2, 3].map(() => ejecutar(visto)));
  assert.deepEqual(tres.map((r) => [r.status, r.cuerpo.recuento?.creadas]).sort((x, y) => y[1] - x[1]), [[200, 2], [200, 0], [200, 0]]);
  assert.equal((await ejecutar(visto)).cuerpo.recuento.creadas, 0);
  assert.deepEqual(await cuantos(), [2, 3, 2]);
  // Otra persona tiene el cerrojo (1759) y «Tres» puesta a mano SIN confirmar; llega un Excel que también la trae. Sin
  // esperar no la vería, y no hay índice que lo pare: la puesta a mano no lleva referencia.
  const conTres = await vista(b64('Cliente;Alarma', 'Cliente Inventado;Tres'));
  let elExcel;
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(1759::int, ${m.id}::int)`;
    await tx.equipment.create({ data: { merchantId: m.id, customerId: cliente.id, type: 'Alarma', name: 'Tres' } });
    elExcel = ejecutar(conTres);
    await Promise.race([elExcel, new Promise((ok) => setTimeout(ok, 3000))]);
  }, { timeout: 15000 });
  assert.deepEqual([(await elExcel).cuerpo.recuento.creadas, await cuantos()], [0, [3, 3, 2]], '🔴 no ha esperado: está dos veces');
  const detectores = await prisma.equipment.findMany({ where: { merchantId: m.id, parentId: { not: null } }, orderBy: { id: 'asc' } });
  const suInstalacion = await prisma.equipment.findFirst({ where: { merchantId: m.id, name: 'Una' } });
  assert.deepEqual(detectores.map((d) => [d.name, d.type, d.customerId]), [['PIR 1', 'Detector', cliente.id], ['PIR 2', 'Detector', cliente.id], ['Sirena', 'Sirena', cliente.id]]);
  assert.deepEqual([detectores[0].parentId, detectores[0].importLote, +detectores[0].createdAt, +detectores[0].updatedAt], [suInstalacion.id, suInstalacion.importLote, +suInstalacion.createdAt, +suInstalacion.createdAt]);
  const planes = await prisma.maintenancePlan.findMany({ ...suyo, orderBy: { id: 'asc' } });
  assert.deepEqual(planes.map((p) => [p.proposeQuote, p.nextDueAt.toISOString(), p.lastDoneOn.toISOString().slice(0, 10)]), [[false, '2027-03-15T11:00:00.000Z', '2026-03-15'], [false, '2026-06-15T10:00:00.000Z', '2026-03-15']]);
  const nada = await Promise.all(['quote', 'job', 'invoice', 'charge', 'whatsAppMessage', 'emailMessage', 'customerEvent'].map((t) => prisma[t].count(suyo)));
  assert.deepEqual(nada, Array(7).fill(0));
  assert.equal(await prisma.customer.count(suyo), 1);
}));

test('CONTRA POSTGRES: un fallo a mitad no deja medio lote',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, m, vista, ejecutar, cuantos }) => {
  const visto = await vista(FICHERO);
  // Lo último que se escribe son los planes: la base los rechaza, con las instalaciones y los detectores ya puestos.
  await prisma.$executeRawUnsafe(`ALTER TABLE maintenance_plans ADD CONSTRAINT qa_2198m CHECK (merchant_id <> ${m.id}) NOT VALID`);
  try {
    assert.deepEqual([(await ejecutar(visto)).status, await cuantos()], [500, [0, 0, 0]]);
  } finally { await prisma.$executeRawUnsafe('ALTER TABLE maintenance_plans DROP CONSTRAINT qa_2198m'); }
  assert.equal((await ejecutar(visto)).cuerpo.recuento.creadas, 2, 'y después entra entero');
}));

test('CONTRA POSTGRES: si se acaba el tiempo a medias de escribir, no queda nada y se dice; después entra entero',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, m, vista, ejecutar, cuantos, pedir }) => {
  const visto = await vista(FICHERO);
  // Con las instalaciones y los detectores ya puestos, la base tarda más de los 5 s en poner los planes.
  await prisma.$executeRawUnsafe(`CREATE FUNCTION qa_2198m_lenta() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.merchant_id = ${m.id} THEN PERFORM pg_sleep(3); END IF; RETURN NEW; END $$`);
  await prisma.$executeRawUnsafe('CREATE TRIGGER qa_2198m_lenta BEFORE INSERT ON maintenance_plans FOR EACH ROW EXECUTE FUNCTION qa_2198m_lenta()');
  try {
    const r = await ejecutar(visto);
    assert.deepEqual([r.status, r.cuerpo], [503, { error: 'tiempo_agotado' }]);
  } finally { await prisma.$executeRawUnsafe('DROP FUNCTION qa_2198m_lenta() CASCADE'); }
  assert.deepEqual([await cuantos(), (await pedir('GET', '/import/lotes')).cuerpo], [[0, 0, 0], { lotes: [] }]);
  const { lote } = (await ejecutar(visto)).cuerpo;
  const [suyo] = (await pedir('GET', '/import/lotes')).cuerpo.lotes;
  assert.deepEqual([suyo.lote, suyo.instalaciones, suyo.detectores, suyo.planes], [lote, 2, 3, 2]);
}));

test('CONTRA POSTGRES: deshacer quita solo lo del lote sin usar; con visita o editado, se queda; y luego se puede volver a traer',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, cliente, pedir, vista, ejecutar, cuantos, suyo }) => {
  const amano = (await pedir('POST', '/instalaciones', { customerId: cliente.id, type: 'Alarma', name: 'A mano' })).cuerpo;
  const visto = await vista(b64('Cliente;Alarma;Última revisión;Periodicidad;Detectores', ...['Libre', 'Con visita', 'Editada', 'Fecha movida'].map((n) => `Cliente Inventado;${n};15/03/2026;anual;PIR`)));
  const { lote, filas } = (await ejecutar(visto)).cuerpo;
  const [libre, visita, editada, movida] = filas.filter((f) => f.estado === 'creada').map((f) => f.instalacionId);
  const planDe = async (equipmentId) => (await prisma.maintenancePlan.findFirst({ where: { equipmentId } })).id;
  assert.equal((await pedir('GET', `/import/lote/${lote}/previa`)).cuerpo.seQuitan.length, 4, 'CONTROL: recién traído, se quita todo');
  assert.equal((await pedir('POST', `/planes/${await planDe(visita)}/visitas`, { scheduledAt: '2027-01-12T09:00:00+01:00', assignedUserIds: [] })).status, 201);
  assert.equal((await pedir('PUT', `/instalaciones/${editada}`, { brand: 'Otra' })).status, 200);
  assert.equal((await pedir('PUT', `/planes/${await planDe(movida)}`, { nextDueOn: '2027-05-01' })).status, 200);
  const r = (await pedir('POST', `/import/lote/${lote}/deshacer`)).cuerpo;
  assert.deepEqual([r.seQuitan, r.seQuedan.map((q) => [q.id, ...q.motivos])], [[{ id: libre, name: 'Libre', detectores: 1, planes: 1 }], [[visita, 'tiene_trabajos'], [editada, 'editada'], [movida, 'editada']]]);
  assert.deepEqual(await cuantos(), [4, 3, 3]);
  assert.ok(await prisma.equipment.findFirst({ where: { id: amano.id } }), '🔴 ha quitado una puesta a mano');
  assert.equal(await prisma.job.count(suyo), 1);
  assert.deepEqual((await ejecutar(visto)).cuerpo.recuento, { entrada: 4, creadas: 1, rechazadas: 0, ignoradas: 3 });
}));

test('CONTRA POSTGRES: todo de UN cliente que ya tiene miles, con su sitio cada una, también cabe en los 5 s',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async (t) => conEmpresa(async ({ prisma, m, cliente, vista, ejecutar, cuantos }) => {
  await prisma.customerSite.createMany({ data: Array.from({ length: 2499 }, (_, i) => ({ merchantId: m.id, customerId: cliente.id, name: `Tienda ${i}`, address: `Calle Falsa ${i}` })) });
  // El mismo nombre en todas: lo que las distingue es el contrato. Es lo que más obliga a comparar.
  const tanda = (letra) => vista(b64('Cliente;Sitio;Alarma;Nº contrato', ...Array.from({ length: 2499 }, (_, i) => `Cliente Inventado;Tienda ${i};Alarma;${letra}-${i}`)));
  for (const [antes, letra] of ['A', 'B'].entries()) {
    const visto = await tanda(letra), t0 = performance.now();
    const r = await ejecutar(visto);
    t.diagnostic(`tanda ${letra}: ${Math.round(performance.now() - t0)} ms`);
    assert.deepEqual([r.status, r.cuerpo.recuento?.creadas, (await cuantos())[0]], [200, 2499, 2499 * (antes + 1)]);
  }
}));

test('CONTRA POSTGRES: el fichero más grande que se admite, 2.500 filas y 15.000 detectores',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async (t) => conEmpresa(async ({ prisma, m, vista, ejecutar, cuantos, pedir }) => {
  await prisma.customer.createMany({ data: Array.from({ length: 2500 }, (_, i) => ({ merchantId: m.id, name: `Comercio inventado ${i}` })) });
  const libro = await xlsxDe([[1, ['Cliente', 'Dirección', 'Alarma', 'Nº serie', 'Última revisión', 'Periodicidad', 'Detectores']],
    ...Array.from({ length: 2499 }, (_, i) => [i + 2, [`Comercio inventado ${i}`, `Calle Falsa ${i}`, 'Central', `S-${i}`, 46096, i % 2 ? 'anual' : 'trimestral', '5 PIR; Sirena']])]);
  const reloj = async (que, f) => { const t0 = performance.now(); const r = await f(); t.diagnostic(`${que}: ${Math.round(performance.now() - t0)} ms`); return r; };
  const visto = await reloj(`analizar 2.500 filas (${Math.round(libro.length / 1024)} KB)`, () => vista(libro.toString('base64')));
  assert.deepEqual(visto.v.crear, { instalaciones: 2499, detectores: 14994, planes: 2499 });
  const r = await reloj('ejecutar', () => ejecutar(visto));
  assert.equal(r.status, 200, JSON.stringify(r.cuerpo).slice(0, 300));
  assert.deepEqual(await cuantos(), [2499, 14994, 2499]);
  assert.equal((await reloj('ejecutar otra vez', () => ejecutar(visto))).cuerpo.recuento.creadas, 0);
  assert.equal((await reloj('deshacer', () => pedir('POST', `/import/lote/${r.cuerpo.lote}/deshacer`))).cuerpo.seQuitan.length, 2499);
  assert.deepEqual(await cuantos(), [0, 0, 0]);
}));
