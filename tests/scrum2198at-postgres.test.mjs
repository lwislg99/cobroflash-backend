// tests/scrum2198at-postgres.test.mjs — SCRUM-2198at
//
// Una lista propia contra un Postgres DESECHABLE (`LIBRO_PG_URL`): dos envíos a la vez, el tope con dos a la vez, y el recorrido
// entero por las rutas de verdad, del Excel al PDF firmado. Todos los datos son inventados.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';
import { firmaDePrueba } from './_imagenes-de-prueba.mjs';

const requiere = createRequire(import.meta.url);

/** Piden el banco: no las ve el meta-guard. Se corren a mano con `LIBRO_PG_URL`. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${COPIA_DE_LISTA_LOCK_NS}::int, ${merchantId}::int)`;\n', a: '', cae: 'a la vez' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '(l.items as PuntoDeLista[]).map((p) => [p.id, p.seccion, p.texto, p.ambito]),', a: 'l.items,', cae: 'a la vez' },
  { fichero: 'src/modules/jobs/infra/partePdfLista.ts', de: 'if (conNorma && l.lista.norma) {', a: 'if (conNorma) {', cae: 'del Excel al PDF' },
];

let prisma; let srv;
before(async () => {
  if (!URL_BANCO) return;
  ({ prisma } = await import('../dist/core/db/prisma.js'));
  const express = requiere('express');
  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: Number(req.headers['x-empresa']) })); next(); });
  app.use('/admin/maintenance', requiere('../dist/modules/maintenance/app/routes/maintenance.routes.js').default);
  app.use('/admin/partes', requiere('../dist/modules/jobs/app/routes/partes.routes.js').default);
  srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
});
after(async () => {
  if (!URL_BANCO) return;
  await new Promise((ok) => srv.close(ok));
  await prisma.$disconnect();
});

const pedir = (empresa, metodo, ruta, cuerpo) => new Promise((ok, ko) => {
  const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin${ruta}`, method: metodo, agent: false,
    headers: { 'content-type': 'application/json', 'x-empresa': String(empresa) } }, (res) => {
    const trozos = [];
    res.on('data', (c) => trozos.push(c));
    res.on('end', () => { const b = Buffer.concat(trozos); ok({ status: res.statusCode, cuerpo: /json/.test(res.headers['content-type']) ? JSON.parse(b.toString('utf8')) : b }); });
  });
  pet.on('error', ko);
  pet.end(cuerpo && JSON.stringify(cuerpo));
});
const bien = async (promesa, status = 200) => { const r = await promesa; assert.equal(r.status, status, JSON.stringify(r.cuerpo)); return r.cuerpo; };
let serie = 0;
const conEmpresa = (fn) => {
  const sello = `${process.pid}-${Date.now()}-${serie += 1}`;
  return withMerchant(prisma, { name: `QA 2198at ${sello}`, email: `qa-2198at-${sello}@test.local`, country: 'ES', flags: { MAINTENANCE_ENABLED: true } }, fn);
};
/** Los textos del PDF, uno por línea. */
function leer(pdf) {
  const crudo = pdf.toString('latin1');
  const dec = new TextDecoder('windows-1252');
  let todo = '';
  for (let i = 0; (i = crudo.indexOf('stream\n', i)) !== -1;) {
    const fin = crudo.indexOf('\nendstream', i + 7);
    let dentro = '';
    try { dentro = zlib.inflateSync(pdf.subarray(i + 7, fin)).toString('latin1'); } catch { /* una imagen */ }
    for (const m of dentro.matchAll(/\[([^\]]*)\]\s*TJ/g)) todo += `${dec.decode(Buffer.from([...m[1].matchAll(/<([0-9a-fA-F]*)>/g)].map((h) => h[1]).join(''), 'hex'))}\n`;
    i = fin + 10;
  }
  return todo;
}

const NUEVA = {
  name: 'Mi lista de prueba', intervalMonths: 12, maxIntervalMonths: 13,
  items: [{ id: 'limpieza', seccion: 'Bloque inventado', texto: 'Se ha limpiado', ambito: 'instalacion' }, { id: 'aparato', seccion: 'Aparatos', texto: 'Responde al probarlo', ambito: 'elemento' }],
};
const crear = (m, cuerpo = {}) => pedir(m.id, 'POST', '/maintenance/listas/propias', { ...NUEVA, ...cuerpo });
const EXCEL = Buffer.from('Cliente;Alarma;Última revisión;Periodicidad;Detectores\nCliente Inventado;Central;15/03/2026;anual;PIR 1, PIR 2', 'utf8').toString('base64');

test('CONTRA POSTGRES: el mismo envío a la vez da una lista, y con una plaza libre dos a la vez no pasan de veinte',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa((a) => conEmpresa(async (b) => {
  const cuantas = (m) => prisma.maintenanceChecklist.count({ where: { merchantId: m.id } });
  /** Sin depender de la suerte: alguien tiene el cerrojo (1758) y su lista escrita SIN confirmar; llega la otra petición. */
  const mientras = async (data, pedirla) => {
    let r;
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(1758::int, ${a.id}::int)`;
      await tx.maintenanceChecklist.create({ data: { merchantId: a.id, ...NUEVA, ...data } });
      r = pedirla();
      await Promise.race([r, new Promise((ok) => setTimeout(ok, 700))]);
    });
    return r;
  };
  const reintento = await mientras({}, () => crear(a));
  assert.deepEqual([reintento.status, await cuantas(a)], [200, 1], '🔴 el mismo envío ha creado dos');
  const tres = await Promise.all([1, 2, 3].map(() => crear(a, { name: 'Tres veces' })));
  assert.deepEqual([tres.map((r) => r.status).sort(), new Set(tres.map((r) => r.cuerpo.id)).size, await cuantas(a)], [[200, 200, 201], 1, 2]);

  for (let i = 3; i <= 19; i++) await bien(crear(a, { name: `Lista ${i}` }), 201);
  const sobra = await mientras({ name: 'La veinte' }, () => crear(a, { name: 'La veintiuna' }));
  assert.deepEqual([sobra.status, sobra.cuerpo, await cuantas(a)], [409, { error: 'demasiadas_listas', details: { max: 20 } }, 20], '🔴 han pasado de veinte');
  assert.deepEqual((await bien(pedir(b.id, 'GET', '/maintenance/listas'))).listas, [], '🔴 B ve las listas de A');
  assert.equal((await crear(b)).status, 201, 'el tope es de cada empresa');
  assert.deepEqual([await cuantas(a), await cuantas(b)], [20, 1]);
})));

test('CONTRA POSTGRES: una lista propia va del Excel al PDF firmado, y el papel no nombra ninguna norma',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa((a) => conEmpresa(async (b) => {
  const cliente = await prisma.customer.create({ data: { merchantId: a.id, name: 'Cliente Inventado' } });
  const lista = await bien(crear(a), 201);

  /** De una revisión puesta en la agenda a su papel, por las rutas. */
  async function hastaElPapel(plan) {
    const visita = await bien(pedir(a.id, 'POST', `/maintenance/planes/${plan.id}/visitas`, { scheduledAt: '2027-01-12T09:00:00+01:00', assignedUserIds: [] }), 201);
    const job = await prisma.job.findFirst({ where: { merchantId: a.id, maintenancePlanId: plan.id }, select: { id: true } });
    assert.ok(job, `CIEGO: la visita no ha creado su trabajo (${JSON.stringify(visita)})`);
    const parte = await bien(pedir(a.id, 'POST', '/partes', { jobId: job.id }), 201);
    await bien(pedir(a.id, 'PATCH', `/partes/${parte.id}`, { checklist: { respuestas: parte.checklist.casillas.map((c) => ({ ...c, resultado: 'bien', nota: null, fotos: [] })), piezas: [] } }));
    const { huella } = await bien(pedir(a.id, 'GET', `/partes/${parte.id}`));
    await bien(pedir(a.id, 'POST', `/partes/${parte.id}/firmar-tecnico`, { signatureData: firmaDePrueba('Teo'), firmadoTecnicoNombre: 'Teo', huella }));
    return { parte, papel: leer(await bien(pedir(a.id, 'GET', `/partes/${parte.id}/pdf`))), job: await prisma.job.findUnique({ where: { id: job.id } }) };
  }

  const v = await bien(pedir(a.id, 'POST', '/maintenance/import/analizar', { fichero: EXCEL }));
  assert.deepEqual(v.faltanListas, []);
  assert.equal((await bien(pedir(a.id, 'POST', '/maintenance/import/ejecutar', { fichero: EXCEL, huella: v.huella, mapeo: v.mapeo }))).recuento.creadas, 1);
  const plan = await prisma.maintenancePlan.findFirst({ where: { merchantId: a.id } });
  assert.deepEqual([plan.checklistId, plan.title, plan.intervalMonths, plan.maxIntervalMonths], [lista.id, 'Mi lista de prueba', 12, 13]);

  const propia = await hastaElPapel(plan);
  assert.deepEqual([propia.parte.checklist.nombre, propia.parte.checklist.casillas.length], ['Mi lista de prueba', 3], 'un punto, y otro por cada uno de los dos detectores');
  assert.notEqual(propia.job.maintenanceCompletedOn, null, 'contestada entera y firmada, está hecha');
  const despues = await prisma.maintenancePlan.findUnique({ where: { id: plan.id } });
  assert.ok(despues.nextDueAt > plan.nextDueAt, 'la próxima se ha movido');
  for (const texto of ['Mi lista de prueba', 'Bloque inventado', 'Se ha limpiado', 'Responde al probarlo']) assert.ok(propia.papel.includes(texto), `🔴 no sale «${texto}» en el papel`);
  assert.doesNotMatch(propia.papel, /Norma de referencia|INT\/316/, '🔴 el papel de una lista propia nombra una norma');

  // CONTROL: con la copia de YaQu, por el mismo camino, sí sale. Y así se sabe que se está leyendo.
  const copia = await bien(pedir(a.id, 'POST', '/maintenance/listas', { clave: 'alarma_trimestral' }), 201);
  const otra = await bien(pedir(a.id, 'POST', '/maintenance/instalaciones', { customerId: cliente.id, type: 'Alarma', name: 'Otra' }), 201);
  const conNorma = await hastaElPapel(await bien(pedir(a.id, 'POST', '/maintenance/planes', { equipmentId: otra.id, checklistId: copia.id, nextDueOn: '2027-01-10' }), 201));
  assert.match(conNorma.papel, /Norma de referencia/);

  // B no puede colgar la lista de A de una instalación suya.
  const suyo = await prisma.customer.create({ data: { merchantId: b.id, name: 'Cliente de B' } });
  const deB = await bien(pedir(b.id, 'POST', '/maintenance/instalaciones', { customerId: suyo.id, type: 'Alarma', name: 'La de B' }), 201);
  const ajena = await pedir(b.id, 'POST', '/maintenance/planes', { equipmentId: deB.id, checklistId: lista.id, nextDueOn: '2027-01-10' });
  assert.deepEqual([ajena.status, ajena.cuerpo.error], [404, 'checklist_not_found']);
  assert.equal(await prisma.maintenancePlan.count({ where: { merchantId: b.id } }), 0);
  // Nada automático por el camino.
  for (const tabla of ['quote', 'invoice', 'charge', 'whatsAppMessage', 'emailMessage']) assert.equal(await prisma[tabla].count({ where: { merchantId: a.id } }), 0, tabla);
})));
