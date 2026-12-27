// tests/scrum1939b-tramos-postgres.test.mjs — SCRUM-1939 · los tramos del parte, CONTRA UN POSTGRES REAL.
//
// 🔴 LO QUE SOLO SE PUEDE PROBAR CON LA BASE DELANTE: que «como mucho UN tramo corriendo por parte»
// lo garantiza el índice único PARCIAL `parte_tramos_uno_abierto`, y que los tres CHECK no dejan
// entrar un tramo a medias. Prisma no declara ninguno de los cuatro (`schema.prisma`, modelo
// ParteTramo): viven en `docs/sql/scrum-1939-parte-tramos.sql`, que es el DDL aplicado en producción.
//
// Por eso el banco NO se monta con el esquema de Prisma (que no los tiene): este fichero BORRA la
// tabla del banco desechable y la vuelve a crear con ESE fichero, literal. Si alguien quita el índice
// del SQL, «dos Empezar a la vez» deja de dar 409 y esto cae.
//
// ⚠️ Este fichero NO declara mutaciones: el job del meta-guard corre sin banco, así que aquí
// todo sale SALTADO y una declaración sería CIEGA para siempre (run 47329434475). La mutación del
// índice la declara `scrum1939-tiempo-del-parte.test.mjs`, que lee el DDL sin base.
//
// ⚠️ GATEADO SOLO por `LIBRO_PG_URL` (banco desechable: loopback y base «*_test»). NO por
// `QA_DB_TEST`: staging no tiene la tabla el 4-dic-2026 (② pendiente en staging/dev), y este
// fichero BORRA y crea la tabla — eso jamás contra una base del proyecto.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SQL = path.join(RAIZ, 'docs', 'sql', 'scrum-1939-parte-tramos.sql');

const URL_BANCO = process.env.LIBRO_PG_URL || '';
if (URL_BANCO) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO;
}

/** Las sentencias del fichero, sin comentarios. */
function sentenciasDelDDL() {
  const codigo = fs.readFileSync(SQL, 'utf8').split(/\r?\n/).filter((l) => !/^\s*--/.test(l))
    .map((l) => l.replace(/\s--.*$/, '')).join('\n');
  return codigo.split(';').map((s) => s.trim()).filter(Boolean);
}

let prisma;
let router;
async function banco() {
  if (prisma) return;
  ({ prisma } = await import('../dist/core/db/prisma.js'));
  // `dist/` es CommonJS: el `default` del import es `module.exports`, y el router va en su `.default`.
  const mod = await import('../dist/modules/jobs/app/routes/partes.routes.js');
  router = mod.default?.stack ? mod.default : mod.default?.default;
  assert.ok(router?.stack, '🔴 CIEGO: no encuentro el router de partes en dist/');
  const [{ base }] = await prisma.$queryRawUnsafe('SELECT current_database() AS base');
  assert.ok(String(base).endsWith('_test'), `🔴 la base conectada es «${base}», no un banco desechable`);
  await prisma.$executeRawUnsafe('DROP TABLE IF EXISTS parte_tramos');
  const sentencias = sentenciasDelDDL();
  assert.equal(sentencias.length, 3, `🔴 SUELO: el DDL tenía 3 sentencias y leo ${sentencias.length}`);
  for (const s of sentencias) await prisma.$executeRawUnsafe(s);
  // SCRUM-2198u · lo que añadió después `docs/sql/despliegue/0008`: sin sus columnas, el cliente no puede leer la tabla.
  await prisma.$executeRawUnsafe('ALTER TABLE parte_tramos ADD COLUMN clave_envio VARCHAR(64), ADD COLUMN dia DATE');
  await prisma.$executeRawUnsafe('CREATE UNIQUE INDEX parte_tramos_merchant_id_clave_envio_key ON parte_tramos (merchant_id, clave_envio)');
}

function manejador(metodo, ruta) {
  const capa = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `🔴 CIEGO: no encuentro ${metodo.toUpperCase()} ${ruta} en el router de partes`);
  return capa.route.stack.at(-1).handle;
}
async function pedir(metodo, ruta, { merchantId, params, body = {}, rol }) {
  const r = { status: 200, data: undefined };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = JSON.parse(JSON.stringify(j)); return res; }, setHeader() {} };
  const callar = console.error; console.error = () => {};
  try {
    await manejador(metodo, ruta)(reqDeSesion({ rol, merchantId, params, body, headers: {} }), res);
  } finally { console.error = callar; }
  return r;
}

async function unParte(merchantId, estado = 'borrador') {
  return prisma.parteTrabajo.create({
    data: { merchantId, numero: `PT-1939-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, fecha: new Date(), lineas: [], estado },
  });
}
const abiertos = (merchantId, parteId) => prisma.parteTramo.count({ where: { merchantId, parteId, fin: null, inicio: { not: null } } });
const stamp = Date.now();

test('SCRUM-1939b · CONTROL: el DDL aplicado tiene el índice parcial y los tres CHECK (si no, lo de abajo no prueba nada)', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  await banco();
  const idx = await prisma.$queryRawUnsafe(
    "SELECT indexdef FROM pg_indexes WHERE tablename = 'parte_tramos' AND indexname = 'parte_tramos_uno_abierto'");
  assert.equal(idx.length, 1, '🔴 no está el índice `parte_tramos_uno_abierto`');
  assert.match(idx[0].indexdef, /UNIQUE/, '🔴 el índice existe pero NO es único');
  assert.match(idx[0].indexdef, /WHERE/, '🔴 el índice no es PARCIAL');
  const checks = await prisma.$queryRawUnsafe(
    "SELECT conname FROM pg_constraint WHERE conrelid = 'parte_tramos'::regclass AND contype = 'c' ORDER BY conname");
  assert.deepEqual(checks.map((c) => c.conname), ['parte_tramos_forma', 'parte_tramos_orden', 'parte_tramos_origen']);
});

test('SCRUM-1939b · 🔴 dos «Empezar» a la vez sobre el mismo parte: UN tramo corriendo, el otro 409', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  await banco();
  await withMerchant(prisma, { name: 'QA 1939 A', email: `qa-1939-a-${stamp}@test.local` }, async (m) => {
    const parte = await unParte(m.id);
    const params = { id: String(parte.id) };
    const r = await Promise.all([
      pedir('post', '/:id/tramos/iniciar', { rol: 'admin', merchantId: m.id, params }),
      pedir('post', '/:id/tramos/iniciar', { rol: 'admin', merchantId: m.id, params }),
    ]);
    assert.equal(await abiertos(m.id, parte.id), 1, '🔴 hay más de un tramo corriendo en el mismo parte');
    assert.deepEqual(r.map((x) => x.status).sort(), [201, 409], `🔴 contestan ${r.map((x) => x.status)}`);
    const perdedor = r.find((x) => x.status === 409);
    assert.equal(perdedor.data.error, 'tramo_ya_corriendo');
    assert.equal(perdedor.data.tiempo.tramos.length, 1, 'el 409 trae la vista para repintar');
  });
});

test('SCRUM-1939b · la base: un abierto por parte; cerrados, otro parte y otro merchant SÍ entran', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  await banco();
  await withMerchant(prisma, { name: 'QA 1939 B', email: `qa-1939-b-${stamp}@test.local` }, async (m) => {
    const parte = await unParte(m.id);
    const otro = await unParte(m.id);
    const abierto = (merchantId, parteId) => prisma.parteTramo.create({ data: { merchantId, parteId, inicio: new Date(), origen: 'fichaje' } });
    await abierto(m.id, parte.id);
    await assert.rejects(abierto(m.id, parte.id), (e) => e.code === 'P2002', '🔴 la base aceptó un segundo tramo corriendo');
    const hace = (h) => new Date(Date.now() - h * 3_600_000);
    await prisma.parteTramo.create({ data: { merchantId: m.id, parteId: parte.id, inicio: hace(5), fin: hace(4), origen: 'fichaje' } });
    await prisma.parteTramo.create({ data: { merchantId: m.id, parteId: parte.id, inicio: hace(3), fin: hace(2), origen: 'fichaje' } });
    await abierto(m.id, otro.id);
    // Otro merchant con el MISMO parte_id (columna suelta, sin FK): el índice es por merchant.
    await abierto(m.id + 1_000_000, parte.id);
    await prisma.parteTramo.deleteMany({ where: { merchantId: m.id + 1_000_000 } });
    assert.equal(await prisma.parteTramo.count({ where: { merchantId: m.id, parteId: parte.id } }), 3);
  });
});

test('SCRUM-1939b · los CHECK: ni a medias, ni al revés, ni un origen inventado', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  await banco();
  await withMerchant(prisma, { name: 'QA 1939 C', email: `qa-1939-c-${stamp}@test.local` }, async (m) => {
    const parte = await unParte(m.id);
    const base = { merchantId: m.id, parteId: parte.id };
    const ahora = new Date();
    await assert.rejects(prisma.parteTramo.create({ data: { ...base, origen: 'manual' } }), '🔴 entró un tramo sin horas ni minutos');
    await assert.rejects(prisma.parteTramo.create({ data: { ...base, inicio: ahora, minutos: 30, origen: 'manual' } }), '🔴 entró un tramo con horas Y minutos');
    await assert.rejects(prisma.parteTramo.create({ data: { ...base, minutos: 0, origen: 'manual' } }), '🔴 entró «un rato» de 0 minutos');
    await assert.rejects(prisma.parteTramo.create({ data: { ...base, inicio: ahora, fin: new Date(ahora.getTime() - 60_000), origen: 'manual' } }), '🔴 entró un fin antes que el inicio');
    await assert.rejects(prisma.parteTramo.create({ data: { ...base, minutos: 30, origen: 'fichar' } }), '🔴 entró un origen inventado');
    // Control positivo: lo bien formado SÍ entra (si no, los rechazos de arriba no distinguen nada).
    await prisma.parteTramo.create({ data: { ...base, minutos: 30, origen: 'manual' } });
    assert.equal(await prisma.parteTramo.count({ where: base }), 1);
  });
});

test('SCRUM-1939b · el recorrido: empezar, parar, un rato, de una hora a otra, corregir y quitar', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  await banco();
  await withMerchant(prisma, { name: 'QA 1939 D', email: `qa-1939-d-${stamp}@test.local` }, async (m) => {
    const parte = await unParte(m.id);
    const params = { id: String(parte.id) };
    const pide = (metodo, ruta, op = {}) => pedir(metodo, ruta, { rol: 'admin', merchantId: m.id, params, ...op });
    assert.equal((await pide('post', '/:id/tramos/iniciar')).status, 201);
    const parado = await pide('post', '/:id/tramos/parar');
    // Parar en el mismo segundo: fin == inicio no entra (CHECK y regla). Se espera para medirlo bien.
    if (parado.status === 400) {
      assert.equal(parado.data.error, 'tramo_fin_antes_que_inicio');
      await new Promise((r) => setTimeout(r, 1100));
      assert.equal((await pide('post', '/:id/tramos/parar')).status, 200);
    } else {
      assert.equal(parado.status, 200, JSON.stringify(parado.data));
    }
    assert.equal(await abiertos(m.id, parte.id), 0);
    assert.equal((await pide('post', '/:id/tramos/parar')).data.error, 'tramo_no_corriendo');

    const rato = await pide('post', '/:id/tramos', { body: { minutos: 30 } });
    assert.equal(rato.status, 201);
    const rango = await pide('post', '/:id/tramos', { body: { de: '00:00', a: '00:45' } });
    assert.equal(rango.status, 201, JSON.stringify(rango.data));
    assert.equal((await pide('post', '/:id/tramos', { body: { de: '11:30', a: '09:00' } })).data.error, 'tramo_fin_antes_que_inicio');
    assert.equal((await pide('post', '/:id/tramos', { body: { minutos: 30, de: '09:00', a: '10:00' } })).data.error, 'tramo_forma_invalida');

    const tiempo = rango.data.tiempo;
    assert.equal(tiempo.tramos.length, 3);
    assert.equal(tiempo.totalCerradosMin, tiempo.tramos.reduce((s, t) => s + t.duracionMin, 0));
    const delRango = tiempo.tramos.find((t) => t.inicioHora === '00:00');
    assert.equal(delRango.duracionMin, 45);
    assert.equal(delRango.origen, 'manual');

    // Corregir el fichado lo vuelve «a mano»: sus horas ya no son las que marcó el servidor.
    const fichado = tiempo.tramos.find((t) => t.origen === 'fichaje');
    const corr = await pide('patch', '/:id/tramos/:tramoId', { params: { ...params, tramoId: String(fichado.id) }, body: { de: '01:00', a: '02:30' } });
    assert.equal(corr.status, 200, JSON.stringify(corr.data));
    const corregido = corr.data.tiempo.tramos.find((t) => t.id === fichado.id);
    assert.equal(corregido.origen, 'manual');
    assert.equal(corregido.duracionMin, 90);
    // Un rato se corrige con minutos, no con horas.
    const unRato = corr.data.tiempo.tramos.find((t) => t.minutos !== null);
    assert.equal((await pide('patch', '/:id/tramos/:tramoId', { params: { ...params, tramoId: String(unRato.id) }, body: { de: '01:00', a: '02:00' } })).data.error, 'tramo_forma_invalida');

    const quitado = await pide('delete', '/:id/tramos/:tramoId', { params: { ...params, tramoId: String(unRato.id) } });
    assert.equal(quitado.status, 200);
    assert.equal(quitado.data.tiempo.tramos.length, 2);
  });
});

test('SCRUM-1939b · 🔴 tenencia: el tramo de OTRO merchant no se ve, no se corrige y no se quita', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  await banco();
  await withMerchant(prisma, { name: 'QA 1939 E', email: `qa-1939-e-${stamp}@test.local` }, (a) =>
    withMerchant(prisma, { name: 'QA 1939 F', email: `qa-1939-f-${stamp}@test.local` }, async (b) => {
      const deA = await unParte(a.id);
      const deB = await unParte(b.id);
      const tramoDeA = await prisma.parteTramo.create({ data: { merchantId: a.id, parteId: deA.id, minutos: 20, origen: 'manual' } });
      // B por SU parte, con el tramoId de A: no casa (merchant Y parte en el where).
      const p = { id: String(deB.id), tramoId: String(tramoDeA.id) };
      assert.equal((await pedir('delete', '/:id/tramos/:tramoId', { rol: 'admin', merchantId: b.id, params: p })).status, 404);
      assert.equal((await pedir('patch', '/:id/tramos/:tramoId', { rol: 'admin', merchantId: b.id, params: p, body: { minutos: 5 } })).status, 404);
      // B por el parte de A: `findParte` lo niega antes de mirar nada.
      assert.equal((await pedir('post', '/:id/tramos/iniciar', { rol: 'admin', merchantId: b.id, params: { id: String(deA.id) } })).status, 404);
      const intacto = await prisma.parteTramo.findUnique({ where: { id: tramoDeA.id } });
      assert.equal(intacto.minutos, 20, '🔴 el tramo de A ha cambiado desde la sesión de B');
      assert.equal(await prisma.parteTramo.count({ where: { parteId: deA.id } }), 1);
    }));
});

test('SCRUM-1939b · parte FIRMADO: ningún tramo nuevo (409 parte_locked)', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  await banco();
  await withMerchant(prisma, { name: 'QA 1939 G', email: `qa-1939-g-${stamp}@test.local` }, async (m) => {
    const parte = await unParte(m.id, 'firmado');
    const r = await pedir('post', '/:id/tramos/iniciar', { rol: 'admin', merchantId: m.id, params: { id: String(parte.id) } });
    assert.equal(r.status, 409);
    assert.equal(r.data.error, 'parte_locked');
    assert.equal(await prisma.parteTramo.count({ where: { merchantId: m.id } }), 0);
  });
});

test('SCRUM-1939b · tramo OLVIDADO (de otro día): «Parar» sin hora se niega; con la hora real, la apunta', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  await banco();
  await withMerchant(prisma, { name: 'QA 1939 H', email: `qa-1939-h-${stamp}@test.local`, timezone: 'Europe/Madrid' }, async (m) => {
    const parte = await unParte(m.id);
    const pide = (metodo, ruta, op = {}) => pedir(metodo, ruta, { rol: 'admin', merchantId: m.id, params: { id: String(parte.id) }, ...op });
    // Empezó hace dos días a las 15:00 hora de Madrid.
    const { instanteEnPared } = await import('../dist/modules/jobs/domain/parteTramos.js');
    const { diaNaturalEn } = await import('../dist/core/zonaDelMerchant.js');
    const dia = diaNaturalEn(new Date(Date.now() - 2 * 86_400_000), 'Europe/Madrid');
    const inicio = instanteEnPared(dia, 15 * 60, 'Europe/Madrid');
    await prisma.parteTramo.create({ data: { merchantId: m.id, parteId: parte.id, inicio, origen: 'fichaje' } });

    const ciego = await pide('post', '/:id/tramos/parar');
    assert.equal(ciego.status, 400);
    assert.equal(ciego.data.error, 'tramo_pide_hora_de_fin', '🔴 se paró un tramo de otro día sin pedir la hora real');
    assert.equal(await abiertos(m.id, parte.id), 1, '🔴 se inventó un fin');

    assert.equal((await pide('post', '/:id/tramos/parar', { body: { fin: `${dia}T14:00` } })).data.error, 'tramo_fin_antes_que_inicio');
    const bien = await pide('post', '/:id/tramos/parar', { body: { fin: `${dia}T18:30` } });
    assert.equal(bien.status, 200, JSON.stringify(bien.data));
    const t = bien.data.tiempo.tramos[0];
    assert.equal(t.inicioHora, '15:00');
    assert.equal(t.finHora, '18:30', '🔴 la hora real no se guardó en la zona del merchant');
    assert.equal(t.duracionMin, 210);
  });
});
