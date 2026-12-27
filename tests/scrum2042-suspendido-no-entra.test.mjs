// SCRUM-2042 · Un operario SUSPENDIDO no entra con un enlace ni con un código que ya tenía.
//
// El defecto: `suspendTeamMember` borraba las filas `session` y dejaba vivas las `magic_link`, y
// `abrirSesionDesde` ponía `status: 'active'` sin mirar el estado. Con un enlace pedido antes, el
// suspendido volvía a entrar y dejaba de estar suspendido.
//
// La decisión (orquestador, por delegación SCRUM-1656 c.21978): las DOS puertas.
//   1. Al suspender se borran sus enlaces y códigos pendientes, los de acceso y los de invitación.
//   2. Al canjear, un suspendido no abre sesión ni cambia de estado, y la condición va en la propia
//      escritura, para que una suspensión simultánea no se cuele.
//
// Cada puerta se prueba SOLA: con las dos puestas, una tapa el fallo de la otra. Por eso hay casos que
// suspenden a mano (sin `suspendTeamMember`) y casos que miran las filas sin canjear nada.
//
// Los casos de memoria doblan Prisma: el doble evalúa las condiciones que conoce y RECHAZA las demás.
// El último caso usa Postgres de verdad (`LIBRO_PG_URL`, el banco que CI levanta): que la segunda
// escritura espere a la primera y vuelva a mirar el estado lo hace la base, no un doble.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { withMerchant } from './_merchant-fixture.mjs';

const require = createRequire(import.meta.url);
const A = require('../dist/modules/auth/domain/auth.service.js');
const E = require('../dist/modules/team/domain/team.service.js');
const { prisma } = require('../dist/core/db/prisma.js');
const { config } = require('../dist/core/config/env.js');
const correo = require('../dist/integrations/enviarCorreo.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/auth/domain/auth.service.ts',
    de: "where: { id: teamMemberId, merchantId: session.merchantId, status: { in: ['invited', 'active'] } },",
    a: 'where: { id: teamMemberId, merchantId: session.merchantId },',
    cae: 'suspendido con el enlace vivo',
  },
  {
    fichero: 'src/modules/auth/domain/auth.service.ts',
    de: 'if (admitido.count !== 1) return null;',
    a: '',
    cae: 'lo suspenden entre leer el código y abrir la sesión',
  },
  {
    fichero: 'src/modules/team/domain/team.service.ts',
    de: "{ type: 'magic_link', usedAt: null },",
    a: '',
    cae: 'suspender borra sus enlaces pendientes',
  },
  {
    fichero: 'src/modules/team/domain/team.service.ts',
    de: "if (existing?.status === 'suspended') {",
    a: 'if (false) {',
    cae: 'volver a invitar',
  },
];

// La receta del código, escrita aquí aparte (el servidor no la exporta), como en scrum1894.
function codigoDe(token) {
  const huella = crypto.createHash('sha256').update(`yaqu-codigo-de-acceso:${token}`).digest();
  return String(huella.readUInt32BE(0) % 1_000_000).padStart(6, '0');
}

const MIN = 60_000;
const DIA = 24 * 60 * MIN;

// ── Prisma doblado ──────────────────────────────────────────────────────────────────────────────────
let filas = [];
let miembros = [];
let siguienteId = 1;
let alGastar = null; // se llama justo después de gastar la credencial: el hueco de la carrera

/** Evalúa un `where` de Prisma con las formas que usa este código; una que no conoce, la rechaza. */
function cumple(f, where) {
  return Object.entries(where).every(([campo, cond]) => {
    if (campo === 'OR') return cond.some((c) => cumple(f, c));
    if (!(campo in f)) throw new Error(`el doble no conoce el campo «${campo}»: no lo ignoro`);
    if (cond === null || typeof cond !== 'object') return f[campo] === cond;
    const claves = Object.keys(cond).join();
    if (claves === 'in') return cond.in.includes(f[campo]);
    if (claves === 'gt') return f[campo] > cond.gt;
    throw new Error(`el doble no sabe evaluar «${campo}: {${claves}}»: no lo ignoro`);
  });
}
const copia = (f) => (f ? { ...f } : null);

const DOBLES = {
  merchant: {
    findUnique: async ({ where }) => (where.id === undefined ? null : { id: where.id, name: 'Fontanería de prueba' }),
    findFirst: async () => null,
  },
  teamMember: {
    findUnique: async ({ where }) => copia(miembros.find((m) => cumple(m, where))),
    findFirst: async ({ where }) => copia(miembros.find((m) => cumple(m, where))),
    update: async ({ where, data }) => copia(Object.assign(miembros.find((m) => cumple(m, where)), data)),
    updateMany: async ({ where, data }) => {
      const t = miembros.filter((m) => cumple(m, where));
      t.forEach((m) => Object.assign(m, data));
      return { count: t.length };
    },
  },
  authSession: {
    findUnique: async ({ where }) => copia(filas.find((f) => cumple(f, where))),
    findMany: async ({ where, take }) => filas.filter((f) => cumple(f, where)).sort((a, b) => b.id - a.id).slice(0, take).map(copia),
    updateMany: async ({ where, data }) => {
      const t = filas.filter((f) => cumple(f, where));
      t.forEach((f) => Object.assign(f, data));
      if (alGastar) await alGastar();
      return { count: t.length };
    },
    deleteMany: async ({ where }) => {
      const antes = filas.length;
      filas = filas.filter((f) => !cumple(f, where));
      return { count: antes - filas.length };
    },
    create: async ({ data }) => {
      const f = { id: siguienteId++, usedAt: null, createdAt: new Date(), teamMemberId: null, ...data };
      filas.push(f);
      return copia(f);
    },
  },
};

async function conDobles(cuerpo) {
  const orig = [];
  for (const [modelo, metodos] of Object.entries(DOBLES)) {
    for (const [m, f] of Object.entries(metodos)) {
      orig.push([modelo, m, prisma[modelo][m]]);
      prisma[modelo][m] = f;
    }
  }
  const tx = prisma.$transaction;
  prisma.$transaction = async (x) => (typeof x === 'function' ? x(prisma) : Promise.all(x));
  filas = [];
  miembros = [];
  alGastar = null;
  try {
    return await cuerpo();
  } finally {
    for (const [modelo, m, f] of orig) prisma[modelo][m] = f;
    prisma.$transaction = tx;
  }
}

const M = 2042_001;
function operario(status, id = 71) {
  const m = { id, merchantId: M, name: 'Operario de prueba', email: `operario${id}@prueba.test`, role: 'tecnico', status };
  miembros.push(m);
  return m;
}
function enlace(m, { vida = 15 * MIN, usedAt = null, type = 'magic_link' } = {}) {
  const createdAt = new Date();
  const f = {
    id: siguienteId++, merchantId: m.merchantId, teamMemberId: m.id, type, usedAt,
    token: `tok-${siguienteId}-${crypto.randomBytes(8).toString('hex')}`,
    createdAt, expiresAt: new Date(createdAt.getTime() + vida),
  };
  filas.push(f);
  return f;
}
const sesiones = () => filas.filter((f) => f.type === 'session');

// ── Puerta 2 · el canje ─────────────────────────────────────────────────────────────────────────────

test('SCRUM-2042 · suspendido con el enlace vivo: el enlace no abre sesión y sigue suspendido', () => conDobles(async () => {
  const m = operario('active');
  const f = enlace(m);
  m.status = 'suspended'; // a mano: así la fila sigue viva y solo queda la puerta del canje
  assert.equal(await A.verifyMagicLink(f.token), null, '🔴 el enlace de un suspendido abrió sesión');
  assert.equal(m.status, 'suspended', '🔴 el canje levantó la suspensión');
  assert.equal(sesiones().length, 0);
}));

test('SCRUM-2042 · suspendido con el código vivo: el código no abre sesión y sigue suspendido', () => conDobles(async () => {
  const m = operario('active');
  const f = enlace(m);
  m.status = 'suspended';
  assert.equal(await A.canjearCodigoDeAcceso(m.email, codigoDe(f.token)), null);
  assert.equal(m.status, 'suspended');
  assert.equal(sesiones().length, 0);
}));

test('SCRUM-2042 · lo suspenden entre leer el código y abrir la sesión: no hay sesión y sigue suspendido', () => conDobles(async () => {
  const m = operario('active');
  const f = enlace(m);
  let hueco = 0;
  alGastar = async () => { hueco += 1; alGastar = null; await E.suspendTeamMember(m.id, M); };
  assert.equal(await A.canjearCodigoDeAcceso(m.email, codigoDe(f.token)), null, '🔴 el código abrió sesión a un suspendido');
  assert.equal(hueco, 1, 'la suspensión no cayó en el hueco: el caso no mide nada');
  assert.equal(m.status, 'suspended');
  assert.equal(sesiones().length, 0);
}));

test('SCRUM-2042 · control: un invitado entra y queda activo, por enlace y por código', () => conDobles(async () => {
  const a = operario('invited', 71);
  assert.notEqual(await A.verifyMagicLink(enlace(a, { vida: 7 * DIA }).token), null);
  assert.equal(a.status, 'active');
  const b = operario('invited', 72);
  assert.notEqual(await A.canjearCodigoDeAcceso(b.email, codigoDe(enlace(b).token)), null);
  assert.equal(b.status, 'active');
  assert.deepEqual(sesiones().map((s) => [s.merchantId, s.teamMemberId]), [[M, 71], [M, 72]], 'cada sesión es de su operario');
}));

test('SCRUM-2042 · control: un activo sigue entrando, por enlace y por código', () => conDobles(async () => {
  const m = operario('active');
  assert.notEqual(await A.verifyMagicLink(enlace(m).token), null);
  assert.notEqual(await A.canjearCodigoDeAcceso(m.email, codigoDe(enlace(m).token)), null);
  assert.equal(m.status, 'active');
  assert.equal(sesiones().length, 2);
}));

// ── Puerta 1 · la suspensión ────────────────────────────────────────────────────────────────────────

test('SCRUM-2042 · suspender borra sus enlaces pendientes, de acceso y de invitación, y sus sesiones; nada de los demás', () => conDobles(async () => {
  const m = operario('active', 71);
  const otro = operario('active', 72);
  enlace(m); // acceso
  enlace(m, { vida: 7 * DIA }); // invitación
  enlace(m, { type: 'session', vida: 30 * DIA });
  const gastado = enlace(m, { usedAt: new Date() });
  const ajenas = [enlace(otro), enlace(otro, { type: 'session', vida: 30 * DIA })];
  await E.suspendTeamMember(m.id, M);
  assert.deepEqual(filas.map((f) => f.id), [gastado.id, ...ajenas.map((f) => f.id)], '🔴 quedó vivo algo del suspendido, o se borró lo de otro');
  assert.equal(m.status, 'suspended');
  assert.equal(otro.status, 'active');
}));

test('SCRUM-2042 · suspender a un operario de OTRO comercio no toca nada (regla 2)', () => conDobles(async () => {
  const m = operario('active');
  enlace(m);
  await assert.rejects(() => E.suspendTeamMember(m.id, M + 1), /member_not_found/);
  assert.equal(m.status, 'active');
  assert.equal(filas.length, 1);
}));

test('SCRUM-2042 · volver a invitar a un suspendido: entra con el enlace NUEVO y no con el viejo', () => conDobles(async () => {
  const m = operario('suspended');
  // Suspendido ANTES de este arreglo: su enlace y su sesión de entonces siguen en la base.
  const viejo = enlace(m, { vida: 7 * DIA });
  const sesionVieja = enlace(m, { type: 'session', vida: 30 * DIA });
  // El token del enlace nuevo se lee de la carta: la fila guarda su huella (SCRUM-2021b).
  let carta = '';
  const { enviarCorreo } = correo;
  const { SMTP_URL } = config;
  config.SMTP_URL = 'smtp://prueba.invalid';
  correo.enviarCorreo = async (c) => { carta = c.html; return { enviado: true }; };
  try {
    await E.createTeamMember({ merchantId: M, name: m.name, email: m.email, role: 'tecnico', merchantName: 'Fontanería de prueba' });
  } finally { correo.enviarCorreo = enviarCorreo; config.SMTP_URL = SMTP_URL; }
  const tokenNuevo = /token=([^"&\s<]+)/.exec(carta)?.[1];
  assert.equal(m.status, 'invited');
  assert.equal(await A.verifyMagicLink(viejo.token), null, '🔴 el enlace viejo revive al volver a invitar');
  assert.equal(filas.some((f) => f.id === sesionVieja.id), false, '🔴 la sesión vieja revive al volver a invitar');
  assert.equal(m.status, 'invited');
  const nuevos = filas.filter((f) => f.type === 'magic_link');
  assert.equal(nuevos.length, 1);
  assert.notEqual(await A.verifyMagicLink(tokenNuevo), null, 'el enlace nuevo no entra');
  assert.equal(m.status, 'active');
}));

// ── La carrera, con Postgres de verdad ──────────────────────────────────────────────────────────────

test('SCRUM-2042 · Postgres: el canje que llega con la suspensión a medias ESPERA y no entra', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (Postgres desechable)' }, async () => {
  const sello = Date.now();
  await withMerchant(prisma, { name: 'QA S2042', email: `qa-s2042-${sello}@test.local` }, async (merchant) => {
    const m = await prisma.teamMember.create({
      data: { merchantId: merchant.id, name: 'QA Operario', email: `qa-s2042-op-${sello}@test.local`, role: 'tecnico', status: 'active' },
    });
    const token = crypto.randomBytes(16).toString('hex');
    await prisma.authSession.create({
      data: { merchantId: merchant.id, teamMemberId: m.id, token, type: 'magic_link', expiresAt: new Date(Date.now() + 15 * MIN) },
    });
    let canje;
    await prisma.$transaction(async (tx) => {
      await tx.teamMember.update({ where: { id: m.id }, data: { status: 'suspended' } });
      canje = A.verifyMagicLink(token);
      let espera = false;
      for (let i = 0; i < 60 && !espera; i += 1) {
        // Quien espera por ESTA transacción. `pg_stat_activity` no sirve: dentro de una transacción es una foto fija.
        const [{ n }] = await tx.$queryRaw`SELECT count(*)::int AS n FROM pg_locks WHERE NOT granted AND pg_backend_pid() = ANY (pg_blocking_pids(pid))`;
        espera = n > 0;
        if (!espera) await new Promise((r) => setTimeout(r, 50));
      }
      assert.ok(espera, 'el canje no llegó a esperar por la fila del operario: el caso no mide la carrera');
    }, { timeout: 20_000 });
    assert.equal(await canje, null, '🔴 el canje abrió sesión a un operario que se estaba suspendiendo');
    assert.equal((await prisma.teamMember.findUnique({ where: { id: m.id } })).status, 'suspended');
    assert.equal(await prisma.authSession.count({ where: { teamMemberId: m.id, type: 'session' } }), 0);
  });
  await prisma.$disconnect();
});
