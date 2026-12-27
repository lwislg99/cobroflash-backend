// tests/scrum2198u-cuatro-huecos.test.mjs — SCRUM-2198u
//
// El tiempo a mano con su día y su clave, de quién es el DNI que se copia al firmar, y el DNI del dueño por su ruta. Con la
// base de mentira y las rutas REALES; lo que decide el motor va en `scrum2198u-postgres.test.mjs`. Datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide la empresa del banco

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/parteTramos.ts', de: 'return hace >= 0 && hace <= DIAS_ATRAS ? v : null;', a: 'return hace <= DIAS_ATRAS ? v : null;', cae: 'SCRUM-2198u U1' },
  { fichero: 'src/modules/jobs/domain/parteTramos.ts', de: 'return hace >= 0 && hace <= DIAS_ATRAS ? v : null;', a: 'return hace >= 0 && hace < DIAS_ATRAS ? v : null;', cae: 'SCRUM-2198u U1' },
  { fichero: 'src/modules/jobs/domain/parteTramos.ts', de: 'return t.inicio === null && t.dia ? t.dia.toISOString().slice(0, 10) : ', a: 'return ', cae: 'SCRUM-2198u U2' },
  { fichero: 'src/modules/jobs/domain/parteTramos.ts', de: ' ? t.createdAt : instanteEnPared(dia, 1439, zonas.pintar));', a: ' ? t.createdAt : t.createdAt);', cae: 'SCRUM-2198u U2' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'where: { merchantId, claveEnvio }, select:', a: 'where: { claveEnvio }, select:', cae: 'SCRUM-2198u U4' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "  if (fin <= inicio) return { ok: false, error: 'tramo_hora_invalida' };\n", a: '', cae: 'SCRUM-2198u U7' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'ya.updatedAt > ya.createdAt || ', a: '', cae: 'SCRUM-2198u U8' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "    && ('minutos' in leido.data) === (ya.minutos !== null)\n", a: '', cae: 'SCRUM-2198u U8' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'const esElMismo = ya.parteId === parteId && ', a: 'const esElMismo = ', cae: 'SCRUM-2198u U4' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '(diaPedido ?? suDia) === suDia && ', a: '', cae: 'SCRUM-2198u U4' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'leido.data.minutos === ya.minutos', a: 'true', cae: 'SCRUM-2198u U4' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'if (sigue.count !== 1) throw', a: 'if (false as boolean) throw', cae: 'SCRUM-2198u U4' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "      ...(diaPedido !== null && { dia: new Date(`${dia}T00:00:00Z`) }),\n", a: '      dia: new Date(`${dia}T00:00:00Z`),\n', cae: 'SCRUM-2198u U3' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: 'if (p.esElDueno && p.teamMemberId === null)', a: 'if (p.esElDueno)', cae: 'SCRUM-2198u U5' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: '!p.soloElMismo && seLlaman.length === 1', a: 'seLlaman.length === 1', cae: 'SCRUM-2198u U5' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: '!p.soloElMismo && seLlaman.length === 1', a: '!p.soloElMismo && seLlaman.length >= 1', cae: 'SCRUM-2198u U5' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: "where: { merchantId: p.merchantId, status: { not: 'suspended' } }", a: "where: { status: { not: 'suspended' } }", cae: 'SCRUM-2198u U5' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: '    if (antes.ownerIdentityDoc === p.dni) return;\n', a: '', cae: 'SCRUM-2198u U6' },
  { fichero: 'src/modules/team/domain/dniDelTecnico.ts', de: 'meta: { habia: antes.ownerIdentityDoc !== null,', a: 'meta: { habia: antes.ownerIdentityDoc,', cae: 'SCRUM-2198u U6' },
  { fichero: 'src/modules/team/app/routes/team.routes.ts', de: 'dniQueSeGuarda(req.body?.ownerIdentityDoc)', a: 'dniQueSeGuarda(req.body?.ownerIdentityDoc ?? null)', cae: 'SCRUM-2198u U6' },
];

const A = 7, B = 8, APAGADA = 9, ANA = 21, LUIS = 22, DNI = '12345678Z', DE_ANA = '87654321X';
const PARTES = '../dist/modules/jobs/app/routes/partes.routes.js', EQUIPO = '../dist/modules/team/app/routes/team.routes.js';
let T, creados, apuntes, cierres, estadoAlEscribir;
const casa = (f, where) => Object.entries(where).every(([k, v]) => (v && typeof v === 'object' ? f[k] !== v.not : f[k] === v));
const respuestas = {
  'parteTrabajo.findFirst': ({ where }) => T.parte.find((p) => casa(p, where)) ?? null,
  'merchant.findUnique': ({ where }) => T.merchant.find((m) => casa(m, where)) ?? null,
  'merchant.findUniqueOrThrow': ({ where }) => ({ ...T.merchant.find((m) => casa(m, where)) }),
  'merchant.updateMany': ({ where, data }) => { T.merchant.filter((m) => casa(m, where)).forEach((m) => Object.assign(m, data)); return { count: 1 }; },
  'teamMember.findMany': ({ where }) => T.teamMember.filter((m) => casa(m, where)),
  'teamMember.findFirst': ({ where }) => T.teamMember.find((m) => casa(m, where)) ?? null,
  'parteTramo.findMany': ({ where }) => T.tramo.filter((t) => casa(t, where)),
  'parteTramo.findFirst': ({ where }) => T.tramo.find((t) => casa(t, where)) ?? null,
  'parteTramo.create': ({ data }) => { creados.push(data); const t = { id: 100 + creados.length, inicio: null, fin: null, minutos: null, dia: null, claveEnvio: null, createdAt: new Date(), ...data }; t.updatedAt = t.createdAt; T.tramo.push(t); return t; },
  'auditLog.create': ({ data }) => { apuntes.push(data); return { id: 1 }; },
  'parteTrabajo.updateMany': ({ where, data }) => { cierres.push([where, data]); return { count: T.parte.some((p) => casa({ ...p, estado: estadoAlEscribir ?? p.estado }, where)) ? 1 : 0 }; },
};
inyectarBase(respuestas, [PARTES, EQUIPO]);
const { default: partes } = moduloDeDist(PARTES), { default: equipo } = moduloDeDist(EQUIPO);
const D = moduloDeDist('../dist/modules/jobs/domain/parteTramos.js');
const { dniDeQuienFirma } = moduloDeDist('../dist/modules/team/domain/dniDelTecnico.js');

async function pedir(router, metodo, ruta, { params = {}, body = {}, de = A } = {}) {
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `CIEGO: no encuentro ${metodo} ${ruta}`);
  const r = { status: 200, siguiente: false };
  const res = { status(s) { r.status = s; return res; }, set(k, v) { r[k] = v; return res; }, json(j) { r.data = JSON.parse(JSON.stringify(j)); return res; } };
  const callar = console.error; console.error = (...a) => { r.registro = a.join(' '); };
  try { await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: de, params, body, headers: {} }), res, () => { r.siguiente = true; }); } finally { console.error = callar; }
  return r;
}
const apuntar = (body, id = 1) => pedir(partes, 'post', '/:id/tramos', { params: { id: String(id) }, body });
const diaEnMadrid = (hace) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date(Date.now() - hace * 86_400_000));

test.beforeEach(() => {
  creados = []; apuntes = []; cierres = []; estadoAlEscribir = null;
  const parte = (id) => ({ id, merchantId: A, jobId: null, customerId: null, estado: 'borrador', lineas: [], updatedAt: new Date('2026-12-01T08:00:00Z') });
  const empresa = (id, flags) => ({ id, country: 'ES', timezone: 'Europe/Madrid', flags, ownerIdentityDoc: null });
  T = {
    parte: [parte(1), parte(2)], tramo: [],
    merchant: [empresa(A, { MAINTENANCE_ENABLED: true }), empresa(B, { MAINTENANCE_ENABLED: true }), empresa(APAGADA, null)],
    teamMember: [
      { id: ANA, merchantId: A, name: 'Ana García', status: 'active', identityDoc: DE_ANA }, { id: LUIS, merchantId: A, name: 'Luis', status: 'active', identityDoc: null },
      { id: 23, merchantId: A, name: 'Eva', status: 'suspended', identityDoc: DNI }, { id: 24, merchantId: B, name: 'Berta', status: 'active', identityDoc: DNI },
      { id: 26, merchantId: B, name: 'Ana García', status: 'active', identityDoc: DNI },
    ],
  };
});

test('SCRUM-2198u U1 · el día: de hoy a siete atrás, y escrito como un día', () => {
  const lee = (v) => D.leerDiaDelTiempo(v, '2026-03-05');
  assert.deepEqual(['2026-03-05', '2026-02-26'].map(lee), ['2026-03-05', '2026-02-26']);
  for (const mal of ['2026-03-06', '2026-02-25', '2026-02-30', '05/03/2026', '2026-3-5', '2026-03-05T10:00', '', 20260305, {}]) assert.equal(lee(mal), null, String(mal));
  assert.deepEqual(['abcdefgh', 'A-1_'.repeat(16), '3f2b8c1e-0000-4000-8000-000000000000'].map(D.claveDeEnvioValida), [true, true, true]);
  for (const mal of ['corta', 'x'.repeat(65), 'con espacio', '', 12345678, null]) assert.equal(D.claveDeEnvioValida(mal), false, String(mal));
});

test('SCRUM-2198u U2 · un rato de otro día se pinta en su día y se ordena en él; sin día, como siempre', () => {
  const ahora = new Date('2026-12-04T17:00:00Z');
  const rato = (id, createdAt, dia = null) => ({ id, inicio: null, fin: null, minutos: 30, origen: 'manual', createdAt: new Date(createdAt), dia: dia && new Date(`${dia}T00:00:00Z`) });
  const fichado = { id: 3, inicio: new Date('2026-12-04T08:00:00Z'), fin: new Date('2026-12-04T09:00:00Z'), minutos: null, origen: 'fichaje', createdAt: new Date('2026-12-04T08:00:00Z') };
  for (const zona of ['Europe/Madrid', { pintar: 'Europe/Madrid', aMano: 'UTC' }]) {
    const v = D.vistaDeTramos([rato(1, '2026-12-04T10:00:00Z'), rato(2, '2026-12-04T16:00:00Z', '2026-12-02'), fichado, rato(4, '2026-12-04T07:30:00Z', '2026-12-04')], zona, ahora);
    assert.deepEqual(v.tramos.map((t) => [t.id, t.dia]), [[2, '2026-12-02'], [4, '2026-12-04'], [3, '2026-12-04'], [1, '2026-12-04']]);
    assert.equal(v.totalCerradosMin, 150);
  }
});

test('SCRUM-2198u U3 · sin día ni clave se guarda lo mismo que antes; con día, en su columna', async () => {
  assert.equal((await apuntar({ minutos: 30 })).status, 201);
  assert.deepEqual(creados, [{ merchantId: A, parteId: 1, minutos: 30, origen: 'manual', creadoPor: null }]);
  const ayer = diaEnMadrid(1);
  const r = await apuntar({ de: '09:00', a: '10:00', dia: ayer });
  assert.deepEqual([r.status, creados[1].dia.toISOString(), 'claveEnvio' in creados[1], 'createdAt' in creados[1]], [201, `${ayer}T00:00:00.000Z`, false, false]);
  assert.equal(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(creados[1].inicio), ayer);
  for (const dia of [diaEnMadrid(-1), diaEnMadrid(9), 'ayer']) assert.deepEqual((({ status, data }) => [status, data.error])(await apuntar({ minutos: 5, dia })), [400, 'tramo_dia_invalido']);
  assert.deepEqual((await apuntar({ minutos: 5, claveEnvio: 'corta' })).data, { error: 'tramo_clave_invalida' });
  assert.equal(creados.length, 2);
});

test('SCRUM-2198u U4 · un envío repetido no se apunta dos veces; la clave en otra cosa, 409; y nada nuevo en un parte firmado', async () => {
  const dia = diaEnMadrid(3), envio = { minutos: 30, dia, claveEnvio: 'envio-numero-1' };
  // La misma clave en otra empresa no estorba.
  T.tramo.push({ id: 5, merchantId: B, parteId: 9, claveEnvio: envio.claveEnvio, inicio: null, fin: null, minutos: 1, dia: null, origen: 'manual', createdAt: new Date() });
  assert.equal((await apuntar(envio)).status, 201);
  assert.deepEqual(cierres, [[{ id: 1, merchantId: A, estado: 'borrador' }, { updatedAt: T.parte[0].updatedAt }]], 'cierra el parte sin cambiarle nada');
  const repetida = await apuntar(envio);
  assert.deepEqual([repetida.status, repetida.data.tiempo.tramos.map((t) => t.dia), creados.length], [201, [dia], 1]);
  for (const [cuerpo, id] of [[{ ...envio, minutos: 31 }], [{ ...envio, dia: diaEnMadrid(2) }], [{ dia, claveEnvio: envio.claveEnvio, de: '09:00', a: '09:30' }], [{ ...envio, minutos: 'x' }], [envio, 2]]) {
    const r = await apuntar(cuerpo, id);
    assert.deepEqual([r.status, r.data], [409, { error: 'tramo_clave_repetida' }], JSON.stringify([cuerpo, id]));
  }
  // Sin decir el día, el del envío es el de cuando se apuntó: repetido otro día sigue siendo el mismo.
  assert.equal((await apuntar({ de: '09:00', a: '10:00', claveEnvio: 'envio-numero-2' })).status, 201);
  const enSuDia = (minutos) => D.instanteEnPared(diaEnMadrid(9), minutos, 'Europe/Madrid');
  Object.assign(T.tramo.at(-1), { createdAt: enSuDia(720), updatedAt: enSuDia(720), inicio: enSuDia(540), fin: enSuDia(600) });
  assert.equal((await apuntar({ de: '09:00', a: '10:00', claveEnvio: 'envio-numero-2' })).status, 201);

  // Se firma entre leer el parte y escribir.
  estadoAlEscribir = 'firmado';
  assert.equal((await apuntar({ ...envio, claveEnvio: 'envio-numero-3' })).data.error, 'parte_locked');
  T.parte[0].estado = 'firmado';
  assert.equal((await apuntar(envio)).status, 201, 'ya estaba apuntado');
  assert.equal((await apuntar({ ...envio, claveEnvio: 'envio-numero-3' })).data.error, 'parte_locked');
  assert.equal(creados.length, 2);
});

test('SCRUM-2198u U7 · la noche del cambio a verano: un tramo que no dura nada es un 400, y el resto, como siempre', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-03-28T10:00:00Z') });
  for (const dia of ['2027-03-28', undefined]) {
    for (const [de, a] of [['02:30', '03:15'], ['02:00', '03:00'], ['02:59', '03:00']]) {
      const r = await apuntar({ de, a, dia, claveEnvio: `envio-${dia}-${de.replace(':', '')}` });
      assert.deepEqual([r.status, r.data], [400, { error: 'tramo_hora_invalida' }], `${dia} ${de}-${a}`);
    }
  }
  assert.equal(creados.length, 0);
  // Lo que ya se guardaba se guarda igual, también lo que empieza en la hora que falta.
  for (const [de, a] of [['01:30', '03:30'], ['02:30', '04:00'], ['09:00', '10:00']]) assert.equal((await apuntar({ de, a })).status, 201, de);
  assert.deepEqual(creados.map((c) => (c.fin - c.inicio) / 60_000), [60, 30, 60]);
  assert.deepEqual((await apuntar({ de: '10:00', a: '09:00' })).data, { error: 'tramo_fin_antes_que_inicio' });
  // La de otoño tiene una hora de más: ninguno dura menos que nada.
  t.mock.timers.setTime(Date.parse('2027-10-31T10:00:00Z'));
  assert.equal((await apuntar({ de: '02:30', a: '03:15' })).status, 201);
});

test('SCRUM-2198u U8 · repetido un envío que después se corrigió: 201 y manda lo corregido', async () => {
  const dia = diaEnMadrid(1), rato = { minutos: 30, dia, claveEnvio: 'envio-corregido-1' };
  await apuntar(rato);
  Object.assign(T.tramo[0], { minutos: 90, updatedAt: new Date(Date.now() + 1000) });
  const r = await apuntar(rato);
  assert.deepEqual([r.status, r.data.tiempo?.tramos.map((x) => x.minutos), creados.length], [201, [90], 1]);
  for (const [cuerpo, id] of [[rato, 2], [{ ...rato, dia: diaEnMadrid(2) }], [{ dia, claveEnvio: rato.claveEnvio, de: '09:00', a: '09:30' }]]) {
    assert.equal((await apuntar(cuerpo, id)).data.error, 'tramo_clave_repetida', JSON.stringify([cuerpo, id]));
  }
});

test('SCRUM-2198u U5 · el DNI que se copia es el de quien firma, y en la duda, ninguno', async () => {
  T.merchant[0].ownerIdentityDoc = DNI;
  const de = (nombre, mas = {}) => dniDeQuienFirma({ merchantId: A, teamMemberId: null, nombre, soloElMismo: false, esElDueno: false, ...mas });
  const deTecnico = (teamMemberId, nombre, mas) => de(nombre, { teamMemberId, soloElMismo: true, ...mas });
  assert.equal(await deTecnico(ANA, ' ana  GARCIA '), DE_ANA);
  assert.equal(await deTecnico(LUIS, 'Ana García'), null, '🔴 otro técnico firma con el DNI de Ana');
  assert.equal(await deTecnico(ANA, 'Ana'), null);
  assert.equal(await de('Ana García'), DE_ANA, 'la oficina le deja su móvil');
  assert.deepEqual([await de('Luis'), await de('Eva'), await de('Berta'), await de('Marta')], [null, null, null, null], 'sin DNI, de baja, de otra empresa y nadie');
  assert.equal(await de('Marta', { esElDueno: true }), DNI);
  assert.equal(await deTecnico(LUIS, 'Marta', { esElDueno: true }), null, '🔴 un técnico firma con el DNI del dueño');
  assert.equal(await de('Marta', { teamMemberId: ANA, esElDueno: true }), null, '🔴 otro administrador firma con el DNI del dueño');
  T.teamMember.push({ id: 25, merchantId: A, name: 'Ana García', status: 'active', identityDoc: DNI });
  assert.deepEqual([await de('Ana García'), await deTecnico(ANA, 'Ana García')], [null, DE_ANA], 'dos que se llaman igual');
});

test('SCRUM-2198u U6 · el DNI del dueño: apagado no existe, solo DNI o NIE, y la auditoría no dice cuál', async () => {
  const ruta = '/propietario/dni';
  const guardar = (body, de = A) => pedir(equipo, 'put', ruta, { body, de });
  for (const r of [await pedir(equipo, 'get', ruta, { de: APAGADA }), await guardar({ ownerIdentityDoc: DNI }, APAGADA)]) assert.deepEqual([r.siguiente, r.data], [true, undefined]);
  for (const mal of ['12345678A', 'B47301213', 12345678, undefined]) assert.deepEqual((({ status, data }) => [status, data])(await guardar({ ownerIdentityDoc: mal })), [400, { error: 'invalid_identity_doc' }], String(mal));
  assert.deepEqual(T.merchant.map((m) => m.ownerIdentityDoc), [null, null, null]);
  for (const v of ['12345678-z', DNI]) assert.deepEqual((({ data, ...r }) => [data, r['Cache-Control']])(await guardar({ ownerIdentityDoc: v })), [{ ownerIdentityDoc: DNI }, 'no-store']);
  assert.deepEqual((await pedir(equipo, 'get', ruta)).data, { ownerIdentityDoc: DNI });
  assert.deepEqual((await pedir(equipo, 'get', ruta, { de: B })).data, { ownerIdentityDoc: null });
  await guardar({ ownerIdentityDoc: '' });
  assert.deepEqual([T.merchant[0].ownerIdentityDoc, apuntes.map((a) => [a.action, a.entityType, a.entityId, a.meta])], [null, [
    ['dni_tecnico_cambiado', 'merchant', A, { habia: false, hay: true }], ['dni_tecnico_cambiado', 'merchant', A, { habia: true, hay: false }]]]);
});
