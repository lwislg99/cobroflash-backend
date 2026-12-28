// tests/scrum1762aw-la-firma-cierra-el-parte.test.mjs — SCRUM-1762aw
//
// CON EL PARTE FIRMADO NO ENTRA NI SALE UNA FOTO NI UN TIEMPO, tampoco si la firma llega entre leer el parte y escribir.
// Las rutas reales sobre una base de mentira que mira el `where`. Lo que decide el motor (quién espera a quién) se midió
// contra Postgres y está en docs/master/SCRUM-1762.md. Datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Prisma } from '@prisma/client';
import { png } from './_imagenes-de-prueba.mjs';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'if (sigue.count !== 1) throw', a: 'if (false as boolean) throw', cae: 'la firma llega mientras se guarda' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'where: { id: parte.id, merchantId: req.merchantId, estado: parte.estado }, data: { updatedAt: parte.updatedAt } });\n    if', a: 'where: { id: parte.id, merchantId: req.merchantId }, data: { updatedAt: parte.updatedAt } });\n    if', cae: 'la firma llega mientras se guarda' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'where: { id: parte.id, merchantId: req.merchantId, estado: parte.estado }, data: { updatedAt: parte.updatedAt } });\n    if', a: 'where: { id: parte.id, estado: parte.estado }, data: { updatedAt: parte.updatedAt } });\n    if', cae: 'primero se coge el parte' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'data: { updatedAt: parte.updatedAt } });\n    if', a: 'data: { updatedAt: new Date() } });\n    if', cae: 'primero se coge el parte' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '    }, MENSAJES_FOTOS_DEL_PARTE.congelado);', a: '    });', cae: 'la firma llega mientras se guarda' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "motivo ?? puedeEditarContenido('firmado').motivo ?? ''", a: "motivo ?? ''", cae: 'la firma llega mientras se guarda' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '    const att = await conElParteAbierto(req, parte, async (prisma) => {', a: '    const att = await (async (_r: any, _p: any, f: any, _m?: string) => f(prisma))(req, parte, async (prisma: any) => {', cae: 'la firma llega mientras se guarda' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'await conElParteAbierto(req, parte, (tx) => tx.attachment.update({', a: 'await (async (_r: any, _p: any, f: any) => f(prisma))(req, parte, (tx: any) => tx.attachment.update({', cae: 'la firma llega mientras se guarda' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'await conElParteAbierto(req, parte, (prisma) => prisma.attachment.deleteMany({', a: 'await (async (_r: any, _p: any, f: any) => f(prisma))(req, parte, (prisma: any) => prisma.attachment.deleteMany({', cae: 'la firma llega mientras se guarda' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'await conElParteAbierto(req, parte, (tx) => tx.parteTramo.create({\n', a: 'await (async (_r: any, _p: any, f: any) => f(prisma))(req, parte, (tx: any) => tx.parteTramo.create({\n', cae: 'la firma llega mientras se guarda' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "await conElParteAbierto(req, parte, (tx) => tx.parteTramo.updateMany({\n      where: { id: abierto.id,", a: "await (async (_r: any, _p: any, f: any) => f(prisma))(req, parte, (tx: any) => tx.parteTramo.updateMany({\n      where: { id: abierto.id,", cae: 'la firma llega mientras se guarda' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'await conElParteAbierto(req, parte, (tx) => tx.parteTramo.create({ data }));', a: 'await prisma.parteTramo.create({ data });', cae: 'la firma llega mientras se guarda' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "await conElParteAbierto(req, parte, (tx) => tx.parteTramo.updateMany({\n      where: { id: tramo.id,", a: "await (async (_r: any, _p: any, f: any) => f(prisma))(req, parte, (tx: any) => tx.parteTramo.updateMany({\n      where: { id: tramo.id,", cae: 'la firma llega mientras se guarda' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'const quitado = await conElParteAbierto(req, parte, async (prisma) => {', a: 'const quitado = await prisma.$transaction(async (prisma) => {', cae: 'la firma llega mientras se guarda' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "  if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json({ error: 'tiempo_agotado' });\n", a: '', cae: 'otro tiene el parte cogido' },
];

const CUANDO = new Date('2026-12-01T08:00:00Z');
const FOTO = png().toString('base64');
const LISTA = {
  lista: { id: 3, nombre: 'Anual', version: 1, norma: null, fechaNorma: null, items: [{ id: 'red', seccion: 'Uso', texto: 'red', ambito: 'instalacion' }] },
  instalacion: null, elementos: [], casillas: [{ puntoId: 'red', elementoId: null }], respuestas: [], piezas: [],
};
const ABIERTO = () => ({ id: 6, inicio: new Date(Date.now() - 1000), fin: null, minutos: null, origen: 'fichaje' });
const APUNTADO = { id: 5, inicio: null, fin: null, minutos: 30, origen: 'manual' };

let B;
function preparar({ tramo = APUNTADO, checklist = null } = {}) {
  B = {
    parte: {
      id: 7, merchantId: MERCHANT, jobId: null, customerId: null, numero: 'PT-1', fecha: CUANDO, estado: 'borrador', invoiceId: null, updatedAt: CUANDO,
      obra: null, referencia: null, entrada: null, salida: null, notas: null, tipo: null, desplazamientos: null, kilometros: null, tecnicos: [], lineas: [],
      firmadoAt: null, firmadoTecnicoAt: null, contenidoHash: null, contenidoVersion: null, checklist,
    },
    fotos: [{ id: 1, merchantId: MERCHANT, entityType: 'parte', entityId: 7, texto: null, sizeBytes: 3, createdAt: CUANDO }],
    tramos: tramo ? [{ merchantId: MERCHANT, parteId: 7, dia: null, claveEnvio: null, createdAt: CUANDO, updatedAt: CUANDO, ...tramo }] : [],
    firmaAlLeer: false, ocupado: false, escritos: [], cierres: [],
  };
}
// Lo que la base compara de verdad: valores sueltos; un objeto (`{ not: null }`) solo se usa aquí para «tiene inicio».
const casa = (f, where) => Object.entries(where).filter(([k]) => k !== 'OR').every(([k, v]) => (v && typeof v === 'object' ? f[k] !== v.not : f[k] === v));
const escribe = (que, hacer) => (args) => { B.escritos.push(que); return hacer(args); };
const p2025 = () => Object.assign(new Error('no casa'), { code: 'P2025' });
inyectarBase({
  'merchant.findUnique': () => ({ id: MERCHANT, country: 'ES', timezone: 'Europe/Madrid', flags: {} }),
  'parteTrabajo.findFirst': ({ where }) => {
    if (!casa(B.parte, where)) return null;
    const leido = { ...B.parte };
    if (B.firmaAlLeer) B.parte.estado = 'firmado'; // el cliente firma justo después de que esta ruta haya leído el parte
    return leido;
  },
  'parteTrabajo.updateMany': ({ where, data }) => {
    if (B.ocupado) throw new Prisma.PrismaClientKnownRequestError('Transaction already closed', { code: 'P2028', clientVersion: 'x' });
    B.cierres.push({ where, data, escritosAntes: B.escritos.length });
    return { count: casa(B.parte, where) ? 1 : 0 };
  },
  'parteTrabajo.update': ({ where, data }) => {
    if (!casa(B.parte, { id: where.id, ...(where.estado && { estado: where.estado }) })) throw p2025();
    B.escritos.push('parte'); Object.assign(B.parte, data); return { ...B.parte };
  },
  'attachment.findMany': ({ where }) => B.fotos.filter((f) => casa(f, where)),
  'attachment.findFirst': ({ where }) => B.fotos.find((f) => casa(f, where)) ?? null,
  'attachment.create': escribe('foto', ({ data }) => { const f = { id: 2, createdAt: CUANDO, ...data }; B.fotos.push(f); return f; }),
  'attachment.update': escribe('foto', ({ where, data }) => Object.assign(B.fotos.find((f) => f.id === where.id), data)),
  'attachment.deleteMany': escribe('foto', ({ where }) => { const n = B.fotos.length; B.fotos = B.fotos.filter((f) => !casa(f, where)); return { count: n - B.fotos.length }; }),
  'parteTramo.findMany': ({ where }) => B.tramos.filter((t) => casa(t, where)),
  'parteTramo.findFirst': ({ where }) => B.tramos.find((t) => casa(t, where)) ?? null,
  'parteTramo.create': escribe('tiempo', ({ data }) => { const t = { id: 9, inicio: null, fin: null, minutos: null, dia: null, createdAt: CUANDO, updatedAt: CUANDO, ...data }; B.tramos.push(t); return t; }),
  'parteTramo.updateMany': escribe('tiempo', ({ where, data }) => { const s = B.tramos.filter((t) => casa(t, where)); s.forEach((t) => Object.assign(t, data)); return { count: s.length }; }),
  'parteTramo.deleteMany': escribe('tiempo', ({ where }) => { const n = B.tramos.length; B.tramos = B.tramos.filter((t) => !casa(t, where)); return { count: n - B.tramos.length }; }),
  'auditLog.create': escribe('rastro', () => ({ id: 1 })),
}, [RUTAS]);
const router = moduloDeDist(RUTAS).default;

async function pedir([metodo, ruta, body = {}, params = {}]) {
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `CIEGO: no encuentro ${metodo} ${ruta}`);
  const r = { status: 200 };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = JSON.parse(JSON.stringify(j)); return res; }, setHeader() {} };
  const callar = console.error; console.error = () => {};
  try {
    await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '7', ...params }, body, headers: {} }), res);
  } finally { console.error = callar; }
  return r;
}

const CONGELADO = 'Un parte firmado está congelado: no admite fotos nuevas.';
const DE_SIEMPRE = 'el parte está firmado: su contenido es lo que el cliente firmó y no se puede cambiar';
/** Cada gesto: cómo se pide, de qué se parte, la frase del 409 y lo que contesta sin cruce. */
const GESTOS = {
  'subir foto': { pide: ['post', '/:id/fotos', { mime: 'image/png', data: FOTO }], frase: CONGELADO, bien: 201 },
  'texto de foto': { pide: ['patch', '/:id/fotos/:fotoId', { texto: 'Cuadro' }, { fotoId: '1' }], bien: 200 },
  'quitar foto': { pide: ['delete', '/:id/fotos/:fotoId', {}, { fotoId: '1' }], bien: 200 },
  empezar: { pide: ['post', '/:id/tramos/iniciar'], con: { tramo: null }, bien: 201 },
  parar: { pide: ['post', '/:id/tramos/parar', { tramoId: 6 }], con: () => ({ tramo: ABIERTO() }), bien: 200 },
  'apuntar tiempo': { pide: ['post', '/:id/tramos', { minutos: 20 }], bien: 201 },
  'apuntar tiempo con clave': { pide: ['post', '/:id/tramos', { minutos: 20, claveEnvio: 'envio-numero-1' }], bien: 201 },
  'corregir tiempo': { pide: ['patch', '/:id/tramos/:tramoId', { minutos: 45 }, { tramoId: '5' }], bien: 200 },
  'quitar tiempo': { pide: ['delete', '/:id/tramos/:tramoId', {}, { tramoId: '5' }], bien: 200 },
};
const conQue = (g) => (typeof g.con === 'function' ? g.con() : g.con);
const loQueHay = () => JSON.stringify([B.fotos, B.tramos]);
/** «Parar» pide la hora si el tramo empezó ayer: a mediodía no depende de cuándo corra la prueba. */
const aMediodia = (t) => t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-04T12:00:00Z') });

test('SCRUM-1762aw · la firma llega mientras se guarda: 409 con la frase de siempre, y nada escrito', async (t) => {
  aMediodia(t);
  for (const [nombre, g] of Object.entries(GESTOS)) {
    await t.test(nombre, async () => {
      preparar(conQue(g));
      const antes = loQueHay();
      B.firmaAlLeer = true;
      const r = await pedir(g.pide);
      assert.deepEqual([r.status, r.data], [409, { error: 'parte_locked', message: g.frase ?? DE_SIEMPRE }], `🔴 ${nombre} entra en un parte firmado`);
      assert.deepEqual([B.escritos, loQueHay()], [[], antes], `🔴 ${nombre} ha dejado algo escrito`);
    });
  }
});

test('SCRUM-1762aw · primero se coge el parte y después se escribe, sin cambiarle nada', async (t) => {
  aMediodia(t);
  for (const [nombre, g] of Object.entries(GESTOS)) {
    preparar(conQue(g));
    const antes = loQueHay();
    const r = await pedir(g.pide);
    assert.equal(r.status, g.bien, `🔴 ${nombre} · ${JSON.stringify(r.data)}`);
    assert.notEqual(loQueHay(), antes, `CIEGO: ${nombre} no ha escrito`);
    assert.deepEqual(B.cierres, [{ where: { id: 7, merchantId: MERCHANT, estado: 'borrador' }, data: { updatedAt: CUANDO }, escritosAntes: 0 }], `🔴 ${nombre}`);
  }
});

test('SCRUM-1762aw · otro tiene el parte cogido demasiado rato: 503 para repetirlo, y nada escrito', async (t) => {
  aMediodia(t);
  for (const [nombre, g] of Object.entries(GESTOS)) {
    preparar(conQue(g));
    const antes = loQueHay();
    B.ocupado = true;
    const r = await pedir(g.pide);
    assert.deepEqual([r.status, r.data, loQueHay()], [503, { error: 'tiempo_agotado' }, antes], `🔴 ${nombre}`);
  }
});

test('SCRUM-1762aw · notas, horas, técnicos y lista ya se negaban: siguen negándose', async () => {
  for (const [cuerpo, con] of [
    [{ notas: 'x' }], [{ entrada: '09:00' }], [{ tecnicos: ['Ana'] }],
    [{ checklist: { respuestas: [{ puntoId: 'red', elementoId: null, resultado: 'bien', nota: null, fotos: [], antes: null }] } }, { checklist: LISTA }],
  ]) {
    preparar(con);
    assert.equal((await pedir(['patch', '/:id', cuerpo])).status, 200, `CIEGO: ${JSON.stringify(cuerpo)} no se guarda ni sin firma`);
    preparar(con);
    B.firmaAlLeer = true;
    const r = await pedir(['patch', '/:id', cuerpo]);
    assert.deepEqual([r.status, r.data.error, B.escritos], [409, 'parte_locked', []], `🔴 ${JSON.stringify(cuerpo)}`);
  }
});
