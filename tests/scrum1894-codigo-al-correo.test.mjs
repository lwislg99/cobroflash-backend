// SCRUM-1894 · Entrar con el CÓDIGO del correo, además del enlace (hotfix del piloto, SCRUM-1893).
//
// Lo que no puede fallar, y que prueba este fichero sin red y sin base (Prisma doblado en memoria):
//  ① el correo del enlace lleva el código, que SALE del token (misma fila, mismos 15 min);
//  ② el código abre sesión y se GASTA: la segunda vez, 401; y gastar el ENLACE también lo mata;
//  ③ solo vale el del ÚLTIMO correo de acceso: ni el de un correo anterior, ni uno caducado, ni el de
//    una invitación al equipo (7 días, otra clase de correo);
//  ④ «ese email no existe» y «código equivocado» contestan EXACTAMENTE igual (no se delatan cuentas);
//  ⑤ intentos: el tope POR CORREO salta aunque cada intento venga de otra IP.
// Diseño y textos T1–T7 firmados por delegación en SCRUM-1656 c.23139 (uso nº34); excepción de carril
// (auth es J3) en SCRUM-1894 c.23138.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import express from 'express';

const require = createRequire(import.meta.url);
const A = require('../dist/modules/auth/domain/auth.service.js');
const correo = require('../dist/integrations/enviarCorreo.js');
const { prisma } = require('../dist/core/db/prisma.js');
const modRutas = require('../dist/modules/auth/app/routes/auth.routes.js');
const router = modRutas.default ?? modRutas;

// Catálogo del meta-guard (SCRUM-1387 / A3, SCRUM-1731). Medidas a mano el 3-dic sobre `dist/` (base
// 12/0): cada una tumba al menos un caso; la del gasto, tres.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/auth/domain/auth.service.ts',
    de: 'const ultimo = recientes.find(esCorreoDeAcceso);',
    a: 'const ultimo = recientes.find((f) => esCorreoDeAcceso(f) && codigoDelEnlace(f.token) === codigo) ?? recientes.find(esCorreoDeAcceso);',
    cae: 'el código de un correo ANTERIOR no vale',
  },
  {
    fichero: 'src/modules/auth/domain/auth.service.ts',
    de: 'where: { id: ultimo.id, usedAt: null, expiresAt: { gt: ahora } },',
    a: 'where: { id: ultimo.id },',
    cae: 'la segunda vez, 401',
  },
  {
    fichero: 'src/modules/auth/domain/auth.service.ts',
    de: 'return fila.expiresAt.getTime() - fila.createdAt.getTime() <= MAGIC_LINK_TTL_MS + 60_000;',
    a: 'return true;',
    cae: 'una INVITACIÓN al equipo',
  },
  {
    fichero: 'src/modules/auth/app/routes/auth.routes.ts',
    de: 'if (hitRateLimit(`codigo-por-correo:${email}`, INTENTOS_DE_CODIGO_POR_CORREO, VENTANA_DEL_CODIGO_MS)) {',
    a: 'if (false) {',
    cae: 'el tope POR CORREO salta',
  },
];

// El ORÁCULO: la receta del código, escrita aquí aparte (el servidor no la exporta). Si el servidor
// cambiara la suya, el caso ① del correo y todos los de la ruta caen: el código del correo dejaría de
// ser el que este test sabe calcular a partir del token.
const crypto = require('node:crypto');
function codigoDe(token) {
  const huella = crypto.createHash('sha256').update(`yaqu-codigo-de-acceso:${token}`).digest();
  return String(huella.readUInt32BE(0) % 1_000_000).padStart(6, '0');
}

const T1 = '¿Vas a entrar desde otro aparato? Escribe este código en la pantalla de acceso:';
const T2 = 'El enlace y el código son de un solo uso y caducan en 15 minutos. Si no lo solicitaste, puedes ignorar este correo.';
const T6 = 'El código no es correcto o ha caducado. Usa el del último correo o pide otro.';
const T7 = 'Escribe las 6 cifras del código.';

const MERCHANT = 7;
const MIN = 60_000;

// ── Prisma doblado: una tabla `auth_sessions` en memoria y un único dueño por correo ──────────────────
const filas = [];
let siguienteId = 1;
const DUENOS = new Map(); // email → merchantId

function doblarPrisma() {
  const orig = {
    mf: prisma.merchant.findUnique, tf: prisma.teamMember.findUnique, tu: prisma.teamMember.update,
    sfm: prisma.authSession.findMany, sum: prisma.authSession.updateMany, sc: prisma.authSession.create,
    sfu: prisma.authSession.findUnique, su: prisma.authSession.update,
  };
  prisma.merchant.findUnique = async ({ where }) => {
    if (where.email !== undefined) return DUENOS.has(where.email) ? { id: DUENOS.get(where.email), name: 'Fontanería de prueba' } : null;
    return { id: where.id, name: 'Fontanería de prueba' };
  };
  prisma.teamMember.findUnique = async () => null;
  prisma.teamMember.update = async () => ({});
  prisma.authSession.findMany = async ({ where, take }) => filas
    .filter((f) => f.merchantId === where.merchantId && f.teamMemberId === where.teamMemberId && f.type === where.type)
    .sort((a, b) => b.id - a.id)
    .slice(0, take);
  prisma.authSession.updateMany = async ({ where, data }) => {
    const f = filas.find((x) => x.id === where.id);
    if (!f || f.usedAt !== null || !(f.expiresAt > where.expiresAt.gt)) return { count: 0 };
    Object.assign(f, data);
    return { count: 1 };
  };
  prisma.authSession.create = async ({ data }) => {
    const f = { id: siguienteId++, usedAt: null, createdAt: new Date(), type: 'session', teamMemberId: null, ...data };
    filas.push(f);
    return f;
  };
  prisma.authSession.findUnique = async ({ where }) => filas.find((f) => f.token === where.token) ?? null;
  prisma.authSession.update = async ({ where, data }) => Object.assign(filas.find((f) => f.id === where.id), data);
  return () => {
    prisma.merchant.findUnique = orig.mf; prisma.teamMember.findUnique = orig.tf; prisma.teamMember.update = orig.tu;
    prisma.authSession.findMany = orig.sfm; prisma.authSession.updateMany = orig.sum; prisma.authSession.create = orig.sc;
    prisma.authSession.findUnique = orig.sfu; prisma.authSession.update = orig.su;
  };
}

/** Una fila `magic_link` como la deja el código de verdad: creada hace `hace` ms, viva `vida` ms. */
function filaMagica(merchantId, { hace = 0, vida = 15 * MIN } = {}) {
  const createdAt = new Date(Date.now() - hace);
  const f = {
    id: siguienteId++, merchantId, teamMemberId: null, type: 'magic_link', usedAt: null,
    token: `tok-${siguienteId}-${Math.random().toString(16).slice(2)}`,
    createdAt, expiresAt: new Date(createdAt.getTime() + vida),
  };
  filas.push(f);
  return f;
}

let n = 0;
/** Un dueño nuevo por caso: los limitadores son de módulo y no se mezclan entre casos. */
function duenoNuevo() {
  const email = `dueno${++n}-${Date.now()}@prueba.test`;
  DUENOS.set(email, MERCHANT + n);
  return { email, merchantId: MERCHANT + n };
}

const pedir = (url, body, cabeceras = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const datos = JSON.stringify(body);
  const req = http.request({
    host: u.hostname, port: u.port, path: u.pathname, method: 'POST', agent: false,
    headers: { 'Content-Type': 'application/json', 'content-length': Buffer.byteLength(datos), ...cabeceras },
  }, (r) => {
    const trozos = [];
    r.on('data', (t) => trozos.push(t));
    r.on('end', () => ok({ status: r.statusCode, cookie: r.headers['set-cookie'], json: JSON.parse(Buffer.concat(trozos).toString('utf8') || '{}') }));
  });
  req.on('error', mal);
  req.end(datos);
});

async function conApp(fn) {
  const restaurar = doblarPrisma();
  const app = express();
  app.use(express.json());
  app.use('/auth', router);
  const server = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  try {
    return await fn(`http://127.0.0.1:${server.address().port}/auth/codigo`);
  } finally {
    await new Promise((ok) => server.close(ok));
    restaurar();
  }
}

// ── ① el código sale del token y viaja en el correo ──────────────────────────────────────────────────

test('SCRUM-1894 ① · el oráculo del test: 6 cifras, determinista, distinto para tokens distintos', () => {
  const a = codigoDe('token-uno');
  assert.match(a, /^\d{6}$/);
  assert.equal(codigoDe('token-uno'), a, 'el mismo token tiene que dar el mismo código');
  const vistos = new Set(Array.from({ length: 200 }, (_, i) => codigoDe(`t-${i}`)));
  assert.ok(vistos.size >= 195, `200 tokens dieron solo ${vistos.size} códigos distintos: el código no sale del token`);
});

test('SCRUM-1894 ① · normalizarCodigo: admite espacios y guiones, rechaza lo que no son 6 cifras', () => {
  assert.equal(A.normalizarCodigo('123 456'), '123456');
  assert.equal(A.normalizarCodigo('123-456'), '123456');
  assert.equal(A.normalizarCodigo(' 012345 '), '012345');
  for (const malo of ['12345', '1234567', 'abcdef', '', null, undefined, {}]) {
    assert.equal(A.normalizarCodigo(malo), null, `«${malo}» no puede valer como código`);
  }
});

test('SCRUM-1894 ① · el correo del enlace lleva T1, el código de SU token y la nota T2', async () => {
  const restaurar = doblarPrisma();
  const enviados = [];
  const enviarOrig = correo.enviarCorreo;
  correo.enviarCorreo = async (p) => { enviados.push(p); return { enviado: true }; };
  const logOrig = console.log; console.log = () => {};
  try {
    const { email, merchantId } = duenoNuevo();
    await A.requestMagicLink(email);
    assert.equal(enviados.length, 1, '🔴 CIEGO: no se mandó ningún correo');
    const fila = filas.filter((f) => f.merchantId === merchantId && f.type === 'magic_link').at(-1);
    assert.ok(fila, 'no se creó la fila del enlace');
    const c = codigoDe(fila.token);
    const html = enviados[0].html;
    assert.ok(html.includes(T1), 'falta T1 en el correo');
    assert.ok(html.includes(`${c.slice(0, 3)} ${c.slice(3)}`), 'el correo no lleva el código de SU token');
    assert.ok(html.includes(T2), 'falta la nota T2');
    assert.ok(!html.includes('Este enlace es de un solo uso y caduca en 15 minutos.'), 'la nota vieja sigue en el correo');
    assert.equal(fila.expiresAt.getTime() - fila.createdAt.getTime() <= 15 * MIN + 1000, true, 'el enlace dejó de durar 15 min');
  } finally {
    correo.enviarCorreo = enviarOrig;
    console.log = logOrig;
    restaurar();
  }
});

// ── ② abre sesión y se gasta ─────────────────────────────────────────────────────────────────────────

test('SCRUM-1894 ② · el código bueno abre sesión (cookie) y gasta la fila; la segunda vez, 401', async () => {
  await conApp(async (url) => {
    const { email, merchantId } = duenoNuevo();
    const fila = filaMagica(merchantId);
    const codigo = codigoDe(fila.token);

    const r1 = await pedir(url, { email, codigo: `${codigo.slice(0, 3)} ${codigo.slice(3)}` });
    assert.equal(r1.status, 200);
    assert.deepEqual(r1.json, { ok: true });
    assert.ok((r1.cookie || []).some((c) => c.startsWith('pf_session=')), 'no se puso la cookie de sesión');
    assert.ok(fila.usedAt instanceof Date, 'la fila del enlace no quedó gastada');
    assert.equal(filas.filter((f) => f.merchantId === merchantId && f.type === 'session').length, 1, 'tiene que abrirse UNA sesión');

    const r2 = await pedir(url, { email, codigo });
    assert.equal(r2.status, 401, '🔴 un código usado sigue valiendo');
    assert.deepEqual(r2.json, { error: 'codigo_no_vale', message: T6 });
  });
});

test('SCRUM-1894 ② · gastar el ENLACE mata el código (es la misma credencial)', async () => {
  await conApp(async (url) => {
    const { email, merchantId } = duenoNuevo();
    const fila = filaMagica(merchantId);
    assert.ok(await A.verifyMagicLink(fila.token), 'el enlace no abrió sesión: el caso no mide nada');
    const r = await pedir(url, { email, codigo: codigoDe(fila.token) });
    assert.equal(r.status, 401);
  });
});

// ── ③ solo el del último correo de acceso ────────────────────────────────────────────────────────────

test('SCRUM-1894 ③ · el código de un correo ANTERIOR no vale; el del último, sí', async () => {
  await conApp(async (url) => {
    const { email, merchantId } = duenoNuevo();
    const viejo = filaMagica(merchantId, { hace: 2 * MIN });
    const nuevo = filaMagica(merchantId);
    const rViejo = await pedir(url, { email, codigo: codigoDe(viejo.token) });
    assert.equal(rViejo.status, 401, '🔴 vale el código de un correo que no es el último');
    const rNuevo = await pedir(url, { email, codigo: codigoDe(nuevo.token) });
    assert.equal(rNuevo.status, 200, 'CONTROL: el del último correo tiene que valer');
  });
});

test('SCRUM-1894 ③ · un código CADUCADO no vale', async () => {
  await conApp(async (url) => {
    const { email, merchantId } = duenoNuevo();
    const fila = filaMagica(merchantId, { hace: 16 * MIN });
    const r = await pedir(url, { email, codigo: codigoDe(fila.token) });
    assert.equal(r.status, 401);
    assert.equal(fila.usedAt, null, 'un intento fallido no puede escribir en la fila');
  });
});

test('SCRUM-1894 ③ · una INVITACIÓN al equipo (7 días) no es un correo de acceso: su «código» no vale', async () => {
  await conApp(async (url) => {
    const { email, merchantId } = duenoNuevo();
    const invitacion = filaMagica(merchantId, { vida: 7 * 24 * 60 * MIN });
    const r = await pedir(url, { email, codigo: codigoDe(invitacion.token) });
    assert.equal(r.status, 401, '🔴 el código derivado de una invitación abre sesión');
    assert.equal(invitacion.usedAt, null);
  });
});

// ── ④ no delata cuentas ──────────────────────────────────────────────────────────────────────────────

test('SCRUM-1894 ④ · email inexistente y código equivocado contestan EXACTAMENTE igual', async () => {
  await conApp(async (url) => {
    const { email, merchantId } = duenoNuevo();
    const fila = filaMagica(merchantId);
    const bueno = codigoDe(fila.token);
    const malo = bueno === '000000' ? '000001' : '000000';
    const equivocado = await pedir(url, { email, codigo: malo });
    const inexistente = await pedir(url, { email: `nadie-${Date.now()}@prueba.test`, codigo: malo });
    assert.equal(equivocado.status, 401);
    assert.deepEqual({ s: inexistente.status, j: inexistente.json }, { s: equivocado.status, j: equivocado.json });
  });
});

test('SCRUM-1894 ④ · código mal escrito → 400 con T7 y no consulta ninguna cuenta', async () => {
  await conApp(async (url) => {
    const { email } = duenoNuevo();
    const consultas = [];
    const mf = prisma.merchant.findUnique;
    prisma.merchant.findUnique = async (a) => { consultas.push(a); return mf(a); };
    try {
      const r = await pedir(url, { email, codigo: '12 34' });
      assert.equal(r.status, 400);
      assert.deepEqual(r.json, { error: 'codigo_mal_escrito', message: T7 });
      assert.equal(consultas.length, 0);
    } finally { prisma.merchant.findUnique = mf; }
  });
});

// ── ⑥ la pantalla: el campo aparece al pedir el enlace y entra con el código ──────────────────────

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const HTML_LOGIN = fs.readFileSync(path.join(import.meta.dirname, '..', 'public', 'login.html'), 'utf8');
const { LOGIN_JS } = require('../dist/modules/auth/app/routes/loginNavegador.js');

function bancoDeLogin(respuestaCodigo) {
  const oyentes = new Map();
  const nodo = (id) => ({
    id, value: '', disabled: false, textContent: '', className: '', hidden: id === 'codigo-form', style: { display: '' },
    innerHTML: '', addEventListener(tipo, fn) { oyentes.set(`${id}:${tipo}`, fn); }, focus() {},
  });
  const ids = ['login-form', 'email', 'btn', 'alert', 'resend-row', 'codigo-form', 'codigo', 'btn-codigo'];
  const nodos = Object.fromEntries(ids.map((id) => [id, nodo(id)]));
  nodos['btn-codigo'].textContent = 'Entrar con el código';
  const llamadas = [];
  const ctx = {
    console, URLSearchParams, JSON, location: { search: '', href: '/login.html' }, window: null,
    document: { getElementById: (id) => nodos[id] || null },
    fetch: async (url, opts) => {
      llamadas.push({ url, opts });
      if (url === '/admin/me') return { ok: false, status: 401, json: async () => ({}) };
      if (url === '/auth/login') return { ok: true, status: 200, json: async () => ({ ok: true }) };
      return { ok: respuestaCodigo.status === 200, status: respuestaCodigo.status, json: async () => respuestaCodigo.cuerpo };
    },
    setInterval: () => 1, clearInterval: () => {},
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(LOGIN_JS, ctx, { filename: 'login.js' });
  const esperar = () => new Promise((r) => setImmediate(r));
  return { nodos, llamadas, ctx, oyentes, esperar };
}

test('SCRUM-1894 ⑥ · login.html lleva T3, T4 y T5, el formulario nace oculto y sin style=', () => {
  assert.match(HTML_LOGIN, /<label\b[^>]*\bfor="codigo"[^>]*>Código del correo<\/label>/, 'falta T3');
  assert.ok(HTML_LOGIN.includes('Si abres el correo en otro aparato, escribe aquí las 6 cifras.'), 'falta T4');
  assert.match(HTML_LOGIN, /<button\b[^>]*\bid="btn-codigo"[^>]*>Entrar con el código<\/button>/, 'falta T5');
  assert.match(HTML_LOGIN, /<form\b[^>]*\bid="codigo-form"[^>]*\bhidden\b[^>]*>/, 'el formulario tiene que nacer oculto');
  assert.doesNotMatch(HTML_LOGIN, /\sstyle=/);
});

test('SCRUM-1894 ⑥ · pedir el enlace DESTAPA el código; con el código bueno se entra al panel', async () => {
  const b = bancoDeLogin({ status: 200, cuerpo: { ok: true } });
  assert.equal(b.nodos['codigo-form'].hidden, true);
  b.nodos.email.value = 'dueno@prueba.test';
  b.oyentes.get('login-form:submit')({ preventDefault() {} });
  await b.esperar();
  assert.equal(b.nodos['codigo-form'].hidden, false, '🔴 tras enviar el enlace no aparece el campo del código');

  b.nodos.codigo.value = '123 456';
  b.oyentes.get('codigo-form:submit')({ preventDefault() {} });
  assert.equal(b.nodos['btn-codigo'].textContent, 'Comprobando…');
  await b.esperar(); await b.esperar();
  const llamada = b.llamadas.find((l) => l.url === '/auth/codigo');
  assert.ok(llamada, '🔴 no se llamó a /auth/codigo');
  assert.deepEqual(JSON.parse(llamada.opts.body), { email: 'dueno@prueba.test', codigo: '123 456' });
  assert.equal(b.ctx.location.href, '/dashboard/');
});

test('SCRUM-1894 ⑥ · un código que no vale pinta el message del servidor (T6) y deja reintentar', async () => {
  const b = bancoDeLogin({ status: 401, cuerpo: { error: 'codigo_no_vale', message: T6 } });
  b.nodos.email.value = 'dueno@prueba.test';
  b.nodos.codigo.value = '000000';
  b.oyentes.get('codigo-form:submit')({ preventDefault() {} });
  await b.esperar(); await b.esperar();
  assert.equal(b.nodos.alert.innerHTML, T6);
  assert.equal(b.nodos.alert.className, 'alert error');
  assert.equal(b.nodos['btn-codigo'].disabled, false);
  assert.equal(b.nodos['btn-codigo'].textContent, 'Entrar con el código');
  assert.equal(b.ctx.location.href, '/login.html');
});

// ── ⑤ intentos limitados ─────────────────────────────────────────────────────────────────────────────

test('SCRUM-1894 ⑤ · el tope POR CORREO salta al 6º intento aunque cada uno venga de otra IP', async () => {
  await conApp(async (url) => {
    const { email, merchantId } = duenoNuevo();
    const fila = filaMagica(merchantId);
    const bueno = codigoDe(fila.token);
    const malo = bueno === '000000' ? '000001' : '000000';
    for (let i = 1; i <= 5; i++) {
      const r = await pedir(url, { email, codigo: malo }, { 'x-forwarded-for': `10.0.0.${i}` });
      assert.equal(r.status, 401, `intento ${i}: aún dentro del tope`);
    }
    const sexto = await pedir(url, { email, codigo: bueno }, { 'x-forwarded-for': '10.0.0.99' });
    assert.equal(sexto.status, 429, '🔴 cambiando de IP se salta el tope: el código se puede adivinar');
    assert.equal(sexto.json.error, 'too_many_requests');
    assert.equal(fila.usedAt, null, 'con el tope agotado no se puede gastar ni el código bueno');
  });
});

test('SCRUM-1894 ⑤ · el tope por IP+correo (el mismo que el envío) también está puesto', async () => {
  await conApp(async (url) => {
    const { email } = duenoNuevo();
    const estados = [];
    for (let i = 0; i < 6; i++) estados.push((await pedir(url, { email, codigo: 'xx' }, { 'x-forwarded-for': '10.9.9.9' })).status);
    assert.deepEqual(estados, [400, 400, 400, 400, 400, 429]);
  });
});
