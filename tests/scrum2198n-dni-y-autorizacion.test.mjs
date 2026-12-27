// tests/scrum2198n-dni-y-autorizacion.test.mjs — SCRUM-2198n
//
// El DNI de un miembro del equipo y el nº de autorización de la empresa, por el código REAL y con tablas de mentira
// que respetan el `where` y el `select`. Que el DNI no salga por ninguna otra ruta: `scrum2198n-postgres.test.mjs`.
//
// Los DNI de aquí son números de relleno con su letra calculada: no son de nadie.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import util from 'node:util';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide la empresa del banco

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/team/app/routes/team.routes.ts', de: "router.use(requireRole('admin'));\n", a: '', cae: 'SCRUM-2198n N1' },
  { fichero: 'src/modules/team/app/routes/team.routes.ts', de: "router.get('/:id/dni', async (req, res, next) => {\n  try {\n    if (!(await mantenimientosEncendidos(req.merchantId))) return next();\n", a: "router.get('/:id/dni', async (req, res, next) => {\n  try {\n", cae: 'SCRUM-2198n N1' },
  { fichero: 'src/modules/team/app/routes/team.routes.ts', de: "router.put('/:id/dni', async (req, res, next) => {\n  try {\n    if (!(await mantenimientosEncendidos(req.merchantId))) return next();\n", a: "router.put('/:id/dni', async (req, res, next) => {\n  try {\n", cae: 'SCRUM-2198n N1' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: 'findFirst({ where: { id, merchantId }, select: { identityDoc: true } })', a: 'findFirst({ where: { id }, select: { identityDoc: true } })', cae: 'SCRUM-2198n N2' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: 'tx.teamMember.findFirst({ where: { id: p.id, merchantId: p.merchantId }', a: 'tx.teamMember.findFirst({ where: { id: p.id }', cae: 'SCRUM-2198n N2' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: "valido && (tipo === 'DNI' || tipo === 'NIE')", a: 'valido', cae: 'SCRUM-2198n N3' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: "valido && (tipo === 'DNI' || tipo === 'NIE')", a: 'dni', cae: 'SCRUM-2198n N3' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: 'if (valor === null)', a: 'if (valor == null)', cae: 'SCRUM-2198n N3' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: 'meta: { habia: antes.identityDoc !== null,', a: 'meta: { habia: antes.identityDoc,', cae: 'SCRUM-2198n N4' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: '    if (antes.identityDoc === p.dni) return true;\n', a: '', cae: 'SCRUM-2198n N4' },
  { fichero: 'src/modules/team/app/routes/team.routes.ts', de: "err?.name ?? 'error', err?.code ?? ''", a: 'err', cae: 'SCRUM-2198n N5' },
  { fichero: 'src/modules/system/merchantAdmin.ts', de: ' delete ficha.licenseNumber;', a: ' return;', cae: 'SCRUM-2198n N6' },
  { fichero: 'src/modules/system/merchantAdmin.ts', de: '      delete body.licenseNumber;\n', a: '', cae: 'SCRUM-2198n N6' },
  { fichero: 'src/core/validation/schemas.ts', de: 'licenseNumber: z.string().trim().max(40)', a: 'licenseNumber: z.string().trim()', cae: 'SCRUM-2198n N7' },
  { fichero: 'src/core/validation/schemas.ts', de: '.transform((v) => v || null)', a: '.transform((v) => v)', cae: 'SCRUM-2198n N7' },
];

const A = 7, B = 8, APAGADA = 9, ANA = 51, LUIS = 52, DE_B = 53, DE_APAGADA = 54;
const DNI = '12345678Z', OTRO = '87654321X', NIE = 'X1234567L';
let T, apuntes, escritos, romper;
const casa = (f, where) => Object.entries(where).every(([k, v]) => f[k] === v);
const elige = (f, select) => f && Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, f[k] ?? null]));
inyectarBase({
  'merchant.findUnique': ({ where, select }) => elige(T.merchant.find((f) => casa(f, where)), select) ?? null,
  'merchant.update': ({ where, data }) => Object.assign(T.merchant.find((f) => casa(f, where)), data),
  'teamMember.findFirst': ({ where, select }) => elige(T.teamMember.find((f) => casa(f, where)), select) ?? null,
  'teamMember.updateMany': ({ where, data }) => {
    if (romper) throw Object.assign(new Error(`Invalid invocation: data: { identityDoc: "${data.identityDoc}" }`), { name: 'PrismaClientKnownRequestError', code: 'P2000' });
    const suyas = T.teamMember.filter((f) => casa(f, where));
    suyas.forEach((f) => Object.assign(f, data));
    escritos += suyas.length;
    return { count: suyas.length };
  },
  'auditLog.create': ({ data }) => { apuntes.push(data); return { id: apuntes.length }; },
});
const router = moduloDeDist('../dist/modules/team/app/routes/team.routes.js').default;
const { getMerchantProfile, updateMerchantProfile, quitarAutorizacionDeLaFicha, quitarAutorizacionSiApagado } = moduloDeDist('../dist/modules/system/merchantAdmin.js');
const { merchantProfileUpdateSchema } = moduloDeDist('../dist/core/validation/schemas.js');
const express = requiere('express');

async function pedir(metodo, id, cuerpo, { de = A, rol = 'admin', teamMemberId = null } = {}) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol, merchantId: de, teamMemberId })); next(); });
  app.use('/admin/team', router);
  app.use((_req, res) => res.status(404).json({ error: 'EL 404 DE SIEMPRE' }));
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  try {
    return await new Promise((ok, ko) => {
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/team/${id}/dni`, method: metodo, agent: false,
        headers: { 'content-type': 'application/json' } }, (res) => {
        const trozos = [];
        res.on('data', (c) => trozos.push(c));
        res.on('end', () => ok({ status: res.statusCode, cache: res.headers['cache-control'], cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
      });
      pet.on('error', ko);
      pet.end(cuerpo && JSON.stringify(cuerpo));
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}
const leer = (id, quien) => pedir('GET', id, undefined, quien);
const guardar = (identityDoc, id = ANA, quien) => pedir('PUT', id, { identityDoc }, quien);
const deQuien = (id) => T.teamMember.find((f) => f.id === id);

test.beforeEach(() => {
  apuntes = []; escritos = 0; romper = false;
  const empresa = (id, flags) => ({ id, name: `E${id}`, email: `e${id}@qa.invalid`, country: 'ES', flags, licenseNumber: `AUT-${id}` });
  T = {
    merchant: [empresa(A, { MAINTENANCE_ENABLED: true }), empresa(B, { MAINTENANCE_ENABLED: true }), empresa(APAGADA, null)],
    teamMember: [
      { id: ANA, merchantId: A, identityDoc: DNI }, { id: LUIS, merchantId: A, identityDoc: null },
      { id: DE_B, merchantId: B, identityDoc: DNI }, { id: DE_APAGADA, merchantId: APAGADA, identityDoc: DNI },
    ],
  };
});

test('SCRUM-2198n N1 · solo el administrador; apagado, el 404 de siempre y no se guarda nada', async () => {
  for (const quien of [{ rol: 'tecnico', teamMemberId: LUIS }, { rol: 'tecnico', teamMemberId: ANA }]) {
    for (const r of [await leer(ANA, quien), await guardar(OTRO, ANA, quien)]) {
      assert.equal(r.status, 403);
      assert.ok(!JSON.stringify(r).includes(DNI));
    }
  }
  for (const r of [await leer(DE_APAGADA, { de: APAGADA }), await guardar(OTRO, DE_APAGADA, { de: APAGADA })]) {
    assert.deepEqual([r.status, r.cuerpo], [404, { error: 'EL 404 DE SIEMPRE' }]);
  }
  assert.deepEqual([escritos, apuntes], [0, []]);
  assert.deepEqual(await leer(ANA), { status: 200, cache: 'no-store', cuerpo: { identityDoc: DNI } }, 'CONTROL');
  assert.deepEqual((await leer(LUIS)).cuerpo, { identityDoc: null });
});

test('SCRUM-2198n N2 · el de otra empresa no existe, ni para leerlo ni para escribirlo', async () => {
  for (const r of [await leer(DE_B), await guardar(OTRO, DE_B), await guardar(null, DE_B)]) assert.deepEqual([r.status, r.cuerpo], [404, { error: 'not_found' }]);
  assert.equal(deQuien(DE_B).identityDoc, DNI);
  assert.deepEqual(apuntes, []);
  assert.deepEqual([(await leer('abc')).status, (await leer('99999999999')).status], [400, 400]);
});

test('SCRUM-2198n N3 · DNI o NIE con su letra, o vacío; lo demás se rechaza sin tocar lo guardado', async () => {
  for (const malo of ['12345678A', '1234567', 'A58818501', 'hola', '---', 12345678, {}, undefined, 'X'.repeat(50)]) {
    const r = await guardar(malo);
    assert.deepEqual([r.status, r.cuerpo], [400, { error: 'invalid_identity_doc' }], `🔴 aceptado: ${JSON.stringify(malo)}`);
  }
  assert.equal(deQuien(ANA).identityDoc, DNI);
  for (const [entra, sale] of [['8765 4321-x', OTRO], ['x1234567l', NIE], ['', null], [OTRO, OTRO], [null, null], [NIE, NIE], ['   ', null]]) {
    const r = await guardar(entra);
    assert.deepEqual([r.status, r.cache, r.cuerpo, deQuien(ANA).identityDoc], [200, 'no-store', { identityDoc: sale }, sale]);
  }
});

test('SCRUM-2198n N4 · la auditoría dice que cambió, y nunca el DNI; guardar lo mismo no apunta nada', async () => {
  await guardar(DNI);
  assert.deepEqual([apuntes, escritos], [[], 0]);
  await guardar(OTRO); await guardar(null); await guardar(NIE);
  assert.deepEqual(apuntes.map((a) => [a.action, a.entityType, a.entityId, a.merchantId, a.meta]), [
    { habia: true, hay: true }, { habia: true, hay: false }, { habia: false, hay: true },
  ].map((meta) => ['dni_tecnico_cambiado', 'team_member', ANA, A, meta]));
  for (const d of [DNI, OTRO, NIE]) assert.ok(!JSON.stringify(apuntes).includes(d), '🔴 el DNI está en la auditoría');
});

test('SCRUM-2198n N5 · si la base falla, el DNI no va ni al registro del servidor ni a la respuesta', async () => {
  romper = true;
  const salida = [], deVerdad = console.error;
  console.error = (...a) => salida.push(util.format(...a));
  let r;
  try { r = await guardar(OTRO); } finally { console.error = deVerdad; }
  assert.deepEqual([r.status, r.cuerpo], [500, { error: 'internal_error' }]);
  assert.equal(salida.length, 1);
  assert.match(salida[0], /PUT \/admin\/team\/:id\/dni.*P2000/, 'el fallo se tiene que poder buscar');
  assert.ok(!salida[0].includes(OTRO), `🔴 el DNI está en el registro: ${salida[0]}`);
});

/** El guardado de la ficha, con los pasos de `PUT /admin/merchant` (app.ts). La ruta entera, contra Postgres. */
async function guardarFicha(merchantId, body) {
  const req = reqDeSesion({ rol: 'admin', merchantId, body });
  await quitarAutorizacionSiApagado(req, null, (err) => { if (err) throw err; });
  const p = merchantProfileUpdateSchema.safeParse(req.body);
  if (!p.success) return Object.keys(p.error.flatten().fieldErrors);
  await updateMerchantProfile(merchantId, p.data);
  return 'guardado';
}
const empresa = (id) => T.merchant.find((f) => f.id === id);
const leerFicha = async (id) => { const f = await getMerchantProfile(id); quitarAutorizacionDeLaFicha(f); return f; };

test('SCRUM-2198n N6 · el nº de autorización sale y se guarda solo con los mantenimientos encendidos', async () => {
  assert.equal((await leerFicha(A)).licenseNumber, 'AUT-7');
  assert.ok(!('licenseNumber' in await leerFicha(APAGADA)), '🔴 apagado, la ficha trae una clave que hoy no trae');
  assert.equal(await guardarFicha(APAGADA, { name: 'Otra', licenseNumber: 'x'.repeat(200) }), 'guardado', '🔴 apagado, un campo que no existe tumba el guardado');
  assert.deepEqual([empresa(APAGADA).name, empresa(APAGADA).licenseNumber], ['Otra', 'AUT-9']);
  assert.equal(await guardarFicha(A, { licenseNumber: ' DGP 1234/B ' }), 'guardado');
  assert.deepEqual([empresa(A).licenseNumber, empresa(B).licenseNumber], ['DGP 1234/B', 'AUT-8']);
  await guardarFicha(A, { name: 'Sin mandarlo' });
  assert.equal(empresa(A).licenseNumber, 'DGP 1234/B', '🔴 no mandarlo lo ha tocado');
});

test('SCRUM-2198n N7 · una línea corta con algo escrito; vacío o null lo quita', async () => {
  for (const malo of ['x'.repeat(41), '---', 'AUT\n1234', 'AUT\u202e1234', 1234]) {
    assert.deepEqual(await guardarFicha(A, { licenseNumber: malo }), ['licenseNumber'], `🔴 aceptado: ${JSON.stringify(malo)}`);
  }
  assert.equal(empresa(A).licenseNumber, 'AUT-7');
  for (const vacio of ['', '   ', null]) {
    empresa(A).licenseNumber = 'AUT-7';
    assert.equal(await guardarFicha(A, { licenseNumber: vacio }), 'guardado');
    assert.equal(empresa(A).licenseNumber, null);
  }
});
