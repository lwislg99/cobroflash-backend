// tests/scrum2198ah-aviso-con-su-columna.test.mjs — SCRUM-2198ah · CADA AVISO DE UNA FILA DICE EN QUÉ COLUMNA ESTÁ.
//
// Al traer instalaciones con dos fechas mal en la misma fila salía dos veces el mismo aviso, sin decir de cuál hablaba.
// Aquí, un .xlsx de verdad por la ruta de verdad de `dist` y la pantalla de verdad en el banco. El título lo escribe la
// persona: es texto, nunca HTML. Datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { vigilarRed } from './_red-en-calma.mjs';
import { xlsxDe } from './_xlsx-de-prueba.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const express = createRequire(import.meta.url)('express');
delete process.env.MAINTENANCE_ENABLED;

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/domain/leerInstalaciones.ts', de: 'valor: v, roles: [rol] }', a: 'valor: v }', cae: 'SCRUM-2198ah ① dos fechas mal en la misma fila: cada aviso lleva su columna, con el título que tiene en el Excel' },
  { fichero: 'src/modules/maintenance/domain/leerInstalaciones.ts', de: 'dudas, roles: largas };', a: 'dudas };', cae: 'SCRUM-2198ah ② cada aviso y cada motivo del servidor lleva su columna, y solo si es del archivo' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: "valor, roles: [rol] }", a: 'valor }', cae: 'SCRUM-2198ah ② cada aviso y cada motivo del servidor lleva su columna, y solo si es del archivo' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '.filter((i) => i >= 0);', a: ';', cae: 'SCRUM-2198ah ② cada aviso y cada motivo del servidor lleva su columna, y solo si es del archivo' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: "dudas.some((x) => x.roles?.includes('ultima')) ? ['proxima'] : ", a: '', cae: 'SCRUM-2198ah ② cada aviso y cada motivo del servidor lleva su columna, y solo si es del archivo' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: ", roles: conAlgo(d, 'sitio', 'direccion') }", a: ' }', cae: 'SCRUM-2198ah ② cada aviso y cada motivo del servidor lleva su columna, y solo si es del archivo' },
  { fichero: 'src/modules/system/domain/importadorCatalogo/motor.ts', de: ', ...(r.roles && { roles: r.roles }) };', a: ' };', cae: 'SCRUM-2198ah ② cada aviso y cada motivo del servidor lleva su columna, y solo si es del archivo' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'dudas: dudas.map(({ roles: suyos, ...d }) => ({ ...d, ...suColumna(suyos) }))', a: 'dudas: dudas.map((d) => ({ ...d, ...suColumna(d.roles) }))', cae: 'SCRUM-2198ah ③ el contrato gana un campo y no pierde ni cambia ninguno' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '=== igualQue(x)) === i)', a: '=== igualQue(x)) >= 0)', cae: 'SCRUM-2198ah ④ dos avisos nunca se leen igual: ni con dos columnas de igual título, ni con lo mismo repetido en la celda' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'return poner(TEXTOS.columna, { letra: comun().letraColumna(i) }) + (c', a: "return 'Columna' + (c", cae: 'SCRUM-2198ah ④ dos avisos nunca se leen igual: ni con dos columnas de igual título, ni con lo mismo repetido en la celda' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "p.append(' ', createElement('span', 'traer-en-columna', t))", a: "{ const s = createElement('span', 'traer-en-columna'); s.innerHTML = t; p.append(' ', s); }", cae: 'SCRUM-2198ah ⑤ un título con HTML, con llaves o larguísimo sale como texto y entero' },
];

// ── La ruta de verdad, con una base de mentira que solo deja leer ─────────────────────────────────────────────────────
const cliente = (id, name, taxId = null) => ({ id, merchantId: 7, name, legalName: null, taxId });
const T = {
  customer: [cliente(1, 'Bar Sol'), cliente(2, 'Hotel Luna', 'B12345674'), cliente(3, 'Dos Iguales'), cliente(4, 'Dos Iguales')],
  customerSite: [], maintenancePlan: [], equipment: [{ id: 90, customerId: 1, customerSiteId: null, parentId: null, name: 'Otra', location: null, contractRef: null, serialNumber: null, externalRef: 'REF-1', importLote: null }],
  maintenanceChecklist: [{ id: 21, name: 'Anual', intervalMonths: 12, maxIntervalMonths: 14, standardRef: 'Orden INT/316/2011, anexo II' }],
};
const doble = { 'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: null, flags: { MAINTENANCE_ENABLED: true } }), $executeRaw: () => 0, 'auditLog.create': () => ({ id: 1 }) };
for (const t of Object.keys(T)) doble[`${t}.findMany`] = () => structuredClone(T[t]);
doble['equipment.groupBy'] = () => [];
inyectarBase(doble);
const app = express();
app.use(express.json({ limit: '2mb' }));
app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: 7 })); next(); });
app.use('/admin/maintenance', moduloDeDist('../dist/modules/maintenance/app/routes/maintenance.routes.js').default);
const servidor = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
test.after(() => { servidor.closeAllConnections(); servidor.close(); });
const pedir = (method, ruta, cuerpo) => new Promise((ok, mal) => {
  const req = http.request({ host: '127.0.0.1', port: servidor.address().port, path: ruta, method, agent: false, headers: { 'content-type': 'application/json' } }, (res) => {
    let d = '';
    res.setEncoding('utf8').on('data', (t) => { d += t; }).on('end', () => { try { ok({ status: res.statusCode, cuerpo: JSON.parse(d) }); } catch (e) { mal(e); } });
  });
  req.on('error', mal);
  req.end(cuerpo);
});
const excel = (...filas) => xlsxDe(filas.map((f, i) => [i + 1, f]));
async function analizar(filas, mas = {}) {
  const { status, cuerpo } = await pedir('POST', '/admin/maintenance/import/analizar', JSON.stringify({ fichero: (await excel(...filas)).toString('base64'), ...mas }));
  assert.equal(status, 200, `🔴 CIEGO: el servidor no lee el Excel: ${JSON.stringify(cuerpo)}`);
  return cuerpo;
}

// ── La pantalla de verdad, abierta y con el Excel elegido ─────────────────────────────────────────────────────────────
const visibles = (n, out = []) => { if (n.hidden) return out; out.push(n); for (const h of n.hijos) visibles(h, out); return out; };
const plano = (n) => visibles(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();
const responder = (status, cuerpo) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => structuredClone(cuerpo), text: async () => JSON.stringify(cuerpo) });
/** Lo que se lee en «Qué mirar» de cada fila, aviso a aviso. */
async function enPantalla(filas, mapeo) { // `mapeo`: como si la persona ya hubiera dicho qué es cada columna
  const vuelo = vigilarRed();
  const fetch = async (url, o = {}) => {
    const { pathname } = new URL(String(url), 'http://banco');
    if (pathname.endsWith('/import/analizar')) { const r = await pedir('POST', pathname, JSON.stringify({ mapeo, ...JSON.parse(o.body) })); return responder(r.status, r.cuerpo); }
    if (pathname.endsWith('/import/lotes')) return responder(200, { lotes: [] });
    return responder(200, { hoy: '2026-12-28', total: 0, porPagina: 50, opciones: {}, revisiones: [], instalaciones: [] });
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch: vuelo.vigilar(fetch), navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  const { ctx } = banco;
  ctx.appUserRole = 'admin';
  ctx.appZonaDelNegocio = 'Europe/Madrid';
  ctx.FileReader = class { readAsArrayBuffer(f) { this.result = f; this.onload(); } };
  let v = { contenedor: null };
  const crear = ctx.document.createElement.bind(ctx.document);
  ctx.document.createElement = (etiqueta) => {
    const n = crear(etiqueta);
    const sube = (x, tope) => { while (x && x !== tope) x = x._padre; return Boolean(x); };
    n.select ??= () => {};
    n.before ??= (nuevo) => n._padre.insertBefore(nuevo, n);
    n.contains ??= (otro) => sube(otro, n);
    if (!('isConnected' in n)) Object.defineProperty(n, 'isConnected', { get: () => sube(n, v.contenedor) || sube(n, ctx.document.body) });
    return n;
  };
  ctx.window.history = { pushState() {}, replaceState() {}, state: null };
  ctx.window.location.hash = '#mantenimientos';
  v = await pintarVista(banco, 'renderMantenimientosView');
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && (v.error.stack || v.error)}`);
  await vuelo.enCalma();
  const pulsar = async (accion) => {
    const n = visibles(v.contenedor).find((x) => x.dataset && (x.dataset.traer === accion || x.dataset.mant === accion));
    assert.ok(n, `🔴 CIEGO: no está el botón «${accion}»`);
    n.click();
    await vuelo.enCalma();
  };
  await pulsar('traer');
  const entrada = todos(v.contenedor).find((n) => n.tagName === 'INPUT' && n.type === 'file');
  entrada.files = [new Uint8Array(await excel(...filas))];
  entrada.disparar('change');
  await vuelo.enCalma();
  await pulsar('seguir');
  const pintadas = visibles(v.contenedor).filter((n) => n.dataset && n.dataset.fila);
  assert.ok(pintadas.length > 0, '🔴 CIEGO: no se ha pintado ninguna fila');
  return {
    nodos: todos(v.contenedor),
    de: Object.fromEntries(pintadas.map((tr) => [tr.dataset.fila, tr.hijos.at(-1).hijos.map(plano)])),
  };
}

const LARGO = 'x'.repeat(201);
/** Todo lo que el servidor puede decir de una fila por lo que trae el Excel, y en qué columna está (0 es la primera). */
const TITULOS = ['Cliente', 'CIF', 'Local', 'Domicilio', 'Aviso', 'Abonado', 'Serie', 'Últ. rev.', 'Próx. rev.', 'Cada', 'Sensores'];
const ROLES = ['cliente', 'nif', 'sitio', 'direccion', 'nombre', 'referencia', 'serie', 'ultima', 'proxima', 'periodicidad', 'detectores'];
const fila = (d) => ROLES.map((r) => ({ cliente: 'Bar Sol', ultima: '15/03/2026', periodicidad: '12', ...d })[r] ?? '');
const mapeo = { filaCabecera: 1, columnas: ROLES };
const CASOS = [
  [{ nombre: 'A', ultima: '31/02/2025' }, 'fecha_no_se_entiende', [7]],
  [{ nombre: 'B', proxima: 'pronto' }, 'fecha_no_se_entiende', [8]],
  [{ nombre: 'C', ultima: '15/03/2099' }, 'ultima_en_el_futuro', [7]],
  [{ nombre: 'D', proxima: '15/03/2025' }, 'proxima_antes_de_la_ultima', [8, 7]],
  [{ nombre: 'E', ultima: '' }, 'sin_fecha_de_revision', [8, 7]],
  [{ nombre: 'F', periodicidad: '' }, 'sin_periodicidad', [9]],
  [{ nombre: 'G', periodicidad: 'a veces' }, 'periodicidad_no_se_entiende', [9]],
  [{ nombre: 'H', periodicidad: '4' }, 'periodicidad_dudosa', [9]],
  [{ nombre: 'I', periodicidad: '7 meses' }, 'sin_lista_de_esos_meses', [9]],
  [{ nombre: 'J', nif: 'X1' }, 'nif_no_valido', [1]],
  [{ nombre: 'K', cliente: 'Luna Hoteles', nif: 'B12345674' }, 'cliente_con_otro_nombre', [1, 0]],
  [{ nombre: 'L', nif: '12345678Z' }, 'cliente_sin_nif', [1]],
  [{ nombre: 'M', sitio: 'Nave 2' }, 'sitio_no_encontrado', [2]],
  [{ nombre: 'N', detectores: '12' }, 'detectores_solo_numero', [10]],
  [{ nombre: 'O', detectores: '500 PIR' }, 'demasiados_detectores', [10]],
  [{ nombre: 'P', detectores: LARGO }, 'texto_demasiado_largo', [10]],
  [{ nombre: 'Q', detectores: '3 PIR' }, 'detectores_numerados', [10]],
  [{ nombre: 'R', referencia: 'R-1', serie: 'S-1', detectores: 'PIR' }, null],
  [{ nombre: 'R', referencia: 'R-1', serie: 'S-2', detectores: 'Sirena' }, 'dato_distinto_en_otra_fila', [6]],
  [{ nombre: 'R', referencia: 'R-1', ultima: '16/03/2026', detectores: 'Teclado' }, 'fechas_distintas_en_otra_fila', [7]],
  // Lo que no está en ninguna columna: el nombre lo pone YaQu.
  [{ direccion: 'Calle 1' }, 'sin_nombre_de_instalacion', undefined],
  // Y las que no entran: el motivo va en la fila.
  [{ cliente: '' }, 'sin_cliente', [0, 1]],
  [{ cliente: 'Nadie' }, 'cliente_no_encontrado', [0]],
  [{ cliente: 'Dos Iguales' }, 'cliente_dudoso', [0]],
  [{ nombre: LARGO }, 'texto_demasiado_largo', [4]],
  [{ nombre: 'S', sitio: 'y'.repeat(150), direccion: 'z'.repeat(150) }, 'texto_demasiado_largo', [2, 3]],
  [{ cliente: 'Hotel Luna', referencia: 'REF-1' }, 'referencia_de_otro_cliente', [5]],
  [{ nombre: 'R', referencia: 'R-1', serie: 'S-3' }, 'misma_instalacion_con_otra_serie', [6]],
];

test('SCRUM-2198ah ① dos fechas mal en la misma fila: cada aviso lleva su columna, con el título que tiene en el Excel', async () => {
  const p = await enPantalla([['Cliente', 'Alarma', 'Última revisión', 'Próxima revisión', 'Meses'], ['Bar Sol', 'Barra', '31/02/2025', '31/02/2025', '12']]);
  assert.deepEqual(p.de[2], ['Fecha que no se entiende: 31/02/2025 Columna C «Última revisión»', 'Fecha que no se entiende: 31/02/2025 Columna D «Próxima revisión»'],
    '🔴 no se sabe cuál de las dos fechas hay que mirar');
});

test('SCRUM-2198ah ② cada aviso y cada motivo del servidor lleva su columna, y solo si es del archivo', async () => {
  const r = await analizar([TITULOS, ...CASOS.map(([d]) => fila(d))], { mapeo });
  CASOS.forEach(([, motivo, columnas], i) => {
    if (motivo === null) return;
    const f = r.filas[i + 1];
    const dice = [...(f.motivo ? [f] : []), ...f.dudas].find((x) => x.motivo === motivo);
    assert.ok(dice, `🔴 CIEGO: la fila ${i + 2} no dice «${motivo}»: ${JSON.stringify([f.motivo, f.dudas])}`);
    assert.deepEqual(dice.columnas, columnas, `🔴 «${motivo}» no dice bien dónde está`);
  });
  // Un «12/25/2025» en el Excel deja en duda las demás fechas. Va aparte: dejaría en duda las de los otros casos.
  const dudosa = await analizar([TITULOS, fila({ nombre: 'A', ultima: '12/25/2025' }), fila({ nombre: 'B', proxima: '03/04/2027' })], { mapeo });
  assert.deepEqual(dudosa.filas[2].dudas.filter((d) => d.motivo === 'fecha_dudosa'), [{ motivo: 'fecha_dudosa', valor: '03/04/2027', columnas: [8] }]);
  // Dos sitios del cliente en la misma dirección, o con el mismo nombre: señala lo que trae la fila.
  T.customerSite = [1, 2].map((id) => ({ id, customerId: 1, name: 'Nave', address: 'Calle Falsa 9' }));
  const sitio = await analizar([TITULOS, fila({ nombre: 'A', direccion: 'Calle Falsa 9' }), fila({ nombre: 'B', sitio: 'Nave' })], { mapeo }).finally(() => { T.customerSite = []; });
  assert.deepEqual(sitio.filas.slice(1).map((f) => f.dudas.filter((d) => d.motivo === 'sitio_dudoso').map((d) => d.columnas)), [[[3]], [[2]]]);
  // La última que no vale ya está dicha: «no trae fecha» señala solo la otra.
  assert.deepEqual(r.filas[3].dudas.map((d) => [d.motivo, d.columnas]), [['ultima_en_el_futuro', [7]], ['sin_fecha_de_revision', [8]]], '🔴 dice que no trae fecha donde sí la trae');
  // Sin esa columna en el Excel no se señala ninguna.
  const sin = await analizar([['Cliente', 'Alarma', 'Última revisión'], ['Bar Sol', 'Barra', '15/03/2026'], ['Bar Sol', 'Sala', '']]);
  assert.deepEqual(sin.filas[1].dudas, [{ motivo: 'sin_periodicidad' }], '🔴 señala una columna que el Excel no tiene');
  const conMeses = await analizar([['Cliente', 'Alarma', 'Última revisión'], ['Bar Sol', 'Barra', '15/03/2026'], ['Bar Sol', 'Sala', '']], { mesesSiNoDice: 7, mapeo: { filaCabecera: 1, columnas: ['cliente', 'nombre', 'ultima'] } });
  assert.deepEqual(conMeses.filas.slice(1).map((f) => f.dudas), [[{ motivo: 'sin_lista_de_esos_meses', valor: '7' }], [{ motivo: 'sin_fecha_de_revision', columnas: [2] }]]);
});

test('SCRUM-2198ah ③ el contrato gana un campo y no pierde ni cambia ninguno', async () => {
  const filas = [TITULOS, fila({ nombre: 'A', ultima: '31/02/2025' }), fila({ cliente: 'Nadie' })];
  const r = await analizar(filas, { mapeo });
  assert.deepEqual(Object.keys(r).sort(), ['clientesNoEncontrados', 'codificacion', 'columnas', 'crear', 'faltanListas', 'filas', 'hoja', 'huella', 'mapeo', 'origen', 'recuento']);
  assert.deepEqual(r.filas.map((f) => Object.keys(f).sort()), [['crea', 'dudas', 'estado', 'fila', 'instalacionId', 'motivo'], ['crea', 'dudas', 'estado', 'fila', 'instalacionId', 'motivo'], ['columnas', 'crea', 'dudas', 'estado', 'fila', 'instalacionId', 'motivo']]);
  assert.deepEqual(r.filas[1].dudas[0], { motivo: 'fecha_no_se_entiende', valor: '31/02/2025', columnas: [7] }, '🔴 se cuela algo de dentro, o falta algo de antes');
  assert.deepEqual([r.filas[2].estado, r.filas[2].motivo, r.filas[2].columnas], ['rechazada', 'cliente_no_encontrado', [0]]);
  // «Ejecutar» dice lo mismo de cada fila. Aquí no entra ninguna, así que no escribe.
  const solo = [TITULOS, fila({ cliente: 'Nadie' })];
  const { huella } = await analizar(solo, { mapeo });
  const e = await pedir('POST', '/admin/maintenance/import/ejecutar', JSON.stringify({ fichero: (await excel(...solo)).toString('base64'), huella, mapeo }));
  assert.equal(e.status, 200, `🔴 CIEGO: ${JSON.stringify(e.cuerpo)}`);
  assert.deepEqual(e.cuerpo.filas[1], { fila: 2, estado: 'rechazada', motivo: 'cliente_no_encontrado', dudas: [], instalacionId: null, columnas: [0] });
});

test('SCRUM-2198ah ④ dos avisos nunca se leen igual: ni con dos columnas de igual título, ni con lo mismo repetido en la celda', async () => {
  const p = await enPantalla([['Cliente', 'Alarma', 'Última revisión', 'Próxima revisión', 'Meses', 'Detectores'], ['Bar Sol', 'Barra', '15/03/2026', '', '12', '12; 12; 8']]);
  assert.deepEqual(p.de[2], ['Dice cuántos detectores hay, no cuáles: no se crean: 12 Columna F «Detectores»', 'Dice cuántos detectores hay, no cuáles: no se crean: 8 Columna F «Detectores»'], '🔴 el mismo aviso dos veces');
  // Dos columnas «Revisión» y la persona dice que una es la última y la otra, la próxima.
  const { ctx } = cargarDashboard(RAIZ, { red: { fetch: async () => responder(200, {}) } });
  assert.equal(ctx.window.abrirImportadorVistaPrevia.comun.letraColumna(27), 'AB', '🔴 CIEGO: la letra no es la de la hoja de cálculo');
  const iguales = await enPantalla([['Cliente', 'Revisión', 'Revisión', 'Meses'], ['Bar Sol', 'x', 'x', '12']], { filaCabecera: 1, columnas: ['cliente', 'ultima', 'proxima', 'periodicidad'] });
  assert.deepEqual(iguales.de[2].slice(0, 2), ['Fecha que no se entiende: x Columna B «Revisión»', 'Fecha que no se entiende: x Columna C «Revisión»'], '🔴 dos columnas de igual título, el mismo aviso dos veces');
});

test('SCRUM-2198ah ⑤ un título con HTML, con llaves o larguísimo sale como texto y entero', async () => {
  const malo = '<img src=x onerror="alert(1)"> {titulo} {letra} $&';
  const largo = 'Fecha de la próxima revisión que nos toca '.repeat(12).trim();
  const p = await enPantalla([['Cliente', 'Alarma', malo, largo, ''], ['Bar Sol', 'Barra', 'ayer', 'pronto', '7 meses y pico']], { filaCabecera: 1, columnas: ['cliente', 'nombre', 'ultima', 'proxima', 'periodicidad'] });
  assert.deepEqual(p.de[2], ['Sin revisión: no se entiende cada cuánto: 7 meses y pico Columna E', `Fecha que no se entiende: ayer Columna C «${malo}»`, `Fecha que no se entiende: pronto Columna D «${largo}»`]);
  const suyos = p.nodos.filter((n) => n.className === 'traer-en-columna');
  assert.equal(suyos.length, 3, '🔴 CIEGO: no encuentro dónde se escribe la columna');
  assert.deepEqual(suyos.map((n) => [n._html || '', n.hijos.length]), Array(3).fill(['', 0]), '🔴 el título del Excel entra como HTML');
});
