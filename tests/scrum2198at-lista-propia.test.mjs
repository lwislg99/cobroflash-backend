// tests/scrum2198at-lista-propia.test.mjs — SCRUM-2198at
//
// Una lista de revisión propia, desde cero, y el Excel de instalaciones que la usa. Por la ruta REAL y con tablas de mentira que
// evalúan el `where`. Lo que decide el motor (dos a la vez, el JSON) y el recorrido hasta el PDF van en `scrum2198at-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide el negocio del banco

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/listas/propias', soloConMantenimientos, requireRole('admin'),", a: "router.post('/listas/propias', requireRole('admin'),", cae: 'SCRUM-2198at P1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/listas/propias', soloConMantenimientos, requireRole('admin'),", a: "router.post('/listas/propias', soloConMantenimientos,", cae: 'SCRUM-2198at P1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'if (ya) return { fila: ya, creada: false };', a: '', cae: 'SCRUM-2198at P3' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'suyas.find((l) => l.standardRef === null && loQueDice(l)', a: 'suyas.find((l) => loQueDice(l)', cae: 'SCRUM-2198at P3' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'const suyas = await tx.maintenanceChecklist.findMany({ where: { merchantId, archivedAt: null },', a: 'const suyas = await tx.maintenanceChecklist.findMany({ where: { archivedAt: null },', cae: 'SCRUM-2198at P4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'if (suyas.length >= LISTAS_MAX)', a: 'if (suyas.length > LISTAS_MAX)', cae: 'SCRUM-2198at P4' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'if (!puntos.ok) throw noVale(puntos.error, puntos.donde);', a: "if (!puntos.ok) throw noVale('x', 'x');", cae: 'SCRUM-2198at P5' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '    exigirTope(datos.intervalMonths, datos.maxIntervalMonths);\n', a: '', cae: 'SCRUM-2198at P5' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'const listaPropiaSchema = z.strictObject({', a: 'const listaPropiaSchema = z.object({', cae: 'SCRUM-2198at P5' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'if (deEsosMeses.some((l) => l.standardRef === null)) {', a: 'if (false) {', cae: 'SCRUM-2198at E1' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'if (deEsosMeses.some((l) => l.standardRef === null)) {', a: 'if (deEsosMeses.length > 0) {', cae: 'SCRUM-2198at E2' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: "  if (cotejado.preguntasDeLista?.some((p) => p.elegida === null)) return { faltaContestar: ['listas'] };\n", a: '', cae: 'SCRUM-2198at E3' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'r.meses === meses && r.checklistId === l.id', a: 'r.checklistId === l.id', cae: 'SCRUM-2198at E4' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'const lista = deEsosMeses.find((l) => ctx.listas', a: 'const lista = listas.find((l) => ctx.listas', cae: 'SCRUM-2198at E4' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'where: { merchantId, archivedAt: null }, orderBy:', a: 'where: { archivedAt: null }, orderBy:', cae: 'SCRUM-2198at E5' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '.refine((v) => new Set(v.map((r) => r.meses)).size === v.length)', a: '', cae: 'SCRUM-2198at E4' },
];

const A = 7, B = 8, APAGADA = 9;
const NORMA_ANUAL = 'Orden INT/316/2011, anexo II';
let T;
const casa = (f, where) => Object.entries(where).every(([k, c]) => (k === 'OR' ? c.some((o) => casa(f, o)) : c === undefined || (c !== null && typeof c === 'object' ? ('not' in c ? f[k] !== c.not : c.in.includes(f[k])) : f[k] === c)));
const elige = (f, select) => f && Object.fromEntries(Object.keys(select).map((k) => [k, structuredClone(f[k] ?? null)]));
const poner = (tabla, data) => {
  const f = { id: 100 + Object.values(T).flat().length, version: 1, archivedAt: null, updatedAt: new Date(0), standardRef: null, parentId: null, ...structuredClone(data) };
  T[tabla].push(f);
  return f;
};
const doble = {
  'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: null, flags: where.id === APAGADA ? {} : { MAINTENANCE_ENABLED: true } }),
  $executeRaw: (trozos) => { assert.match(trozos.join('?'), /pg_advisory_xact_lock/); return 0; },
};
for (const tabla of ['customer', 'customerSite', 'equipment', 'maintenanceChecklist', 'maintenancePlan', 'auditLog']) {
  doble[`${tabla}.findMany`] = ({ where, select }) => T[tabla].filter((f) => casa(f, where)).map((f) => elige(f, select));
  doble[`${tabla}.findFirst`] = ({ where, select }) => elige(T[tabla].find((f) => casa(f, where)), select) ?? null;
  doble[`${tabla}.create`] = ({ data, select }) => { const f = poner(tabla, data); return select ? elige(f, select) : f; };
  doble[`${tabla}.updateMany`] = ({ where, data: { version, ...data } }) => {
    const suyas = T[tabla].filter((f) => casa(f, where));
    for (const f of suyas) Object.assign(f, structuredClone(data), { version: f.version + version.increment });
    return { count: suyas.length };
  };
  doble[`${tabla}.createMany`] = ({ data }) => { for (const d of data) poner(tabla, d); return { count: data.length }; };
  doble[`${tabla}.createManyAndReturn`] = ({ data, select }) => data.map((d) => elige(poner(tabla, d), select));
}
inyectarBase(doble);
const router = moduloDeDist('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
const express = requiere('express');

async function pedir(metodo, ruta, cuerpo, { de = A, rol = 'admin' } = {}) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol, merchantId: de })); next(); });
  app.use('/admin/maintenance', router);
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  try {
    return await new Promise((ok, ko) => {
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/maintenance${ruta}`, method: metodo, agent: false,
        headers: { 'content-type': 'application/json' } }, (res) => {
        const trozos = [];
        res.on('data', (c) => trozos.push(c));
        res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
      });
      pet.on('error', ko);
      pet.end(cuerpo && JSON.stringify(cuerpo));
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}
const punto = (id, extra = {}) => ({ id, seccion: 'Equipo', texto: `Se mira ${id}`, ambito: 'instalacion', ...extra });
const NUEVA = { name: 'Mi revisión', intervalMonths: 12, items: [punto('uno'), punto('dos', { seccion: 'Al acabar', ambito: 'elemento' })] };
const crear = (cuerpo = {}, quien) => pedir('POST', '/listas/propias', { ...NUEVA, ...cuerpo }, quien);
const copiar = async (clave = 'alarma_anual', quien) => (await pedir('POST', '/listas', { clave }, quien)).cuerpo;

const EXCEL = Buffer.from(['Cliente;Alarma;Última revisión;Periodicidad', 'Bar Sol;Barra;15/03/2026;anual', 'Bar Sol;Nave;15/03/2026;anual'].join('\n'), 'utf8').toString('base64');
const analizar = async (mas = {}, quien) => (await pedir('POST', '/import/analizar', { fichero: EXCEL, ...mas }, quien));
/** Como la pantalla: analiza y ejecuta lo que vio. */
async function traer(mas = {}, quien) {
  const { cuerpo } = await analizar(mas, quien);
  return pedir('POST', '/import/ejecutar', { fichero: EXCEL, huella: cuerpo.huella, mapeo: cuerpo.mapeo, ...mas }, quien);
}
const planes = () => T.maintenancePlan.map((p) => [p.merchantId, p.checklistId, p.title, p.intervalMonths, p.maxIntervalMonths]);

test.beforeEach(() => {
  T = {
    customer: [{ id: 1, merchantId: A, name: 'Bar Sol' }, { id: 2, merchantId: B, name: 'Bar Sol' }], customerSite: [], equipment: [], maintenanceChecklist: [], maintenancePlan: [], auditLog: [],
  };
});

test('SCRUM-2198at P1 · apagado no existe para nadie; encendido, solo el administrador, como al copiar una lista', async () => {
  for (const rol of ['admin', 'tecnico']) {
    const r = await crear({}, { de: APAGADA, rol });
    assert.deepEqual([r.status, r.cuerpo], [404, { error: 'not_found' }], rol);
  }
  assert.equal((await crear({}, { rol: 'tecnico' })).status, 403);
  assert.equal(T.maintenanceChecklist.length, 0);
  assert.equal((await crear()).status, 201, 'CONTROL');
});

test('SCRUM-2198at P2 · nace con lo que se dice, sin norma, y no cuenta como la copia de la de fábrica', async () => {
  const { status, cuerpo } = await crear({ name: ' Mi revisión ', maxIntervalMonths: 14, items: [punto('uno', { texto: ' Se  mira ' })] });
  const { updatedAt: _cuando, id, ...lista } = cuerpo;
  assert.equal(status, 201);
  assert.deepEqual(lista, {
    name: 'Mi revisión', equipmentType: null, intervalMonths: 12, maxIntervalMonths: 14, standardRef: null, standardDate: null, version: 1, items: [punto('uno', { texto: 'Se mira' })],
  });
  assert.equal((await crear({ name: 'Sin máximo' })).cuerpo.maxIntervalMonths, null);
  const copia = await copiar();
  assert.notEqual(copia.id, id);
  assert.equal(copia.standardRef, NORMA_ANUAL);
  assert.deepEqual((await pedir('GET', '/listas')).cuerpo.listas.map((l) => l.name), ['Mi revisión', 'Sin máximo', 'Revisión anual de alarma']);
  const editada = await pedir('PUT', `/listas/${id}`, { version: 1, name: 'Otro nombre' });
  assert.deepEqual([editada.status, editada.cuerpo.name, editada.cuerpo.standardRef], [200, 'Otro nombre', null]);
});

test('SCRUM-2198at P3 · repetir el mismo envío devuelve la misma; una que dice otra cosa es otra', async () => {
  const una = await crear();
  const otraVez = await crear();
  assert.deepEqual([una.status, otraVez.status, otraVez.cuerpo.id], [201, 200, una.cuerpo.id]);
  for (const distinta of [{ name: 'Otra' }, { intervalMonths: 6 }, { maxIntervalMonths: 14 }, { items: [punto('uno')] }, { items: [...NUEVA.items].reverse() }]) {
    assert.equal((await crear(distinta)).status, 201, JSON.stringify(distinta));
  }
  // Mandar los puntos de la copia de YaQu no devuelve la copia: sería una lista propia con norma.
  const { name, intervalMonths, maxIntervalMonths, items } = await copiar();
  const calcada = await crear({ name, intervalMonths, maxIntervalMonths, items });
  assert.deepEqual([calcada.status, calcada.cuerpo.standardRef], [201, null]);
});

test('SCRUM-2198at P4 · veinte por empresa: la veintiuna no entra, un reintento sí contesta, y las de otra empresa no cuentan', async () => {
  for (let i = 1; i <= 20; i++) assert.equal((await crear({ name: `Lista ${i}` })).status, 201);
  const sobra = await crear({ name: 'Lista 21' });
  assert.deepEqual([sobra.status, sobra.cuerpo], [409, { error: 'demasiadas_listas', details: { max: 20 } }]);
  assert.equal(T.maintenanceChecklist.length, 20);
  assert.equal((await crear({ name: 'Lista 20' })).status, 200);
  const deB = await crear({ name: 'Lista 20' }, { de: B });
  assert.deepEqual([deB.status, T.maintenanceChecklist.at(-1).merchantId], [201, B]);
  T.maintenanceChecklist[0].archivedAt = new Date(0);
  assert.equal((await crear({ name: 'Lista 21' })).status, 201, 'una archivada deja sitio');
});

test('SCRUM-2198at P5 · lo que no vale se rechaza, dice dónde y no escribe', async () => {
  const con = async (cuerpo) => { const r = await crear(cuerpo); return [r.status, r.cuerpo.error, r.cuerpo.details?.motivo, r.cuerpo.details?.donde]; };
  const MAL = [400, 'validation_error', undefined, undefined];
  for (const malo of [{ name: ' ' }, { name: 'x'.repeat(121) }, { intervalMonths: 0 }, { intervalMonths: 61 }, { intervalMonths: undefined }, { maxIntervalMonths: 0 }, { standardRef: 'La que yo diga' }, { merchantId: B }]) {
    assert.deepEqual(await con(malo), MAL, JSON.stringify(malo));
  }
  assert.deepEqual(await con({ items: undefined }), [400, 'validation_error', 'items_no_validos', 'items']);
  assert.deepEqual(await con({ items: Array.from({ length: 101 }, (_, i) => punto(`p${i}`)) }), [400, 'validation_error', 'items_no_validos', 'items']);
  assert.deepEqual(await con({ items: [punto('uno'), punto('dos', { texto: 'x'.repeat(161) })] }), [400, 'validation_error', 'texto_no_valido', 'items[1]']);
  assert.deepEqual(await con({ items: [punto('uno', { seccion: 'x'.repeat(41) })] }), [400, 'validation_error', 'seccion_no_valida', 'items[0]']);
  assert.deepEqual(await con({ maxIntervalMonths: 11 }), [400, 'validation_error', 'maximo_menor_que_intervalo', 'maxIntervalMonths']);
  assert.equal(T.maintenanceChecklist.length, 0);
});

test('SCRUM-2198at E1 · con una lista propia de ese plazo el Excel la usa, sin pedir la de YaQu', async () => {
  const { id } = (await crear({ maxIntervalMonths: 14 })).cuerpo;
  const v = (await analizar()).cuerpo;
  assert.deepEqual([v.faltanListas, 'preguntasDeLista' in v, v.filas.find((f) => f.fila === 2).crea.plan.checklistId], [[], false, id]);
  assert.equal((await traer()).status, 200);
  assert.deepEqual(planes(), [[A, id, 'Mi revisión', 12, 14], [A, id, 'Mi revisión', 12, 14]]);
});

test('SCRUM-2198at E2 · sin ninguna propia de ese plazo, como siempre: pide la de YaQu o usa su copia', async () => {
  await crear({ intervalMonths: 6 }); // de otro plazo: no cuenta
  const r = await traer();
  assert.deepEqual([r.status, r.cuerpo], [409, { error: 'faltan_listas', details: { claves: ['alarma_anual'] } }]);
  // La otra copia, dejada en 12 meses, no es la anual.
  const trimestral = await copiar('alarma_trimestral');
  assert.equal((await pedir('PUT', `/listas/${trimestral.id}`, { version: 1, intervalMonths: 12, maxIntervalMonths: null })).status, 200);
  assert.deepEqual((await analizar()).cuerpo.faltanListas, ['alarma_anual']);
  const anual = await copiar();
  const v = (await analizar()).cuerpo;
  assert.deepEqual([v.faltanListas, 'preguntasDeLista' in v], [[], false]);
  assert.equal((await traer()).status, 200);
  assert.deepEqual(planes().map((p) => p[1]), [anual.id, anual.id]);
});

test('SCRUM-2198at E3 · 🔴 con la propia y la copia de YaQu del mismo plazo no se elige: falta contestarlo y no se escribe nada', async () => {
  const propia = (await crear()).cuerpo;
  const copia = await copiar();
  const v = (await analizar()).cuerpo;
  assert.deepEqual(v.preguntasDeLista, [{ meses: 12, filas: 2, opciones: [{ id: propia.id, name: 'Mi revisión' }, { id: copia.id, name: 'Revisión anual de alarma' }], elegida: null }]);
  assert.deepEqual([v.faltanListas, v.crear.planes], [[], 2]);
  const r = await traer();
  assert.deepEqual([r.status, r.cuerpo], [409, { error: 'falta_contestar', details: { cuales: ['listas'] } }]);
  assert.deepEqual([T.equipment, T.maintenancePlan], [[], []]);
});

test('SCRUM-2198at E4 · contestada se usa esa; una respuesta que no es ninguna de las ofrecidas no cuenta', async () => {
  const propia = (await crear()).cuerpo, copia = await copiar();
  const deSeis = (await crear({ name: 'De seis', intervalMonths: 6 })).cuerpo;
  const deB = (await crear({}, { de: B })).cuerpo;
  for (const mala of [{ meses: 12, checklistId: deSeis.id }, { meses: 12, checklistId: deB.id }, { meses: 6, checklistId: propia.id }]) {
    assert.equal((await analizar({ listas: [mala] })).cuerpo.preguntasDeLista[0].elegida, null, JSON.stringify(mala));
    assert.equal((await traer({ listas: [mala] })).status, 409, JSON.stringify(mala));
  }
  for (const listas of [[{ meses: 12 }], [{ meses: 12, checklistId: propia.id }, { meses: 12, checklistId: copia.id }], { 12: propia.id }]) {
    assert.equal((await analizar({ listas })).status, 400, JSON.stringify(listas));
  }
  assert.deepEqual(T.maintenancePlan, []);
  const listas = [{ meses: 12, checklistId: propia.id }];
  assert.equal((await analizar({ listas })).cuerpo.preguntasDeLista[0].elegida, propia.id, 'se sigue enseñando, por si se cambia de idea');
  assert.equal((await traer({ listas })).status, 200);
  assert.deepEqual(planes().map((p) => p[1]), [propia.id, propia.id]);
});

test('SCRUM-2198at E5 · la lista de otra empresa ni se usa ni se ofrece', async () => {
  await crear({}, { de: B });
  assert.deepEqual((await traer()).cuerpo, { error: 'faltan_listas', details: { claves: ['alarma_anual'] } });
  const { id } = (await crear({ name: 'La de A' })).cuerpo;
  assert.equal('preguntasDeLista' in (await analizar()).cuerpo, false);
  assert.equal((await traer()).status, 200);
  assert.deepEqual(planes().map((p) => p.slice(0, 2)), [[A, id], [A, id]]);
});
