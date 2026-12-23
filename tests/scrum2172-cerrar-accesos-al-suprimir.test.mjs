// tests/scrum2172-cerrar-accesos-al-suprimir.test.mjs — SCRUM-2172 (RGPD-1).
//
// Suprimir una empresa tapaba sus datos y dejaba abiertas sus puertas: quien ya tenía sesión seguía
// entrando, y un enlace de invitación sin gastar (7 días) abría una sesión nueva.
//
//   · CONTRA POSTGRES (desechable) y con LA APP REAL: se pide una ruta con la cookie de antes, que es la
//     pregunta que importa. Y si algo falla a mitad, ni se tapa ni se cierra nada;
//   · sin base: qué filas se piden borrar, de quién, y dentro de la transacción. Corre siempre.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs';

const require = createRequire(import.meta.url);
const URL_BANCO = process.env.LIBRO_PG_URL || '';
// ANTES de cargar nada de dist/: `core/db/prisma` se queda con el primer cliente que ve.
const prisma = URL_BANCO ? new (require('@prisma/client').PrismaClient)({ datasourceUrl: URL_BANCO }) : null;
if (prisma) globalThis.prisma = prisma;
test.after(() => prisma?.$disconnect());

const { suprimirMerchant } = await import('../dist/modules/system/domain/supresionMerchant.service.js');
const { REDACTADO } = await import('../dist/modules/system/domain/anonimizarMerchant.js');

const SELLO = `r${process.pid}`;
const ACTOR = { tipo: 'pro_propietario', teamMemberId: null };
const alta = (n) => ({ name: `QA 2172 ${n} ${SELLO}`, email: `rgpd2172.${n}.${SELLO}@qa.invalid`, taxId: 'B12345678' });
const nombre = async (m) => (await prisma.merchant.findUnique({ where: { id: m.id } })).name;
/** La ruta con sesión más usada del panel: la que dice quién eres. */
const RUTA = '/admin/me';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/domain/supresionMerchant.service.ts',
    de: '      where: { merchantId, expiresAt: { gt: ahora } },',
    a: '      where: { expiresAt: { gt: ahora } },',
    cae: 'SCRUM-2172 · cierra sesiones y enlaces, solo de esa empresa y en la misma transacción',
  },
  {
    fichero: 'src/modules/system/domain/supresionMerchant.service.ts',
    de: '    const accesos = await tx.authSession.updateMany({',
    a: '    const accesos = await db.authSession.updateMany({',
    cae: 'SCRUM-2172 · cierra sesiones y enlaces, solo de esa empresa y en la misma transacción',
  },
  {
    fichero: 'src/modules/system/domain/supresionMerchant.service.ts',
    de: '      data: { expiresAt: new Date(ahora.getTime() - 1000) },',
    a: '      data: { expiresAt: new Date(ahora.getTime() + 60_000) },',
    cae: 'SCRUM-2172 · cierra sesiones y enlaces, solo de esa empresa y en la misma transacción',
  },
];

function exigirBancoDesechable(url) {
  const p = parseBDSegura(url);
  assert.ok(p, '🔴 LIBRO_PG_URL no es legible.');
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(p.host), `🔴 «${p.host}» no es loopback y esto BORRA datos.`);
  assert.ok(p.base.endsWith('_test'), `🔴 «${p.base}» no termina en «_test».`);
  return `${p.host}:${p.puerto}/${p.base}`;
}

test('SCRUM-2172 · cierra sesiones y enlaces, solo de esa empresa y en la misma transacción', async () => {
  const pedidos = [];
  const cliente = (via) => new Proxy({}, {
    get(_t, modelo) {
      if (modelo === '$transaction') return async (f) => f(cliente('tx'));
      return {
        findMany: async () => [],
        updateMany: async (args) => { pedidos.push({ via, modelo, args }); return { count: 4 }; },
      };
    },
  });
  const r = await suprimirMerchant({ merchantId: 7, actor: ACTOR, db: cliente('fuera'), auditar: async () => {} });
  assert.equal(r.ok, true, `🔴 la supresión no completó: ${r.motivo}`);

  const cierre = pedidos.filter((p) => p.modelo === 'authSession');
  assert.equal(cierre.length, 1, '🔴 no se cierran los accesos de la empresa.');
  const { where, data } = cierre[0].args;
  assert.deepEqual(Object.keys(where).sort(), ['expiresAt', 'merchantId'], '🔴 el cierre no alcanza a los accesos de esa empresa y solo a ellos.');
  assert.equal(where.merchantId, 7, '🔴 se cierran accesos de OTRA empresa.');
  assert.ok(data.expiresAt < where.expiresAt.gt && data.expiresAt < new Date(), '🔴 lo cerrado no queda caducado ya.');
  assert.equal(pedidos.at(-1).modelo, 'authSession', '🔴 el cierre va DESPUÉS de tapar los correos.');
  assert.deepEqual(pedidos.filter((p) => p.via !== 'tx'), [], '🔴 algo se ha escrito FUERA de la transacción.');
  assert.equal(r.accesosCerrados, 4, '🔴 el resultado no dice cuántos accesos se han cerrado.');
});

test('SCRUM-2172 · CONTRA POSTGRES, con la app real: la sesión de antes deja de abrir, y la de otra empresa sigue',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' },
  async (t) => {
    t.diagnostic(`banco: ${exigirBancoDesechable(URL_BANCO)}`);
    Object.assign(process.env, { NODE_ENV: 'test', DISABLE_CRONS: 'true' });
    assert.equal(require('../dist/core/db/prisma.js').prisma, prisma, '🔴 la app NO usa el banco desechable: se para aquí.');
    const { app } = require('../dist/app.js');
    const server = app.listen(0, '127.0.0.1');
    await new Promise((ok) => server.once('listening', ok));
    // Con `node:http` y sin pool, no con `fetch` (SCRUM-560). No sigue redirecciones.
    const pide = (path, headers = {}) => new Promise((ok, mal) => {
      http.request({ host: '127.0.0.1', port: server.address().port, path, headers, agent: false }, (res) => {
        res.resume();
        res.on('end', () => ok({ status: res.statusCode, location: res.headers.location ?? null }));
      }).on('error', mal).end();
    });
    const abre = async (token) => (await pide(RUTA, { cookie: `pf_session=${token}` })).status;
    const canjea = async (token) => (await pide(`/auth/verify?token=${token}`)).location;

    const DIA = 24 * 60 * 60 * 1000;
    /** Dueño y empleado con sesión, un enlace de acceso, una invitación sin gastar y un enlace ya gastado. */
    const abrirPuertas = async (m, n) => {
      const miembro = (quien, status) => prisma.teamMember.create({
        data: { merchantId: m.id, name: quien, email: `rgpd2172.${n}.${quien}.${SELLO}@qa.invalid`, status },
      });
      const empleado = await miembro('empleado', 'active');
      const invitado = await miembro('invitado', 'invited');
      const fila = async (nombre, datos) => {
        const token = `${nombre}-${n}-${SELLO}`;
        await prisma.authSession.create({ data: { merchantId: m.id, token, expiresAt: new Date(Date.now() + 7 * DIA), ...datos } });
        return token;
      };
      return {
        dueno: await fila('dueno', { type: 'session' }),
        empleado: await fila('empleado', { type: 'session', teamMemberId: empleado.id }),
        acceso: await fila('acceso', { type: 'magic_link', expiresAt: new Date(Date.now() + 10 * 60_000) }),
        invitacion: await fila('invitacion', { type: 'magic_link', teamMemberId: invitado.id }),
        gastado: await fila('gastado', { type: 'magic_link', usedAt: new Date() }),
      };
    };

    try {
      await withMerchant(prisma, alta('suprimida'), async (a) => {
        await withMerchant(prisma, alta('ajena'), async (b) => {
          const deA = await abrirPuertas(a, 'a');
          const deB = await abrirPuertas(b, 'b');
          // SUELO: antes de suprimir, las cuatro sesiones abren.
          for (const s of [deA.dueno, deA.empleado, deB.dueno, deB.empleado]) assert.equal(await abre(s), 200, `🔴 ${s} no abre ni antes.`);

          const r = await suprimirMerchant({ merchantId: a.id, actor: ACTOR, db: prisma });
          assert.equal(r.ok, true, `🔴 la supresión no completó: ${r.motivo}`);
          assert.equal(await nombre(a), REDACTADO);
          assert.deepEqual({ dueno: await abre(deA.dueno), empleado: await abre(deA.empleado) }, { dueno: 401, empleado: 401 },
            '🔴 una sesión de antes sigue abriendo rutas de una empresa suprimida.');
          for (const e of ['acceso', 'invitacion']) {
            assert.equal(await canjea(deA[e]), '/login.html?error=link_expired', `🔴 el enlace de ${e} abre una empresa suprimida.`);
          }
          const vivos = { merchantId: a.id, expiresAt: { gt: new Date() } };
          assert.equal(await prisma.authSession.count({ where: vivos }), 0, '🔴 queda algún acceso sin caducar.');
          assert.equal(await prisma.authSession.count({ where: { merchantId: a.id } }), 5, '🔴 la supresión no borra filas: se caducan.');

          // ── La otra empresa, igual que estaba. ──
          assert.equal(await abre(deB.dueno), 200, '🔴 se ha echado al dueño de OTRA empresa.');
          assert.equal(await abre(deB.empleado), 200, '🔴 se ha echado a un empleado de OTRA empresa.');
          assert.equal(await prisma.authSession.count({ where: { merchantId: b.id, expiresAt: { gt: new Date() } } }), 5, '🔴 faltan accesos de OTRA empresa.');
          assert.equal(await canjea(deB.invitacion), '/dashboard/', '🔴 la invitación de OTRA empresa ha dejado de valer.');
        });
      });
    } finally {
      await new Promise((ok) => { server.close(ok); server.closeAllConnections?.(); });
    }
  });

test('SCRUM-2172 · CONTRA POSTGRES: si falla a mitad, la empresa no queda a medias y el intento queda anotado',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' },
  async () => {
    exigirBancoDesechable(URL_BANCO);
    const roto = (c) => new Proxy(c, {
      get(o, k) {
        if (k === '$transaction') return (f, op) => o.$transaction((tx) => f(roto(tx)), op);
        if (k === 'authSession') return { updateMany: async () => { throw new Error('fallo sembrado'); } };
        return o[k];
      },
    });
    await withMerchant(prisma, alta('rota'), async (m) => {
      await prisma.authSession.create({
        data: { merchantId: m.id, token: `rota-${SELLO}`, type: 'session', expiresAt: new Date(Date.now() + 60_000) },
      });
      await assert.rejects(suprimirMerchant({ merchantId: m.id, actor: ACTOR, db: roto(prisma) }), /fallo sembrado/);
      assert.equal(await nombre(m), alta('rota').name, '🔴 la supresión que falló dejó la empresa a medias.');
      assert.equal(await prisma.authSession.count({ where: { merchantId: m.id } }), 1);
      assert.equal(await prisma.auditLog.count({ where: { merchantId: m.id, action: 'merchant_anonimizado' } }), 1,
        '🔴 el intento fallido no ha dejado constancia.');
    });
  });
