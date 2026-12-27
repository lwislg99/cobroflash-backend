// tests/scrum2198g-revision-postgres.test.mjs — SCRUM-2198g
//
// Una revisión entera contra un Postgres DESECHABLE (`LIBRO_PG_URL`): primera visita, local cerrado, segunda visita con
// lo que falta, próxima fecha, y dos visitas firmadas A LA VEZ. Los cerrojos los pone el motor: un doble no lo prueba.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';
import { firmaDePrueba, png } from './_imagenes-de-prueba.mjs';

const requiere = createRequire(import.meta.url);

/** Piden el banco: no las ve el meta-guard. Se corren a mano con `LIBRO_PG_URL`. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: '  await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "jobs" WHERE "id" = ${jobId} AND "merchant_id" = ${merchantId} FOR NO KEY UPDATE`);\n', a: '', cae: 'a la vez' },
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: 'where: { ...suTrabajo, maintenanceCompletedOn: null }, data', a: 'where: suTrabajo, data', cae: 'a la vez' },
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: 'where: { merchantId, jobId, firmadoTecnicoAt: { not: null } }', a: 'where: { merchantId, jobId }', cae: 'local cerrado' },
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: 'if (!revisionCompleta(lista, visitas)) return firmado;', a: 'if (false && !revisionCompleta(lista, visitas)) return firmado;', cae: 'local cerrado' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'where: { id: job.maintenancePlanId, merchantId }', a: 'where: { id: job.maintenancePlanId }', cae: 'otra empresa' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'v.firmadoTecnicoAt ? listaDelParte(v)', a: 'true ? listaDelParte(v)', cae: 'local cerrado' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'const primera = visitas.map(listaDelParte).find((l) => l !== null);', a: 'const primera = null as ListaDelParte | null;', cae: 'local cerrado' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'if (!v.valor.respuestas.every(', a: 'if (false && !v.valor.respuestas.every(', cae: 'local cerrado' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: "entityType: 'parte', entityId: parte.id }", a: "entityType: 'parte' }", cae: 'fotos' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "if (parte.estado === 'borrador' && usaLaFoto(", a: "if (parte.estado === 'nunca' && usaLaFoto(", cae: 'fotos' },
];

const cargar = () => import('../dist/core/db/prisma.js');
let prisma; let srv;
before(async () => {
  if (!URL_BANCO) return;
  ({ prisma } = await cargar());
  const express = requiere('express');
  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: Number(req.headers['x-empresa']) })); next(); });
  app.use('/admin/partes', requiere('../dist/modules/jobs/app/routes/partes.routes.js').default);
  srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
});
after(async () => {
  if (!URL_BANCO) return;
  await new Promise((ok) => srv.close(ok));
  await prisma.$disconnect();
});

const pedir = (empresa, metodo, ruta, cuerpo) => new Promise((ok, ko) => {
  const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/partes${ruta}`, method: metodo, agent: false,
    headers: { 'content-type': 'application/json', 'x-empresa': String(empresa) } }, (res) => {
    const trozos = [];
    res.on('data', (c) => trozos.push(c));
    res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
  });
  pet.on('error', ko);
  pet.end(cuerpo && JSON.stringify(cuerpo));
});
const bien = async (promesa, status = 200) => { const r = await promesa; assert.equal(r.status, status, JSON.stringify(r.cuerpo)); return r.cuerpo; };

const ITEMS = [
  { id: 'red', seccion: 'Alimentación', texto: 'Llega corriente', ambito: 'instalacion' },
  { id: 'probado', seccion: 'Detectores', texto: 'Probado', ambito: 'elemento' },
  { id: 'sirena', seccion: 'Uso', texto: 'Suena', ambito: 'instalacion' },
];
const LINEAS = [{ bloque: 'mano_obra', unds: 1, descripcion: 'Revisión' }];
const dia = (fecha) => fecha?.toISOString().slice(0, 10) ?? null;
const hoyEnMadrid = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
const responder = (casillas, resultado = 'bien') => ({ respuestas: casillas.map((c) => ({ ...c, resultado, nota: null, fotos: [] })), piezas: [] });
let serie = 0;

/** Una empresa con su alarma de dos detectores, su lista, su plan trimestral y el trabajo de la revisión que toca. */
async function conRevision(fn, { flags = { MAINTENANCE_ENABLED: true } } = {}) {
  const sello = `${process.pid}-${Date.now()}-${serie += 1}`;
  await withMerchant(prisma, { name: `QA 2198g ${sello}`, email: `qa-2198g-${sello}@test.local`, country: 'ES', flags }, async (m) => {
    const de = { merchantId: m.id };
    const cliente = await prisma.customer.create({ data: { ...de, name: 'Cliente' } });
    const equipo = (name, parentId = null) => prisma.equipment.create({ data: { ...de, customerId: cliente.id, type: 'alarma', name, parentId, location: `Sitio de ${name}` } });
    const alarma = await equipo('Alarma');
    const [d1, d2] = [await equipo('Detector 1', alarma.id), await equipo('Detector 2', alarma.id)];
    const lista = await prisma.maintenanceChecklist.create({ data: { ...de, name: 'Trimestral', intervalMonths: 3, standardRef: 'Una norma', standardDate: new Date('2020-09-09'), items: ITEMS } });
    const plan = await prisma.maintenancePlan.create({ data: { ...de, customerId: cliente.id, title: 'Alarma', intervalMonths: 3, nextDueAt: new Date('2026-01-15T12:00:00Z'), equipmentId: alarma.id, checklistId: lista.id, proposeQuote: false } });
    const job = await prisma.job.create({ data: { ...de, customerId: cliente.id, maintenancePlanId: plan.id, maintenanceDueOn: new Date('2026-01-15') } });
    const ctx = {
      m, alarma, d1, d2, lista, plan, job,
      abrir: () => bien(pedir(m.id, 'POST', '', { jobId: job.id }), 201),
      guardar: (id, cuerpo) => bien(pedir(m.id, 'PATCH', `/${id}`, cuerpo)),
      ver: (id) => bien(pedir(m.id, 'GET', `/${id}`)),
      firmar: (id, huella) => pedir(m.id, 'POST', `/${id}/firmar-tecnico`, { signatureData: firmaDePrueba('Teo'), firmadoTecnicoNombre: 'Teo', huella }),
      estado: async () => {
        const [j, p] = [await prisma.job.findUnique({ where: { id: job.id } }), await prisma.maintenancePlan.findUnique({ where: { id: plan.id } })];
        return { hecha: dia(j.maintenanceCompletedOn), ultima: dia(p.lastDoneOn), proxima: p.nextDueAt.toISOString(), trabajo: j.status };
      },
    };
    await fn(ctx);
    // Nada automático: ni presupuestos, ni facturas, ni mensajes.
    for (const tabla of ['quote', 'invoice', 'whatsAppMessage']) assert.equal(await prisma[tabla].count({ where: de }), 0, `🔴 ha nacido algo en ${tabla}`);
  });
}
const PENDIENTE = { hecha: null, ultima: null, proxima: '2026-01-15T12:00:00.000Z', trabajo: 'en_curso' };

test('local cerrado: firmado y sigue pendiente; la segunda visita trae solo lo que falta, y al firmarla se completa', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conRevision(async (c) => {
  const p1 = await c.abrir();
  assert.deepEqual([p1.checklist.nombre, p1.checklist.version, p1.checklist.fechaNorma, p1.checklist.instalacion.nombre], ['Trimestral', 1, '2020-09-09', 'Alarma']);
  assert.equal(p1.checklist.casillas.length, 4);
  assert.deepEqual(p1.checklist.elementos.map((e) => e.ubicacion), ['Sitio de Detector 1', 'Sitio de Detector 2']);

  // Con lo que se pudo hacer: la corriente, y un detector que va mal pero sin decir qué le pasa.
  const respuestas = [...responder([{ puntoId: 'red', elementoId: null }]).respuestas, ...responder([{ puntoId: 'probado', elementoId: c.d1.id }], 'mal').respuestas];
  await c.guardar(p1.id, { lineas: LINEAS, checklist: { respuestas, piezas: [{ elementoId: c.d1.id, descripcion: 'Pila', cantidad: 1 }] } });
  const { huella } = await c.ver(p1.id);
  await bien(c.firmar(p1.id, huella));
  assert.deepEqual(await c.estado(), PENDIENTE, '🔴 firmar sin acabar la ha dado por hecha');

  // La empresa edita su lista entre medias: la revisión empezada sigue con la suya.
  await prisma.maintenanceChecklist.update({ where: { id: c.lista.id }, data: { version: 2, items: ITEMS.slice(0, 1) } });
  const p2 = await c.abrir();
  assert.deepEqual(p2.checklist.casillas, [{ puntoId: 'probado', elementoId: c.d1.id }, { puntoId: 'probado', elementoId: c.d2.id }, { puntoId: 'sirena', elementoId: null }]);
  assert.deepEqual([p2.checklist.items.map((i) => i.id), p2.checklist.respuestas, p2.checklist.piezas, p2.checklist.version], [['probado', 'sirena'], [], [], 1]);
  const repetida = await pedir(c.m.id, 'PATCH', `/${p2.id}`, { checklist: responder([{ puntoId: 'red', elementoId: null }]) });
  assert.deepEqual([repetida.status, repetida.cuerpo.error], [400, 'casilla_no_valida'], '🔴 contesta un punto que no es de esta visita');

  // Contestada entera pero SIN firmar no vale: la tercera sigue trayendo lo mismo.
  const ultimo = await c.guardar(p2.id, { checklist: responder(p2.checklist.casillas) }) /* sin material ni horas */;
  assert.deepEqual(ultimo.checklist.faltan, []);
  const p3 = await c.abrir();
  assert.deepEqual(p3.checklist.casillas, p2.checklist.casillas);
  await c.guardar(p3.id, { lineas: LINEAS });
  await bien(c.firmar(p3.id));
  assert.deepEqual(await c.estado(), PENDIENTE, '🔴 ha contado lo de un parte sin firmar');

  await bien(c.firmar(p2.id));
  const hoy = hoyEnMadrid();
  const e = await c.estado();
  assert.deepEqual([e.hecha, e.ultima, e.trabajo], [hoy, hoy, 'en_curso']);
  const [y, m, d] = hoy.split('-').map(Number);
  const tope = new Date(Date.UTC(y, m + 3, 0)).getUTCDate();
  assert.equal(e.proxima.slice(0, 10), new Date(Date.UTC(y, m + 2, Math.min(d, tope))).toISOString().slice(0, 10), '🔴 la próxima no son tres meses');
  assert.equal('checklist' in await c.abrir(), false, 'completa: un parte más de ese trabajo no vuelve a traer la lista');
}));

test('dos visitas firmadas a la vez, media lista cada una: se completa, y una sola vez', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conRevision(async (c) => {
  const [a, b, tarde] = [await c.abrir(), await c.abrir(), await c.abrir()];
  const todas = a.checklist.casillas;
  await c.guardar(a.id, { lineas: LINEAS, checklist: responder(todas.slice(0, 2)) });
  await c.guardar(b.id, { lineas: LINEAS, checklist: responder(todas.slice(2)) });
  await c.guardar(tarde.id, { lineas: LINEAS, checklist: responder(todas) });
  // Sin depender de la suerte: cada firma tarda en confirmarse, así que ninguna ve a la otra salvo que la espere.
  const nombre = `qa_2198g_${c.m.id}`;
  await prisma.$executeRawUnsafe(`CREATE FUNCTION ${nombre}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_sleep(0.7); RETURN NULL; END $$`);
  try {
    await prisma.$executeRawUnsafe(`CREATE CONSTRAINT TRIGGER ${nombre} AFTER UPDATE ON partes_trabajo DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.merchant_id = ${c.m.id}) EXECUTE FUNCTION ${nombre}()`);
    for (const r of await Promise.all([c.firmar(a.id), c.firmar(b.id)])) assert.equal(r.status, 200, JSON.stringify(r.cuerpo));
  } finally { await prisma.$executeRawUnsafe(`DROP FUNCTION ${nombre}() CASCADE`); }
  assert.equal((await c.estado()).hecha, hoyEnMadrid(), '🔴 entre las dos está todo y sigue pendiente');

  // Una firma que llega después de completa no la vuelve a contar: la fecha que se haya puesto a mano se queda.
  await prisma.maintenancePlan.update({ where: { id: c.plan.id }, data: { nextDueAt: new Date('2027-05-01T12:00:00Z') } });
  await bien(c.firmar(tarde.id));
  assert.equal((await c.estado()).proxima, '2027-05-01T12:00:00.000Z', '🔴 la próxima se ha calculado dos veces');
}));

test('el mismo parte firmado dos veces a la vez: una firma, una revisión hecha', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conRevision(async (c) => {
  const p = await c.abrir();
  await c.guardar(p.id, { lineas: LINEAS, checklist: responder(p.checklist.casillas) });
  const { huella } = await c.ver(p.id);
  const r = await Promise.all([c.firmar(p.id, huella), c.firmar(p.id, huella)]);
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 409]);
  assert.equal((await c.estado()).hecha, hoyEnMadrid());
}));

test('las fotos de un punto: solo las de ese parte, con su huella dentro de lo firmado, y no se quitan por debajo', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conRevision(async (c) => {
  const [p, otro] = [await c.abrir(), await c.abrir()];
  const bytes = png();
  const subir = async (id) => (await bien(pedir(c.m.id, 'POST', `/${id}/fotos`, { mime: 'image/png', data: bytes.toString('base64') }), 201)).attachmentId;
  const [suya, ajena] = [await subir(p.id), await subir(otro.id)];
  const con = (fotos) => ({ respuestas: [{ puntoId: 'red', elementoId: null, resultado: 'mal', nota: 'Sin luz', fotos }], piezas: [] });
  for (const mala of [ajena, 2147483647, 1e20, 'x']) {
    const r = await pedir(c.m.id, 'PATCH', `/${p.id}`, { checklist: con([mala]) });
    assert.deepEqual([r.status, r.cuerpo.error], [400, 'fotos_no_validas'], `🔴 vale la foto ${mala}`);
  }
  await c.guardar(p.id, { lineas: LINEAS, checklist: con([suya]) });
  const visto = await c.guardar(p.id, { checklist: con([suya]) }); // otra vez, con la foto ya puesta
  assert.deepEqual(visto.checklist.respuestas[0].fotos, [suya]);
  const quitar = await pedir(c.m.id, 'DELETE', `/${p.id}/fotos/${suya}`);
  assert.deepEqual([quitar.status, quitar.cuerpo.error], [409, 'foto_en_la_lista']);

  // Lo sellado se comprueba con lo que devuelve la BASE, que cambia el orden de las claves.
  await bien(c.firmar(p.id));
  const { computeParteContentHash } = requiere('../dist/modules/jobs/domain/parteTrabajo.js');
  const fila = await prisma.parteTrabajo.findUnique({ where: { id: p.id } });
  assert.equal(fila.checklist.respuestas[0].fotos[0].sha256, createHash('sha256').update(bytes).digest('hex'));
  const huella = (f) => computeParteContentHash({ ...f, cliente: 'Cliente', kilometros: null }, f.contenidoVersion);
  assert.deepEqual([fila.contenidoVersion, fila.contenidoHash], [3, huella(fila)]);
  fila.checklist.respuestas[0].resultado = 'bien';
  assert.notEqual(huella(fila), fila.contenidoHash, '🔴 una respuesta firmada se puede cambiar sin que se note');
}));

test('un plan de otra empresa no da lista ni se toca, y con el interruptor apagado el parte nace sin ella', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conRevision(async (c) => {
  await conRevision(async (otra) => {
    await prisma.job.update({ where: { id: otra.job.id }, data: { maintenancePlanId: c.plan.id } });
    assert.equal('checklist' in await otra.abrir(), false, '🔴 ha copiado la lista de otra empresa');
    // Aunque el parte ya llevara una lista completa, el plan ajeno no se mueve.
    const p = await otra.abrir();
    await prisma.parteTrabajo.update({ where: { id: p.id }, data: { lineas: LINEAS, checklist: {
      lista: { id: 1, nombre: 'x', version: 1, norma: null, fechaNorma: null, items: ITEMS.slice(0, 1) }, instalacion: null, elementos: [],
      casillas: [{ puntoId: 'red', elementoId: null }], respuestas: responder([{ puntoId: 'red', elementoId: null }]).respuestas, piezas: [],
    } } });
    await bien(otra.firmar(p.id));
    assert.deepEqual([(await c.estado()).ultima, (await otra.estado()).hecha], [null, hoyEnMadrid()], '🔴 ha movido el plan de otra empresa');
    assert.equal((await pedir(otra.m.id, 'GET', `/${(await c.abrir()).id}`)).status, 404);
  });
  await conRevision(async (apagada) => {
    const p = await apagada.abrir();
    assert.equal('checklist' in p, false);
    await apagada.guardar(p.id, { lineas: LINEAS });
    await bien(apagada.firmar(p.id));
    assert.deepEqual(await apagada.estado(), PENDIENTE);
    assert.equal((await prisma.parteTrabajo.findUnique({ where: { id: p.id } })).contenidoVersion, 2);
  }, { flags: {} });
}));
