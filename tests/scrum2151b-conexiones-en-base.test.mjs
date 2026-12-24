// SCRUM-2151 (b) · Las conexiones de IA y el libro de usos, SOBRE LA BASE.
//
// Lo que tiene que ser verdad:
//   ① el tope de 200 no se pasa ni con pulsaciones a la vez, y un uso fallido no cuenta;
//   ② una empresa no lee, ni cierra, ni borra lo de otra;
//   ③ la clave no sale en ninguna respuesta ni registro, y un técnico no entra;
//   ④ al borrar o suprimir una empresa no queda su clave;
//   ⑤ ni la exportación de datos ni la copia de seguridad llevan la clave, tampoco cifrada.
//
// Lo de la base pide un Postgres DESECHABLE (`LIBRO_PG_URL`); el CI lo levanta solo. Un doble no prueba un
// cerrojo. Claves FALSAS y sin red: `fetch` se sustituye y el de verdad no se llama nunca.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import util from 'node:util';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { TABLAS_SIN_FILAS, argumentosSinFilas } from '../scripts/_backup-nucleo.mjs';

// Antes de cargar `dist/`: la configuración se lee una vez.
process.env.CONEXIONES_CLAVE_MAESTRA = crypto.randomBytes(32).toString('base64');
process.env.CONEXIONES_CLAVE_INCLUIDA = 'clave-falsa-incluida-2222222222222222';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin la empresa en el filtro, suprimir una le quita la clave a todas (regla 2).
    fichero: 'src/modules/system/domain/supresionMerchant.service.ts',
    de: "await tx.conexionIa.updateMany({ where: { merchantId }, data: { claveCifrada: null, estado: 'rechazada' } });",
    a: "await tx.conexionIa.updateMany({ where: {}, data: { claveCifrada: null, estado: 'rechazada' } });",
    cae: 'sin base: suprimir una empresa le quita la clave a ella y no a otra',
  },
  {
    // La clave vuelve a la exportación: el modelo entra solo, derivado del esquema.
    fichero: 'src/modules/exports/domain/portabilidadCompleta.ts',
    de: "  conexionIa: 'la clave de IA de la empresa, aunque cifrada, es una credencial y no un dato',",
    a: '',
    cae: 'la exportación de datos no lleva la conexión',
  },
  {
    // La copia física vuelca otra vez las filas.
    fichero: 'scripts/backup-dump.mjs',
    de: "'--no-owner', ...argumentosSinFilas(), urlSinPass",
    a: "'--no-owner', urlSinPass",
    cae: 'las dos copias con pg_dump',
  },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Sólo el banco desechable, nunca staging: se vuelca la base entera a un fichero.
const CON_BASE = URL_BANCO !== '';
const CLAVE = 'clave-falsa-de-la-empresa-A-0000000000';
const LOCK_NS = 1756; // el de `almacenEnBase.ts`
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const cargar = async () => ({
  prisma: (await import('../dist/core/db/prisma.js')).prisma,
  ...(await import('../dist/core/conexiones/almacenEnBase.js')),
});
after(async () => { if (CON_BASE) await (await cargar()).prisma.$disconnect(); });

const conEmpresa = (prisma, que, fn) => withMerchant(prisma, { name: `QA 2151 ${que}`, email: `qa-2151-${crypto.randomUUID()}@test.local` }, fn);
const uso = (merchantId, extra = {}) => ({ merchantId, origen: 'incluida', proveedor: 'gemini', tarea: 'gasto.leer_ticket', tope: 200, topeDeIntentos: 600, ...extra });
const CIERRE = { modelo: null, tokensEntrada: null, tokensSalida: null };
const DICIEMBRE = () => new Date('2026-12-23T12:00:00Z');
const ENERO = () => new Date('2027-01-02T12:00:00Z');

/**
 * Abre las conexiones ANTES de la ráfaga. Abrir doce de golpe falla a veces en el Postgres local (P1001, «Can't
 * reach database server»): 4 de 161 ráfagas sin nada del producto, 0 de 121 con ellas ya abiertas. Sólo se
 * reintenta ese fallo, sólo aquí y cinco veces: en la ráfaga que se mide, cualquier error tumba el caso.
 */
const abrirConexiones = async (prisma, cuantas) => {
  for (let intento = 1; ; intento += 1) {
    const r = await Promise.allSettled(Array.from({ length: cuantas }, () => prisma.$queryRaw`SELECT pg_sleep(0.05)::text`));
    const fallos = r.filter((x) => x.status === 'rejected').map((x) => x.reason);
    if (fallos.length === 0) return;
    const deApertura = fallos.every((e) => /Can't reach database server/.test(e.message));
    if (!deApertura || intento === 5) throw fallos[0];
  }
};

// ── ① El tope ───────────────────────────────────────────────────────────────────────────────
test('SCRUM-2151b · POSTGRES · con 195 usos y 12 pulsaciones a la vez entran 5, ni una más',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma, libroEnBase } = await cargar();
  await conEmpresa(prisma, 'tope', async (m) => {
    const libro = libroEnBase(prisma, DICIEMBRE);
    await prisma.usoIa.createMany({ data: Array.from({ length: 195 }, () => ({ merchantId: m.id, origen: 'incluida', proveedor: 'gemini', tarea: 't', mes: '2026-12', resultado: 'ok' })) });
    await abrirConexiones(prisma, 12);
    const r = await Promise.all(Array.from({ length: 12 }, () => libro.reservar(uso(m.id))));
    assert.equal(r.filter((id) => id !== null).length, 5);
    assert.equal(await prisma.usoIa.count({ where: { merchantId: m.id } }), 200, 'en la base, 200 justos');
    assert.equal(await libro.usadosEsteMes(m.id), 200);
  });
});

test('SCRUM-2151b · POSTGRES · la reserva ESPERA al turno de su empresa y cuenta después; la de otra no espera',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma, libroEnBase } = await cargar();
  await conEmpresa(prisma, 'turno A', (a) => conEmpresa(prisma, 'turno B', async (b) => {
    const libro = libroEnBase(prisma, DICIEMBRE);
    let soltar; const puerta = new Promise((r) => { soltar = r; });
    let avisar; const tomado = new Promise((r) => { avisar = r; });
    const titular = prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_NS}::int, ${a.id}::int)`;
      avisar();
      await puerta;
      await tx.usoIa.create({ data: { merchantId: a.id, origen: 'incluida', proveedor: 'gemini', tarea: 't', mes: '2026-12', resultado: 'ok' } });
    }, { timeout: 20_000 });
    titular.catch(() => {});
    let reserva;
    try {
      await tomado;
      reserva = libro.reservar(uso(a.id, { tope: 1 }));
      reserva.catch(() => {});
      let esperando = 0;
      for (let i = 0; i < 200 && esperando === 0; i += 1) {
        const [f] = await prisma.$queryRaw`SELECT count(*)::int AS n FROM pg_locks WHERE locktype = 'advisory'
          AND classid::bigint = ${LOCK_NS}::bigint AND objid::bigint = ${a.id}::bigint AND NOT granted`;
        esperando = Number(f.n);
        if (!esperando) await esperar(50);
      }
      assert.equal(esperando, 1, 'la reserva no está esperando al turno de su empresa');
      assert.notEqual(await libro.reservar(uso(b.id, { tope: 1 })), null, 'el turno de A no para a B');
    } finally {
      soltar();
      await titular;
    }
    assert.equal(await reserva, null, 'el uso que apuntó el titular llenó el tope de 1: tenía que verlo');
  }));
});

test('SCRUM-2151b · POSTGRES · el fallido no cuenta, el reservado sí; ni otro mes, ni la propia, ni otra empresa',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma, libroEnBase } = await cargar();
  await conEmpresa(prisma, 'cuenta A', (a) => conEmpresa(prisma, 'cuenta B', async (b) => {
    const libro = libroEnBase(prisma, DICIEMBRE);
    const primero = await libro.reservar(uso(a.id, { tope: 1 }));
    assert.equal(await libro.reservar(uso(a.id, { tope: 1 })), null, 'el reservado ya cuenta');

    await libro.cerrar(b.id, primero, { resultado: 'fallo', ...CIERRE });
    assert.equal((await prisma.usoIa.findUnique({ where: { id: primero } })).resultado, 'reservado', 'B no cierra el uso de A');

    await libro.cerrar(a.id, primero, { resultado: 'fallo', ...CIERRE });
    assert.equal(await libro.usadosEsteMes(a.id), 0);
    const segundo = await libro.reservar(uso(a.id, { tope: 1 }));
    assert.notEqual(segundo, null, 'un fallo devuelve el hueco');
    await libro.cerrar(a.id, segundo, { resultado: 'ok', modelo: 'm', tokensEntrada: 12, tokensSalida: 7 });
    assert.equal(await libro.reservar(uso(a.id, { tope: 1 })), null);

    assert.notEqual(await libro.reservar(uso(a.id, { origen: 'propia', tope: null })), null, 'la propia no tiene tope');
    assert.equal(await libro.usadosEsteMes(a.id), 1, 'y no gasta de la incluida');
    assert.notEqual(await libro.reservar(uso(b.id, { tope: 1 })), null, 'B tiene su cuenta');
    assert.notEqual(await libroEnBase(prisma, ENERO).reservar(uso(a.id, { tope: 1 })), null, 'en enero vuelve a empezar');
  }));
});

test('SCRUM-2151b · POSTGRES · una reserva sin cerrar deja de contar a los 5 minutos; una reciente sí cuenta',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma, libroEnBase } = await cargar();
  await conEmpresa(prisma, 'huérfana', async (a) => {
    const cero = DICIEMBRE().getTime();
    const a_los = (min) => libroEnBase(prisma, () => new Date(cero + min * 60_000));
    assert.notEqual(await a_los(0).reservar(uso(a.id, { tope: 1 })), null);
    assert.equal(await a_los(4).usadosEsteMes(a.id), 1, 'a los 4 minutos puede seguir en marcha');
    assert.equal(await a_los(4).reservar(uso(a.id, { tope: 1 })), null);
    assert.equal(await a_los(6).usadosEsteMes(a.id), 0, 'la reserva huérfana gasta tope');
    const nueva = await a_los(6).reservar(uso(a.id, { tope: 1 }));
    assert.notEqual(nueva, null);
    await a_los(6).cerrar(a.id, nueva, { resultado: 'ok', ...CIERRE });
    assert.equal(await a_los(60).usadosEsteMes(a.id), 1, 'un uso bueno cuenta todo el mes');
  });
});

test('SCRUM-2151b · POSTGRES · los intentos cuentan los fallidos y cortan aunque quede tope, sin apuntar nada',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma, libroEnBase } = await cargar();
  await conEmpresa(prisma, 'intentos A', (a) => conEmpresa(prisma, 'intentos B', async (b) => {
    const libro = libroEnBase(prisma, DICIEMBRE);
    for (let i = 0; i < 3; i += 1) await libro.cerrar(a.id, await libro.reservar(uso(a.id, { topeDeIntentos: 3 })), { resultado: 'fallo', ...CIERRE });
    assert.equal(await libro.usadosEsteMes(a.id), 0, 'control: el tope de usos está entero');
    await assert.rejects(libro.reservar(uso(a.id, { topeDeIntentos: 3 })), (e) => e.codigo === 'intentos_agotados');
    assert.equal(await prisma.usoIa.count({ where: { merchantId: a.id } }), 3, 'el cuarto no se apunta');
    assert.notEqual(await libro.reservar(uso(b.id, { topeDeIntentos: 3 })), null, 'B tiene los suyos');
    assert.notEqual(await libroEnBase(prisma, ENERO).reservar(uso(a.id, { topeDeIntentos: 3 })), null, 'en enero vuelve a empezar');
  }));
});

test('SCRUM-2151b · POSTGRES · guardar una clave que tardó: si la conexión cambió o la empresa no está, no se guarda',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma, conexionesEnBase } = await cargar();
  const almacen = conexionesEnBase(prisma);
  const propia = (claveCifrada) => ({ origen: 'propia', proveedor: 'gemini', claveCifrada });
  await conEmpresa(prisma, 'lenta', async (a) => {
    assert.equal(await almacen.guardarSiSigueIgual(a.id, null, propia('v1.uno')), true, 'control: sin conexión y sin cambios, se guarda');
    const antes = await almacen.leer(a.id);
    assert.equal(await almacen.guardarSiSigueIgual(a.id, null, propia('v1.dos')), false, 'otra pestaña puso una mientras tanto');
    assert.equal(await almacen.guardarSiSigueIgual(a.id, antes, propia('v1.dos')), true, 'control: con conexión y sin cambios, la sustituye');
    assert.equal(await almacen.guardarSiSigueIgual(a.id, antes, propia('v1.tres')), false, 'la cambiaron');
    const ultima = await almacen.leer(a.id);
    assert.equal(ultima.claveCifrada, 'v1.dos');
    await almacen.marcarRechazada(a.id, 'v1.dos');
    assert.equal(await almacen.guardarSiSigueIgual(a.id, ultima, propia('v1.cuatro')), false, 'se apagó mientras tanto');
    await almacen.borrar(a.id);
    assert.equal(await almacen.guardarSiSigueIgual(a.id, ultima, propia('v1.dos')), false, 'la quitaron');
    assert.equal(await almacen.leer(a.id), null, 'una clave quitada ha resucitado');
  });
  const NO_EXISTE = 2_000_000_000;
  assert.equal(await almacen.guardarSiSigueIgual(NO_EXISTE, null, propia('v1.x')), false);
  assert.equal(await almacen.leer(NO_EXISTE), null, 'queda una clave sin empresa');
});

test('SCRUM-2151b · POSTGRES · el mes es el de la empresa: a las 23:30Z del 31 en Madrid ya es enero',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma, libroEnBase } = await cargar();
  await conEmpresa(prisma, 'mes', async (m) => {
    await prisma.merchant.update({ where: { id: m.id }, data: { timezone: 'Europe/Madrid' } });
    const id = await libroEnBase(prisma, () => new Date('2026-12-31T23:30:00Z')).reservar(uso(m.id));
    assert.equal((await prisma.usoIa.findUnique({ where: { id } })).mes, '2027-01');
  });
});

// ── ② Cada una la suya ──────────────────────────────────────────────────────────────────────
test('SCRUM-2151b · POSTGRES · leer, rechazar y borrar sólo tocan la empresa que se dice',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma, conexionesEnBase } = await cargar();
  await conEmpresa(prisma, 'filas A', (a) => conEmpresa(prisma, 'filas B', async (b) => {
    const c = conexionesEnBase(prisma);
    const con = (claveCifrada) => ({ origen: 'propia', proveedor: 'gemini', claveCifrada });
    await c.guardar(a.id, con('v1.a1'));
    await c.guardar(b.id, con('v1.b1'));
    assert.equal((await c.leer(a.id)).claveCifrada, 'v1.a1');
    assert.equal((await c.leer(b.id)).claveCifrada, 'v1.b1');

    await c.marcarRechazada(a.id, 'v1.b1');
    assert.deepEqual([(await c.leer(a.id)).estado, (await c.leer(b.id)).estado], ['activa', 'activa']);
    await c.guardar(a.id, con('v1.a2'));
    await c.marcarRechazada(a.id, 'v1.a1');
    assert.equal((await c.leer(a.id)).estado, 'activa', 'la clave nueva no se apaga por el fallo de la vieja');
    await c.marcarRechazada(a.id, 'v1.a2');
    assert.equal((await c.leer(a.id)).estado, 'rechazada');
    await c.guardar(a.id, con('v1.a3'));
    assert.equal((await c.leer(a.id)).estado, 'activa', 'pegar otra la vuelve a encender');

    await c.borrar(a.id);
    assert.equal(await c.leer(a.id), null);
    assert.equal((await c.leer(b.id)).claveCifrada, 'v1.b1');
  }));
});

// ── ③ Las rutas ─────────────────────────────────────────────────────────────────────────────
const pedir = (base, metodo, cookie, cuerpo) => new Promise((ok, mal) => {
  const body = cuerpo === undefined ? undefined : JSON.stringify(cuerpo);
  const req = http.request(base, {
    method: metodo, agent: false,
    headers: { ...(cookie ? { cookie } : {}), ...(body ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } : {}) },
  }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({ status: r.statusCode, texto: d, cabeceras: r.headers }));
  });
  req.on('error', mal);
  req.end(body);
});

test('SCRUM-2151b · POSTGRES · conectar, ver y quitar: la clave entra y no sale, y el técnico no entra',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma, conexionesEnBase } = await cargar();
  const { app } = await import('../dist/app.js');
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const raiz = `http://127.0.0.1:${server.address().port}`;
  const ruta = `${raiz}/admin/conexion-ia`;
  const entrar = async (merchantId, role) => {
    const persona = await prisma.teamMember.create({ data: { merchantId, name: role, email: `qa-2151-${crypto.randomUUID()}@test.local`, role, status: 'active' } });
    const token = crypto.randomBytes(16).toString('hex');
    await prisma.authSession.create({ data: { merchantId, teamMemberId: persona.id, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600_000) } });
    const r = await pedir(`${raiz}/auth/verify?token=${token}`, 'GET');
    const cookie = String([].concat(r.cabeceras['set-cookie'] || [])[0] || '').split(';')[0];
    assert.ok(cookie.startsWith('pf_session='), 'control: hay sesión');
    return cookie;
  };

  const fetchReal = globalThis.fetch;
  const metodos = ['log', 'info', 'warn', 'error', 'debug'];
  const consola = metodos.map((k) => console[k]);
  const registro = [];
  const respuestas = [];
  let contesta = () => new Response('{"models":[]}', { status: 200 });
  let llamadas = 0;
  try {
    await conEmpresa(prisma, 'rutas A', (a) => conEmpresa(prisma, 'rutas B', async (b) => {
      const [adminA, adminB, tecnicoA] = [await entrar(a.id, 'admin'), await entrar(b.id, 'admin'), await entrar(a.id, 'tecnico')];
      globalThis.fetch = async () => { llamadas += 1; return contesta(); };
      metodos.forEach((k) => { console[k] = (...x) => registro.push(util.format(...x)); });
      const ir = async (metodo, cookie, cuerpo) => {
        const r = await pedir(ruta, metodo, cookie, cuerpo);
        respuestas.push(r.texto);
        return { status: r.status, json: JSON.parse(r.texto) };
      };

      assert.equal((await pedir(ruta, 'GET')).status, 401, 'sin sesión, no');
      for (const metodo of ['GET', 'PUT', 'DELETE']) {
        assert.equal((await ir(metodo, tecnicoA, metodo === 'PUT' ? { origen: 'incluida' } : undefined)).status, 403, `${metodo} de un técnico`);
      }
      assert.equal((await ir('GET', adminA)).json.conectada, false);

      assert.deepEqual(await ir('PUT', adminA, { origen: 'propia', clave: CLAVE }), { status: 400, json: { error: 'falta_declarar_pago' } });
      assert.deepEqual(await ir('PUT', adminA, { origen: 'propia', clave: 'corta', esDePago: true }), { status: 400, json: { error: 'formato' } });
      assert.deepEqual(await ir('PUT', adminA, { origen: 'otra' }), { status: 400, json: { error: 'origen_desconocido' } });
      assert.equal(llamadas, 0, 'nada de eso llega al proveedor');

      contesta = () => new Response(JSON.stringify({ error: { message: `API key not valid: ${CLAVE}` } }), { status: 400 });
      assert.deepEqual(await ir('PUT', adminA, { origen: 'propia', clave: CLAVE, esDePago: true }), { status: 422, json: { error: 'clave_rechazada' } });
      assert.equal(await prisma.conexionIa.count({ where: { merchantId: a.id } }), 0, 'una clave que no vale no se guarda');

      contesta = () => new Response('{"models":[]}', { status: 200 });
      // El `merchantId` del cuerpo se ignora: la empresa sale de la sesión.
      const puesta = await ir('PUT', adminA, { origen: 'propia', clave: CLAVE, esDePago: true, merchantId: b.id });
      assert.equal(puesta.status, 200);
      assert.deepEqual([puesta.json.conectada, puesta.json.origen, puesta.json.estado, puesta.json.usos], [true, 'propia', 'activa', undefined]);
      const guardada = await prisma.conexionIa.findUnique({ where: { merchantId: a.id } });
      assert.match(guardada.claveCifrada, /^v1\./);
      assert.ok(!guardada.claveCifrada.includes(CLAVE));
      assert.ok(guardada.pagoDeclaradoAt instanceof Date, 'consta cuándo dijo que es de pago');
      assert.equal((await ir('GET', adminB)).json.conectada, false, 'B no ve la de A');
      await ir('DELETE', adminB);
      assert.equal((await ir('GET', adminA)).json.conectada, true, 'B no quita la de A');

      // Mientras el proveedor contesta, otra pestaña la quita: la clave no vuelve.
      contesta = async () => { await conexionesEnBase(prisma).borrar(a.id); return new Response('{"models":[]}', { status: 200 }); };
      assert.deepEqual(await ir('PUT', adminA, { origen: 'propia', clave: CLAVE, esDePago: true }), { status: 409, json: { error: 'conexion_cambiada' } });
      assert.equal(await prisma.conexionIa.count({ where: { merchantId: a.id } }), 0, 'una clave quitada ha resucitado');
      contesta = () => new Response('{"models":[]}', { status: 200 });

      const incluida = await ir('PUT', adminA, { origen: 'incluida' });
      assert.deepEqual([incluida.json.origen, incluida.json.usos], ['incluida', { usados: 0, tope: 200 }]);
      assert.equal((await prisma.conexionIa.findUnique({ where: { merchantId: a.id } })).claveCifrada, null, 'al pasar a la incluida, la suya se va');
      assert.equal((await ir('DELETE', adminA)).json.conectada, false);

      const todo = [...respuestas, ...registro].join('\n');
      for (const secreto of [CLAVE, guardada.claveCifrada, process.env.CONEXIONES_CLAVE_INCLUIDA, process.env.CONEXIONES_CLAVE_MAESTRA]) {
        assert.ok(!todo.includes(secreto), 'una clave ha salido en una respuesta o en el registro');
      }
    }));
  } finally {
    globalThis.fetch = fetchReal;
    metodos.forEach((k, i) => { console[k] = consola[i]; });
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  }
});

// ── ④ Al borrar la empresa ──────────────────────────────────────────────────────────────────
test('SCRUM-2151b · POSTGRES · borrar o suprimir una empresa se lleva su clave y no la de otra',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma, conexionesEnBase, libroEnBase } = await cargar();
  const { borrarMerchant } = await import('../dist/modules/system/domain/borradoMerchant.js');
  const { suprimirMerchant } = await import('../dist/modules/system/domain/supresionMerchant.service.js');
  await conEmpresa(prisma, 'borrada', (a) => conEmpresa(prisma, 'suprimida', (b) => conEmpresa(prisma, 'vecina', async (c) => {
    for (const m of [a, b, c]) {
      await conexionesEnBase(prisma).guardar(m.id, { origen: 'propia', proveedor: 'gemini', claveCifrada: `v1.${m.id}` });
      await libroEnBase(prisma).reservar(uso(m.id));
    }
    // El aviso de HUÉRFANO que imprime después la limpieza es por ésta: ya no está cuando va a quitarla.
    await borrarMerchant(prisma, a.id, {});
    assert.equal(await prisma.merchant.count({ where: { id: a.id } }), 0, 'control: la empresa se ha borrado');
    assert.deepEqual([await prisma.conexionIa.count({ where: { merchantId: a.id } }), await prisma.usoIa.count({ where: { merchantId: a.id } })], [0, 0]);

    // Todo va en UNA transacción (SCRUM-2172) y la clave es lo PRIMERO. Si otro paso falla se deshace entera:
    // la empresa sigue como estaba, clave incluida, y no queda medio suprimida.
    const orden = [];
    const conPasoRoto = new Proxy(prisma, {
      get: (p, k) => (k !== '$transaction' ? p[k] : (fn) => p.$transaction((tx) => fn(new Proxy(tx, {
        get: (t, modelo) => {
          orden.push(modelo);
          return modelo === 'customer' ? { updateMany: async () => { throw new Error('paso roto'); } } : t[modelo];
        },
      })))),
    });
    const antes = await prisma.merchant.findUnique({ where: { id: b.id } });
    await assert.rejects(suprimirMerchant({ merchantId: b.id, actor: { tipo: 'sistema' }, db: conPasoRoto }), /paso roto/);
    assert.equal(orden[0], 'conexionIa', 'la clave no es lo primero que se quita');
    assert.ok(orden.includes('merchant'), 'control: antes del fallo ya se había tapado algo');
    assert.equal((await conexionesEnBase(prisma).leer(b.id)).claveCifrada, `v1.${b.id}`);
    assert.deepEqual(await prisma.merchant.findUnique({ where: { id: b.id } }), antes, 'la empresa ha quedado medio suprimida');

    const r = await suprimirMerchant({ merchantId: b.id, actor: { tipo: 'sistema' }, db: prisma });
    assert.equal(r.ok, true, r.motivo);
    // La supresión redacta y no borra filas (SCRUM-497): lo que no puede quedar es la clave, ni encendida.
    const deB = await conexionesEnBase(prisma).leer(b.id);
    assert.notEqual(deB.claveCifrada, `v1.${b.id}`);
    assert.equal(deB.estado, 'rechazada');

    // La otra empresa conserva la suya, y encendida.
    assert.equal((await conexionesEnBase(prisma).leer(c.id)).estado, 'activa');
    assert.equal((await conexionesEnBase(prisma).leer(c.id)).claveCifrada, `v1.${c.id}`);
  })));
});

// El de arriba no corre donde no hay Postgres, y ahí la mutación del filtro salía CIEGA. Éste corre siempre.
test('SCRUM-2151b · sin base: suprimir una empresa le quita la clave a ella y no a otra', async () => {
  const { suprimirMerchant } = await import('../dist/modules/system/domain/supresionMerchant.service.js');
  const conexiones = [7, 8].map((merchantId) => ({ merchantId, claveCifrada: `v1.${merchantId}`, estado: 'activa' }));
  const tx = new Proxy({}, {
    get: (_t, modelo) => ({
      findMany: async () => [],
      updateMany: async ({ where, data }) => {
        if (modelo !== 'conexionIa') return { count: 0 };
        const suyas = conexiones.filter((c) => Object.entries(where).every(([k, v]) => c[k] === v));
        for (const c of suyas) Object.assign(c, data);
        return { count: suyas.length };
      },
    }),
  });
  const r = await suprimirMerchant({ merchantId: 7, actor: { tipo: 'sistema' }, db: { $transaction: async (f) => f(tx) }, auditar: async () => {} });
  assert.equal(r.ok, true, r.motivo);
  const [suya, vecina] = conexiones;
  assert.notEqual(suya.claveCifrada, 'v1.7', 'la clave sigue ahí');
  assert.equal(suya.estado, 'rechazada');
  assert.deepEqual(vecina, { merchantId: 8, claveCifrada: 'v1.8', estado: 'activa' }, 'se ha tocado la de otra empresa');
});

// ── ⑤ Lo que sale de la base ────────────────────────────────────────────────────────────────
test('SCRUM-2151b · la exportación de datos no lleva la conexión y sí los usos', async () => {
  const { modelosAExportar, EXCLUIDOS } = await import('../dist/modules/exports/domain/portabilidadCompleta.js');
  const van = modelosAExportar().map((m) => m.delegado);
  assert.ok(!van.includes('conexionIa'));
  assert.ok(van.includes('usoIa'));
  assert.ok(EXCLUIDOS.conexionIa);
});

test('SCRUM-2151b · las dos copias con pg_dump dejan fuera esas filas', () => {
  assert.ok('conexiones_ia' in TABLAS_SIN_FILAS);
  assert.deepEqual(argumentosSinFilas(), ['--exclude-table-data=public.conexiones_ia']);
  for (const f of ['backup-dump.mjs', 'backup-bd.mjs']) {
    const llamadas = fs.readFileSync(path.join(RAIZ, 'scripts', f), 'utf8').split('\n')
      .filter((l) => !l.trim().startsWith('//') && /'pg_dump', \['-/.test(l) && !l.includes('--version'));
    assert.equal(llamadas.length, 1, `${f}: control, se encuentra su llamada a pg_dump`);
    assert.ok(llamadas[0].includes('...argumentosSinFilas()'), `${f} vuelca las claves`);
  }
});

test('SCRUM-2151b · POSTGRES · la copia de verdad: la tabla va vacía, los usos van, y la clave no está',
  { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async (t) => {
  const { prisma, conexionesEnBase, libroEnBase } = await cargar();
  const marca = `v1.marca-${crypto.randomBytes(12).toString('hex')}`;
  const tareaMarca = `tarea-${crypto.randomBytes(12).toString('hex')}`;
  const maestraCopia = crypto.randomBytes(24).toString('hex');
  const volcar = (PATH) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-2151-'));
    try {
      const { NODE_TEST_CONTEXT, ...env } = process.env;
      execFileSync(process.execPath, [path.join(RAIZ, 'scripts/backup-dump.mjs')], {
        cwd: RAIZ, stdio: 'pipe',
        env: { ...env, PATH, Path: PATH, DATABASE_URL: URL_BANCO, BACKUP_DIR: dir, BACKUP_ENCRYPTION_KEY: maestraCopia },
      });
      const [nombre] = fs.readdirSync(dir);
      const b = fs.readFileSync(path.join(dir, nombre));
      const d = crypto.createDecipheriv('aes-256-gcm', crypto.createHash('sha256').update(maestraCopia).digest(), b.subarray(4, 16));
      d.setAuthTag(b.subarray(16, 32));
      return { nombre, claro: zlib.gunzipSync(Buffer.concat([d.update(b.subarray(32)), d.final()])) };
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };
  await conEmpresa(prisma, 'copia', async (m) => {
    await conexionesEnBase(prisma).guardar(m.id, { origen: 'propia', proveedor: 'gemini', claveCifrada: marca });
    await libroEnBase(prisma).reservar(uso(m.id, { tarea: tareaMarca }));

    const { nombre, claro } = volcar(''); // sin PATH no hay `pg_dump`: copia lógica, la de Railway
    assert.match(nombre, /\.logical\./);
    assert.ok(!claro.includes(marca), 'la clave cifrada va en la copia');
    const { tables } = JSON.parse(claro.toString());
    assert.deepEqual(tables.conexiones_ia, []);
    assert.ok(tables.usos_ia.some((f) => f.tarea === tareaMarca), 'control: los usos sí van');
    t.diagnostic(`copia lógica: ${Object.keys(tables).length} tablas`);
  });
});
