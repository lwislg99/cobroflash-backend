// tests/scrum2198m-importar-instalaciones.test.mjs — SCRUM-2198m
//
// Traer instalaciones de alarma de un Excel, por la ruta REAL y con tablas de mentira CON ESTADO: el `where` se evalúa y
// se apunta TODA escritura. Lo que decide el motor (dos a la vez, un fallo a mitad) va en `scrum2198m-postgres.test.mjs`.
// Todos los datos son inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { xlsxDe } from './_xlsx-de-prueba.mjs';

const requiere = createRequire(import.meta.url);
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide el negocio del banco

export const MUTACIONES_QUE_ME_TUMBAN = [
  // ── el interruptor, el rol y la empresa ──
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/import/ejecutar', soloConMantenimientos, requireRole('admin'),", a: "router.post('/import/ejecutar', requireRole('admin'), soloConMantenimientos,", cae: 'SCRUM-2198m M1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/import/analizar', soloConMantenimientos, requireRole('admin'),", a: "router.post('/import/analizar', soloConMantenimientos,", cae: 'SCRUM-2198m M1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/import/lote/:lote/deshacer', soloConMantenimientos, requireRole('admin'),", a: "router.post('/import/lote/:lote/deshacer', soloConMantenimientos,", cae: 'SCRUM-2198m M1' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'db.customer.findMany({ where: { merchantId },', a: 'db.customer.findMany({ where: {},', cae: 'SCRUM-2198m M2' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'db.customerSite.findMany({ where: { merchantId },', a: 'db.customerSite.findMany({ where: {},', cae: 'SCRUM-2198m M2' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'where: { merchantId, archivedAt: null }', a: 'where: { archivedAt: null }', cae: 'SCRUM-2198m M2' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'where: { merchantId, OR: [{ parentId: null }', a: 'where: { OR: [{ parentId: null }', cae: 'SCRUM-2198m M2' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'where: { merchantId, importLote: lote }, orderBy', a: 'where: { importLote: lote }, orderBy', cae: 'SCRUM-2198m M2' },
  // ── lo que se crea ──
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '        proposeQuote: false, //', a: '        //', cae: 'SCRUM-2198m M3' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '    suya.elements.push(...d.detectores);\n', a: '', cae: 'SCRUM-2198m M3' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'location: sitio ? null : lugar || null,', a: 'location: null,', cae: 'SCRUM-2198m M3' },
  // ── no duplicar ──
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '    if (conEsaReferencia) {', a: '    if (false as boolean) {', cae: 'SCRUM-2198m M4' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: "return no('ignorada', 'ya_existe', parecida.id);", a: '', cae: 'SCRUM-2198m M4' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '      if ((parecidas.get(e.id) ?? ref) !== ref) return false;\n', a: '', cae: 'SCRUM-2198m M4' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: "conEsaReferencia.customerId === customerId ?", a: 'true as boolean ?', cae: 'SCRUM-2198m M4' },
  { fichero: 'src/modules/maintenance/domain/agendaRevisiones.ts', de: 'externalRef: f.externalRef?.startsWith(REFERENCIA_NUESTRA) ? null : f.externalRef,', a: '', cae: 'SCRUM-2198m M4' },
  // ── los clientes ──
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'deEseNombre.filter((c) => !c.taxId)', a: 'deEseNombre', cae: 'SCRUM-2198m M5' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: "return cual.length === 0 ? 'cliente_no_encontrado' : 'cliente_dudoso';", a: "if (cual.length === 0) return 'cliente_no_encontrado';", cae: 'SCRUM-2198m M5' },
  // ── lo dudoso ──
  { fichero: 'src/modules/maintenance/domain/leerInstalaciones.ts', de: "if (mesDia && Number(d) <= 12 && Number(m) <= 12 && Number(d) !== Number(m)) return { motivo: 'fecha_dudosa' };", a: '', cae: 'SCRUM-2198m M6' },
  { fichero: 'src/modules/maintenance/domain/leerInstalaciones.ts', de: '&& [1, 2, 4].includes(n) ?', a: '&& false ?', cae: 'SCRUM-2198m M6' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '    if (d.sinLeer.proxima || d.sinLeer.periodicidad) return null;', a: '', cae: 'SCRUM-2198m M6' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'if (ultima !== null && ultima > ctx.hoy)', a: 'if (false as boolean)', cae: 'SCRUM-2198m M6' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'if (faltanListas.length > 0) return { faltanListas };', a: '', cae: 'SCRUM-2198m M7' },
  // ── deshacer ──
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'e.updatedAt.getTime() !== e.createdAt.getTime()', a: 'false', cae: 'SCRUM-2198m M8' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '{ maintenancePlanId: { not: null } }', a: '{ maintenancePlanId: -1 }', cae: 'SCRUM-2198m M8' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '...delLote.filter((e) => e.parentId !== null), ', a: '', cae: 'SCRUM-2198m M8' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'tiene_partes: todo.some((e) => conParte.has(e.id)),', a: '', cae: 'SCRUM-2198m M8' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'detectores_anadidos: elementos.some((e) => e.importLote !== lote),', a: '', cae: 'SCRUM-2198m M8' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'plan_anadido: sus.some((p) => p.createdAt.getTime() !== r.createdAt.getTime()),', a: '', cae: 'SCRUM-2198m M8' },
  // ── los topes y el tiempo ──
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'p.tabla.filas.length > FILAS_MAX', a: 'false', cae: 'SCRUM-2198m M7' },
  // SCRUM-1762ay · quitar el tope del todo hace caer el mismo aserto, pero compara miles de filas y no acaba: tiraba el meta-guard.
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: 'DETECTORES_MAX = 15_000', a: 'DETECTORES_MAX = 14_000', cae: 'SCRUM-2198m M7' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "  if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json({ error: 'tiempo_agotado' });\n", a: '', cae: 'SCRUM-2198m M7' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: "    if (puestos !== detectores.length) throw new Error('detectores_sin_poner');\n", a: '', cae: 'SCRUM-2198m M7' },
  // ── los lotes que quedan ──
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.get('/import/lotes', soloConMantenimientos, requireRole('admin'),", a: "router.get('/import/lotes', soloConMantenimientos,", cae: 'SCRUM-2198m M1' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'const delLote = { merchantId, importLote: { not: null } };', a: 'const delLote = { importLote: { not: null } };', cae: 'SCRUM-2198m M11' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'where: { merchantId, ...SOLO_REVISIONES, createdAt:', a: 'where: { ...SOLO_REVISIONES, createdAt:', cae: 'SCRUM-2198m M11' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: "_min: { createdAt: 'desc' }", a: "_min: { createdAt: 'asc' }", cae: 'SCRUM-2198m M11' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'take: LOTES_MAX,', a: '', cae: 'SCRUM-2198m M11' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'detectores: l._count._all - suyas,', a: 'detectores: l._count._all,', cae: 'SCRUM-2198m M11' },
];

const A = 7, B = 8, APAGADA = 9, BAR = 1, LUNA = 2, OTRO_LUNA = 3, SIN_NIF = 4, DE_B = 5;
const NIF_BAR = 'B47301213', NIF_NUEVO = '12345678Z';
let T, escrito, serie;
const cumple = (v, c) => {
  if (c === null || typeof c !== 'object') return v === c;
  return Object.entries(c).every(([op, x]) => ({ in: () => x.some((y) => (y instanceof Date ? +y === +v : y === v)), not: () => v !== x })[op]());
};
const casa = (f, where) => Object.entries(where).every(([k, c]) => (k === 'OR' ? c.some((o) => casa(f, o)) : c === undefined || cumple(f[k], c)));
const elige = (f, select) => f && Object.fromEntries(Object.keys(select).map((k) => [k, k === 'customer' ? { name: T.customer.find((c) => c.id === f.customerId)?.name } : f[k]]));
const NACE = {
  equipment: { customerSiteId: null, parentId: null, brand: null, modelName: null, serialNumber: null, installedOn: null, warrantyUntil: null, location: null, contractRef: null, externalRef: null, importLote: null },
  maintenancePlan: { quoteId: null, active: true, proposeQuote: true },
};
const poner = (tabla, data) => { escrito.push(tabla); const f = { id: ++serie, ...NACE[tabla], ...data }; T[tabla].push(f); return f; };
const doble = {
  'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: null, flags: where.id === APAGADA ? {} : { MAINTENANCE_ENABLED: true } }),
  // Los detectores se ponen con una sola sentencia: aquí hace lo mismo que ella, heredar de su instalación. La de verdad la corre
  // `scrum2198m-postgres.test.mjs`.
  $executeRaw: (trozos, ...v) => {
    const sentencia = trozos.join('?');
    if (sentencia.includes('pg_advisory_xact_lock')) return 0;
    if (!sentencia.includes('INSERT INTO equipments')) throw new Error(`sentencia que el doble no conoce: ${sentencia}`);
    const [padres, tipos, nombres, merchantId, importLote] = v;
    return padres.filter((parentId, i) => {
      const suya = T.equipment.find((e) => e.id === parentId && e.merchantId === merchantId && e.importLote === importLote);
      if (suya && nombres[i] !== NO_ENTRA) poner('equipment', { merchantId, customerId: suya.customerId, parentId, type: tipos[i], name: nombres[i], importLote, createdAt: suya.createdAt, updatedAt: suya.updatedAt });
      return suya && nombres[i] !== NO_ENTRA;
    }).length;
  },
};
const NO_ENTRA = 'Aparato que la base no pone';
for (const tabla of ['customer', 'customerSite', 'equipment', 'maintenanceChecklist', 'maintenancePlan', 'job', 'parteTrabajo', 'albaran', 'auditLog', 'quote', 'whatsAppMessage', 'customerEvent', 'invoice']) {
  const suyas = (where) => T[tabla].filter((f) => casa(f, where));
  doble[`${tabla}.findMany`] = ({ where, select }) => suyas(where).map((f) => elige(f, select));
  doble[`${tabla}.findFirst`] = ({ where, select }) => elige(suyas(where)[0], select) ?? null;
  doble[`${tabla}.count`] = ({ where }) => suyas(where).length;
  doble[`${tabla}.groupBy`] = ({ by: [campo], where, orderBy = [], take }) => {
    const grupos = [...Map.groupBy(suyas(where), (f) => (f[campo] instanceof Date ? f[campo].getTime() : f[campo])).values()].map((g) => (
      { [campo]: g[0][campo], _count: { _all: g.length }, _min: { createdAt: new Date(Math.min(...g.map((f) => f.createdAt ?? 0))) } }));
    if (orderBy[0]) grupos.sort((x, y) => (x._min.createdAt - y._min.createdAt) * (orderBy[0]._min.createdAt === 'desc' ? -1 : 1));
    return grupos.slice(0, take);
  };
  doble[`${tabla}.create`] = ({ data }) => poner(tabla, data);
  doble[`${tabla}.createMany`] = ({ data }) => { for (const d of data) poner(tabla, d); return { count: data.length }; };
  doble[`${tabla}.createManyAndReturn`] = ({ data, select }) => data.map((d) => elige(poner(tabla, d), select));
  doble[`${tabla}.deleteMany`] = ({ where }) => { const n = suyas(where).length; escrito.push(`${tabla}.borrar`); T[tabla] = T[tabla].filter((f) => !casa(f, where)); return { count: n }; };
}
inyectarBase(doble);
const router = moduloDeDist('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
const { fichaDeInstalaciones } = moduloDeDist('../dist/modules/maintenance/domain/leerInstalaciones.js');
/** Una fila leída por la ficha de verdad. `titulos` y `columna`: lo que trae el resto del fichero. */
function leerFila(celdas, { titulos = {}, columna = [] } = {}) {
  const r = fichaDeInstalaciones().lector((rol) => (rol === 'ultima' ? columna : []), (rol) => titulos[rol] ?? '')((rol) => ({ cliente: 'X', ...celdas })[rol] ?? '');
  return { ...r.datos, dudas: r.dudas };
}
const express = requiere('express');
const { Prisma } = requiere('@prisma/client');

async function pedir(metodo, ruta, cuerpo, { de = A, rol = 'admin' } = {}) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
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
      pet.end(metodo === 'GET' ? undefined : JSON.stringify(cuerpo));
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}
const csv = (...filas) => Buffer.from(filas.join('\n'), 'utf8').toString('base64');
const analizar = (fichero, mas = {}, quien) => pedir('POST', '/import/analizar', { fichero, ...mas }, quien);
/** Como la pantalla: analiza y ejecuta lo que vio. */
async function traer(fichero, mas = {}, quien) {
  const v = await analizar(fichero, mas, quien);
  assert.equal(v.status, 200, JSON.stringify(v.cuerpo));
  return pedir('POST', '/import/ejecutar', { fichero, huella: v.cuerpo.huella, mapeo: v.cuerpo.mapeo, ...mas }, quien);
}
/** Un fallo que se provoca a propósito no ensucia la salida. */
async function sinRuido(hacer) {
  const original = console.error;
  console.error = () => {};
  try { return await hacer(); } finally { console.error = original; }
}
const deshacer = (lote, quien) => pedir('POST', `/import/lote/${lote}/deshacer`, {}, quien);
const fila = (r, n) => r.cuerpo.filas.find((f) => f.fila === n);
const motivos = (f) => f.dudas.map((d) => d.motivo);
const raices = () => T.equipment.filter((e) => e.importLote && e.parentId === null);

test.beforeEach(() => {
  escrito = [];
  serie = 1000;
  const cli = (id, merchantId, name, taxId = null) => ({ id, merchantId, name, legalName: null, taxId });
  const lista = (id, merchantId, name, intervalMonths, maxIntervalMonths, standardRef) => ({ id, merchantId, name, intervalMonths, maxIntervalMonths, standardRef, archivedAt: null });
  T = {
    customer: [cli(BAR, A, 'Bar Sol, S.L.', NIF_BAR), cli(LUNA, A, 'Hotel Luna'), cli(OTRO_LUNA, A, 'HOTEL LUNA'), cli(SIN_NIF, A, 'Panadería Ruiz'), cli(DE_B, B, 'Cliente de B')],
    customerSite: [{ id: 11, merchantId: A, customerId: BAR, name: 'Local', address: 'Calle Mayor 1' }, { id: 12, merchantId: B, customerId: SIN_NIF, name: 'Ajeno', address: 'Calle Ajena 9' }],
    equipment: [],
    maintenanceChecklist: [lista(20, B, 'De B', 12, 14, 'Orden INT/316/2011, anexo II'), lista(21, A, 'Anual', 12, 14, 'Orden INT/316/2011, anexo II'), lista(22, A, 'Trimestral', 3, 4, 'Orden INT/316/2011, anexo III')],
    maintenancePlan: [], job: [], parteTrabajo: [], albaran: [], auditLog: [], quote: [], whatsAppMessage: [], customerEvent: [], invoice: [],
  };
});

const CABEZA = 'Cliente;CIF;Dirección;Alarma;Nº contrato;Marca;Modelo;Nº serie;Fecha instalación;Última revisión;Próxima revisión;Periodicidad;Detectores';
const BUENO = csv(CABEZA,
  `Bar Sol SL;${NIF_BAR};Calle Mayor 1;Central barra;C-1;Acme;X1;S-100;01/02/2020;15/03/2026;15/03/2027;anual;PIR entrada, PIR cocina, Sirena exterior`,
  'Panaderia Ruiz;;Plaza Nueva 3;Obrador;C-2;;;;;10/11/2026;;trimestral;');

test('SCRUM-2198m M1 · apagado no existe para nadie; encendido, solo el administrador', async () => {
  const lote = '00000000-0000-4000-8000-000000000000';
  for (const [metodo, ruta] of [['POST', '/import/analizar'], ['POST', '/import/ejecutar'], ['GET', '/import/lotes'], ['GET', `/import/lote/${lote}/previa`], ['POST', `/import/lote/${lote}/deshacer`]]) {
    for (const rol of ['admin', 'tecnico']) assert.equal((await pedir(metodo, ruta, { fichero: BUENO }, { de: APAGADA, rol })).status, 404, `${ruta} ${rol}`);
    assert.equal((await pedir(metodo, ruta, { fichero: BUENO }, { rol: 'tecnico' })).status, 403, ruta);
  }
  assert.deepEqual(escrito, []);
  assert.equal((await analizar(BUENO)).status, 200, 'CONTROL');
});

test('SCRUM-2198m M2 · lo de otra empresa no se ve: ni clientes, ni sitios, ni listas, ni instalaciones, ni su lote', async () => {
  const ajeno = csv('Cliente;Alarma;Dirección;Última revisión;Periodicidad', 'Cliente de B;Una;;15/03/2026;12', 'Panadería Ruiz;Dos;Calle Ajena 9;15/03/2026;12');
  const v = await analizar(ajeno);
  assert.equal(fila(v, 2).motivo, 'cliente_no_encontrado');
  assert.deepEqual([fila(v, 3).crea.site, fila(v, 3).crea.plan.checklistId], [null, 21]);
  // Una instalación de B con la misma referencia no estorba a A.
  T.equipment.push({ id: 500, merchantId: B, customerId: DE_B, ...NACE.equipment, name: 'X', externalRef: 'R-1' });
  assert.equal(fila(await analizar(csv('Cliente;Referencia', 'Bar Sol SL;R-1')), 2).estado, 'importar');
  const { lote } = (await traer(BUENO)).cuerpo;
  assert.equal((await deshacer(lote, { de: B })).status, 404);
  assert.equal(raices().length, 2);
  assert.equal((await deshacer('no-es-un-lote')).cuerpo.error, 'invalid_lote');
});

test('SCRUM-2198m M3 · la vista previa no escribe; ejecutar crea instalaciones, detectores y planes, y nada más', async () => {
  const v = await analizar(BUENO);
  assert.deepEqual(escrito, [], '🔴 la vista previa ha escrito');
  assert.deepEqual(v.cuerpo.recuento, { entrada: 2, importar: 2, rechazadas: 0, ignoradas: 0 });
  assert.deepEqual(v.cuerpo.crear, { instalaciones: 2, detectores: 3, planes: 2 });
  assert.ok(v.cuerpo.columnas.every((c) => c.rol !== 'ignorar'), JSON.stringify(v.cuerpo.columnas.filter((c) => c.rol === 'ignorar')));
  assert.deepEqual(fila(v, 2).crea, {
    joinsRow: null, customerId: BAR, customerName: 'Bar Sol, S.L.', site: { id: 11, name: 'Local' }, name: 'Central barra', location: null, contractRef: 'C-1',
    externalRef: null, brand: 'Acme', modelName: 'X1', serialNumber: 'S-100', installedOn: '2020-02-01',
    elements: [{ type: 'Detector', name: 'PIR entrada' }, { type: 'Detector', name: 'PIR cocina' }, { type: 'Sirena', name: 'Sirena exterior' }],
    plan: { checklistId: 21, clave: 'alarma_anual', intervalMonths: 12, lastDoneOn: '2026-03-15', nextDueOn: '2027-03-15' },
  });
  // Sin sitio al que colgarla, la dirección no se pierde y se dice. Y la próxima sale de la última: 10-nov + 3 meses.
  assert.deepEqual([fila(v, 3).crea.location, motivos(fila(v, 3)), fila(v, 3).crea.plan.nextDueOn], ['Plaza Nueva 3', ['sitio_no_encontrado'], '2027-02-10']);

  const r = await traer(BUENO);
  assert.equal(r.status, 200, JSON.stringify(r.cuerpo));
  assert.deepEqual([r.cuerpo.recuento, r.cuerpo.creado], [{ entrada: 2, creadas: 2, rechazadas: 0, ignoradas: 0 }, { instalaciones: 2, detectores: 3, planes: 2 }]);
  assert.deepEqual([...new Set(escrito)].sort(), ['auditLog', 'equipment', 'maintenancePlan'], '🔴 ha escrito algo que no tocaba');
  const [bar, pan] = raices();
  assert.deepEqual(T.equipment.filter((e) => e.parentId === bar.id).map((e) => [e.name, e.customerId, e.importLote]), ['PIR entrada', 'PIR cocina', 'Sirena exterior'].map((n) => [n, BAR, r.cuerpo.lote]));
  assert.deepEqual(T.maintenancePlan.map((p) => [p.equipmentId, p.checklistId, p.title, p.maxIntervalMonths, p.proposeQuote, p.nextDueAt.toISOString()]),
    [[bar.id, 21, 'Anual', 14, false, '2027-03-15T11:00:00.000Z'], [pan.id, 22, 'Trimestral', 4, false, '2027-02-10T11:00:00.000Z']]);
  assert.deepEqual(r.cuerpo.filas.filter((f) => f.estado === 'creada').map((f) => f.instalacionId), [bar.id, pan.id]);
  const apunte = T.auditLog[0];
  assert.deepEqual([apunte.action, apunte.entityType, apunte.meta.creadas, apunte.meta.lote], ['importacion_ejecutada', 'equipment', 2, r.cuerpo.lote]);
  assert.ok(JSON.stringify(v.cuerpo).includes('Bar Sol'), 'CONTROL: la respuesta sí los lleva');
  assert.ok(!JSON.stringify(apunte).includes('Bar Sol'), '🔴 el apunte lleva datos de clientes');
});

test('SCRUM-2198m M4 · el mismo fichero dos veces no duplica, ni corregido, ni con el nombre cambiado aquí', async () => {
  await traer(BUENO);
  const antes = [T.equipment.length, T.maintenancePlan.length];
  const otra = await traer(BUENO);
  assert.deepEqual([otra.cuerpo.lote, otra.cuerpo.recuento, [T.equipment.length, T.maintenancePlan.length]], [null, { entrada: 2, creadas: 0, rechazadas: 0, ignoradas: 2 }, antes]);
  assert.deepEqual([fila(otra, 2).motivo, fila(otra, 2).instalacionId], ['ya_existe', raices()[0].id]);
  assert.deepEqual(motivos(fila(otra, 2)), [], 'por su referencia, sin dudas');
  raices()[0].name = 'Renombrada aquí';
  const corregido = csv(CABEZA, `Bar Sol SL;${NIF_BAR};Calle Mayor 1;Central barra;C-1;Otra marca;;S-999;;;;;Un detector más`);
  assert.equal(fila(await traer(corregido), 2).motivo, 'ya_existe');

  // Una dada de alta a mano, sin sitio: se parece y se dice; y solo se queda con UNA de las dos filas.
  T.equipment.push({ id: 600, merchantId: A, customerId: SIN_NIF, ...NACE.equipment, name: 'Tienda', location: 'Cuarto de contadores' });
  const dos = await analizar(csv('Cliente;Alarma;Dirección', 'Panadería Ruiz;Tienda;Calle Uno 1', 'Panadería Ruiz;Tienda;Calle Dos 2'));
  assert.deepEqual([fila(dos, 2).motivo, fila(dos, 2).instalacionId, motivos(fila(dos, 2)), fila(dos, 3).estado], ['ya_existe', 600, ['existe_una_parecida'], 'importar']);

  // La referencia del Excel manda, y es de un solo cliente.
  T.equipment.push({ id: 601, merchantId: A, customerId: BAR, ...NACE.equipment, name: 'Z', externalRef: 'AB-7' });
  const ref = await analizar(csv('Cliente;Nº abonado', 'Bar Sol SL;AB-7', 'Panadería Ruiz;AB-7'));
  assert.deepEqual([fila(ref, 2).motivo, fila(ref, 3).motivo], ['ya_existe', 'referencia_de_otro_cliente']);
  // La que ponemos nosotros no se enseña; la suya, sí.
  const vistas = (await pedir('GET', '/instalaciones')).cuerpo.instalaciones.map((i) => i.externalRef);
  assert.deepEqual(vistas, [null, null, null, 'AB-7']);
});

test('SCRUM-2198m M5 · un cliente que no está, o que puede ser dos, no se crea ni se elige: se dice', async () => {
  const v = await analizar(csv('Cliente;CIF;Alarma', 'Taller Nuevo;;Una', 'taller nuevo;;Otra', 'Hotel Luna;;Una', `Panadería Ruiz;${NIF_NUEVO};Una`, `Bar Sol;${NIF_NUEVO};Una`, `Otro nombre;${NIF_BAR};Una`, ';;Sin nadie', 'Panadería Ruiz;B-12;Dos'));
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8, 9].map((n) => fila(v, n).motivo), ['cliente_no_encontrado', 'cliente_no_encontrado', 'cliente_dudoso', null, 'cliente_no_encontrado', null, 'sin_cliente', null]);
  assert.deepEqual(v.cuerpo.clientesNoEncontrados, [{ cliente: 'Taller Nuevo', nif: null, filas: [2, 3] }, { cliente: 'Bar Sol', nif: NIF_NUEVO, filas: [6] }]);
  assert.ok(motivos(fila(v, 5)).includes('cliente_sin_nif'));
  assert.ok(motivos(fila(v, 7)).includes('cliente_con_otro_nombre'));
  assert.ok(motivos(fila(v, 9)).includes('nif_no_valido'));
  // Mismo nombre que un cliente que tiene OTRO NIF: es otra empresa.
  assert.equal(fila(await analizar(csv('Cliente;CIF', `Bar Sol SL;${NIF_NUEVO}`)), 2).motivo, 'cliente_no_encontrado');
  await traer(csv('Cliente;Alarma', 'Taller Nuevo;Una'));
  assert.deepEqual([T.customer.length, T.equipment.length], [5, 0]);
});

test('SCRUM-2198m M6 · lo dudoso se queda fuera y se dice: fechas, periodicidad y detectores', async () => {
  const dia = (v, columna) => { const r = leerFila({ ultima: v }, { columna }); return r.ultima ?? r.dudas[0].motivo; };
  for (const [v, sale] of [['15/03/2026', '2026-03-15'], ['5-3-26', '2026-03-05'], ['5.3.98', '1998-03-05'], ['15/03/2026 0:00:00', '2026-03-15'], ['2026-03-15', '2026-03-15'], ['46096', '2026-03-15'], ['46096.5', '2026-03-15'],
    ['15 de marzo de 2026', '2026-03-15'], ['15-mar-26', '2026-03-15'], ['1 sept 2026', '2026-09-01']]) assert.equal(dia(v), sale, v);
  for (const v of ['31/02/2026', '12/25/2025', 'marzo 2026', '03/2026', '2026', 'pendiente', '15/03', '1/1/1890', '123456']) assert.equal(dia(v), 'fecha_no_se_entiende', v);
  // Un «12/25/2025» en el fichero dice que ahí se escribe mes/día: «03/04/2026» deja de saberse. Un «25/12/2025», no.
  const mezcla = ['03/04/2026', '12/25/2025'];
  assert.deepEqual([dia('03/04/2026', mezcla), dia('25/12/2025', mezcla), dia('04/04/2026', mezcla), dia('03/04/2026', ['03/04/2026', '25/12/2025'])], ['fecha_dudosa', '2025-12-25', '2026-04-04', '2026-04-03']);

  const cada = (v, periodicidad) => { const r = leerFila({ periodicidad: v }, { titulos: { periodicidad } }); return r.meses ?? r.dudas[0].motivo; };
  for (const [v, t, sale] of [['Anual', '', 12], ['TRIMESTRAL', '', 3], ['12 meses', '', 12], ['cada 3 meses', '', 3], ['1 año', '', 12], ['2 años', '', 24], ['4 veces al año', '', 3], ['4/año', '', 3], ['12', '', 12], ['3', '', 3],
    ['4', 'periodicidadmeses', 4], ['4', 'revisionesalano', 3], ['4', 'periodicidad', 'periodicidad_dudosa'], ['5', 'vecesalano', 'periodicidad_no_se_entiende'], ['a veces', '', 'periodicidad_no_se_entiende'], ['90', '', 'periodicidad_no_se_entiende']]) assert.equal(cada(v, t), sale, `${v} · ${t}`);

  const aparatos = (detectores) => { const r = leerFila({ detectores }); return [r.detectores.map((d) => `${d.type}:${d.name}`), motivos(r)]; };
  assert.deepEqual(aparatos('3 PIR; Teclado hall / 1 sirena + -'), [['Detector:PIR 1', 'Detector:PIR 2', 'Detector:PIR 3', 'Teclado:Teclado hall', 'Sirena:sirena'], ['detectores_numerados']]);
  assert.deepEqual(aparatos('2x PIR'), [['Detector:PIR 1', 'Detector:PIR 2'], ['detectores_numerados']]);
  assert.deepEqual([aparatos('2ª planta'), aparatos('12'), aparatos('500 PIR'), aparatos('0')], [[['Detector:2ª planta'], []], [[], ['detectores_solo_numero']], [[], ['demasiados_detectores']], [[], []]]);
  assert.deepEqual(['s/n', '-', 'N/A', 'S-1'].map((serie) => leerFila({ serie }).serie), [null, null, null, 'S-1']);

  const v = await analizar(csv('Cliente;Alarma;Última revisión;Próxima revisión;Periodicidad',
    'Bar Sol SL;A;15/03/2026;pronto;12', 'Bar Sol SL;B;15/03/2099;;12', 'Bar Sol SL;C;15/03/2026;;', 'Bar Sol SL;D;;;12', 'Bar Sol SL;E;15/03/2026;15/03/2025;12', 'Bar Sol SL;F;15/03/2026;;4', 'Bar Sol SL;G;15/03/2026;;6', 'Bar Sol SL;H;ayer;15/03/2027;12'));
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8].map((n) => [fila(v, n).estado, fila(v, n).crea.plan]), Array(7).fill(['importar', null]));
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8, 9].map((n) => motivos(fila(v, n))), [['fecha_no_se_entiende'], ['ultima_en_el_futuro', 'sin_fecha_de_revision'], ['sin_periodicidad'], ['sin_fecha_de_revision'],
    ['proxima_antes_de_la_ultima'], ['periodicidad_dudosa'], ['sin_lista_de_esos_meses'], ['fecha_no_se_entiende']]);
  assert.equal(fila(v, 2).dudas[0].valor, 'pronto');
  assert.deepEqual([fila(v, 9).crea.plan.lastDoneOn, fila(v, 9).crea.plan.nextDueOn], [null, '2027-03-15']);
  // Lo que contesta la persona vale solo para lo que el Excel no dice.
  const con = await analizar(csv('Cliente;Alarma;Última revisión;Periodicidad', 'Bar Sol SL;C;15/03/2026;', 'Bar Sol SL;D;15/03/2026;4'), { mesesSiNoDice: 12 });
  assert.deepEqual([fila(con, 2).crea.plan.nextDueOn, fila(con, 3).crea.plan], ['2027-03-15', null]);
  assert.equal((await analizar(BUENO, { mesesSiNoDice: 0 })).cuerpo.error, 'validation_error');
});

test('SCRUM-2198m M7 · sin la lista de la empresa no se importa nada, y se dice cuál falta; y la huella ata al fichero visto', async () => {
  T.maintenanceChecklist = T.maintenanceChecklist.filter((l) => l.id !== 22);
  assert.deepEqual((await analizar(BUENO)).cuerpo.faltanListas, ['alarma_trimestral']);
  const r = await traer(BUENO);
  assert.deepEqual([r.status, r.cuerpo], [409, { error: 'faltan_listas', details: { claves: ['alarma_trimestral'] } }]);
  const { mapeo, huella } = (await analizar(BUENO)).cuerpo;
  assert.deepEqual([(await pedir('POST', '/import/ejecutar', { fichero: csv('otro'), huella, mapeo })).status, (await pedir('POST', '/import/ejecutar', { fichero: BUENO, huella })).cuerpo.error], [409, 'mapeo_no_valido']);
  assert.equal((await analizar('')).cuerpo.error, 'sin_fichero');
  // El mismo tope se dice siempre, también cuando lo corta antes la pieza común (5.000).
  for (const n of [2501, 5001]) assert.deepEqual((await analizar(csv(...Array(n).fill('a;b')))).cuerpo, { error: 'demasiadas_filas', details: { max: 2500 } }, String(n));
  const conDetectores = (n) => csv('Cliente;Alarma;Detectores', ...Array.from({ length: n }, (_, i) => `Bar Sol SL;Nave ${i};100 PIR`));
  assert.deepEqual((await analizar(conDetectores(151))).cuerpo, { error: 'demasiados_detectores', details: { max: 15000 } });
  assert.equal((await analizar(conDetectores(150))).cuerpo.crear.detectores, 15000, 'CONTROL: en el tope, sí');
  // Si la base no pone todos los detectores, no se da por hecho.
  assert.deepEqual(await sinRuido(() => traer(csv('Cliente;Alarma;Detectores', `Bar Sol SL;Nave;${NO_ENTRA}`))), { status: 500, cuerpo: { error: 'internal_error' } });
  // Se acaba el tiempo de la transacción: se dice, y no es un fallo cualquiera.
  escrito = [];
  const original = doble['equipment.createManyAndReturn'];
  doble['equipment.createManyAndReturn'] = () => { throw new Prisma.PrismaClientKnownRequestError('se acabó', { code: 'P2028', clientVersion: 'x' }); };
  try {
    assert.deepEqual(await sinRuido(() => traer(csv('Cliente;Alarma', 'Bar Sol SL;Otra'))), { status: 503, cuerpo: { error: 'tiempo_agotado' } });
  } finally { doble['equipment.createManyAndReturn'] = original; }
  assert.deepEqual(escrito, []);
});

test('SCRUM-2198m M8 · deshacer quita solo lo del lote que nadie ha usado ni tocado, y dice el resto con su motivo', async () => {
  const nombres = ['libre', 'plan con trabajo', 'detector en un trabajo', 'con parte', 'con albarán', 'editada', 'detector editado', 'plan movido', 'detector añadido', 'plan añadido'];
  const { lote } = (await traer(csv('Cliente;Alarma;Última revisión;Periodicidad;Detectores', ...nombres.map((n) => `Bar Sol SL;${n};15/03/2026;12;PIR`)))).cuerpo;
  T.equipment.push({ id: 700, merchantId: A, customerId: BAR, ...NACE.equipment, name: 'A mano' });
  const inst = (n) => raices().find((e) => e.name === n), det = (n) => T.equipment.find((e) => e.parentId === inst(n).id), plan = (n) => T.maintenancePlan.find((p) => p.equipmentId === inst(n).id);
  const luego = new Date(Date.now() + 5000);
  T.job.push({ merchantId: A, equipmentId: null, maintenancePlanId: plan('plan con trabajo').id }, { merchantId: A, equipmentId: det('detector en un trabajo').id, maintenancePlanId: null });
  T.parteTrabajo.push({ merchantId: A, equipmentId: inst('con parte').id });
  T.albaran.push({ merchantId: A, equipmentId: inst('con albarán').id });
  inst('editada').updatedAt = luego;
  det('detector editado').updatedAt = luego;
  plan('plan movido').updatedAt = luego;
  T.equipment.push({ ...det('detector añadido'), id: 701, importLote: null });
  T.maintenancePlan.push({ ...plan('plan añadido'), id: 702, createdAt: luego, updatedAt: luego });
  const esperado = [['plan con trabajo', 'tiene_trabajos'], ['detector en un trabajo', 'tiene_trabajos'], ['con parte', 'tiene_partes'], ['con albarán', 'tiene_albaranes'], ['editada', 'editada'], ['detector editado', 'editada'],
    ['plan movido', 'editada'], ['detector añadido', 'detectores_anadidos'], ['plan añadido', 'plan_anadido']];

  escrito = [];
  const previa = await pedir('GET', `/import/lote/${lote}/previa`);
  assert.deepEqual(escrito, [], '🔴 la previa ha escrito');
  assert.deepEqual(previa.cuerpo.seQuitan.map(({ name, detectores, planes }) => ({ name, detectores, planes })), [{ name: 'libre', detectores: 1, planes: 1 }]);
  assert.deepEqual(previa.cuerpo.seQuedan.map((q) => [q.name, ...q.motivos]), esperado);
  const antes = [T.equipment.length, T.maintenancePlan.length];
  assert.deepEqual((await deshacer(lote)).cuerpo, previa.cuerpo);
  assert.deepEqual([T.equipment.length, T.maintenancePlan.length], [antes[0] - 2, antes[1] - 1]);
  assert.equal(inst('libre'), undefined);
  assert.ok(T.equipment.some((e) => e.id === 700));
});

test('SCRUM-2198m M9 · una fila por detector: se juntan en su instalación; dos números de serie no se deciden solos', async () => {
  const v = await traer(csv('Cliente;Alarma;Nº serie;Detector;Última revisión;Periodicidad',
    'Bar Sol SL;Nave;S-1;PIR puerta;15/03/2026;anual', 'Bar Sol SL;Nave;S-1;PIR muelle;15/03/2026;anual', 'Bar Sol SL;Nave;S-1;PIR muelle;15/03/2026;anual', 'Bar Sol SL;Nave;S-1;;10/11/2026;trimestral', 'Bar Sol SL;Nave;S-2;;;'));
  assert.deepEqual(v.cuerpo.creado, { instalaciones: 1, detectores: 2, planes: 2 });
  assert.deepEqual([4, 6].map((n) => fila(v, n).motivo), ['duplicada_en_el_fichero', 'misma_instalacion_con_otra_serie']);
  assert.deepEqual([2, 3, 5].map((n) => fila(v, n).instalacionId), Array(3).fill(raices()[0].id));
});

test('SCRUM-2198m M10 · un .xlsx de verdad, con membrete, fechas en número y «Nombre», que se pregunta', async () => {
  const libro = (await xlsxDe([[1, ['Listado de alarmas']], [3, ['Cliente', 'Población', 'Fecha última revisión', 'Periodicidad', 'Nombre']], [4, ['Bar Sol, S.L.', 'Burgos', 46096, 12, 'Nave 2']]])).toString('base64');
  const v = await analizar(libro);
  assert.equal(v.status, 200, JSON.stringify(v.cuerpo));
  assert.deepEqual(v.cuerpo.columnas.map((c) => [c.rol, c.pregunta]), [['cliente', null], ['ciudad', null], ['ultima', null], ['periodicidad', null], ['ignorar', 'nombre_de_quien']]);
  const f = fila(v, v.cuerpo.filas.find((x) => x.crea).fila);
  assert.deepEqual([f.crea.plan.nextDueOn, f.crea.name, f.crea.location, motivos(f)], ['2027-03-15', 'Bar Sol, S.L.', 'Burgos', ['sin_nombre_de_instalacion']]);
  // La persona dice que es la alarma: se recalcula con su mapeo.
  const columnas = v.cuerpo.mapeo.columnas.map((c) => (c === 'ignorar' ? 'nombre' : c));
  const con = await analizar(libro, { mapeo: { ...v.cuerpo.mapeo, columnas } });
  assert.equal(con.cuerpo.filas.find((x) => x.crea).crea.name, 'Nave 2');
});

test('SCRUM-2198m M11 · los lotes que quedan: los de la empresa, del más nuevo al más viejo, con lo que queda de cada uno', async () => {
  const lotes = async (quien) => (await pedir('GET', '/import/lotes', undefined, quien)).cuerpo.lotes;
  assert.deepEqual(await lotes(), []);
  T.equipment.push({ id: 800, merchantId: A, customerId: BAR, ...NACE.equipment, name: 'A mano', createdAt: new Date() });
  const primero = (await traer(BUENO)).cuerpo.lote;
  // Aquel lote es de ayer: así el orden no depende de en qué milisegundo cae cada uno.
  const ayer = new Date(Date.now() - 86_400_000);
  for (const f of [...T.equipment, ...T.maintenancePlan]) if (f.id > 1000) Object.assign(f, { createdAt: ayer, updatedAt: ayer });
  const segundo = (await traer(csv('Cliente;Alarma;Última revisión;Periodicidad;Detectores', 'Bar Sol SL;Nave;15/03/2026;12;PIR, Sirena'))).cuerpo.lote;
  // Los de otra empresa, con el mismo instante que el de ayer.
  T.equipment.push({ id: 801, merchantId: B, customerId: DE_B, ...NACE.equipment, name: 'De B', importLote: 'lote-de-b', createdAt: ayer });
  T.maintenancePlan.push({ id: 802, merchantId: B, equipmentId: 801, proposeQuote: false, createdAt: ayer });
  escrito = [];
  const [nuevo, viejo, ...mas] = await lotes();
  assert.deepEqual([nuevo.lote, nuevo.instalaciones, nuevo.detectores, nuevo.planes, mas], [segundo, 1, 2, 1, []]);
  assert.deepEqual(viejo, { lote: primero, createdAt: ayer.toISOString(), instalaciones: 2, detectores: 3, planes: 2 });
  assert.deepEqual((await lotes({ de: B })).map((l) => [l.lote, l.planes]), [['lote-de-b', 1]]);
  assert.deepEqual(escrito, []);
  // Deshecho del todo, ya no sale. Y como mucho salen cincuenta, los más nuevos.
  await deshacer(segundo);
  assert.deepEqual((await lotes()).map((l) => l.lote), [primero]);
  for (let i = 0; i < 50; i++) T.equipment.push({ id: 900 + i, merchantId: A, customerId: BAR, ...NACE.equipment, name: 'X', importLote: `lote-${i}`, createdAt: new Date() });
  const muchos = await lotes();
  assert.deepEqual([muchos.length, muchos.some((l) => l.lote === primero)], [50, false]);
});
