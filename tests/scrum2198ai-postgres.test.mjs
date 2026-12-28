// tests/scrum2198ai-postgres.test.mjs — SCRUM-2198ai
//
// LO QUE SE COPIA DE LAS FICHAS, CONTRA UN POSTGRES DESECHABLE (`LIBRO_PG_URL`) y las rutas de verdad: hasta cuándo se vuelve a
// copiar, qué queda firmado cuando la ficha cambia, y las firmas que esperaban en un móvil. La base compara el JSON, lo devuelve
// con las claves en otro orden y pone los cerrojos: un doble no lo prueba.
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
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: "|| parte.estado !== 'borrador') return parte;", a: ') return parte;', cae: 'tras firmar' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'if (!l || !llevaLosDatosDeLasFichas(parte) ||', a: 'if (!l ||', cae: 'abierto antes' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'if (otras.some((o) => listaDelParte(o))) return parte;', a: '', cae: 'segunda visita' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'const copiada = await guardarLaFicha(tx, abierta, alDia) ? listaDelParte(alDia) as ListaDelParte : primera;', a: 'const copiada = primera;', cae: 'segunda visita' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: "estado: 'borrador', checklist: { equals: leido.checklist as Prisma.InputJsonValue } }", a: "estado: 'borrador' }", cae: 'guardado colado' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'where: { merchantId, id: { in: ids } }', a: 'where: { id: { in: ids } }', cae: 'otra empresa' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'conSuRevision(db, async (tx: Prisma.TransactionClient) => (await dejarLaFicha(tx, found.parte, parte),', a: 'conSuRevision(db, async (tx: Prisma.TransactionClient) => (', cae: 'tras firmar' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'async (db: Prisma.TransactionClient) => (await dejarLaFicha(db, found.parte, parte),', a: 'async (db: Prisma.TransactionClient) => (', cae: 'dos firmas en momentos' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'equals: found.parte.checklist as Prisma.InputJsonValue };', a: 'equals: parte.checklist as Prisma.InputJsonValue };', cae: 'contestar' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'huella: huellaDelParte(alDia),', a: 'huella: huellaDelParte(found.parte),', cae: 'tras firmar' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'select: { firmadoTecnicoDni: true } }))?.firmadoTecnicoDni ?? null', a: 'select: { firmadoTecnicoNombre: true } }))?.firmadoTecnicoNombre ?? null', cae: 'tras firmar' },
];

let prisma; let srv;
before(async () => {
  if (!URL_BANCO) return;
  ({ prisma } = await import('../dist/core/db/prisma.js'));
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
    res.on('end', () => {
      const bytes = Buffer.concat(trozos);
      ok({ status: res.statusCode, cuerpo: /json/.test(res.headers['content-type'] || '') ? JSON.parse(bytes.toString('utf8')) : bytes });
    });
  });
  pet.on('error', ko);
  pet.end(cuerpo && JSON.stringify(cuerpo));
});
const bien = async (promesa, status = 200) => { const r = await promesa; assert.equal(r.status, status, JSON.stringify(r.cuerpo)); return r.cuerpo; };
/** Lo que se lee en un PDF, todo seguido. */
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
  assert.match(todo, /Lista de comprobación/, 'CIEGO: no leo el papel');
  return todo;
}

const ITEMS = [{ id: 'red', seccion: 'Alimentación', texto: 'Llega corriente', ambito: 'instalacion' }, { id: 'probado', seccion: 'Detectores', texto: 'Probado', ambito: 'elemento' }];
const FICHA = { brand: 'Marca', modelName: 'Central 2', serialNumber: '00A1' };
const OTRA = { brand: 'Otra', modelName: 'Cambiada', serialNumber: 'ZZ99' };
const DNI = '12345678Z';
let serie = 0;

/** Una empresa de alarmas inventada con una central, un detector, un técnico con DNI y el trabajo de la revisión. */
async function conRevision(fn) {
  const sello = `${process.pid}-${Date.now()}-${serie += 1}`;
  await withMerchant(prisma, { name: `QA 2198ai ${sello}`, email: `qa-2198ai-${sello}@test.local`, country: 'ES', flags: { MAINTENANCE_ENABLED: true }, licenseNumber: 'AUT-1' }, async (m) => {
    const de = { merchantId: m.id };
    const cliente = await prisma.customer.create({ data: { ...de, name: 'Cliente' } });
    const teo = await prisma.teamMember.create({ data: { ...de, name: 'Teo', email: `teo-${sello}@test.local`, role: 'tecnico', identityDoc: DNI } });
    const alarma = await prisma.equipment.create({ data: { ...de, customerId: cliente.id, type: 'alarma', name: 'Alarma', ...FICHA } });
    const detector = await prisma.equipment.create({ data: { ...de, customerId: cliente.id, type: 'detector', name: 'Detector', parentId: alarma.id, brand: ' Marca ', serialNumber: '' } });
    const lista = await prisma.maintenanceChecklist.create({ data: { ...de, name: 'Trimestral', intervalMonths: 3, items: ITEMS } });
    const plan = await prisma.maintenancePlan.create({ data: { ...de, customerId: cliente.id, title: 'Alarma', intervalMonths: 3, nextDueAt: new Date('2026-01-15T12:00:00Z'), equipmentId: alarma.id, checklistId: lista.id, proposeQuote: false } });
    const job = await prisma.job.create({ data: { ...de, customerId: cliente.id, maintenancePlanId: plan.id, maintenanceDueOn: new Date('2026-01-15') } });
    const c = {
      m, alarma, detector, teo,
      abrir: () => bien(pedir(m.id, 'POST', '', { jobId: job.id }), 201),
      ver: (id) => bien(pedir(m.id, 'GET', `/${id}`)),
      fila: (id) => prisma.parteTrabajo.findUnique({ where: { id }, select: { checklist: true, contenidoHash: true, contenidoVersion: true, estado: true, firmadoAt: true, firmadoTecnicoAt: true } }),
      guardar: (id, cuerpo) => pedir(m.id, 'PATCH', `/${id}`, cuerpo),
      tecnico: (id, extra) => pedir(m.id, 'POST', `/${id}/firmar-tecnico`, { signatureData: firmaDePrueba('Teo'), firmadoTecnicoNombre: 'Teo', ...extra }),
      cliente: (id, extra) => pedir(m.id, 'POST', `/${id}/firmar`, { signatureData: firmaDePrueba('Ana'), firmadoPorNombre: 'Ana', firmadoPorCalidad: 'el_propio_cliente', ...extra }),
      papel: async (id) => leer(await bien(pedir(m.id, 'GET', `/${id}/pdf`))),
      cambiarLaFicha: async (datos = OTRA) => {
        await prisma.equipment.update({ where: { id: alarma.id }, data: datos });
        await prisma.merchant.update({ where: { id: m.id }, data: { licenseNumber: 'AUT-2' } });
        await prisma.teamMember.update({ where: { id: teo.id }, data: { identityDoc: 'X1234567L' } });
      },
    };
    await fn(c);
  });
}
const punto = (puntoId, elementoId, resultado = 'bien', nota = null) => ({ puntoId, elementoId, resultado, nota, fotos: [], antes: null });
const todo = (c) => ({ respuestas: [punto('red', null), punto('probado', c.detector.id)] });
const datos = (l) => [l.instalacion.marca, l.instalacion.modelo, l.instalacion.serie, l.autorizacion];
const HOY = ['Marca', 'Central 2', '00A1', 'AUT-1'];
const DESPUES = ['Otra', 'Cambiada', 'ZZ99', 'AUT-2'];
/** Como estaba guardado un parte abierto con el YaQu de antes. */
async function comoAntes(c, id) {
  const { checklist } = await c.fila(id);
  const quitar = ({ id: i, nombre, ubicacion }) => ({ id: i, nombre, ubicacion });
  const { autorizacion, ...l } = checklist;
  assert.equal(autorizacion, 'AUT-1', 'CIEGO');
  await prisma.parteTrabajo.update({ where: { id }, data: { checklist: { ...l, instalacion: quitar(l.instalacion), elementos: l.elementos.map(quitar) } } });
}
const cambiado = (r) => assert.deepEqual([r.status, r.cuerpo.error], [409, 'parte_cambiado']);

test('sin firmar se copia otra vez de la ficha; tras firmar, cambiarla no mueve ni el papel ni la huella', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conRevision(async (c) => {
  const p = await c.abrir();
  assert.deepEqual(datos((await c.fila(p.id)).checklist), HOY);
  assert.deepEqual((await c.fila(p.id)).checklist.elementos[0], { id: c.detector.id, nombre: 'Detector', ubicacion: null, marca: 'Marca', modelo: null, serie: null }, 'un hueco en blanco no es un dato');
  await bien(c.guardar(p.id, { checklist: todo(c) }));
  const antes = (await c.ver(p.id)).huella;
  await c.cambiarLaFicha();
  const { huella } = await c.ver(p.id);
  assert.notEqual(huella, antes);
  assert.deepEqual(datos((await c.fila(p.id)).checklist), HOY, 'mirar el parte no escribe nada');
  cambiado(await c.tecnico(p.id, { huella: antes }));
  assert.equal((await c.fila(p.id)).estado, 'borrador');

  await bien(c.tecnico(p.id, { huella }));
  const firmado = await c.fila(p.id);
  assert.deepEqual([datos(firmado.checklist), firmado.contenidoVersion, firmado.contenidoHash], [DESPUES, 4, huella]);
  const papel = await c.papel(p.id);
  for (const visto of ['Otra Cambiada', 'ZZ99', 'Nº de autorización: AUT-2', 'X1234567L']) assert.ok(papel.includes(visto), `🔴 no sale «${visto}»`);

  await c.cambiarLaFicha(FICHA);
  await prisma.merchant.update({ where: { id: c.m.id }, data: { licenseNumber: 'AUT-3' } });
  await prisma.teamMember.update({ where: { id: c.teo.id }, data: { identityDoc: DNI } });
  assert.equal(await c.papel(p.id), papel, '🔴 la ficha de ahora ha cambiado un papel firmado');
  assert.equal((await c.ver(p.id)).huella, huella);
  assert.deepEqual(await c.fila(p.id), firmado);
  const abierto = JSON.stringify(await c.ver(p.id));
  assert.match(abierto, /"firmadoTecnicoNombre":"Teo"/, 'CIEGO');
  assert.doesNotMatch(abierto, /X1234567L/, '🔴 el DNI sale al abrir el parte');
}));

test('dos firmas en momentos distintos con la ficha cambiada en medio: valen las dos, con la misma huella', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
  for (const [una, otra] of [['tecnico', 'cliente'], ['cliente', 'tecnico']]) {
    await conRevision(async (c) => {
      const p = await c.abrir();
      await bien(c.guardar(p.id, { checklist: todo(c) }));
      await c.cambiarLaFicha();
      const { huella } = await c.ver(p.id);
      await bien(c[una](p.id, { huella }));
      if (una === 'cliente') assert.doesNotMatch(await c.papel(p.id), /NIF/, 'sin la firma del técnico no hay línea');
      await c.cambiarLaFicha(FICHA);
      await bien(c[otra](p.id, { huella }));
      const f = await c.fila(p.id);
      assert.deepEqual([datos(f.checklist), f.contenidoHash, f.contenidoVersion], [DESPUES, huella, 4], `🔴 ${una} y después ${otra}`);
      assert.ok(f.firmadoAt && f.firmadoTecnicoAt);
    });
  }
});

test('las dos firmas a la vez con la ficha recién cambiada: entran las dos', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conRevision(async (c) => {
  const p = await c.abrir();
  await bien(c.guardar(p.id, { checklist: todo(c) }));
  await c.cambiarLaFicha();
  const { huella } = await c.ver(p.id);
  for (const r of await Promise.all([c.tecnico(p.id, { huella }), c.cliente(p.id, { huella })])) assert.equal(r.status, 200, JSON.stringify(r.cuerpo));
  assert.equal((await c.fila(p.id)).contenidoHash, huella);
}));

test('desde la segunda visita las dos dicen lo mismo, y ya no se vuelve a copiar', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conRevision(async (c) => {
  const p1 = await c.abrir();
  await bien(c.guardar(p1.id, { checklist: { respuestas: [punto('red', null)] } }));
  await c.cambiarLaFicha();
  const { huella } = await c.ver(p1.id);
  const p2 = await c.abrir();
  assert.deepEqual([datos((await c.fila(p1.id)).checklist), datos((await c.fila(p2.id)).checklist)], [DESPUES, DESPUES]);
  assert.equal((await c.ver(p1.id)).huella, huella, 'lo que ya se estaba viendo sigue valiendo');
  assert.equal((await c.fila(p1.id)).checklist.respuestas.length, 1);
  await c.cambiarLaFicha(FICHA);
  assert.equal((await c.ver(p1.id)).huella, huella, '🔴 con dos visitas se ha vuelto a copiar');
  await bien(c.tecnico(p1.id, { huella }));
  await bien(c.guardar(p2.id, { checklist: { respuestas: [punto('probado', c.detector.id)] } }));
  await bien(c.tecnico(p2.id));
  assert.deepEqual([datos((await c.fila(p1.id)).checklist), datos((await c.fila(p2.id)).checklist)], [DESPUES, DESPUES]);
}));

test('un parte abierto antes, sin estos datos, sigue como estaba: huella 3, papel sin ellos y sin DNI', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conRevision(async (c) => {
  const p = await c.abrir();
  await bien(c.guardar(p.id, { checklist: todo(c) }));
  await comoAntes(c, p.id);
  const { huella } = await c.ver(p.id);
  await c.cambiarLaFicha();
  assert.equal((await c.ver(p.id)).huella, huella, '🔴 se ha rellenado');
  await bien(c.tecnico(p.id, { huella }));
  const f = await c.fila(p.id);
  assert.deepEqual([f.contenidoVersion, f.contenidoHash, 'autorizacion' in f.checklist], [3, huella, false]);
  const papel = await c.papel(p.id);
  assert.match(papel, /Firmado por: \nTeo/, 'CIEGO');
  assert.doesNotMatch(papel, /No consta|Marca y modelo|Número de serie|autorización|X1234567L/);
  await bien(c.cliente(p.id, { huella }));
  assert.equal((await c.fila(p.id)).contenidoHash, huella);
}));

/** Lo que guarda la cola del móvil con la firma dada sin cobertura, y cómo sube: las respuestas y después la firma (SCRUM-2198ae). */
async function firmarSinCobertura(c, id) {
  await bien(c.guardar(id, { checklist: { respuestas: [punto('red', null)] } }));
  const { huella } = await c.ver(id);
  const sin = ({ antes, ...r }) => r;
  const lista = { antes: { respuestas: [sin(punto('red', null))], piezas: [] }, vista: { respuestas: todo(c).respuestas.map(sin), piezas: [] } };
  return async (quien) => {
    await bien(c.guardar(id, { checklist: { respuestas: [punto('probado', c.detector.id)] } }));
    return c[quien](id, { huella, lista });
  };
}

test('una firma guardada en el móvil antes de este cambio entra: con su huella 3 y con lo que se vio', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
  for (const quien of ['tecnico', 'cliente']) {
    await conRevision(async (c) => {
      const p = await c.abrir();
      await comoAntes(c, p.id);
      const subir = await firmarSinCobertura(c, p.id);
      await c.cambiarLaFicha(); // esos datos no estaban en lo que se firmó
      await bien(subir(quien));
      const f = await c.fila(p.id);
      assert.deepEqual([f.contenidoVersion, f.checklist.respuestas.length], [3, 2]);
    });
  }
});

test('una firma sin cobertura de un parte de ahora: entra si la ficha sigue igual, y si cambió se dice', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
  for (const quien of ['tecnico', 'cliente']) {
    await conRevision(async (c) => {
      const p = await c.abrir();
      const subir = await firmarSinCobertura(c, p.id);
      await bien(subir(quien));
      const f = await c.fila(p.id);
      assert.deepEqual([f.contenidoVersion, f.checklist.respuestas.length, datos(f.checklist)], [4, 2, HOY]);
    });
    await conRevision(async (c) => {
      const p = await c.abrir();
      const subir = await firmarSinCobertura(c, p.id);
      await c.cambiarLaFicha();
      cambiado(await subir(quien));
      const f = await c.fila(p.id);
      assert.deepEqual([f.estado, f.contenidoHash, f.checklist.respuestas.length], ['borrador', null, 2], 'las respuestas se quedan; la firma, no');
      // Y se puede firmar otra vez con lo de ahora.
      await bien(c[quien](p.id, { huella: (await c.ver(p.id)).huella }));
    });
  }
});

test('contestar con la ficha recién cambiada se guarda, y el móvil sigue con la huella buena', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conRevision(async (c) => {
  const p = await c.abrir();
  await c.cambiarLaFicha();
  const { huella } = await c.ver(p.id);
  const r = await bien(c.guardar(p.id, { checklist: todo(c) }));
  assert.equal(r.huellaDeAntes, huella);
  assert.equal(r.huella, (await c.ver(p.id)).huella);
  const n = await bien(c.guardar(p.id, { notas: 'Todo probado' }));
  assert.equal(n.huellaDeAntes, r.huella);
  await bien(c.tecnico(p.id, { huella: n.huella }));
}));

test('un guardado colado mientras se firma no se pierde ni se pisa: no se firma', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conRevision(async (c) => {
  const { conLaFichaDeAhora, guardarLaFicha } = requiere('../dist/modules/jobs/domain/listaComprobacion.js');
  const p = await c.abrir();
  await c.cambiarLaFicha();
  const leido = await prisma.parteTrabajo.findUnique({ where: { id: p.id } });
  const ahora = await conLaFichaDeAhora(prisma, leido);
  assert.deepEqual(datos(ahora.checklist), DESPUES, 'CIEGO');
  // Otro móvil contesta un punto entre leer y firmar.
  const suyo = { ...leido.checklist, respuestas: [{ puntoId: 'red', elementoId: null, resultado: 'mal', nota: 'Sin luz', fotos: [] }] };
  await prisma.parteTrabajo.update({ where: { id: p.id }, data: { checklist: suyo } });
  assert.equal(await prisma.$transaction((tx) => guardarLaFicha(tx, leido, ahora)), false);
  assert.equal((await c.fila(p.id)).checklist.respuestas[0].nota, 'Sin luz', '🔴 se ha perdido la respuesta del otro móvil');
}));

test('la ficha de otra empresa no entra, y un aparato que ya no está conserva lo copiado', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conRevision(async (c) => {
  await conRevision(async (otra) => {
    const p = await c.abrir();
    const { checklist } = await c.fila(p.id);
    // Aunque la copia señalara a un aparato ajeno, no se lee su ficha.
    await prisma.parteTrabajo.update({ where: { id: p.id }, data: { checklist: { ...checklist, instalacion: { ...checklist.instalacion, id: otra.alarma.id } } } });
    await prisma.equipment.update({ where: { id: otra.alarma.id }, data: OTRA });
    await bien(c.guardar(p.id, { checklist: todo(c) }));
    await bien(c.tecnico(p.id));
    assert.deepEqual(datos((await c.fila(p.id)).checklist), HOY, '🔴 ha leído la ficha de otra empresa');
  });
}));
