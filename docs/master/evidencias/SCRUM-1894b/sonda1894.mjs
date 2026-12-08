// Sonda de SCRUM-1894b (revisión J3) sobre dist/, con Prisma doblado en memoria. Sin red ni base.
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const ARBOL = process.argv[2];
const require = createRequire(path.join(ARBOL, 'package.json'));
const A = require(path.join(ARBOL, 'dist/modules/auth/domain/auth.service.js'));
const RL = require(path.join(ARBOL, 'dist/core/http/rateLimit.js'));
const { prisma } = require(path.join(ARBOL, 'dist/core/db/prisma.js'));
const codigoDe = (t) => String(crypto.createHash('sha256').update(`yaqu-codigo-de-acceso:${t}`).digest().readUInt32BE(0) % 1_000_000).padStart(6, '0');
const MIN = 60_000;
let filas = []; let id = 1; let llamadas = []; let puerta = null;
const DUENOS = new Map([['dueno@x.es', 7]]);
const OPERARIOS = new Map([['op@x.es', { id: 50, merchantId: 7, status: 'active' }], ['susp@x.es', { id: 51, merchantId: 7, status: 'suspended' }]]);
const anota = (n) => llamadas.push(n);
prisma.merchant.findUnique = async ({ where }) => { anota('merchant.findUnique'); return where.email !== undefined ? (DUENOS.has(where.email) ? { id: DUENOS.get(where.email) } : null) : { id: where.id, name: 'X' }; };
prisma.teamMember.findUnique = async ({ where }) => { anota('teamMember.findUnique'); return OPERARIOS.get(where.email) ?? null; };
prisma.teamMember.update = async () => { anota('teamMember.update'); return {}; };
prisma.authSession.findMany = async ({ where, take }) => { anota('authSession.findMany'); return filas.filter((f) => f.merchantId === where.merchantId && f.teamMemberId === where.teamMemberId && f.type === where.type).sort((a, b) => b.id - a.id).slice(0, take).map((f) => ({ ...f })); };
prisma.authSession.updateMany = async ({ where, data }) => { anota('authSession.updateMany'); const f = filas.find((x) => x.id === where.id); if (!f || f.usedAt !== null || !(f.expiresAt > where.expiresAt.gt)) return { count: 0 }; Object.assign(f, data); return { count: 1 }; };
prisma.authSession.create = async ({ data }) => { anota('authSession.create'); const f = { id: id++, usedAt: null, createdAt: new Date(), teamMemberId: null, ...data }; filas.push(f); return f; };
// La lectura devuelve la fila COMO ESTABA al leer (una base real hace eso); la puerta deja intercalar.
prisma.authSession.findUnique = async ({ where }) => { anota('authSession.findUnique'); const f = filas.find((x) => x.token === where.token); const foto = f ? { ...f } : null; if (puerta) await puerta; return foto; };
prisma.authSession.update = async ({ where, data }) => { anota('authSession.update'); return Object.assign(filas.find((x) => x.id === where.id), data); };
function fila(merchantId, teamMemberId = null, hace = 0, vida = 15 * MIN) {
  const creada = new Date(Date.now() - hace);
  const f = { id: id++, merchantId, teamMemberId, token: crypto.randomBytes(32).toString('hex'), type: 'magic_link', usedAt: null, createdAt: creada, expiresAt: new Date(creada.getTime() + vida) };
  filas.push(f); return f;
}
const sesiones = () => filas.filter((f) => f.type === 'session').length;

// ② CARRERA enlace/código: el enlace LEE la fila, el código la gasta, y el enlace la gasta otra vez.
filas = []; const f1 = fila(7);
let abrir; puerta = new Promise((r) => { abrir = r; });
const pEnlace = A.verifyMagicLink(f1.token);
await new Promise((r) => setImmediate(r));
const sCodigo = await A.canjearCodigoDeAcceso('dueno@x.es', codigoDe(f1.token));
abrir(); puerta = null;
const sEnlace = await pEnlace;
console.log('CARRERA', JSON.stringify({ codigoAbre: !!sCodigo, enlaceAbre: !!sEnlace, sesionesCreadas: sesiones() }));
// Control: el mismo orden SIN intercalar (el enlace acaba antes) → el código no abre.
filas = []; const f1b = fila(7);
const c1 = await A.verifyMagicLink(f1b.token); const c2 = await A.canjearCodigoDeAcceso('dueno@x.es', codigoDe(f1b.token));
console.log('CARRERA-CONTROL', JSON.stringify({ enlaceAbre: !!c1, codigoAbre: !!c2, sesionesCreadas: sesiones() }));

// ② SEGUNDO CORREO: el enlace del correo ANTERIOR sigue valiendo; su código no.
filas = []; const viejo = fila(7, null, 2 * MIN); fila(7);
const codViejo = await A.canjearCodigoDeAcceso('dueno@x.es', codigoDe(viejo.token));
const enlViejo = await A.verifyMagicLink(viejo.token);
console.log('SEGUNDO-CORREO', JSON.stringify({ codigoDelAnteriorAbre: !!codViejo, enlaceDelAnteriorAbre: !!enlViejo }));

// ④ IDAS A LA BASE por caso (lo que no sabe el 401: cuántas lecturas hay detrás).
const casos = [['no existe', 'nadie@x.es'], ['dueño, código malo', 'dueno@x.es'], ['operario activo, código malo', 'op@x.es'], ['operario suspendido', 'susp@x.es']];
filas = []; fila(7); fila(7, 50);
for (const [n, e] of casos) { llamadas = []; const r = await A.canjearCodigoDeAcceso(e, '000000' === codigoDe('x') ? '111111' : '000000'); console.log('IDAS', JSON.stringify({ caso: n, resultado: r, idas: llamadas.length, cuales: llamadas })); }
// Control positivo: con el código BUENO del dueño, sí abre (la sonda ve una apertura cuando la hay).
filas = []; const fb = fila(7); llamadas = [];
console.log('IDAS-CONTROL', JSON.stringify({ abre: !!(await A.canjearCodigoDeAcceso('dueno@x.es', codigoDe(fb.token))), idas: llamadas.length }));

// ③ VENTANA del tope (hitRateLimit) con el reloj doblado: ¿cuántos intentos caben sobre UN código de 15 min?
const real = Date.now; let ahora = 1_000_000_000_000; Date.now = () => ahora;
const k = 'sonda-1894b:' + crypto.randomUUID(); const T0 = ahora; const VENT = 15 * MIN;
const permitido = () => !RL.hitRateLimit(k, 5, VENT);
const log = [];
log.push(['t0 (antes del correo)', permitido()]);
const emitido = T0 + 1000; const caduca = emitido + 15 * MIN;
ahora = T0 + VENT - 1000; let enW1 = 0; for (let i = 0; i < 6; i++) if (permitido()) enW1++;
ahora = T0 + VENT; let enW2 = 0; for (let i = 0; i < 6; i++) if (permitido()) enW2++;
Date.now = real;
console.log('VENTANA', JSON.stringify({ primerIntento: log[0], sobreElCodigoAntesDeT0mas15: enW1, sobreElCodigoTrasReinicio: enW2, codigoVivoAlReiniciar: T0 + VENT < caduca, totalSobreUnCodigo: enW1 + enW2 }));
