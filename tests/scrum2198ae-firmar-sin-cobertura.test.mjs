// tests/scrum2198ae-firmar-sin-cobertura.test.mjs — SCRUM-2198ae
//
// FIRMAR UNA REVISIÓN CONTESTADA SIN COBERTURA. La pantalla, la lista y la cola REALES hablan con la RUTA real (guardar, leer y
// las dos firmas) sobre una base doblada que respeta el `where` y la vuelta atrás. Cada `abrir` con el mismo `movil` es
// cerrar YaQu y volver a entrar. Lo que NO mide: IndexedDB y el navegador de verdad (medidos en `docs/master/SCRUM-2198.md`)
// ni el cerrojo de la fila (`scrum2198p-postgres.test.mjs` y la evidencia de SCRUM-307).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { firmaDePrueba } from './_imagenes-de-prueba.mjs';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteLista.js', de: 'return hayQueMandar(m) ? m : null;', a: 'return null;', cae: '② todo sin subir' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (o.alCambiar) o.alCambiar();', a: '', cae: '② todo sin subir' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'var perdido = quedaAlgoDistinto(lista, m);', a: 'var perdido = haySinGuardar(m);', cae: '④ se cierra YaQu' },
  { fichero: 'public/dashboard/js/parteLista.js', de: "if (sonIguales(c, x)) delete m.cambios[claveDe(x)];", a: 'if (true) delete m.cambios[claveDe(x)];', cae: '⑧ lo que se cambia' },
  { fichero: 'public/dashboard/js/parteLista.js', de: "{ cambios: losQueViajan(m) }", a: '{ cambios: m.cambios }', cae: '⑨ un punto por elegir' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "e.code === 'punto_cambiado' || e.status === 400", a: 'false', cae: '⑥ otra persona contestó' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "if (!e || e.code !== 'parte_locked') throw e;", a: 'throw e;', cae: '③ las dos firmas' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "if (!e || e.code !== 'parte_locked') throw e;", a: '', cae: '⑤ la red se va' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "if (!r || !r.checklist) throw", a: 'if (false) throw', cae: '⑤ la red se va' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'for (const fn of [...oyentesDeRechazos])', a: 'for (const fn of [])', cae: '⑥ otra persona contestó' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (firma.lista) cuerpo.lista = firma.lista;', a: '', cae: '① unas guardadas' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (listaDeLoQueSeEnsena) cuerpo.lista = listaDeLoQueSeEnsena;', a: '', cae: '① unas guardadas' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '...(o.soloFaltaLaLista === true ? { aviso: TEXTOS.listaSinGuardarAlFirmar } : {}),', a: '', cae: '① unas guardadas' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'o.hayCambioSinGuardar === true && !o.soloFaltaLaLista) }));', a: 'false) }));', cae: '⑩ con otra cosa del parte' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "=== huellaQueSeVio(huella) ? huellaDelParte(parte) : '';", a: "? huellaDelParte(parte) : '';", cae: '⑦ la oficina cambia' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'if (!vista.ok || dice(vista.valor) !== dice(hay)) return null;', a: '', cae: '⑦ nunca se sella' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (perdido && o.visita) o.visita.listaSinGuardar = true;', a: '', cae: '⑬ una firma entra' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '{ huella: CON_LISTA + cuerpo.huella }', a: '{}', cae: '⑭ una pestaña' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (firma.lista) cuerpo.huella = huellaDeLaCola(firma.huella);', a: '', cae: '① unas guardadas' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '? huella.slice(CON_LISTA.length) : huella);', a: "? huella.slice(CON_LISTA.length) : '');", cae: '⑭ una firma guardada' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'window.apuntarEnLaCopia(parteId, r).catch(function () {});', a: '', cae: '⑮ las respuestas suben' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '    soltarLosRechazos();\n\n    var parte;', a: '\n    var parte;', cae: '⑯ al repintar' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      soltarLosRechazos(); // dos repintados a la vez', a: '      // dos repintados a la vez', cae: '⑯ al repintar' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'await enOrdenDelParte(parte, ponerseAlDia);', a: 'await ponerseAlDia();', cae: '⑰ se rechaza mientras' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (deLaLista) porRepetir.parentNode', a: 'if (false) porRepetir.parentNode', cae: '⑬ una firma entra' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'r.puntoId, r.elementoId, r.resultado, r.nota, r.fotos', a: 'r.puntoId, r.elementoId, r.resultado, r.fotos', cae: '⑦ la oficina cambia la nota' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'r.nota, r.fotos.map((f) => [f.id, f.sha256])]', a: 'r.nota]', cae: '⑦ la oficina cambia la foto' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '|| e.status === 400', a: '', cae: '⑥ una foto que ya no está' },
  { fichero: 'public/dashboard/js/parteLista.js', de: '    copiarAlMovil(parteId, m);\n    if (!vista) {', a: '    if (!vista) {', cae: '④ se cierra YaQu' },
  // SCRUM-307t9
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (vista && !vista.sigueEnPantalla()) vista = null;', a: '', cae: '⑲ las respuestas suben con otro parte' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: `        if (hayPadDeFirmaAbierto()) { subioConElPadAbierto = true; return; }
        if (sigueEnPantalla())`, a: '        if (sigueEnPantalla())', cae: '⑳ el pad se abre mientras' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (hayPadDeFirmaAbierto()) subioConElPadAbierto = true; // y se vuelve', a: '// y se vuelve', cae: '㉓ una firma entra y' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: `      if (hayPadDeFirmaAbierto()) { subioConElPadAbierto = true; return; }
      laRechazo = false;`, a: '      laRechazo = false;', cae: '㉑ el pad se abre mientras se lee' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: `        if (hayPadDeFirmaAbierto()) { subioConElPadAbierto = true; return; }
        // Detrás`, a: '        // Detrás', cae: '㉒ con el pad ya abierto' },
];

const copia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const esperar = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === String(v)));

// ═══ LA RUTA, SOBRE UNA BASE DOBLADA ═══════════════════════════════════════════════════════════
const PUNTOS = ['red', 'bateria', 'sirena'];
const ITEMS = PUNTOS.map((id) => ({ id, seccion: 'Alimentación', texto: `Punto ${id}`, ambito: 'instalacion' }));
const parteNuevo = () => ({
  id: 7, merchantId: MERCHANT, jobId: null, customerId: 9, numero: 'PT-7', fecha: '2026-12-28T08:00:00.000Z', obra: 'Garaje', referencia: null, entrada: null,
  salida: null, desplazamientos: null, kilometros: null, tecnicos: ['Teo'], tipo: 'mantenimiento', lineas: [], notas: null, estado: 'borrador', invoiceId: null,
  queHayQueHacerPropio: [], firmadoAt: null, firmadoPorNombre: null, firmadoPorCalidad: null, signatureUrl: null, firmadoTecnicoAt: null, firmadoTecnicoNombre: null,
  signatureTecnicoUrl: null, contenidoHash: null, contenidoVersion: null,
  checklist: {
    lista: { id: 3, nombre: 'Revisión', version: 1, norma: null, fechaNorma: null, items: ITEMS }, instalacion: null, elementos: [],
    casillas: PUNTOS.map((puntoId) => ({ puntoId, elementoId: null })), respuestas: [], piezas: [],
  },
});
const base = { fila: parteNuevo() };
const modelo = {
  findFirst: async ({ where }) => (where.id === base.fila.id && where.merchantId === base.fila.merchantId ? copia(base.fila) : null),
  findMany: async () => [copia(base.fila)],
  update: async ({ where, data }) => {
    for (const [k, v] of Object.entries(where)) {
      const quiere = v && v.equals ? v.equals : v;
      if (JSON.stringify(base.fila[k] ?? null) !== JSON.stringify(quiere ?? null)) throw Object.assign(new Error('no casa'), { code: 'P2025' });
    }
    Object.assign(base.fila, copia(data));
    return copia(base.fila);
  },
};
inyectarBase({
  'parteTrabajo.findFirst': modelo.findFirst, 'parteTrabajo.findMany': modelo.findMany, 'parteTrabajo.update': modelo.update,
  $queryRaw: async () => [], 'job.updateMany': async () => ({ count: 0 }), // la revisión ya estaba completa: su fecha es de otras pruebas
  'customer.findFirst': async () => ({ id: 9, name: 'Cliente' }),
  'merchant.findUnique': async () => ({ id: MERCHANT, country: 'ES', timezone: 'Europe/Madrid', flags: {} }),
  'attachment.findMany': async ({ where }) => (where.id ? where.id.in : [1, 2]).filter((id) => !base.sinFoto || id !== base.sinFoto).map((id) => ({ id, data: Buffer.from(`foto ${id}`) })),
}, [RUTAS]);
const llave = createRequire(import.meta.url)('../dist/core/db/prisma.js');
const doblada = llave.prisma;
const transaccion = async (fn) => {
  const antes = copia(base.fila);
  try { return await fn(new Proxy(doblada, { get: (t, k) => (k === 'parteTrabajo' ? modelo : t[k]) })); } catch (e) { base.fila = antes; throw e; }
};
llave.prisma = new Proxy(doblada, { get: (t, k) => (k === '$transaction' ? transaccion : t[k]) });
const router = moduloDeDist(RUTAS).default;

const salidas = []; // [método, ruta, estado] de lo que ha llegado a la ruta
async function ruta(url, o = {}) {
  const m = /^\/admin\/partes\/(\d+)(\/[a-z-]+)?$/.exec(url);
  const metodo = (o.method || 'GET').toLowerCase();
  const capa = m && router.stack.find((x) => x.route && x.route.path === `/:id${m[2] || ''}` && x.route.methods[metodo]);
  if (!capa) return [];
  const r = { status: 200, data: undefined };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = copia(j); return res; }, setHeader() {} };
  const callar = console.error; console.error = (...a) => { r.queja = a.join(' '); };
  try { await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: m[1] }, body: o.body ? JSON.parse(o.body) : {}, headers: {} }), res); } finally { console.error = callar; }
  assert.ok(r.status < 500, `CIEGO: ${metodo} ${url} → ${r.status} ${r.queja}`);
  if (metodo !== 'get') salidas.push([metodo, m[2] || '', r.status]);
  if (r.status >= 400) throw Object.assign(new Error(`API ${r.status}`), { status: r.status, code: r.data.error, data: r.data });
  return r.data;
}
const sinRed = () => Object.assign(new Error('red'), { sinRed: true });

// ═══ UN MÓVIL ══════════════════════════════════════════════════════════════════════════════════
async function abrir(movil = {}) {
  movil.almacen ||= {}; movil.cola ||= new Map(); movil.rechazos ||= new Map();
  const b = cargarDashboard(RAIZ);
  const G = b.ctx.GUARDADO;
  const pedir = async (url, o = {}) => {
    if (movil.sinRed || (movil.alPedir && movil.alPedir(url, o) === 'corta')) throw sinRed();
    if (movil.portal && o.method === 'PATCH') return '<html>Acepta las condiciones</html>';
    return ruta(url, o);
  };
  Object.assign(b.ctx, {
    localStorage: { getItem: (k) => (k in movil.almacen ? movil.almacen[k] : null), setItem: (k, v) => { movil.almacen[k] = String(v); }, removeItem: (k) => { delete movil.almacen[k]; } },
    leerFirmasPendientes: async () => ({ estado: G, firmas: copia([...movil.cola.values()]) }),
    guardarFirmaPendiente: async (f) => { movil.cola.set(f.claveIdempotencia, copia(f)); return { estado: G }; },
    quitarFirmaPendiente: async (k) => { movil.cola.delete(k); return { estado: G }; },
    guardarRechazoDeFirma: async (r) => { movil.rechazos.set(r.clave, copia(r)); return { estado: G }; },
    leerRechazosDeFirma: async () => ({ estado: G, rechazos: [...movil.rechazos.values()] }),
    olvidarRechazoDeFirma: async (k) => { movil.rechazos.delete(k); return { estado: G }; },
    hayEspacioParaOtraFirma: async () => ({ estado: 'hay' }), confirm: () => true, apiRequest: pedir,
    guardarCopiaDeParte: async (p) => { movil.copia = copia(p); },
    apuntarEnLaCopia: async (id, r) => { if (movil.copia && r.huellaDeAntes === movil.copia.huella) Object.assign(movil.copia, copia({ checklist: r.checklist, huella: r.huella })); },
    leerCopiaDeParte: async () => ({ estado: G, copia: movil.copia ? { parte: copia(movil.copia), guardadaEn: Date.now() } : null }),
  });
  const { alRechazarseFirmas } = b.ctx;
  const escuchan = new Set();
  b.ctx.alRechazarseFirmas = (fn) => { escuchan.add(fn); const dejar = alRechazarseFirmas(fn); return () => { escuchan.delete(fn); dejar(); }; };
  const pedirLaFicha = async (url, o = {}) => {
    if (movil.antesDeMandar) await movil.antesDeMandar(o);
    const r = await pedir(url, o);
    if (movil.antesDeEntregar) await movil.antesDeEntregar(o);
    return r;
  };
  const relojes = [];
  b.ctx.setInterval = (f, ms) => { relojes.push({ f, ms }); return relojes.length; };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const pads = [];
  const m = {
    b, c, movil, pads, escuchan,
    T: b.ctx.PARTE_TEXTOS,
    async pintar() { await b.ctx.renderParteDetailView(c, 7, { apiRequest: pedirLaFicha, abrirPad: (p) => pads.push(p) }); await esperar(); },
    async marcar(k, valor) {
      const radios = todos(con(c, 'data-lista-casilla', `${k}/`)[0]).filter((x) => attr(x, 'type') === 'radio');
      radios.forEach((x) => { x.checked = attr(x, 'value') === valor; });
      radios.find((x) => x.checked).disparar('change');
      await esperar();
    },
    /** Firma y devuelve lo que dice el pad al fallar, o `null` si ha entrado. */
    async firmar(quien) {
      con(c, quien === 'cliente' ? 'data-parte-firmar' : 'data-parte-firmar-tecnico')[0].disparar('click');
      await esperar();
      const pad = pads.at(-1);
      assert.ok(pad, `🔴 el pad no se ha abierto: ${m.aviso()}`);
      try { await pad.onConfirm(firmaDePrueba(quien), { firmadoPorNombre: quien, ...(quien === 'cliente' ? { firmadoPorCalidad: 'el_propio_cliente' } : {}) }); return null; } catch (e) { return e.message; } finally { pad.onClose({ confirmada: false }); await esperar(); }
    },
    aviso: () => con(c, 'data-parte-firma-rechazada').map((x) => x.textContent)[0] || null,
    cuenta: () => pads.at(-1).albaran.datos.find((d) => d.rotulo === 'Revisión').valor,
    /** Lo que la lista hace sola cada poco si algo no subió. */
    reintentarLaLista: () => relojes.filter((r) => r.ms === 30000).forEach((r) => r.f()),
    /** Vuelve la red: la cola se vacía, como al recibir `online`. */
    async vuelveLaRed() { movil.sinRed = false; await b.ctx.drenarSiNoSeEstaDrenando(); await esperar(); },
  };
  if (!movil.cerrado) await m.pintar();
  return m;
}
const dicho = () => Object.fromEntries(base.fila.checklist.respuestas.map((r) => [r.puntoId, r.resultado]));
const TODO = { red: 'bien', bateria: 'bien', sirena: 'bien' };
const NO_HACE_FALTA = /No hace falta volver a firmar/;
const RUTA_DE = { tecnico: '/firmar-tecnico', cliente: '/firmar' };
const CAMPO_DE = { tecnico: 'firmadoTecnicoAt', cliente: 'firmadoAt' };
function empezar() { base.fila = parteNuevo(); salidas.length = 0; }
/** Un punto guardado con red y los otros dos, y la firma, sin ella. */
async function contestadoAMedias(quien, movil = {}) {
  empezar();
  const m = await abrir(movil);
  await m.marcar('red', 'bien');
  movil.sinRed = true;
  await m.marcar('bateria', 'bien');
  await m.marcar('sirena', 'bien');
  salidas.length = 0;
  const dice = quien ? await m.firmar(quien) : null;
  return { m, dice };
}
function sinSellar() {
  assert.deepEqual([base.fila.firmadoAt, base.fila.firmadoTecnicoAt, base.fila.contenidoHash, base.fila.estado], [null, null, null, 'borrador'], '🔴 ha quedado firmado algo que no se vio');
}

async function firmaYEntra(quien) {
  const { m, dice } = await contestadoAMedias(quien);
  assert.match(m.cuenta(), /3 bien.*0 sin contestar/, 'el pad cuenta lo que se ve');
  assert.equal(m.pads[0].albaran.aviso, m.T.listaSinGuardarAlFirmar);
  assert.match(dice, NO_HACE_FALTA);
  await m.vuelveLaRed();
  assert.deepEqual(salidas.slice(0, 2), [['patch', '', 200], ['post', RUTA_DE[quien], 200]], 'primero las respuestas, después la firma');
  assert.deepEqual(dicho(), TODO);
  assert.ok(base.fila[CAMPO_DE[quien]]);
  assert.equal(m.movil.cola.size, 0);
  assert.equal(m.movil.almacen.yaqu_parte_lista_7, undefined);
}
test('2198ae ① unas guardadas y otras no: firma el técnico sin red y entra al volver, con lo que se vio', () => firmaYEntra('tecnico'));
test('2198ae ① unas guardadas y otras no: firma el cliente sin red y entra al volver, con lo que se vio', () => firmaYEntra('cliente'));

test('2198ae ② todo sin subir: no es un parte vacío, y se firma', async () => {
  empezar();
  const m = await abrir({});
  assert.equal(con(m.c, 'data-parte-firma-en-espera').length, 2, 'CONTROL: sin nada, firmar no es el siguiente paso');
  m.movil.sinRed = true;
  await m.firmar('tecnico').catch(() => {});
  assert.deepEqual([m.pads.length, m.aviso()], [0, m.T.parteVacioNoSeFirma], 'CONTROL: vacío de verdad no abre el pad');
  for (const k of PUNTOS) await m.marcar(k, 'bien');
  assert.equal(con(m.c, 'data-parte-firma-en-espera').length, 0);
  assert.match(await m.firmar('tecnico'), NO_HACE_FALTA);
  await m.vuelveLaRed();
  assert.deepEqual(dicho(), TODO);
  assert.ok(base.fila.firmadoTecnicoAt);
});

test('2198ae ③ las dos firmas sin red: entran las dos, con el mismo sello', async () => {
  const { m } = await contestadoAMedias('tecnico');
  assert.match(await m.firmar('cliente'), NO_HACE_FALTA);
  await m.vuelveLaRed();
  assert.ok(base.fila.firmadoTecnicoAt && base.fila.firmadoAt);
  assert.equal(m.movil.rechazos.size, 0);
  assert.equal(m.movil.cola.size, 0);
});

test('2198ae ④ se cierra YaQu con la cola llena: al abrir, sin entrar en el parte, sube todo', async () => {
  const { m } = await contestadoAMedias('cliente');
  const otra = await abrir(Object.assign(m.movil, { cerrado: true, sinRed: false }));
  await otra.vuelveLaRed();
  assert.deepEqual(dicho(), TODO);
  assert.ok(base.fila.firmadoAt);
  assert.equal(m.movil.almacen.yaqu_parte_lista_7, undefined, 'ya no queda nada por subir: «Salir» no pregunta');
  // Y al abrirlo no dice que algo se quedó fuera, aunque la copia siguiera en el móvil.
  m.movil.almacen.yaqu_parte_lista_7 = JSON.stringify({ guardadoEn: Date.now(), cambios: { 'sirena/': { puntoId: 'sirena', elementoId: null, resultado: 'bien', nota: null, fotos: [], antes: null } } });
  const tercera = await abrir(Object.assign(m.movil, { cerrado: false }));
  assert.equal(con(tercera.c, 'data-parte-lista').length, 1, 'SUELO');
  assert.equal(con(tercera.c, 'data-lista-aviso').length, 0);
});

test('2198ae ⑤ la red se va entre las respuestas y la firma, o contesta otro: no se pierde nada y no se firma dos veces', async () => {
  const { m } = await contestadoAMedias('tecnico');
  // Ni red ni nuestro servidor: la firma espera.
  m.movil.sinRed = false; m.movil.portal = true;
  await m.vuelveLaRed();
  sinSellar(); assert.equal(m.movil.cola.size, 1);
  m.movil.portal = false; m.movil.alPedir = (u, o) => (o.method === 'PATCH' ? 'corta' : null);
  await m.vuelveLaRed();
  sinSellar(); assert.equal(m.movil.cola.size, 1);
  // Entran las respuestas y se corta en la firma. La app se cierra ahí.
  m.movil.alPedir = (u, o) => (/firmar/.test(u) ? 'corta' : null);
  await m.vuelveLaRed();
  assert.deepEqual(dicho(), TODO); sinSellar(); assert.equal(m.movil.cola.size, 1);
  m.movil.alPedir = null;
  const otra = await abrir(m.movil);
  await otra.vuelveLaRed();
  assert.ok(base.fila.firmadoTecnicoAt);
  assert.equal(m.movil.rechazos.size, 0);
});

test('2198ae ⑥ otra persona contestó ese punto de otra forma: la firma no sube, la ficha lo dice y se puede firmar otra vez', async () => {
  const { m } = await contestadoAMedias('tecnico');
  await ruta('/admin/partes/7', { method: 'PATCH', body: JSON.stringify({ checklist: { respuestas: [{ puntoId: 'sirena', elementoId: null, resultado: 'mal', nota: 'No suena', fotos: [], antes: null }] } }) });
  salidas.length = 0;
  await m.vuelveLaRed();
  assert.equal(salidas.filter((s) => s[0] === 'post').length, 0, '🔴 la firma ha subido a ciegas');
  sinSellar();
  assert.equal(m.aviso(), m.T.firmaRechazada);
  assert.equal(con(m.c, 'data-parte-firma-guardada').length, 0, 'ya no dice que está guardada en el móvil');
  assert.equal(m.movil.cola.size, 0);
  con(m.c, 'data-lista-elegir', 'suya')[0].click(); await esperar();
  assert.equal(await m.firmar('tecnico'), null);
  assert.equal(dicho().sirena, 'mal');
  assert.equal(m.aviso(), null);
});

test('2198ae ⑥ una foto que ya no está: la firma no se queda dando vueltas, y se dice', async () => {
  empezar();
  const almacen = { yaqu_parte_lista_7: JSON.stringify({ guardadoEn: Date.now(), cambios: { 'red/': { puntoId: 'red', elementoId: null, resultado: 'bien', nota: null, fotos: [2], antes: null } } }) };
  const m = await abrir({ almacen, alPedir: (u, o) => (o.method ? 'corta' : null) });
  assert.match(await m.firmar('tecnico'), NO_HACE_FALTA);
  base.sinFoto = 2; m.movil.alPedir = null;
  try { await m.vuelveLaRed(); } finally { base.sinFoto = null; }
  assert.deepEqual(salidas.filter((s) => s[0] === 'post'), []);
  assert.ok(salidas.some((s) => s[0] === 'patch' && s[2] === 400), 'SUELO: YaQu no admite la foto');
  sinSellar();
  assert.equal(m.movil.cola.size, 0);
  assert.equal(m.aviso(), m.T.firmaRechazada);
});

test('2198ae ⑱ con el pad abierto no se repinta debajo: el rechazo se dice al cerrarlo', async () => {
  const { m } = await contestadoAMedias('tecnico');
  await ruta('/admin/partes/7', { method: 'PATCH', body: JSON.stringify({ notas: 'De la oficina' }) });
  con(m.c, 'data-parte-firmar')[0].disparar('click'); await esperar();
  assert.equal(m.pads.length, 2, 'SUELO: el pad del cliente está abierto');
  const pad = m.b.mk('p'); pad.setAttribute('data-sp-aviso', '1'); m.b.ctx.document.body.appendChild(pad);
  const ficha = con(m.c, 'data-parte-firmas')[0];
  await m.vuelveLaRed();
  assert.equal(m.movil.cola.size, 0);
  assert.equal(con(m.c, 'data-parte-firmas')[0], ficha, '🔴 la ficha se ha repintado debajo de quien firma');
  pad.remove(); m.pads.at(-1).onClose({ confirmada: false }); await esperar();
  assert.equal(m.aviso(), m.T.firmaRechazada);
});

const CAMBIOS = {
  'otro punto': { checklist: { respuestas: [{ puntoId: 'red', elementoId: null, resultado: 'no_aplica', nota: null, fotos: [], antes: { resultado: 'bien', nota: null, fotos: [] } }] } },
  'la nota de un punto': { checklist: { respuestas: [{ puntoId: 'red', elementoId: null, resultado: 'bien', nota: 'De la oficina', fotos: [], antes: { resultado: 'bien', nota: null, fotos: [] } }] } },
  'la foto de un punto': { checklist: { respuestas: [{ puntoId: 'red', elementoId: null, resultado: 'bien', nota: null, fotos: [1], antes: { resultado: 'bien', nota: null, fotos: [] } }] } },
  'una pieza': { checklist: { respuestas: [], piezas: [{ elementoId: null, descripcion: 'Batería', cantidad: 1 }], piezasAntes: [] } },
  'las notas': { notas: 'De la oficina' },
  'las líneas': { lineas: [{ bloque: 'materiales', unds: 1, descripcion: 'Batería' }] },
};
async function laOficinaCambia(que) {
  const { m } = await contestadoAMedias('cliente');
  await ruta('/admin/partes/7', { method: 'PATCH', body: JSON.stringify(CAMBIOS[que]) });
  salidas.length = 0;
  await m.vuelveLaRed();
  assert.ok(salidas.some((s) => s[0] === 'post' && s[2] === 409), JSON.stringify(salidas));
  sinSellar();
  assert.equal(m.aviso(), m.T.firmaRechazada);
}
test('2198ae ⑦ la oficina cambia otro punto mientras: 409 y no se firma', () => laOficinaCambia('otro punto'));
test('2198ae ⑦ la oficina cambia la nota de un punto mientras: 409 y no se firma', () => laOficinaCambia('la nota de un punto'));
test('2198ae ⑦ la oficina cambia la foto de un punto mientras: 409 y no se firma', () => laOficinaCambia('la foto de un punto'));
test('2198ae ⑦ la oficina cambia una pieza mientras: 409 y no se firma', () => laOficinaCambia('una pieza'));
test('2198ae ⑦ la oficina cambia las notas mientras: 409 y no se firma', () => laOficinaCambia('las notas'));
test('2198ae ⑦ la oficina cambia las líneas mientras: 409 y no se firma', () => laOficinaCambia('las líneas'));

test('2198ae ⑦ nunca se sella lo que no se vio: la ruta, con cada pieza de la prueba cambiada', async () => {
  const { m } = await contestadoAMedias('tecnico');
  const { lista, signatureData } = [...m.movil.cola.values()][0];
  const { huella } = await ruta('/admin/partes/7'); // la de antes de subir
  const firmar = (q, extra) => ruta(`/admin/partes/7${q}`, { method: 'POST', body: JSON.stringify({ signatureData, firmadoTecnicoNombre: 'Teo', firmadoPorNombre: 'Ana', firmadoPorCalidad: 'el_propio_cliente', huella, ...extra }) })
    .then(() => 'firmado', (e) => e.code);
  const viaja = { antes: lista.antes, vista: lista.vista };
  const sinSirena = { ...lista.vista, respuestas: lista.vista.respuestas.slice(0, 2) };
  for (const q of ['/firmar', '/firmar-tecnico']) {
    // Las respuestas aún no han llegado: la huella sola casaría, y se sellaría sin ellas.
    assert.equal(await firmar(q, { lista: viaja }), 'parte_cambiado', `${q} antes de subir`);
    sinSellar();
  }
  await ruta('/admin/partes/7', { method: 'PATCH', body: JSON.stringify({ checklist: lista.sube }) });
  for (const q of ['/firmar', '/firmar-tecnico']) {
    for (const [que, extra] of Object.entries({
      'sin decir la lista': {}, 'enseñó menos': { lista: { ...viaja, vista: sinSirena } }, 'partía de otra lista': { lista: { ...viaja, antes: lista.vista } },
      'otra huella': { lista: viaja, huella: 'x' }, 'sin huella': { lista: viaja, huella: undefined }, 'lista rota': { lista: { antes: 1, vista: null } }, 'lista vacía': { lista: null },
    })) {
      assert.equal(await firmar(q, extra), 'parte_cambiado', `${q} ${que}`);
      sinSellar();
    }
  }
  assert.equal(await firmar('/firmar-tecnico', { lista: viaja }), 'firmado', 'CONTROL');
  assert.equal(await firmar('/firmar', { lista: viaja }), 'firmado', 'CONTROL');
});

test('2198ae ⑧ lo que se cambia después de firmar no entra en esa firma, y no se borra del móvil sin decirlo', async () => {
  const { m } = await contestadoAMedias('tecnico');
  await m.marcar('sirena', 'no_aplica');
  await m.vuelveLaRed();
  assert.equal(dicho().sirena, 'bien', 'vale lo que se firmó');
  assert.ok(base.fila.firmadoTecnicoAt);
  assert.match(con(m.c, 'data-lista-aviso').map((x) => x.textContent).join(), /firmado/);
});

test('2198ae ⑨ un punto por elegir no va en la firma: el pad dice lo de YaQu y avisa', async () => {
  empezar();
  const m = await abrir({});
  m.movil.sinRed = true;
  await m.marcar('red', 'bien'); await m.marcar('sirena', 'bien');
  await ruta('/admin/partes/7', { method: 'PATCH', body: JSON.stringify({ checklist: { respuestas: [{ puntoId: 'sirena', elementoId: null, resultado: 'mal', nota: 'No suena', fotos: [], antes: null }] } }) });
  m.movil.sinRed = false; await m.pintar();
  assert.equal(con(m.c, 'data-lista-elegir').length, 2, 'SUELO: hay que elegir');
  m.movil.sinRed = true;
  await m.marcar('bateria', 'bien');
  await m.firmar('tecnico');
  assert.match(m.cuenta(), /2 bien.*1 mal.*0 sin/);
  assert.equal(m.pads.at(-1).albaran.aviso, m.T.cambioSinGuardarAlFirmar);
});

test('2198ae ⑩ con otra cosa del parte sin subir no se promete que valga; sin lista, todo sigue igual', async () => {
  const { m } = await contestadoAMedias(null);
  const notas = con(m.c, 'data-parte-campo', 'notas')[0];
  notas.value = 'Sin red'; notas.disparar('change'); await esperar();
  const dice = await m.firmar('tecnico');
  assert.equal(m.pads[0].albaran.aviso, m.T.cambioSinGuardarAlFirmar);
  assert.doesNotMatch(dice, NO_HACE_FALTA);
  assert.match(dice, /guardada en este móvil/);
  // Un parte corriente, sin red: ni `lista` ni otro mensaje.
  empezar(); base.fila.checklist = null; base.fila.lineas = [{ id: 'l1', bloque: 'materiales', unds: 1, descripcion: 'Cable' }];
  const n = await abrir({});
  n.movil.sinRed = true;
  assert.match(await n.firmar('cliente'), NO_HACE_FALTA);
  assert.equal('lista' in [...n.movil.cola.values()][0], false);
  await n.vuelveLaRed();
  assert.deepEqual(salidas, [['post', '/firmar', 200]]);
});

test('2198ae ⑪ con red y todo guardado, la firma viaja como siempre', async () => {
  empezar();
  const m = await abrir({});
  for (const k of PUNTOS) await m.marcar(k, 'bien');
  salidas.length = 0;
  assert.equal(await m.firmar('tecnico'), null);
  assert.equal(m.pads[0].albaran.aviso, '');
  assert.deepEqual(salidas, [['post', '/firmar-tecnico', 200]]);
});

test('2198ae ⑫ piezas repetidas y fotos quitadas y puestas: lo que queda es lo que se vio', async () => {
  empezar();
  base.fila.checklist.piezas = [{ elementoId: null, descripcion: 'Pila', cantidad: 1 }, { elementoId: null, descripcion: 'Cable', cantidad: 2 }];
  const guardar = (r) => ruta('/admin/partes/7', { method: 'PATCH', body: JSON.stringify({ checklist: { respuestas: [r] } }) });
  await guardar({ puntoId: 'red', elementoId: null, resultado: 'bien', nota: null, fotos: [1], antes: null });
  const almacen = { yaqu_parte_lista_7: JSON.stringify({ guardadoEn: Date.now(),
    cambios: { 'red/': { puntoId: 'red', elementoId: null, resultado: 'mal', nota: ' Suelto ', fotos: [2], antes: { resultado: 'bien', nota: null, fotos: [1] } } },
    piezas: [...base.fila.checklist.piezas, { elementoId: null, descripcion: 'Pila', cantidad: 1 }], piezasAntes: base.fila.checklist.piezas }) };
  const movil = { almacen, alPedir: (u, o) => (o.method ? 'corta' : null) };
  const m = await abrir(movil);
  assert.match(await m.firmar('tecnico'), NO_HACE_FALTA);
  movil.alPedir = null;
  await m.vuelveLaRed();
  assert.ok(base.fila.firmadoTecnicoAt, JSON.stringify(salidas));
  assert.deepEqual(base.fila.checklist.respuestas[0].fotos.map((f) => f.id), [2]);
  assert.equal(base.fila.checklist.piezas.length, 3);
});

test('2198ae ⑬ una firma entra y la otra se rechaza en la misma pasada: quedan los dos avisos', async () => {
  empezar();
  const m = await abrir({});
  m.movil.sinRed = true;
  for (const k of PUNTOS) await m.marcar(k, 'bien');
  await m.firmar('tecnico');
  await m.marcar('sirena', 'mal');
  await m.firmar('cliente');
  await m.vuelveLaRed();
  assert.ok(base.fila.firmadoTecnicoAt);
  assert.equal(base.fila.firmadoAt, null);
  assert.equal(dicho().sirena, 'bien', 'vale lo que firmó el técnico');
  const noGuardado = () => con(m.c, 'data-lista-aviso').map((x) => x.textContent);
  assert.deepEqual(noGuardado(), [m.b.ctx.PARTE_LISTA_TEXTOS.yaFirmado]);
  assert.deepEqual(con(m.c, 'data-parte-firma-rechazada').map((x) => x.textContent), [m.T.firmaRechazada]);
  assert.equal(con(con(m.c, 'data-parte-firmas')[0], 'data-lista-aviso').length, 1, 'junto al de la firma, que es lo que se ve');
  // Al salir y volver a entrar ya no hay nada que decir de la lista.
  await m.pintar();
  assert.deepEqual(noGuardado(), []);
});

test('2198ae ⑭ una pestaña con el YaQu de antes no sella menos de lo que se enseñó', async () => {
  const { m } = await contestadoAMedias('cliente');
  const f = [...m.movil.cola.values()][0];
  // Lo que mandaba: los campos de siempre, con la huella tal como está guardada. Ni lista ni respuestas.
  const antes = { signatureData: f.signatureData, firmadoPorNombre: f.firmadoPorNombre, firmadoPorCalidad: f.firmadoPorCalidad, huella: f.huella };
  await assert.rejects(ruta('/admin/partes/7/firmar', { method: 'POST', body: JSON.stringify(antes) }), { code: 'parte_cambiado' });
  sinSellar();
});

test('2198ae ⑭ una firma guardada con la huella sin marcar sigue subiendo; sin lista, la huella no se toca', async () => {
  const { m } = await contestadoAMedias('cliente');
  const [clave, f] = [...m.movil.cola.entries()][0];
  m.movil.cola.set(clave, { ...f, huella: f.huella.replace(/^con-lista:/, '') });
  await m.vuelveLaRed();
  assert.ok(base.fila.firmadoAt, JSON.stringify(salidas));
  empezar(); base.fila.checklist = null; base.fila.lineas = [{ id: 'l1', bloque: 'materiales', unds: 1, descripcion: 'Cable' }];
  const n = await abrir({});
  const { huella } = await ruta('/admin/partes/7');
  n.movil.sinRed = true;
  await n.firmar('cliente');
  assert.equal([...n.movil.cola.values()][0].huella, huella);
});

test('2198ae ⑮ las respuestas suben con la ficha cerrada y se corta la firma: al abrir sin red, contestado', async () => {
  const { m } = await contestadoAMedias('cliente');
  const otra = await abrir(Object.assign(m.movil, { cerrado: true, sinRed: false, alPedir: (u, o) => (/firmar/.test(u) ? 'corta' : null) }));
  await otra.vuelveLaRed();
  assert.deepEqual(dicho(), TODO); sinSellar();
  const tercera = await abrir(Object.assign(m.movil, { cerrado: false, sinRed: true, alPedir: null }));
  assert.equal(con(tercera.c, 'data-lista-faltan')[0].textContent, tercera.b.ctx.PARTE_LISTA_TEXTOS.todoContestado);
  await tercera.vuelveLaRed();
  assert.ok(base.fila.firmadoAt);
});

test('2198ae ⑰ se rechaza mientras la lista está subiendo: la ficha enseña lo que ha entrado', async () => {
  const { m } = await contestadoAMedias('tecnico');
  await ruta('/admin/partes/7', { method: 'PATCH', body: JSON.stringify({ checklist: { respuestas: [{ puntoId: 'sirena', elementoId: null, resultado: 'mal', nota: 'No suena', fotos: [], antes: null }] } }) });
  // Lo de la lista tarda en salir, y lo que se lee del parte tarda en llegar.
  m.movil.antesDeMandar = (o) => (o.method === 'PATCH' ? esperar(60) : null);
  m.movil.antesDeEntregar = (o) => (o.method ? null : esperar(400));
  m.movil.sinRed = false;
  m.reintentarLaLista();
  await m.vuelveLaRed();
  await esperar(900);
  assert.equal(dicho().bateria, 'bien', 'SUELO: la lista ha subido lo que no chocaba');
  assert.equal(m.aviso(), m.T.firmaRechazada);
  const marcado = todos(con(m.c, 'data-lista-casilla', 'bateria/')[0]).filter((x) => attr(x, 'type') === 'radio' && attr(x, 'checked') !== null);
  assert.deepEqual(marcado.map((x) => attr(x, 'value')), ['bien'], '🔴 enseña sin contestar un punto que ya está en YaQu');
});

test('2198ae ⑯ al repintar se deja de escuchar: solo oye la ficha que se ve', async () => {
  empezar();
  const m = await abrir({});
  for (let i = 0; i < 3; i++) await m.pintar();
  assert.equal(m.escuchan.size, 1);
  await Promise.all([m.pintar(), m.pintar()]);
  assert.equal(m.escuchan.size, 1, 'dos repintados a la vez');
  Object.assign(base.fila, { firmadoAt: new Date().toISOString(), firmadoTecnicoAt: new Date().toISOString(), estado: 'firmado' });
  await m.pintar();
  assert.equal(m.escuchan.size, 0, 'con las dos firmas no hay nada que oír');
});

// SCRUM-307t9 · dos casos que pidió la segunda revisión de SCRUM-2198ae.
test('2198ae ⑲ las respuestas suben con otro parte delante, vacío: no se le activan las firmas, y el primero queda contestado', async () => {
  const { m } = await contestadoAMedias('cliente');
  // Otro parte sin nada apuntado, en el mismo sitio de la pantalla: lo pinta `renderParte`.
  m.b.ctx.renderParte(m.c, { ...copia(base.fila), id: 8, checklist: undefined, lineas: [], puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null } });
  const enEspera = () => con(m.c, 'data-parte-firma-en-espera').length;
  const habia = enEspera();
  assert.ok(habia > 0, 'SUELO: las firmas del otro parte están en espera');
  m.movil.alPedir = (u) => (/firmar/.test(u) ? 'corta' : null);
  await m.vuelveLaRed();
  assert.deepEqual(dicho(), TODO); sinSellar();
  assert.equal(enEspera(), habia, '🔴 un parte vacío ha pasado a poder firmarse');
  m.movil.sinRed = true;
  await m.pintar();
  assert.equal(con(m.c, 'data-lista-faltan')[0].textContent, m.b.ctx.PARTE_LISTA_TEXTOS.todoContestado);
});

test('2198ae ⑳ el pad se abre mientras se espera a leer el parte: no se repinta debajo, y el rechazo se dice al cerrarlo', async () => {
  const { m } = await contestadoAMedias('tecnico');
  await ruta('/admin/partes/7', { method: 'PATCH', body: JSON.stringify({ notas: 'De la oficina' }) });
  const ficha = con(m.c, 'data-parte-firmas')[0];
  let soltar;
  let leyendo = false;
  m.movil.antesDeEntregar = (o) => (o.method || leyendo ? null : new Promise((r) => { leyendo = true; soltar = r; }));
  await m.vuelveLaRed();
  assert.ok(leyendo, 'SUELO: la ficha está releyendo el parte');
  const pad = m.b.mk('p'); pad.setAttribute('data-sp-aviso', '1'); m.b.ctx.document.body.appendChild(pad);
  soltar(); await esperar();
  assert.equal(con(m.c, 'data-parte-firmas')[0], ficha, '🔴 la ficha se ha repintado debajo de quien firma');
  pad.remove(); m.pads.at(-1).onClose({ confirmada: false }); await esperar();
  assert.equal(m.aviso(), m.T.firmaRechazada);
});

// SCRUM-307t9 · si lo que falla es leer el parte, el rechazo se dice igual al cerrar el recuadro.
test('2198ae ㉑ el pad se abre mientras se lee el parte y esa lectura falla: el rechazo se dice al cerrarlo', async () => {
  const { m } = await contestadoAMedias('tecnico');
  await ruta('/admin/partes/7', { method: 'PATCH', body: JSON.stringify({ notas: 'De la oficina' }) });
  const cortar = []; // la ficha puede leerlo más de una vez: se cortan todas
  m.movil.antesDeEntregar = (o) => (o.method ? null : new Promise((_r, no) => { cortar.push(() => no(sinRed())); }));
  await m.vuelveLaRed();
  assert.ok(cortar.length, 'SUELO: la ficha está releyendo el parte');
  const pad = m.b.mk('p'); pad.setAttribute('data-sp-aviso', '1'); m.b.ctx.document.body.appendChild(pad);
  m.movil.antesDeEntregar = (o) => (o.method ? null : Promise.reject(sinRed()));
  for (const c of cortar) c();
  await esperar();
  m.movil.antesDeEntregar = null;
  assert.equal(m.aviso(), null, 'SUELO: con el recuadro abierto no se dice nada');
  pad.remove(); m.pads.at(-1).onClose({ confirmada: false }); await esperar();
  assert.equal(m.aviso(), m.T.firmaRechazada);
});

test('2198ae ㉒ con el pad ya abierto no se lee debajo: se lee al cerrarlo, y el rechazo se dice', async () => {
  const { m } = await contestadoAMedias('tecnico');
  await ruta('/admin/partes/7', { method: 'PATCH', body: JSON.stringify({ notas: 'De la oficina' }) });
  const pad = m.b.mk('p'); pad.setAttribute('data-sp-aviso', '1'); m.b.ctx.document.body.appendChild(pad);
  const cortar = []; // lo que se lea con el recuadro abierto no llega: si la ficha lo esperase, no diría nada al cerrarlo
  m.movil.antesDeEntregar = (o) => (o.method ? null : new Promise((_r, no) => { cortar.push(() => no(sinRed())); }));
  await m.vuelveLaRed();
  m.movil.antesDeEntregar = null;
  pad.remove(); m.pads.at(-1).onClose({ confirmada: false }); await esperar();
  assert.equal(m.aviso(), m.T.firmaRechazada);
  for (const c of cortar) c();
  await esperar();
  assert.equal(m.aviso(), m.T.firmaRechazada);
});

// SCRUM-2198aq · con un rechazo, al cerrar el recuadro también mira `decirElRechazoAqui`. Con una firma que ENTRA solo está esa lectura.
test('2198ae ㉓ una firma entra y el pad se abre mientras se lee el parte, que falla: al cerrarlo se lee otra vez y deja de faltar', async () => {
  const { m } = await contestadoAMedias('tecnico');
  const cortar = [];
  m.movil.antesDeEntregar = (o) => (o.method ? null : new Promise((_r, no) => { cortar.push(() => no(sinRed())); }));
  await m.vuelveLaRed();
  assert.ok(base.fila.firmadoTecnicoAt, 'SUELO: la firma ha entrado');
  assert.ok(cortar.length, 'SUELO: la ficha está releyendo el parte');
  const pad = m.b.mk('p'); pad.setAttribute('data-sp-aviso', '1'); m.b.ctx.document.body.appendChild(pad);
  for (const c of cortar) c();
  await esperar();
  m.movil.antesDeEntregar = null;
  assert.equal(con(m.c, 'data-parte-firmar-tecnico').length, 1, 'SUELO: debajo del recuadro no se ha repintado');
  pad.remove(); m.pads.at(-1).onClose({ confirmada: false }); await esperar();
  assert.equal(con(m.c, 'data-parte-firmar-tecnico').length, 0, '🔴 pide otra vez una firma que YaQu ya tiene');
});
