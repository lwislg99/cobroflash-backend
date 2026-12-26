// SCRUM-2021b · `auth_sessions.token` guarda la huella del token, no el token.
//
// Tres cosas, por TODAS las puertas que escriben la fila (enlace de acceso, invitación, sesión y el acceso
// de pruebas de staging):
//   1. lo que recibe la persona no es lo que se guarda, y con lo que recibe entra;
//   2. lo guardado, presentado como token, no abre nada;
//   3. las sesiones y los enlaces de antes del cambio siguen valiendo hasta que caducan.
//
// Los casos van en memoria (un doble de Prisma que RECHAZA la condición que no conoce) y el último, por el
// servicio real sobre Postgres (`LIBRO_PG_URL`).
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { createRequire } from 'node:module';
import express from 'express';
import { withMerchant } from './_merchant-fixture.mjs';

const require = createRequire(import.meta.url);
const A = require('../dist/modules/auth/domain/auth.service.js');
const T = require('../dist/modules/auth/domain/tokenDeAcceso.js');
const correo = require('../dist/integrations/enviarCorreo.js');
const { prisma } = require('../dist/core/db/prisma.js');
const rutas = require('../dist/modules/auth/app/routes/auth.routes.js').default;

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/auth/domain/tokenDeAcceso.ts',
    de: 'if (!token || token.startsWith(PREFIJO_HUELLA)) return null;',
    a: 'if (!token) return null;',
    cae: 'lo guardado no sirve como token',
  },
  {
    fichero: 'src/modules/auth/domain/tokenDeAcceso.ts',
    de: 'if (!token.startsWith(PREFIJO_TOKEN)) return token;',
    a: 'if (!token.startsWith(PREFIJO_TOKEN)) return null;',
    cae: 'lo de antes del cambio sigue valiendo',
  },
  {
    fichero: 'src/modules/auth/domain/auth.service.ts',
    de: "teamMemberId: params.teamMemberId, token: guardado, type: 'magic_link', expiresAt }",
    a: "teamMemberId: params.teamMemberId, token, type: 'magic_link', expiresAt }",
    cae: 'el enlace de acceso',
  },
  {
    fichero: 'src/modules/auth/domain/auth.service.ts',
    de: '      token: guardado,\n',
    a: '      token,\n',
    cae: 'la invitación',
  },
  {
    fichero: 'src/modules/auth/domain/auth.service.ts',
    de: "token: guardado,\n    type: 'session',",
    a: "token: sessionToken,\n    type: 'session',",
    cae: 'el enlace de acceso',
  },
  {
    fichero: 'src/modules/auth/app/routes/auth.routes.ts',
    de: "teamMemberId, token: guardado, type: 'session'",
    a: "teamMemberId, token, type: 'session'",
    cae: 'el acceso de pruebas',
  },
];

const MIN = 60_000;
const DIA = 24 * 60 * MIN;
const M = 2021_001;
const DUENO = 'dueno-2021b@prueba.test';
/** La receta, escrita aquí aparte: si el servidor cambia la suya, los enlaces vivos dejarían de valer. */
const huellaDe = (token) => `h2:${crypto.createHash('sha256').update(token).digest('hex')}`;

let filas = [];
let siguienteId = 1;
const cartas = [];

function cumple(f, where) {
  return Object.entries(where).every(([campo, cond]) => {
    if (!(campo in f)) throw new Error(`el doble no conoce el campo «${campo}»: no lo ignoro`);
    if (cond === null || typeof cond !== 'object') return f[campo] === cond;
    if (Object.keys(cond).join() === 'gt') return f[campo] > cond.gt;
    throw new Error(`el doble no sabe evaluar «${campo}»: no lo ignoro`);
  });
}
const conDueno = (f) => (f ? { ...f, merchant: { id: f.merchantId, plan: 'pro' }, teamMember: f.teamMemberId ? { id: f.teamMemberId, role: 'tecnico', status: 'active' } : null } : null);
const DOBLES = {
  merchant: { findUnique: async ({ where }) => (where.email === DUENO || where.id === M ? { id: M, name: 'Fontanería de prueba', email: DUENO } : null) },
  teamMember: { findUnique: async () => null, updateMany: async () => ({ count: 1 }) },
  authSession: {
    findUnique: async ({ where }) => conDueno(filas.find((f) => cumple(f, where))),
    findMany: async ({ where, take }) => filas.filter((f) => cumple(f, where)).sort((a, b) => b.id - a.id).slice(0, take).map((f) => ({ ...f })),
    updateMany: async ({ where, data }) => { const t = filas.filter((f) => cumple(f, where)); t.forEach((f) => Object.assign(f, data)); return { count: t.length }; },
    deleteMany: async ({ where }) => { const n = filas.length; filas = filas.filter((f) => !cumple(f, where)); return { count: n - filas.length }; },
    create: async ({ data }) => { const f = { id: siguienteId++, usedAt: null, createdAt: new Date(), teamMemberId: null, ...data }; filas.push(f); return { ...f }; },
  },
};

async function conCartas(cuerpo) {
  const { enviarCorreo } = correo;
  const { log } = console;
  cartas.length = 0;
  correo.enviarCorreo = async (c) => { cartas.push(c); return { enviado: true }; };
  console.log = () => {};
  try { return await cuerpo(); } finally { correo.enviarCorreo = enviarCorreo; console.log = log; }
}

async function conDobles(cuerpo) {
  const orig = [];
  for (const [modelo, metodos] of Object.entries(DOBLES)) {
    for (const [m, f] of Object.entries(metodos)) { orig.push([modelo, m, prisma[modelo][m]]); prisma[modelo][m] = f; }
  }
  const tx = prisma.$transaction;
  prisma.$transaction = async (x) => x(prisma);
  filas = [];
  try { return await conCartas(cuerpo); } finally {
    for (const [modelo, m, f] of orig) prisma[modelo][m] = f;
    prisma.$transaction = tx;
  }
}

/** El token que recibió la persona: el del enlace de la última carta. */
function tokenDeLaCarta() {
  const m = /\/auth\/verify\?token=([^"&\s<]+)/.exec(cartas.at(-1)?.html ?? '');
  assert.ok(m, 'la carta no lleva enlace: el caso no mide nada');
  return decodeURIComponent(m[1]);
}
function antigua(type, vida) {
  const f = { id: siguienteId++, merchantId: M, teamMemberId: null, type, usedAt: null, token: crypto.randomBytes(32).toString('hex'), createdAt: new Date(), expiresAt: new Date(Date.now() + vida) };
  filas.push(f);
  return f;
}

test('SCRUM-2021b · el enlace de acceso y la sesión que abre: se guarda la huella y se entra con el token', () => conDobles(async () => {
  await A.requestMagicLink(DUENO);
  const enlace = tokenDeLaCarta();
  assert.equal(filas[0].token, huellaDe(enlace), '🔴 la fila del enlace no guarda la huella');
  const sesion = await A.verifyMagicLink(enlace);
  assert.ok(sesion, 'el enlace no entra');
  assert.equal(filas[1].type, 'session');
  assert.equal(filas[1].token, huellaDe(sesion), '🔴 la fila de la sesión no guarda la huella');
  assert.equal((await A.getSession(sesion))?.merchantId, M);
}));

test('SCRUM-2021b · la invitación guarda la huella y entra con su enlace', () => conDobles(async () => {
  const { config } = require('../dist/core/config/env.js');
  const smtp = config.SMTP_URL;
  config.SMTP_URL = 'smtp://prueba.invalid';
  try {
    await A.inviteTeamMember({ merchantId: M, teamMemberId: 71, memberName: 'Operario', memberEmail: 'op@prueba.test', merchantName: 'Fontanería' });
  } finally { config.SMTP_URL = smtp; }
  const enlace = tokenDeLaCarta();
  assert.equal(filas[0].token, huellaDe(enlace), '🔴 la fila de la invitación no guarda la huella');
  assert.ok(await A.verifyMagicLink(enlace));
}));

test('SCRUM-2021b · el código que va en la carta entra', () => conDobles(async () => {
  await A.requestMagicLink(DUENO);
  const m = /<strong[^>]*>(\d{3}) (\d{3})<\/strong>/.exec(cartas.at(-1).html);
  assert.ok(m, 'la carta no lleva código: el caso no mide nada');
  const sesion = await A.canjearCodigoDeAcceso(DUENO, m[1] + m[2]);
  assert.ok(sesion && await A.getSession(sesion), 'el código de la carta no abre sesión');
}));

test('SCRUM-2021b · lo guardado no sirve como token: ni de sesión, ni de enlace, ni para cerrar', () => conDobles(async () => {
  await A.requestMagicLink(DUENO);
  assert.equal(await A.verifyMagicLink(filas[0].token), null, '🔴 lo guardado del enlace entra');
  const sesion = await A.verifyMagicLink(tokenDeLaCarta());
  const guardada = filas[1].token;
  assert.equal(await A.getSession(guardada), null, '🔴 lo guardado de la sesión entra');
  await A.revokeSession(guardada);
  assert.ok(await A.getSession(sesion), 'lo guardado cerró la sesión');
}));

test('SCRUM-2021b · lo de antes del cambio sigue valiendo hasta caducar, por enlace y por sesión', () => conDobles(async () => {
  const sesion = antigua('session', 30 * DIA);
  assert.equal((await A.getSession(sesion.token))?.id, sesion.id, '🔴 una sesión de antes se queda fuera');
  assert.ok(await A.verifyMagicLink(antigua('magic_link', 7 * DIA).token), '🔴 un enlace de antes se queda fuera');
  assert.equal(await A.getSession(antigua('session', -1000).token), null, 'una sesión de antes ya caducada entra');
}));

test('SCRUM-2021b · cerrar sesión quita la fila, sea de antes o de ahora', () => conDobles(async () => {
  await A.requestMagicLink(DUENO);
  const nueva = await A.verifyMagicLink(tokenDeLaCarta());
  const vieja = antigua('session', DIA).token;
  await A.revokeSession(nueva);
  await A.revokeSession(vieja);
  assert.deepEqual(filas.map((f) => f.type), ['magic_link'], 'quedó una sesión sin cerrar');
}));

test('SCRUM-2021b · el acceso de pruebas guarda la huella y su cookie entra', () => conDobles(async () => {
  const antes = { ...process.env };
  Object.assign(process.env, { E2E_TEST_LOGIN_ENABLED: 'true', E2E_TEST_LOGIN_SECRET: 'secreto-2021b', E2E_TEST_LOGIN_EMAILS: DUENO });
  const app = express().use(express.json()).use('/auth', rutas);
  const servidor = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  try {
    const cookie = await new Promise((ok, mal) => {
      const req = http.request({ host: '127.0.0.1', port: servidor.address().port, path: '/auth/test-login', method: 'POST', agent: false, headers: { 'Content-Type': 'application/json' } },
        (r) => { r.resume(); r.on('end', () => ok(r.headers['set-cookie']?.[0] ?? '')); });
      req.on('error', mal);
      req.end(JSON.stringify({ email: DUENO, secret: 'secreto-2021b' }));
    });
    const token = /pf_session=([^;]+)/.exec(cookie)?.[1];
    assert.ok(token, 'no puso cookie: el caso no mide nada');
    assert.equal(filas[0].token, huellaDe(token), '🔴 el acceso de pruebas no guarda la huella');
    assert.ok(await A.getSession(token));
  } finally {
    await new Promise((ok) => servidor.close(ok));
    for (const k of ['E2E_TEST_LOGIN_ENABLED', 'E2E_TEST_LOGIN_SECRET', 'E2E_TEST_LOGIN_EMAILS']) {
      if (antes[k] === undefined) delete process.env[k]; else process.env[k] = antes[k];
    }
  }
}));

test('SCRUM-2021b · cada token es distinto y su valor guardado también', () => {
  const vistos = Array.from({ length: 50 }, () => T.tokenNuevo());
  assert.equal(new Set(vistos.map((v) => v.token)).size, 50);
  assert.equal(new Set(vistos.map((v) => v.guardado)).size, 50);
  assert.equal(T.valorGuardado(''), null);
});

test('SCRUM-2021b · Postgres: enlace → sesión → cierre, y una sesión de antes convive', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (Postgres desechable)' }, async () => {
  const email = `qa-s2021b-${Date.now()}@test.local`;
  await withMerchant(prisma, { name: 'QA S2021b', email }, (merchant) => conCartas(async () => {
    const vieja = crypto.randomBytes(32).toString('hex');
    await prisma.authSession.create({ data: { merchantId: merchant.id, token: vieja, type: 'session', expiresAt: new Date(Date.now() + DIA) } });
    await A.requestMagicLink(email);
    const sesion = await A.verifyMagicLink(tokenDeLaCarta());
    assert.equal((await A.getSession(sesion))?.merchantId, merchant.id);
    assert.equal((await A.getSession(vieja))?.merchantId, merchant.id, '🔴 una sesión de antes se queda fuera');
    const guardados = (await prisma.authSession.findMany({ where: { merchantId: merchant.id }, select: { token: true } })).map((f) => f.token);
    assert.equal(guardados.length, 3);
    assert.equal(guardados.filter((g) => g.startsWith('h2:')).length, 2, '🔴 algo nuevo se guardó sin huella');
    for (const g of guardados.filter((x) => x.startsWith('h2:'))) assert.equal(await A.getSession(g), null, '🔴 lo guardado entra');
    await A.revokeSession(sesion);
    assert.equal(await A.getSession(sesion), null);
    assert.ok(await A.getSession(vieja));
  }));
  await prisma.$disconnect();
});
