// tests/scrum2198q-pantalla-importar-instalaciones.test.mjs — SCRUM-2198q · «TRAER DE UN EXCEL», LA PANTALLA.
//
// La vista de verdad en el banco, pulsando, contra la RUTA de verdad de `dist` con tablas de mentira que guardan lo que se
// escribe. Lo que promete: no se crea nada sin haberlo visto, lo que se crea es lo que se vio, todo lo que el servidor
// puede decir de una fila tiene su frase, y deshacer enseña antes qué se va y qué se queda. Datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const express = createRequire(import.meta.url)('express');
delete process.env.MAINTENANCE_ENABLED;

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "entrada.accept = '.xlsx,.csv,.txt,.ods,.docx';", a: "entrada.accept = '.xlsx,.csv,.txt,.docx';", cae: 'SCRUM-2198q · 🔴 el selector ofrece exactamente los archivos que lee el servidor' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "entrada.accept = '.xlsx,.csv,.txt,.ods,.docx';", a: "entrada.accept = '.xlsx,.xls,.csv,.txt,.ods,.docx';", cae: 'SCRUM-2198q · 🔴 el selector ofrece exactamente los archivos que lee el servidor' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "    periodicidad_dudosa: 'Sin revisión: puede ser cada tantos meses o tantas veces al año', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)\n", a: '', cae: 'SCRUM-2198q · 🔴 cada columna, motivo y aviso del servidor tiene su frase en la pantalla' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "    serie: 'Número de serie', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)\n", a: '', cae: 'SCRUM-2198q · 🔴 cada columna, motivo y aviso del servidor tiene su frase en la pantalla' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (pendiente) { pendiente.quejarse(); return; }', a: '', cae: 'SCRUM-2198q · 🔴 con una pregunta sin contestar no se sigue, y la respuesta es lo que se manda' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'contestar(rol) { c.rol = rol;', a: 'contestar(rol) {', cae: 'SCRUM-2198q · 🔴 con una pregunta sin contestar no se sigue, y la respuesta es lo que se manda' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "mesesSiNoDice: typeof meses === 'number' ? meses : null", a: 'mesesSiNoDice: null', cae: 'SCRUM-2198q · 🔴 con una pregunta sin contestar no se sigue, y la respuesta es lo que se manda' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'crear.disabled = faltanListas;', a: '', cae: 'SCRUM-2198q · 🔴 si faltan las listas no se puede crear hasta hacer la copia, y entonces se comprueba otra vez' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'for (const clave of claves) await apiRequest(', a: 'for (const clave of claves.slice(1)) await apiRequest(', cae: 'SCRUM-2198q · 🔴 si faltan las listas no se puede crear hasta hacer la copia, y entonces se comprueba otra vez' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'abrirClientes(() => { if (comprobarOtra.isConnected) otraVez(comprobarOtra); })', a: 'abrirClientes(() => {})', cae: 'SCRUM-2198q · 🔴 los clientes que no están se nombran, y al volver de traerlos se comprueba otra vez' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (mio === pedida) ir(4);', a: '', cae: 'SCRUM-2198q · 🔴 se crea lo que se vio, una sola vez, y lo que no entró se dice' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'huella: previa.huella, ...comprobado.cuerpo }', a: 'huella: previa.huella, ...cuerpoDelPlan() }', cae: 'SCRUM-2198q · 🔴 se crea lo que se vio, una sola vez, y lo que no entró se dice' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "decirError(fraseDelError(err, TEXTOS.noSabemosSiCreo), pie);", a: 'decirError(TEXTOS.errorComprobar, pie);', cae: 'SCRUM-2198q · 🔴 un lote que no es seguro que sea el nuestro no se da por nuestro' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'soltar(); preguntar(r); }', a: 'soltar(); preguntar(r); quitar(b); }', cae: 'SCRUM-2198q · 🔴 deshacer enseña antes qué se quita y qué se queda, y no escribe hasta confirmarlo' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '...losQueSeQuedan(seQuedan), pie);', a: 'pie);', cae: 'SCRUM-2198q · 🔴 deshacer enseña antes qué se quita y qué se queda, y no escribe hasta confirmarlo' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'const FILAS_POR_TANDA = 50;', a: 'const FILAS_POR_TANDA = 5000;', cae: 'SCRUM-2198q · 🔴 con 1.200 filas se pintan 50, lo que no entra primero, y las cifras y el buscador filtran' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'MONTONES.indexOf(a.monton) - MONTONES.indexOf(b.monton) || ', a: '', cae: 'SCRUM-2198q · 🔴 con 1.200 filas se pintan 50, lo que no entra primero, y las cifras y el buscador filtran' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'repasar(); // sin tirar', a: 'alCambiar(); // sin tirar', cae: 'SCRUM-2198q · 🔴 «atrás» vuelve al paso anterior sin perder lo hecho, y al resultado para poder deshacer' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'columnas = []; // las del archivo anterior', a: '// las del archivo anterior', cae: 'SCRUM-2198q · 🔴 un archivo que no se lee dice por qué, y no deja las columnas del anterior' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'const veredicto = await mirar().catch(() => \'no-se-sabe\');', a: 'const veredicto = \'no-se-sabe\';', cae: 'SCRUM-2198q · 🔴 se corta la respuesta y sí se crearon: lo dice, y se puede deshacer' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if ((veredicto && veredicto.lote) || !sigue()', a: 'if (veredicto || !sigue()', cae: 'SCRUM-2198q · 🔴 se corta la respuesta y sí se crearon: lo dice, y se puede deshacer' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '!estaban.has(l.lote) && Date.parse(l.createdAt) > desde', a: 'true', cae: 'SCRUM-2198q · 🔴 se corta y no se creó nada: lo dice, y espera a estar seguro' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'const ESPERA_A_QUE_ACABE_MS = 15000;', a: 'const ESPERA_A_QUE_ACABE_MS = 0;', cae: 'SCRUM-2198q · 🔴 se corta y no se creó nada: lo dice, y espera a estar seguro' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'return nuevos.length ? \'no-se-sabe\' : null;', a: 'return null;', cae: 'SCRUM-2198q · 🔴 un lote que no es seguro que sea el nuestro no se da por nuestro' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (!antes) return \'no-se-sabe\';', a: 'if (!antes) antes = [];', cae: 'SCRUM-2198q · 🔴 un lote que no es seguro que sea el nuestro no se da por nuestro' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '.sort().join(\'\\n\') === nombres) mios.push(l);', a: '.length) mios.push(l);', cae: 'SCRUM-2198q · 🔴 un lote que no es seguro que sea el nuestro no se da por nuestro' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (codigo === \'tiempo_agotado\') return TEXTOS.tardaDemasiado;', a: '', cae: 'SCRUM-2198q · 🔴 los topes y el tiempo agotado se dicen con su frase, y no dejan duda' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (max && codigo === \'demasiadas_filas\')', a: 'if (false)', cae: 'SCRUM-2198q · 🔴 los topes y el tiempo agotado se dicen con su frase, y no dejan duda' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (max && codigo === \'demasiados_detectores\')', a: 'if (false)', cae: 'SCRUM-2198q · 🔴 los topes y el tiempo agotado se dicen con su frase, y no dejan duda' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'const ANTERIORES_A_LA_VISTA = 5;', a: 'const ANTERIORES_A_LA_VISTA = 50;', cae: 'SCRUM-2198q · 🔴 «Importaciones anteriores»: solo si hay, cinco y «Ver más», y se deshace con la misma previa' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (deCual) b.setAttribute(\'aria-describedby\', deCual);', a: '', cae: 'SCRUM-2198q · 🔴 «Importaciones anteriores»: solo si hay, cinco y «Ver más», y se deshace con la misma previa' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '|| !lotes.length) return;', a: ') return;', cae: 'SCRUM-2198q · 🔴 «Importaciones anteriores»: solo si hay, cinco y «Ver más», y se deshace con la misma previa' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'alAcabar: () => queda.remove()', a: '', cae: 'SCRUM-2198q · 🔴 «Importaciones anteriores»: solo si hay, cinco y «Ver más», y se deshace con la misma previa' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '{ ...cuerpoDelPlan(), crearSitios }', a: '{ ...cuerpoDelPlan(), crearSitios: true }', cae: 'SCRUM-2198y · 🔴 los sitios que faltan se crean solo si se marca la casilla, y se crea lo que se ve' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'casilla.checked = crearSitios;\n      const dice', a: 'const dice', cae: 'SCRUM-2198y · 🔴 los sitios que faltan se crean solo si se marca la casilla, y se crea lo que se ve' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '...lineaDeSitios(r.crear.sitios, SITIOS.seCreaUno, SITIOS.seCreanVarios),', a: '', cae: 'SCRUM-2198y · 🔴 los sitios que faltan se crean solo si se marca la casilla, y se crea lo que se ve' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (nuevo) dice.push(', a: 'if (false) dice.push(', cae: 'SCRUM-2198y · 🔴 los sitios que faltan se crean solo si se marca la casilla, y se crea lo que se ve' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '...lineaDeSitios(sitios.length, SITIOS.seQuitaUno, SITIOS.seQuitanVarios), ', a: '', cae: 'SCRUM-2198y · 🔴 los sitios que faltan se crean solo si se marca la casilla, y se crea lo que se ve' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '...lineaDeSitios(r.sitios.length, SITIOS.quitadoUno, SITIOS.quitadosVarios), ', a: '', cae: 'SCRUM-2198y · 🔴 los sitios que faltan se crean solo si se marca la casilla, y se crea lo que se ve' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '          crearSitios = antes;', a: '', cae: 'SCRUM-2198y · 🔴 si no se puede volver a comprobar, la casilla se queda como estaba; y otro archivo empieza sin marcar' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'casilla.checked = antes;', a: '', cae: 'SCRUM-2198y · 🔴 si no se puede volver a comprobar, la casilla se queda como estaba; y otro archivo empieza sin marcar' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '        crearSitios = false;', a: '', cae: 'SCRUM-2198y · 🔴 si no se puede volver a comprobar, la casilla se queda como estaba; y otro archivo empieza sin marcar' },
  { fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: "if (opciones && typeof opciones.alCerrar === 'function') opciones.alCerrar();", a: '', cae: 'SCRUM-2198q · 🔴 los clientes que no están se nombran, y al volver de traerlos se comprueba otra vez' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (traerDelHistorial()) { pintarTraer(traerDelHistorial()); return; }', a: '', cae: 'SCRUM-2198q · 🔴 «atrás» vuelve al paso anterior sin perder lo hecho, y al resultado para poder deshacer' },
];

// ── El servidor de verdad, con tablas de mentira que guardan ──────────────────────────────────────────────────────────
const A = 7;
let T, serie;
const cumple = (v, c) => (c === null || typeof c !== 'object' ? v === c : Object.entries(c).every(([op, x]) => ({ in: () => x.some((y) => (y instanceof Date ? +y === +v : y === v)), not: () => v !== x })[op]()));
const casa = (f, w) => Object.entries(w).every(([k, c]) => (k === 'OR' ? c.some((o) => casa(f, o)) : c === undefined || cumple(f[k], c)));
const elige = (f, s) => (f && s ? Object.fromEntries(Object.keys(s).map((k) => [k, f[k]])) : f);
const NACE = {
  equipment: { customerSiteId: null, parentId: null, brand: null, modelName: null, serialNumber: null, installedOn: null, location: null, contractRef: null, externalRef: null, importLote: null },
  maintenancePlan: { active: true },
};
const poner = (t, d) => { const f = { id: ++serie, archivedAt: null, ...NACE[t], ...d }; T[t].push(f); return f; };
const doble = { 'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: null, flags: { MAINTENANCE_ENABLED: true } }),
  // Los detectores van en una sentencia: hace lo que ella, heredar de su instalación. La de verdad la corre `scrum2198m-postgres.test.mjs`.
  $executeRaw: (trozos, ...v) => {
    if (trozos.join('').includes('pg_advisory_xact_lock')) return 0;
    assert.match(trozos.join(''), /INSERT INTO equipments/);
    const [padres, tipos, nombres, merchantId, importLote] = v;
    padres.forEach((parentId, i) => {
      const { customerId, createdAt, updatedAt } = T.equipment.find((e) => e.id === parentId);
      poner('equipment', { merchantId, customerId, parentId, type: tipos[i], name: nombres[i], importLote, createdAt, updatedAt });
    });
    return padres.length;
  } };
for (const t of ['customer', 'customerSite', 'equipment', 'maintenanceChecklist', 'maintenancePlan', 'job', 'parteTrabajo', 'albaran', 'auditLog', 'quote']) {
  const suyas = (where = {}) => T[t].filter((f) => casa(f, where));
  doble[`${t}.findMany`] = ({ where, select }) => suyas(where).map((f) => elige(f, select));
  doble[`${t}.findFirst`] = ({ where, select }) => elige(suyas(where)[0], select) ?? null;
  doble[`${t}.count`] = ({ where }) => suyas(where).length;
  doble[`${t}.groupBy`] = ({ by: [campo], where, orderBy, take }) => {
    const grupos = [...Map.groupBy(suyas(where), (f) => String(+f[campo] || f[campo])).values()].map((g) => ({ [campo]: g[0][campo], _count: { _all: g.length }, _min: { createdAt: g[0].createdAt } }));
    if (orderBy) grupos.sort((x, y) => y._min.createdAt - x._min.createdAt);
    return grupos.slice(0, take);
  };
  doble[`${t}.create`] = ({ data, select }) => elige(poner(t, data), select);
  doble[`${t}.createMany`] = ({ data }) => { data.forEach((d) => poner(t, d)); return { count: data.length }; };
  doble[`${t}.createManyAndReturn`] = ({ data, select }) => data.map((d) => elige(poner(t, d), select));
  doble[`${t}.deleteMany`] = ({ where }) => { const fuera = new Set(suyas(where)); T[t] = T[t].filter((f) => !fuera.has(f)); return { count: fuera.size }; };
}
inyectarBase(doble);
const app = express();
app.use(express.json({ limit: '2mb' }));
app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: A })); next(); });
app.use('/admin/maintenance', moduloDeDist('../dist/modules/maintenance/app/routes/maintenance.routes.js').default);
const servidor = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
test.after(() => { servidor.closeAllConnections(); servidor.close(); });
/** Una petición a la ruta de verdad. Con `node:http` y sin `fetch`: ver SCRUM-560. */
const pedir = (method, ruta, cuerpo) => new Promise((ok, mal) => {
  const req = http.request({ host: '127.0.0.1', port: servidor.address().port, path: ruta, method, agent: false, headers: { 'content-type': 'application/json' } }, (res) => {
    let d = '';
    res.setEncoding('utf8').on('data', (t) => { d += t; }).on('end', () => { try { ok({ status: res.statusCode, cuerpo: JSON.parse(d) }); } catch (e) { mal(e); } });
  });
  req.on('error', mal);
  req.end(cuerpo);
});

/** Una importación de otro día, de otra persona o de otro Excel: `nombres` instalaciones con un detector y sin revisión. */
function loteYaHecho(n, cuando, ...nombres) {
  const lote = `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const suyo = { merchantId: A, customerId: 9, type: 'Alarma', importLote: lote, createdAt: cuando, updatedAt: cuando };
  for (const name of nombres) { const { id } = poner('equipment', { ...suyo, name }); poner('equipment', { ...suyo, name: 'PIR', parentId: id }); }
  return lote;
}
/** Otra con las mismas cifras que `DOS`: 2 instalaciones, 6 detectores y 2 revisiones. */
function comoElMio(n, cuando, ...nombres) {
  const importLote = loteYaHecho(n, cuando, ...nombres);
  const suyas = T.equipment.filter((e) => e.importLote === importLote && e.parentId === null);
  for (let i = 0; i < 4; i++) poner('equipment', { merchantId: A, customerId: 9, parentId: suyas[0].id, type: 'PIR', name: 'PIR', importLote, createdAt: cuando, updatedAt: cuando });
  for (const { id } of suyas) poner('maintenancePlan', { merchantId: A, equipmentId: id, proposeQuote: false, createdAt: cuando, updatedAt: cuando });
}
const cliente = (id, name) => ({ id, merchantId: A, name, legalName: null, taxId: null });
const lista = (id, name, meses, tope, norma) => ({ id, merchantId: A, name, intervalMonths: meses, maxIntervalMonths: tope, standardRef: norma, archivedAt: null });
const LISTAS = [lista(21, 'Anual', 12, 14, 'Orden INT/316/2011, anexo II'), lista(22, 'Trimestral', 3, 4, 'Orden INT/316/2011, anexo III')];
test.beforeEach(() => {
  serie = 1000;
  T = { customer: [cliente(1, 'Bar Sol'), cliente(2, 'Hotel Luna')], customerSite: [], equipment: [], maintenanceChecklist: structuredClone(LISTAS), maintenancePlan: [], job: [], parteTrabajo: [], albaran: [], auditLog: [], quote: [] };
});

const visibles = (n, out = []) => { if (n.hidden) return out; out.push(n); for (const h of n.hijos) visibles(h, out); return out; };
const plano = (n) => visibles(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();
const responder = (status, cuerpo) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => structuredClone(cuerpo), blob: async () => ({}), text: async () => JSON.stringify(cuerpo) });

/** «Mantenimientos» abierto y pulsado «Traer de un Excel». `antes(ruta)` puede contestar en lugar del servidor. */
async function montar(antes = () => null) {
  const vuelo = vigilarRed();
  const pedidas = [];
  const fetch = async (url, o = {}) => {
    const { pathname } = new URL(String(url), 'http://banco');
    const metodo = String(o.method || 'GET').toUpperCase();
    const ruta = `${metodo} ${pathname.replace('/admin/maintenance', '')}`;
    if (!pathname.startsWith('/admin/maintenance')) return responder(200, []);
    pedidas.push([ruta, o.body ? JSON.parse(o.body) : null]);
    const suya = antes(ruta, pedidas);
    if (suya instanceof Error) throw suya;
    if (suya === 'cortar tras guardar') { await alServidor(); throw new Error('se cortó'); }
    if (suya) return responder(suya.status, suya.cuerpo);
    if (ruta === 'GET /revisiones/buscar') return responder(200, { hoy: '2026-12-27', total: 0, porPagina: 50, opciones: {}, revisiones: [] });
    if (ruta.startsWith('GET /instalaciones')) return responder(200, { total: 0, porPagina: 50, opciones: {}, instalaciones: [] });
    return alServidor();
    async function alServidor() {
      const r = await pedir(metodo, pathname, o.body);
      return responder(r.status, r.cuerpo);
    }
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch: vuelo.vigilar(fetch), navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  const { ctx } = banco;
  ctx.appUserRole = 'admin';
  ctx.appZonaDelNegocio = 'Europe/Madrid';
  ctx.FileReader = class { readAsArrayBuffer(f) { this.result = f; this.onload(); } };
  // Lo del navegador que el banco no trae y esta pantalla usa.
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
  // La espera entre consulta y consulta, sin esperarla: adelanta el reloj de la pantalla.
  let adelanto = 0;
  ctx.Date = class extends Date { static now() { return Date.now() + adelanto; } };
  ctx.setTimeout = (fn, ms) => (ms === 2000 ? setImmediate(() => { adelanto += ms; fn(); }) : setTimeout(fn, ms));
  const pila = [null];
  let donde = 0;
  ctx.window.history = { pushState: (s) => { pila.length = donde + 1; pila.push(s); donde += 1; }, replaceState() {}, get state() { return pila[donde]; } };
  ctx.window.location.hash = '#mantenimientos';
  let v = { contenedor: null };
  v = await pintarVista(banco, 'renderMantenimientosView');
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && (v.error.stack || v.error)}`);
  await vuelo.enCalma();
  const nodos = () => visibles(v.contenedor);
  const cual = (accion) => nodos().find((n) => n.dataset && (n.dataset.traer === accion || n.dataset.mant === accion));
  const p = {
    banco, ctx, pedidas, nodos, cual,
    texto: () => plano(v.contenedor), calma: () => vuelo.enCalma(),
    rutas: () => pedidas.map(([r]) => r).filter((r) => r !== 'GET /revisiones/buscar' && r !== 'GET /import/lotes'),
    async pulsar(accion) { const n = typeof accion === 'string' ? cual(accion) : accion; assert.ok(n, `🔴 no está el botón «${accion}»`); assert.ok(!n.disabled, `🔴 «${accion}» no se puede pulsar`); n.click(); await vuelo.enCalma(); },
    async elegir(...filas) {
      const entrada = todos(v.contenedor).find((n) => n.tagName === 'INPUT' && n.type === 'file');
      entrada.files = [new TextEncoder().encode(filas.join('\n'))];
      entrada.disparar('change');
      await vuelo.enCalma();
    },
    async contestar(valor) { const r = nodos().find((n) => n.tagName === 'INPUT' && n.type === 'radio' && n.value === valor); assert.ok(r, `🔴 no está la respuesta «${valor}»`); r.checked = true; r.disparar('change'); await vuelo.enCalma(); },
    /** Escribir en un campo y darle a Intro: así se elige sin ratón. */
    async escribir(clave, texto) {
      const c = nodos().find((n) => n.dataset && n.dataset.filtro === clave);
      assert.ok(c, `🔴 no está el campo «${clave}»`);
      c.disparar('click');
      c.value = texto;
      c.disparar('input');
      for (const fn of c._oyentes.keydown) fn({ key: 'Enter', target: c, preventDefault() {}, stopPropagation() {} });
      await vuelo.enCalma();
    },
    filas: () => nodos().filter((n) => n.dataset && n.dataset.fila).map((n) => Number(n.dataset.fila)),
    async ir(pasos) { donde += pasos; for (const fn of ctx._oyentes.popstate || []) fn({ state: pila[donde] }); await vuelo.enCalma(); },
  };
  await p.pulsar('traer');
  return p;
}
const CABEZA = 'Cliente;Dirección;Alarma;Contrato;Última revisión;Meses;Detectores';
const DOS = [CABEZA, 'Bar Sol;Calle Mayor 1;Barra;C-1;15/03/2026;12;PIR barra, PIR cocina', 'Hotel Luna;Plaza Nueva 3;Recepción;C-2;10/11/2026;3;4 PIR'];
const FUERA = 'Farmacia Olmo;Calle Olmo 4;Mostrador;C-3;20/04/2026;12;PIR';

test('SCRUM-2198q · 🔴 cada columna, motivo y aviso del servidor tiene su frase en la pantalla', async () => {
  const p = await montar();
  const { ROLES, AVISOS, NOTAS, SE_QUEDA, TEXTOS, motivoDe } = p.ctx.window.traerInstalaciones.textos;
  const lector = leer('src/modules/maintenance/domain/leerInstalaciones.ts');
  const cotejo = leer('src/modules/maintenance/domain/importarInstalaciones.ts');
  const motor = leer('src/modules/system/domain/importadorCatalogo/motor.ts');
  const codigos = (texto, re) => [...texto.matchAll(re)].flatMap((m) => [...m[1].matchAll(/'([a-z]+(?:_[a-z]+)+)'/g)].map((x) => x[1]));

  const suyos = [...lector.match(/const ROLES = \[([\s\S]*?)\] as const/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual(Object.keys(ROLES).sort(), ['ignorar', ...suyos].sort(), '🔴 la pantalla no ofrece las mismas columnas que entiende el servidor');

  const dudas = new Set([...codigos(lector, /dudas\.push\(\{ motivo: ([^}]*)\}/g), ...codigos(lector, /(?:return|[:?]) \{ motivo: ([^}]*)\}/g).filter((c) => /^(fecha|periodicidad)_/.test(c)),
    ...codigos(cotejo, /dudas\.push\(\{ motivo: ([^}]*)\}/g), ...codigos(cotejo, /sinPlan\(([^)]*)\)/g)]);
  const motivos = new Set([...codigos(lector, /return (\{ motivo: '(?:sin_cliente|texto_demasiado_largo)')/g), ...codigos(cotejo, /no\('(?:rechazada|ignorada)', ([^)]*)\)/g),
    ...codigos(cotejo, /return ((?:cual\.length[^;]*)?'cliente_[^;]*);/g), ...[...motor.matchAll(/'([a-z]+(?:_[a-z]+)+)'/g)].map((m) => m[1])]);
  const quedan = [...cotejo.match(/Object\.entries\(\{([\s\S]*?)\}\)\.flatMap/)[1].matchAll(/^\s+([a-z_]+):/gm)].map((m) => m[1]).concat('movido_a_otra_instalacion');
  assert.ok(dudas.size >= 20 && motivos.size >= 12 && quedan.length === 7, `🔴 CIEGO: leo ${dudas.size} avisos, ${motivos.size} motivos y ${quedan.length} de deshacer`);
  assert.deepEqual([...dudas].filter((d) => !AVISOS[d] && !NOTAS[d]), [], '🔴 avisos del servidor que la pantalla se calla');
  assert.deepEqual([...motivos].filter((m) => !motivoDe(m)), [], '🔴 motivos que la pantalla no sabe decir');
  assert.deepEqual(quedan.filter((m) => !SE_QUEDA[m]), [], '🔴 al deshacer, motivos que no se dicen');
  const dicho = JSON.stringify([ROLES, AVISOS, NOTAS, SE_QUEDA, TEXTOS]);
  assert.doesNotMatch(dicho, /certific|homologa|cumple|norma\b|normativa|libro oficial|registro oficial/i, '🔴 promete algo que YaQu no hace');
});

test('SCRUM-2198q · 🔴 el selector ofrece exactamente los archivos que lee el servidor', async () => {
  const p = await montar();
  const ofrece = todos(p.nodos()[0]).find((n) => n.tagName === 'INPUT' && n.type === 'file').accept.split(',').sort();
  // Un archivo de verdad de cada clase, a la ruta de verdad. Los cuatro últimos no los lee.
  const texto = Buffer.from(DOS.join('\n'));
  const deLibreOffice = (n) => fs.readFileSync(path.join(RAIZ, 'tests/fixtures/scrum1956t', n));
  const archivos = { '.csv': texto, '.txt': texto, '.xlsx': await xlsxDe(DOS.map((f, i) => [i + 1, f.split(';')])), '.ods': deLibreOffice('clientes.ods'), '.docx': deLibreOffice('tabla.docx'),
    '.xls': deLibreOffice('clientes.xls'), '.doc': deLibreOffice('tabla.doc'), '.pdf': deLibreOffice('tabla.pdf'), '.jpg': Buffer.from('ffd8ffe000104a464946', 'hex') };
  const lee = [], origenes = new Set();
  for (const [extension, bytes] of Object.entries(archivos)) {
    const { status, cuerpo } = await pedir('POST', '/admin/maintenance/import/analizar', JSON.stringify({ fichero: bytes.toString('base64') }));
    if (status === 200) { lee.push(extension); origenes.add(cuerpo.origen); } else assert.equal(cuerpo.error, 'formato_no_admitido', `🔴 ${extension} falla por otra cosa: ${JSON.stringify(cuerpo)}`);
  }
  assert.deepEqual(ofrece, lee.sort(), '🔴 el selector ofrece un archivo que el servidor no lee, o se calla uno que sí');
  // Si el servidor aprende otro formato, aquí falta su archivo de muestra y en la pantalla, su extensión.
  const declara = [...leer('src/modules/system/domain/importadorClientes/motor.ts').match(/^  origen: ([^;]+);/m)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual([...origenes].sort(), declara.sort(), '🔴 el servidor lee formatos que aquí no se miden');
});

test('SCRUM-2198q · 🔴 con una pregunta sin contestar no se sigue, y la respuesta es lo que se manda', async () => {
  const p = await montar();
  await p.elegir('Nombre;Alarma;Revisión', 'Bar Sol;Barra;15/03/2026');
  assert.match(p.texto(), /¿De quién es el nombre de la columna «Nombre»\?.*¿Qué fecha es la de la columna «Revisión»\?/);
  await p.pulsar('seguir');
  assert.match(p.texto(), /Contesta esta pregunta para seguir\./);
  await p.contestar('cliente');
  await p.contestar('ultima');
  // El Excel trae fecha y no cada cuánto: también hay que decirlo.
  await p.pulsar('seguir');
  assert.deepEqual(p.rutas(), ['POST /import/analizar'], '🔴 sigue con preguntas sin contestar');
  await p.escribir('meses', '3');
  await p.pulsar('seguir');
  const [, cuerpo] = p.pedidas.at(-1);
  assert.deepEqual([cuerpo.mapeo, cuerpo.mesesSiNoDice], [{ filaCabecera: 1, columnas: ['cliente', 'nombre', 'ultima'] }, 3]);
  assert.match(p.texto(), /Se va a crear 1 instalación .*Cada 3 meses, la próxima el 15\/06\/2026/);
  assert.deepEqual(T.equipment, [], '🔴 comprobar ha creado algo');
});

test('SCRUM-2198q · 🔴 una columna puesta dos veces, o ninguna de cliente, no pasa de ahí', async () => {
  const p = await montar();
  await p.elegir(...DOS);
  await p.escribir('columna-1', 'cliente');
  assert.match(p.texto(), /«Cliente» está puesto en dos columnas\. Deja solo una\./);
  await p.pulsar('seguir');
  await p.escribir('columna-1', 'dejar');
  await p.escribir('columna-0', 'dejar');
  await p.pulsar('seguir');
  assert.match(p.texto(), /Di qué columna es el cliente o su NIF\./);
  assert.equal(p.rutas().length, 1, '🔴 lo ha mandado igual');
});

test('SCRUM-2198q · 🔴 si faltan las listas no se puede crear hasta hacer la copia, y entonces se comprueba otra vez', async () => {
  T.maintenanceChecklist = [];
  const p = await montar();
  await p.elegir(...DOS);
  await p.pulsar('seguir');
  assert.match(p.texto(), /Faltan tus listas de revisión: la anual y la trimestral/);
  assert.equal(p.cual('crear').disabled, true, '🔴 deja crear sin las listas');
  await p.pulsar('listas');
  assert.deepEqual(p.pedidas.slice(-3).map(([r, c]) => [r, c.clave]), [['POST /listas', 'alarma_anual'], ['POST /listas', 'alarma_trimestral'], ['POST /import/analizar', undefined]]);
  assert.doesNotMatch(p.texto(), /Faltan tus listas/);
  assert.equal(p.cual('crear').disabled, false);
});

test('SCRUM-2198q · 🔴 los clientes que no están se nombran, y al volver de traerlos se comprueba otra vez', async () => {
  const p = await montar();
  await p.elegir(...DOS, FUERA);
  await p.pulsar('seguir');
  assert.match(p.texto(), /1 cliente no está en YaQu .*Farmacia Olmo fila 4/);
  assert.match(p.texto(), /1 no entra /);
  await p.pulsar('clientes');
  const cerrar = todos(p.ctx.document.body).find((n) => n.id === 'imp-cerrar');
  assert.ok(cerrar, '🔴 no se abre el importador de clientes');
  T.customer.push(cliente(3, 'Farmacia Olmo'));
  cerrar.onclick();
  await p.calma();
  assert.equal(p.rutas().filter((r) => r === 'POST /import/analizar').length, 3, '🔴 al volver no comprueba otra vez');
  assert.match(p.texto(), /Se van a crear 3 instalaciones/);
  assert.doesNotMatch(p.texto(), /no está en YaQu/);
});

test('SCRUM-2198q · 🔴 se crea lo que se vio, una sola vez, y lo que no entró se dice', async () => {
  const p = await montar();
  await p.elegir(...DOS, FUERA, 'Bar Sol;Calle Mayor 1;Almacén;C-4;01/02/2026;;');
  await p.pulsar('seguir');
  assert.match(p.texto(), /Se van a crear 3 instalaciones Con 6 detectores y 2 revisiones\..*1 fila no dice cada cuánto se revisa/);
  const visto = p.pedidas.at(-1)[1];
  await p.escribir('meses', '12'); // elegido, pero sin comprobar: no es lo que se ha visto
  const crear = p.cual('crear');
  crear.click();
  crear.click();
  await p.calma();
  const mandados = p.pedidas.filter(([r]) => r === 'POST /import/ejecutar');
  assert.equal(mandados.length, 1, '🔴 dos toques, dos importaciones');
  const { huella, ...resto } = mandados[0][1];
  assert.match(huella, /^[0-9a-f]{64}$/);
  assert.deepEqual([resto.mapeo, resto.mesesSiNoDice, resto.fichero], [visto.mapeo, visto.mesesSiNoDice, visto.fichero], '🔴 crea algo distinto de lo que se ha visto');
  assert.match(p.texto(), /Se han creado 3 instalaciones Con 6 detectores y 2 revisiones\. Lo que toca revisar ya sale en «Lo que vence»\. 1 fila se ha quedado fuera El cliente no está en YaQu: 1/);
  assert.equal(T.equipment.filter((e) => e.parentId === null).length, 3);
});

const crearCon = async (antes) => {
  const p = await montar(antes);
  await p.elegir(...DOS);
  await p.pulsar('seguir');
  await p.pulsar('crear');
  return p;
};
const vecesQueCrea = (p) => p.rutas().filter((r) => r === 'POST /import/ejecutar').length;

test('SCRUM-2198q · 🔴 se corta la respuesta y sí se crearon: lo dice, y se puede deshacer', async () => {
  loteYaHecho(1, new Date('2026-12-20T09:00:00Z'), 'De otro día');
  let cortes = 0;
  const p = await crearCon((ruta) => {
    if (ruta === 'POST /import/ejecutar') return 'cortar tras guardar';
    // La conexión tarda en volver: la primera consulta también falla.
    return ruta === 'GET /import/lotes' && T.maintenancePlan.length && !cortes++ ? new Error('sin red') : null;
  });
  assert.equal(cortes, 2, '🔴 CIEGO: no ha vuelto a mirar tras fallar la primera');
  assert.match(p.texto(), /Se han creado 2 instalaciones Con 6 detectores y 2 revisiones\./);
  assert.equal(vecesQueCrea(p), 1, '🔴 lo reintenta por su cuenta');
  await p.pulsar('deshacer');
  await p.pulsar('quitar-de-verdad');
  assert.deepEqual(T.equipment.map((e) => e.name), ['De otro día', 'PIR'], '🔴 deshace otro lote');
});

test('SCRUM-2198q · 🔴 se corta y no se creó nada: lo dice, y espera a estar seguro', async () => {
  let consultas = 0;
  comoElMio(1, new Date('2026-12-20T09:00:00Z'), 'Barra', 'Recepción'); // la de otro cliente, de antes
  const p = await crearCon((ruta, pedidas) => {
    if (ruta === 'GET /import/lotes' && pedidas.some(([r]) => r === 'POST /import/ejecutar')) consultas++;
    return ruta === 'POST /import/ejecutar' ? new Error('se cortó') : null;
  });
  assert.ok(consultas >= 8, `🔴 lo da por no creado a la ${consultas}.ª consulta: el servidor puede seguir en ello`);
  assert.match(p.texto(), /Se ha cortado la conexión y no se ha creado ninguna\. Vuelve a intentarlo\./);
  assert.equal(vecesQueCrea(p), 1);
  assert.equal(p.cual('crear').disabled, false, '🔴 no deja volver a intentarlo');
});

test('SCRUM-2198q · 🔴 un lote que no es seguro que sea el nuestro no se da por nuestro', async () => {
  const dudar = async (hacer, lotes) => {
    T.equipment = [];
    const p = await crearCon((ruta, pedidas) => {
      if (ruta === 'POST /import/ejecutar') { hacer(); return new Error('se cortó'); }
      return ruta === 'GET /import/lotes' && lotes ? lotes(pedidas) : null;
    });
    assert.match(p.texto(), /No sabemos si se han creado\. Pulsa «Comprobar otra vez»: las que ya estén no se crean de nuevo\./);
    assert.equal(p.cual('deshacer'), undefined, '🔴 ofrece deshacer lo de otra persona');
    return p;
  };
  const ajeno = (...nombres) => () => comoElMio(3, new Date(), ...nombres);
  // Otra persona trae a la vez otras dos, con las mismas cifras.
  await dudar(ajeno('Taller', 'Oficina'));
  // Otra persona trae menos: ni se mira cuáles son.
  await dudar(() => loteYaHecho(3, new Date(), 'Barra', 'Recepción'));
  // No se supo qué había antes: el mismo Excel pudo traerse hace un rato.
  const p = await dudar(ajeno('Barra', 'Recepción'), (pedidas) => (pedidas.some(([r]) => r === 'POST /import/ejecutar') ? null : new Error('sin red')));
  await p.pulsar('comprobar-tras-fallo');
  assert.equal(p.rutas().at(-1), 'POST /import/analizar');
});

test('SCRUM-2198q · 🔴 los topes y el tiempo agotado se dicen con su frase, y no dejan duda', async () => {
  let cual;
  const p = await montar((ruta) => (ruta === 'POST /import/analizar' || ruta === 'POST /import/ejecutar' ? cual : null));
  cual = { status: 400, cuerpo: { error: 'demasiadas_filas', details: { max: 2500 } } };
  await p.elegir(...DOS);
  assert.match(p.texto(), /El archivo tiene más de 2\.500 filas\. Pártelo en varios, sin separar los detectores de una misma alarma\./);
  cual = null;
  await p.elegir(...DOS);
  cual = { status: 400, cuerpo: { error: 'demasiados_detectores', details: { max: 15000 } } };
  await p.pulsar('seguir');
  assert.match(p.texto(), /El archivo trae más de 15\.000 detectores\. Pártelo en varios, sin separar los de una misma alarma\./);
  cual = null;
  await p.pulsar('seguir');
  cual = { status: 503, cuerpo: { error: 'tiempo_agotado' } };
  await p.pulsar('crear');
  assert.match(p.texto(), /Ha tardado demasiado y no se ha guardado nada\. Vuelve a intentarlo\./);
  assert.equal(p.cual('comprobar-tras-fallo'), undefined, '🔴 ofrece comprobar lo que se sabe');
  cual = null;
  await p.pulsar('crear');
  assert.match(p.texto(), /Se han creado 2 instalaciones/);
});

test('SCRUM-2198q · 🔴 «Importaciones anteriores»: solo si hay, cinco y «Ver más», y se deshace con la misma previa', async () => {
  const vacia = await montar();
  assert.match(vacia.texto(), /Elegir archivo/);
  assert.equal(vacia.cual('anteriores'), undefined, '🔴 una lista vacía a la vista');
  assert.doesNotMatch(vacia.texto(), /No se han podido cargar las importaciones anteriores\./);
  const rota = await montar((ruta) => (ruta === 'GET /import/lotes' ? new Error('sin red') : null));
  assert.match(rota.texto(), /No se han podido cargar las importaciones anteriores\./);

  for (let i = 1; i <= 7; i++) loteYaHecho(i, new Date(2026, 11, i, 9, 5), `Alarma ${i}`, ...(i === 7 ? ['Usada'] : []));
  T.parteTrabajo.push({ id: 1, merchantId: A, equipmentId: T.equipment.find((e) => e.name === 'Usada').id });
  const p = await montar();
  const filas = () => p.nodos().filter((n) => /\btraer-anterior\b/.test(n.className));
  assert.equal(filas().length, 5);
  assert.match(plano(filas()[0]), /^El 07\/12\/2026 a las 09:05 2 instalaciones, 2 detectores y 0 revisiones Deshacer esta importación$/);
  assert.match(plano(filas()[4]), /^El 03\/12\/2026 a las 09:05 1 instalación, 1 detector y/);
  await p.pulsar('ver-mas');
  assert.equal(filas().length, 7);
  assert.equal(p.cual('ver-mas'), undefined);

  const botonDe = (i) => visibles(filas()[i]).find((n) => n.dataset && n.dataset.traer === 'deshacer');
  assert.equal(botonDe(1).getAttribute('aria-describedby'), visibles(filas()[1]).find((n) => n.tagName === 'STRONG').id, '🔴 siete botones iguales y no se oye cuál es cuál');
  await p.pulsar(botonDe(0));
  assert.match(plano(filas()[0]), /Se quita 1 instalación, con 1 detector y 0 revisiones\. .*1 se queda, .*Usada tiene partes/);
  assert.equal(T.equipment.length, 16, '🔴 ha quitado algo sin confirmarlo');
  await p.pulsar('quitar-de-verdad');
  assert.match(plano(filas()[0]), /^El 07\/12\/2026 a las 09:05 Se ha quitado 1 instalación\./, '🔴 sigue diciendo las cifras de antes');
  assert.deepEqual(T.equipment.filter((e) => !e.parentId).map((e) => e.name), ['Alarma 1', 'Alarma 2', 'Alarma 3', 'Alarma 4', 'Alarma 5', 'Alarma 6', 'Usada']);
});

test('SCRUM-2198q · 🔴 deshacer enseña antes qué se quita y qué se queda, y no escribe hasta confirmarlo', async () => {
  const p = await montar();
  await p.elegir(...DOS);
  await p.pulsar('seguir');
  await p.pulsar('crear');
  const usada = T.equipment.find((e) => e.name === 'Barra');
  T.parteTrabajo.push({ id: 1, merchantId: A, equipmentId: usada.id });
  // Las fechas de la base: nadie ha editado ninguna.
  await p.pulsar('deshacer');
  assert.match(p.texto(), /Se quita 1 instalación, con 4 detectores y 1 revisión\. Lo que se quita no se puede recuperar\..*1 se queda, porque alguien la ha usado o cambiado: Barra tiene partes/);
  assert.equal(T.equipment.length, 8, '🔴 ha quitado algo sin confirmarlo');
  await p.pulsar('dejarlo');
  assert.ok(p.cual('deshacer'));
  await p.pulsar('deshacer');
  await p.pulsar('quitar-de-verdad');
  assert.match(p.texto(), /Se ha quitado 1 instalación\. 1 se queda, .*Barra tiene partes/);
  assert.deepEqual(T.equipment.filter((e) => e.parentId === null).map((e) => e.name), ['Barra']);
  assert.equal(p.rutas().filter((r) => /deshacer$/.test(r)).length, 1);
});

const marcar = async (p, si) => { const c = p.cual('crear-sitios'); assert.ok(c, '🔴 no está la casilla'); c.checked = si; c.disparar('change'); await p.calma(); };

test('SCRUM-2198y · 🔴 los sitios que faltan se crean solo si se marca la casilla, y se crea lo que se ve', async () => {
  T.customerSite.push({ id: 50, merchantId: A, customerId: 1, name: 'Local', address: 'Calle Mayor 1', postalCode: null, city: null, importLote: null });
  const p = await montar();
  await p.elegir(...DOS, 'Hotel Luna;Plaza Nueva 3;Garaje;C-5;10/11/2026;3;PIR', 'Hotel Luna;Calle Alta 8;Almacén;C-6;10/11/2026;3;PIR');
  await p.pulsar('seguir');
  assert.equal(p.cual('crear-sitios').checked, false, '🔴 viene marcada');
  assert.match(p.texto(), /3 filas traen un sitio que falta en la ficha de su cliente Guardamos la dirección/);
  assert.match(p.texto(), /Ese sitio no está en la ficha del cliente: guardamos la dirección: Calle Alta 8/);
  assert.equal(p.pedidas.at(-1)[1].crearSitios, false);

  await marcar(p, true);
  assert.equal(p.cual('crear-sitios').checked, true);
  assert.match(p.texto(), /Se van a crear 4 instalaciones Con \d+ detectores y 4 revisiones\. Se crean también 2 sitios\./, '🔴 dos filas del mismo sitio son uno');
  assert.match(p.texto(), /Sitio nuevo en la ficha del cliente: Calle Alta 8/);
  assert.doesNotMatch(p.texto(), /guardamos la dirección: Calle Alta 8/);
  await marcar(p, false);
  assert.match(p.texto(), /guardamos la dirección: Calle Alta 8/);
  assert.doesNotMatch(p.texto(), /Se crean también 2 sitios/);
  await marcar(p, true);
  assert.equal(T.customerSite.length, 1, '🔴 comprobar ha creado un sitio');

  await p.pulsar('crear');
  assert.equal(p.pedidas.find(([r]) => r === 'POST /import/ejecutar')[1].crearSitios, true);
  assert.match(p.texto(), /Se han creado 4 instalaciones .*Se han creado también 2 sitios\./);
  assert.equal(T.customerSite.length, 3);

  // En uno de los dos sitios queda una alarma usada: ése no se quita.
  T.parteTrabajo.push({ id: 1, merchantId: A, equipmentId: T.equipment.find((e) => e.name === 'Garaje').id });
  await p.pulsar('deshacer');
  assert.match(p.texto(), /Se quitan 3 instalaciones, .*También se quita 1 sitio que creó esta importación\./);
  await p.pulsar('quitar-de-verdad');
  assert.match(p.texto(), /Se han quitado 3 instalaciones\. También se ha quitado 1 sitio\./);
  assert.deepEqual(T.customerSite.map((s) => s.name), ['Local', 'Plaza Nueva 3']);
});

test('SCRUM-2198y · 🔴 si se corta la respuesta, los sitios creados también se dicen', async () => {
  const p = await montar((ruta) => (ruta === 'POST /import/ejecutar' ? 'cortar tras guardar' : null));
  await p.elegir(...DOS);
  await p.pulsar('seguir');
  await marcar(p, true);
  await p.pulsar('crear');
  assert.match(p.texto(), /Se han creado 2 instalaciones .*Se han creado también 2 sitios\./);
});

test('SCRUM-2198y · 🔴 si no se puede volver a comprobar, la casilla se queda como estaba; y otro archivo empieza sin marcar', async () => {
  let roto = false;
  const p = await montar((ruta) => (roto && ruta === 'POST /import/analizar' ? new Error('sin red') : null));
  await p.elegir(...DOS);
  await p.pulsar('seguir');
  roto = true;
  await marcar(p, true);
  assert.match(p.texto(), /No se han podido comprobar las filas\. Vuelve a intentarlo\./);
  assert.deepEqual([p.cual('crear-sitios').checked, p.cual('crear-sitios').disabled], [false, false], '🔴 marcada sin haberlo comprobado');
  roto = false;
  await p.ir(-1);
  await p.ir(1);
  assert.equal(p.cual('crear-sitios').checked, false, '🔴 al volver sale marcada, y lo que se ve no los crea');
  await marcar(p, true);
  assert.equal(p.cual('crear-sitios').checked, true);

  await p.ir(-2);
  await p.elegir(...DOS);
  await p.pulsar('seguir');
  assert.equal(p.cual('crear-sitios').checked, false, '🔴 la respuesta del archivo anterior vale para éste');
});

test('SCRUM-2198q · 🔴 con 1.200 filas se pintan 50, lo que no entra primero, y las cifras y el buscador filtran', async () => {
  const p = await montar();
  const filas = Array.from({ length: 1200 }, (_, i) => `${i === 700 ? 'Farmacia Olmo' : 'Bar Sol'};Calle ${i};Alarma ${i};C-${i};${i === 900 ? 'por confirmar' : '15/03/2026'};12;PIR`);
  await p.elegir(CABEZA, ...filas);
  await p.pulsar('seguir');
  assert.match(p.texto(), /Se van a crear 1\.199 instalaciones/);
  assert.match(p.texto(), /1 no entra 1 entra con algo que mirar 0 se saltan 1\.198 entran/);
  assert.equal(p.filas().length, 50, '🔴 una pared de filas');
  assert.deepEqual(p.filas().slice(0, 3), [702, 902, 2], '🔴 lo que no entra y lo que hay que mirar no van primero');
  await p.pulsar('ver-mas');
  assert.equal(p.filas().length, 100);
  await p.pulsar('monton-aviso');
  assert.deepEqual(p.filas(), [902]);
  assert.match(p.texto(), /Fecha que no se entiende: por confirmar/);
  await p.pulsar('quitar');
  await p.escribir('que-pasa', 'no se entiende');
  assert.deepEqual(p.filas(), [902], '🔴 escribir en «Qué pasa» no filtra');
  await p.pulsar('quitar');
  assert.equal(p.filas().length, 50, '🔴 «Quitar filtros» no los quita');
});

test('SCRUM-2198q · 🔴 «atrás» vuelve al paso anterior sin perder lo hecho, y al resultado para poder deshacer', async () => {
  const p = await montar();
  await p.elegir(...DOS);
  await p.pulsar('seguir');
  await p.ir(-1);
  assert.match(p.texto(), /¿Qué es cada columna\?/);
  await p.ir(1);
  assert.match(p.texto(), /Se van a crear 2 instalaciones/, '🔴 mirar las columnas tira lo comprobado');
  await p.pulsar('crear');
  await p.pulsar('ver');
  assert.equal(p.cual('deshacer'), undefined);
  await p.ir(-1);
  assert.match(p.texto(), /Se han creado 2 instalaciones .*Deshacer esta importación/, '🔴 al volver no se puede deshacer');
});

test('SCRUM-2198q · 🔴 un archivo que no se lee dice por qué, y no deja las columnas del anterior', async () => {
  const p = await montar();
  await p.elegir(...DOS);
  await p.ir(-1);
  await p.elegir('');
  assert.ok(p.cual('error') && plano(p.cual('error')).length > 10, '🔴 no dice qué le pasa al archivo');
  await p.ir(1);
  assert.doesNotMatch(p.texto(), /¿Qué es cada columna\?/, '🔴 enseña las columnas del archivo anterior');
});
