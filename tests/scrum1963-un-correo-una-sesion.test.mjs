// SCRUM-1963 · Un correo de acceso abre UNA sesión, aunque el enlace y el código (o el enlace dos
// veces) se canjeen a la vez.
//
// El defecto (revisión J3 de SCRUM-1894, c.23211 ②; reproducción 1 de docs/master/SCRUM-1894.md):
// `verifyMagicLink` leía la fila y la gastaba con un `update` SIN condición. Si entre la lectura y la
// escritura se canjeaba el código del MISMO correo, salían dos sesiones de una sola credencial. El
// arreglo es el `updateMany` condicional que ya usa `canjearCodigoDeAcceso`.
//
// Cómo se fuerza la carrera sin base: Prisma doblado en memoria, con una PUERTA en la lectura de la
// fila `magic_link`. Cada canje lee la fila (una COPIA, como la devuelve Prisma) y espera en la puerta;
// cuando los dos han leído, sale primero el que pide el caso y el otro después. El doble del
// `updateMany` RESPETA su condición sobre la tabla compartida y rechaza cualquier condición que no
// sepa evaluar; el del `update` no tiene condición, igual que en Postgres. Que la carrera ocurrió no se
// supone: cada caso comprueba en la bitácora que hubo dos lecturas antes de la primera escritura, y en
// qué orden se escribió.
//
// Además, los huecos de c.23211 ⑦: el operario, MEDIDO como control, y el operario suspendido, que desde
// SCRUM-2042 ya no entra.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const A = require('../dist/modules/auth/domain/auth.service.js');
const { prisma } = require('../dist/core/db/prisma.js');

// Catálogo del meta-guard (SCRUM-1387 / A3, SCRUM-1731). Cada una tumba el caso que nombra.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/auth/domain/auth.service.ts',
    de: 'where: { id: session.id, usedAt: null, expiresAt: { gt: ahora } },',
    a: 'where: { id: session.id },',
    cae: 'el enlace dos veces a la vez',
  },
  {
    fichero: 'src/modules/auth/domain/auth.service.ts',
    de: 'if (gastada.count !== 1) return null;',
    a: '',
    cae: 'enlace y código a la vez, el CÓDIGO escribe primero',
  },
  {
    fichero: 'src/modules/auth/domain/auth.service.ts',
    de: "if (session.type !== 'magic_link') return null;",
    a: '',
    cae: 'un token de SESIÓN no se canjea como enlace',
  },
];

// El ORÁCULO del código: la receta escrita aquí aparte (el servidor no la exporta), como en scrum1894.
function codigoDe(token) {
  const huella = crypto.createHash('sha256').update(`yaqu-codigo-de-acceso:${token}`).digest();
  return String(huella.readUInt32BE(0) % 1_000_000).padStart(6, '0');
}

const MIN = 60_000;

// ── Prisma doblado: `auth_sessions`, dueños y miembros en memoria, con bitácora y puerta ─────────────
const filas = [];
let siguienteId = 1;
const DUENOS = new Map(); // email → merchantId
const MIEMBROS = new Map(); // email → { id, merchantId, status }
const bitacora = [];
let puerta = null; // { esperan, primero, cola: [{ quien, soltar }] }

/** Prisma devuelve un objeto NUEVO: quien lee no ve lo que otro escriba después. */
const copia = (f) => (f ? { ...f } : null);

/** Cuando han leído `esperan`, suelta primero al que se llama `primero` y al resto en la vuelta
 *  siguiente del bucle de eventos, así que el primero llega a escribir antes de que el otro siga. */
function ponerPuerta(esperan, primero) { puerta = { esperan, primero, cola: [] }; }
async function pasarPorLaPuerta(quien) {
  if (!puerta) return;
  const p = puerta;
  await new Promise((soltar) => {
    p.cola.push({ quien, soltar });
    if (p.cola.length < p.esperan) return;
    puerta = null;
    const ordenados = [...p.cola].sort((x, y) => (y.quien === p.primero) - (x.quien === p.primero));
    ordenados[0].soltar();
    for (const e of ordenados.slice(1)) setImmediate(e.soltar);
  });
}

const CONDICIONES = new Set(['id', 'usedAt', 'expiresAt']);
function cumple(f, where) {
  for (const k of Object.keys(where)) {
    if (!CONDICIONES.has(k)) throw new Error(`el doble no sabe evaluar la condición «${k}»: no la ignoro`);
  }
  if (where.id !== undefined && f.id !== where.id) return false;
  if ('usedAt' in where) {
    if (where.usedAt !== null) throw new Error('el doble solo sabe evaluar usedAt: null');
    if (f.usedAt !== null) return false;
  }
  if (where.expiresAt !== undefined) {
    if (!(where.expiresAt.gt instanceof Date) || Object.keys(where.expiresAt).length !== 1) {
      throw new Error('el doble solo sabe evaluar expiresAt: { gt: <fecha> }');
    }
    if (!(f.expiresAt > where.expiresAt.gt)) return false;
  }
  return true;
}

function doblarPrisma() {
  const orig = {
    mf: prisma.merchant.findUnique, tf: prisma.teamMember.findUnique, tum: prisma.teamMember.updateMany,
    tx: prisma.$transaction, sfm: prisma.authSession.findMany, sum: prisma.authSession.updateMany, sc: prisma.authSession.create,
    sfu: prisma.authSession.findUnique, su: prisma.authSession.update,
  };
  prisma.merchant.findUnique = async ({ where }) => {
    if (where.email !== undefined) return DUENOS.has(where.email) ? { id: DUENOS.get(where.email) } : null;
    return { id: where.id };
  };
  prisma.teamMember.findUnique = async ({ where }) => copia(MIEMBROS.get(where.email) ?? null);
  // SCRUM-2042: el operario se admite con una escritura CONDICIONAL por estado, dentro de una transacción.
  prisma.teamMember.updateMany = async ({ where, data }) => {
    assert.deepEqual(Object.keys(where).sort(), ['id', 'merchantId', 'status'], 'el doble solo sabe evaluar esas tres condiciones');
    const m = [...MIEMBROS.values()].find((x) => x.id === where.id && x.merchantId === where.merchantId && where.status.in.includes(x.status));
    if (!m) return { count: 0 };
    Object.assign(m, data);
    bitacora.push(`miembro:${m.id}:${data.status}`);
    return { count: 1 };
  };
  prisma.$transaction = async (cuerpo) => cuerpo(prisma);
  prisma.authSession.findUnique = async ({ where }) => {
    const f = copia(filas.find((x) => x.token === where.token));
    bitacora.push('lee:enlace');
    await pasarPorLaPuerta('enlace');
    return f;
  };
  prisma.authSession.findMany = async ({ where, take }) => {
    const lista = filas
      .filter((f) => f.merchantId === where.merchantId && f.teamMemberId === where.teamMemberId && f.type === where.type)
      .sort((a, b) => b.id - a.id)
      .slice(0, take)
      .map(copia);
    bitacora.push('lee:codigo');
    await pasarPorLaPuerta('codigo');
    return lista;
  };
  prisma.authSession.updateMany = async ({ where, data }) => {
    const tocadas = filas.filter((f) => cumple(f, where));
    for (const f of tocadas) Object.assign(f, data);
    bitacora.push(`escribe:condicional:${tocadas.length}`);
    return { count: tocadas.length };
  };
  prisma.authSession.update = async ({ where, data }) => {
    const f = filas.find((x) => x.id === where.id);
    Object.assign(f, data);
    bitacora.push('escribe:sin-condicion');
    return copia(f);
  };
  prisma.authSession.create = async ({ data }) => {
    const f = { id: siguienteId++, usedAt: null, createdAt: new Date(), teamMemberId: null, ...data };
    filas.push(f);
    bitacora.push(`crea:${f.type}`);
    return copia(f);
  };
  return () => {
    prisma.merchant.findUnique = orig.mf; prisma.teamMember.findUnique = orig.tf; prisma.teamMember.updateMany = orig.tum;
    prisma.$transaction = orig.tx;
    prisma.authSession.findMany = orig.sfm; prisma.authSession.updateMany = orig.sum; prisma.authSession.create = orig.sc;
    prisma.authSession.findUnique = orig.sfu; prisma.authSession.update = orig.su;
  };
}

/** Una fila `magic_link` como la deja `issueLoginLink`: viva 15 min desde ahora. */
function filaMagica(merchantId, teamMemberId = null) {
  const createdAt = new Date();
  const f = {
    id: siguienteId++, merchantId, teamMemberId, type: 'magic_link', usedAt: null,
    token: `tok-${siguienteId}-${crypto.randomBytes(8).toString('hex')}`,
    createdAt, expiresAt: new Date(createdAt.getTime() + 15 * MIN),
  };
  filas.push(f);
  return f;
}

let n = 0;
/** Un comercio nuevo por caso, con su dueño; las filas de un caso no se mezclan con las de otro. */
function comercioNuevo() {
  n += 1;
  const merchantId = 1963_000 + n;
  const email = `dueno${n}-${Date.now()}@prueba.test`;
  DUENOS.set(email, merchantId);
  return { email, merchantId };
}
function miembroNuevo(merchantId, status) {
  const email = `operario${n}-${Date.now()}@prueba.test`;
  const m = { id: 7_000 + n, merchantId, status };
  MIEMBROS.set(email, m);
  return { email, miembro: m };
}

const sesionesDe = (merchantId) => filas.filter((f) => f.merchantId === merchantId && f.type === 'session');

/** Corre los canjes a la vez detrás de la puerta y devuelve lo que contestó cada uno y la bitácora.
 *  Con `primero = null` no hay puerta: es para un canje que no llega a leer la fila. */
async function aLaVez(canjes, primero) {
  const restaurar = doblarPrisma();
  bitacora.length = 0;
  try {
    if (primero !== null) ponerPuerta(canjes.length, primero);
    const tokens = await Promise.all(canjes.map((c) => c()));
    assert.equal(puerta, null, 'la puerta no se abrió: no llegaron a leer todos los canjes, el caso no mide nada');
    return { tokens, bitacora: [...bitacora] };
  } finally {
    puerta = null;
    restaurar();
  }
}

/** La carrera ocurrió: todos leyeron la fila antes de que nadie escribiera. */
function huboCarrera(bita, lecturas) {
  const primeraEscritura = bita.findIndex((e) => e.startsWith('escribe:'));
  const leidasAntes = bita.slice(0, primeraEscritura).filter((e) => e.startsWith('lee:')).length;
  assert.ok(primeraEscritura > 0, `nadie escribió: ${bita.join(' · ')}`);
  assert.equal(leidasAntes, lecturas, `no hubo carrera (lecturas antes de la primera escritura): ${bita.join(' · ')}`);
}

// ── La carrera: una credencial, una sesión ────────────────────────────────────────────────────────

test('SCRUM-1963 · enlace y código a la vez, el CÓDIGO escribe primero → UNA sesión', async () => {
  const { email, merchantId } = comercioNuevo();
  const fila = filaMagica(merchantId);
  const { tokens, bitacora: b } = await aLaVez(
    [() => A.verifyMagicLink(fila.token), () => A.canjearCodigoDeAcceso(email, codigoDe(fila.token))],
    'codigo',
  );
  huboCarrera(b, 2);
  assert.equal(b.find((e) => e.startsWith('escribe:')), 'escribe:condicional:1', `no escribió primero el código: ${b.join(' · ')}`);
  assert.equal(sesionesDe(merchantId).length, 1, `🔴 un correo abrió ${sesionesDe(merchantId).length} sesiones: ${b.join(' · ')}`);
  assert.deepEqual(tokens.map((t) => t !== null), [false, true], 'la sesión es la del código, que llegó primero; el enlace contesta null');
});

test('SCRUM-1963 · enlace y código a la vez, el ENLACE escribe primero → UNA sesión', async () => {
  const { email, merchantId } = comercioNuevo();
  const fila = filaMagica(merchantId);
  const { tokens, bitacora: b } = await aLaVez(
    [() => A.verifyMagicLink(fila.token), () => A.canjearCodigoDeAcceso(email, codigoDe(fila.token))],
    'enlace',
  );
  huboCarrera(b, 2);
  assert.equal(sesionesDe(merchantId).length, 1, `🔴 un correo abrió ${sesionesDe(merchantId).length} sesiones: ${b.join(' · ')}`);
  assert.deepEqual(tokens.map((t) => t !== null), [true, false], 'la sesión es la del enlace, que llegó primero; el código contesta null');
});

test('SCRUM-1963 · el enlace dos veces a la vez (dos pestañas) → UNA sesión', async () => {
  const { merchantId } = comercioNuevo();
  const fila = filaMagica(merchantId);
  const { tokens, bitacora: b } = await aLaVez(
    [() => A.verifyMagicLink(fila.token), () => A.verifyMagicLink(fila.token)],
    'enlace',
  );
  huboCarrera(b, 2);
  assert.equal(sesionesDe(merchantId).length, 1, `🔴 un enlace abrió ${sesionesDe(merchantId).length} sesiones: ${b.join(' · ')}`);
  assert.equal(tokens.filter((t) => t !== null).length, 1, 'exactamente uno de los dos canjes devuelve sesión');
});

// Control del INSTRUMENTO: el código ya gastaba con condición antes de 1963. Si el doble no respetara
// la condición, este caso daría dos sesiones antes y después del arreglo.
test('SCRUM-1963 · control · el código dos veces a la vez → UNA sesión (ya lo era antes de 1963)', async () => {
  const { email, merchantId } = comercioNuevo();
  const fila = filaMagica(merchantId);
  const codigo = codigoDe(fila.token);
  const { tokens, bitacora: b } = await aLaVez(
    [() => A.canjearCodigoDeAcceso(email, codigo), () => A.canjearCodigoDeAcceso(email, codigo)],
    'codigo',
  );
  huboCarrera(b, 2);
  assert.deepEqual(b.filter((e) => e.startsWith('escribe:')), ['escribe:condicional:1', 'escribe:condicional:0']);
  assert.equal(sesionesDe(merchantId).length, 1);
  assert.equal(tokens.filter((t) => t !== null).length, 1);
});

test('SCRUM-1963 · un token de SESIÓN no se canjea como enlace (el filtro de tipo sigue antes de escribir)', async () => {
  const { merchantId } = comercioNuevo();
  const sesion = filaMagica(merchantId);
  sesion.type = 'session';
  const { tokens, bitacora: b } = await aLaVez([() => A.verifyMagicLink(sesion.token)], 'enlace');
  assert.deepEqual(tokens, [null]);
  assert.equal(b.filter((e) => e.startsWith('escribe:')).length, 0, `se escribió sobre una fila de sesión: ${b.join(' · ')}`);
  assert.equal(sesionesDe(merchantId).length, 1, 'se abrió otra sesión con un token de sesión');
});

// ── c.23211 ⑦ · operario (medido) y suspendido (decidido en SCRUM-2042) ──────────────────────────────────────

test('SCRUM-1963 · operario invitado: enlace y código a la vez → UNA sesión, suya, y queda «active»', async () => {
  const { merchantId } = comercioNuevo();
  const { email, miembro } = miembroNuevo(merchantId, 'invited');
  const fila = filaMagica(merchantId, miembro.id);
  const { tokens, bitacora: b } = await aLaVez(
    [() => A.verifyMagicLink(fila.token), () => A.canjearCodigoDeAcceso(email, codigoDe(fila.token))],
    'codigo',
  );
  huboCarrera(b, 2);
  assert.equal(sesionesDe(merchantId).length, 1, `🔴 un correo abrió ${sesionesDe(merchantId).length} sesiones: ${b.join(' · ')}`);
  assert.equal(sesionesDe(merchantId)[0].teamMemberId, miembro.id, 'la sesión no es la del operario (regla 2)');
  assert.equal(tokens.filter((t) => t !== null).length, 1);
  assert.equal(miembro.status, 'active');
});

// Hasta SCRUM-2042 este caso documentaba lo contrario, sin bendecirlo: el enlace de un suspendido abría
// sesión y lo dejaba «active». Decidido el 23-dic-2026 por el orquestador con la delegación del fundador
// (SCRUM-1656 c.21978): un suspendido no entra por ningún enlace ni código, y sigue suspendido.
test('SCRUM-1963 · operario SUSPENDIDO con un enlace de antes: ni el código ni el enlace entran, y sigue suspendido (SCRUM-2042)', async () => {
  const { merchantId } = comercioNuevo();
  const { email, miembro } = miembroNuevo(merchantId, 'invited');
  const fila = filaMagica(merchantId, miembro.id);
  miembro.status = 'suspended'; // a mano: con `suspendTeamMember` la fila ya no estaría (SCRUM-2042)

  const porCodigo = await aLaVez([() => A.canjearCodigoDeAcceso(email, codigoDe(fila.token))], null);
  assert.deepEqual(porCodigo.tokens, [null], 'el código de un suspendido abrió sesión');
  assert.equal(porCodigo.bitacora.filter((e) => e.startsWith('lee:')).length, 0, 'MEDIDO: el código de un suspendido ni lee la fila (cuentaDelCorreo da null)');
  assert.equal(fila.usedAt, null, 'el código de un suspendido gastó la fila');
  assert.equal(miembro.status, 'suspended');

  const porEnlace = await aLaVez([() => A.verifyMagicLink(fila.token)], 'enlace');
  assert.deepEqual(porEnlace.tokens, [null], '🔴 el enlace de un suspendido abrió sesión');
  assert.equal(miembro.status, 'suspended', '🔴 el canje levantó la suspensión');
  assert.equal(sesionesDe(merchantId).length, 0);
});
