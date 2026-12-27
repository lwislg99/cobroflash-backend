// SCRUM-2187d · LOS TRAMOS DEL PARTE, A LA HORA DE LAS FIRMAS. Sin zona guardada, un negocio de España veía
// «16:57 – 17:59 · 2 min»: lo del servidor en UTC y el paro sin subir en la hora del móvil.
//
// Dos zonas (`ZonasDeTramos`): lo FICHADO se pinta como las firmas; lo ESCRITO a mano, con la zona con la que se
// guardó. Aquí corren las RUTAS (de `dist`, con la base doblada), el PDF y la ficha real, en un móvil en CANARIAS.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { IDBFactory } from 'fake-indexeddb';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { textoDePdf } from './_pdf-texto.mjs';
import { todos } from './_banco-vistas.mjs';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';

process.env.TZ = 'Atlantic/Canary'; // el reloj de este «móvil»: una hora menos que la península, siempre

const RAIZ = path.resolve(import.meta.dirname, '..');
const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';
const D = createRequire(import.meta.url)('../dist/modules/jobs/domain/parteTramos.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // lo fichado vuelve a UTC
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '{ pintar: zonaAlPintar(m), aMano: zonaDelMerchant(m) }', a: '{ pintar: zonaDelMerchant(m), aMano: zonaDelMerchant(m) }',
    cae: 'la ficha y el PDF dan lo fichado a la hora de Madrid' },
  { // lo escrito a mano, también con la de pintar: lo ya guardado sale corrido
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '{ pintar: zonaAlPintar(m), aMano: zonaDelMerchant(m) }', a: '{ pintar: zonaAlPintar(m), aMano: zonaAlPintar(m) }',
    cae: 'lo escrito a mano que ya estaba guardado no se mueve' },
  { fichero: 'src/modules/jobs/domain/parteTramos.ts', de: "t.origen === 'manual' && t.inicio ? zonas.aMano", a: "t.origen === 'manual' ? zonas.aMano",
    cae: '«un rato» cae en el día de Madrid' },
  { fichero: 'src/modules/jobs/domain/parteTramos.ts', de: 'pared(a).localeCompare(pared(b)) || ', a: '',
    cae: 'en el orden de las horas que se ven' },
  { // la hora real de un tramo olvidado, leída en UTC
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'const zona = (await zonasDe(req.merchantId)).pintar;', a: 'const zona = (await zonasDe(req.merchantId)).aMano;',
    cae: 'la hora real de un tramo olvidado' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'zonaDelTramo(tramo, zonas)', a: 'zonas.aMano',
    cae: 'corregir un tramo fichado lo deja en su día' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'diaNaturalEn(new Date(), zonas.pintar)', a: 'diaNaturalEn(new Date(), zonas.aMano)',
    cae: 'a mano de madrugada cae en HOY' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'timeZone: tiempo.zona, hour12', a: 'hour12',
    cae: 'el paro sin subir dice la misma hora que cuando sube' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'paro.fin ? instanteDeLaPared(paro.fin, tiempo)', a: 'paro.fin ? new Date(paro.fin)',
    cae: 'la hora real escrita sin cobertura' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'var dia = paredDelNegocio(new Date(r.pendiente.pulsadoEn), parte.tiempo).slice(0, 10);', a: 'var dia = paredDelNegocio(new Date(r.pendiente.pulsadoEn), {}).slice(0, 10);',
    cae: 'el día también es el del negocio' },
];

const MIN = 60_000;
const ES_SIN_ZONA = { country: 'ES', timezone: null };
const NO_CAMBIAN = [
  ['Canarias guardada', { country: 'ES', timezone: 'Atlantic/Canary' }, '17:57', '18:59'],
  ['Madrid guardada', { country: 'ES', timezone: 'Europe/Madrid' }, '18:57', '19:59'],
  ['Portugal sin zona', { country: 'PT', timezone: null }, '16:57', '17:59'],
];

// ══ ① EL SERVIDOR ════════════════════════════════════════════════════════════════════════════
const banco = { negocio: null, tramos: [], estado: 'borrador', escrito: null };
const conSelect = (fila, select) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, fila[k]])) : { ...fila });
inyectarBase({
  'merchant.findUnique': ({ select }) => conSelect({ id: MERCHANT, name: 'Fontanería 2187d', legalName: null, taxId: null, address: null, whatsappPhone: null, logoUrl: null, flags: null, ...banco.negocio }, select),
  'parteTrabajo.findFirst': () => ({
    id: 2187, merchantId: MERCHANT, jobId: null, customerId: null, numero: 'PT-2026-2187', fecha: new Date('2026-07-14T08:00:00Z'), obra: null, referencia: null, entrada: null, salida: null,
    desplazamientos: null, kilometros: null, tecnicos: [], tipo: null, lineas: [], notas: null, estado: banco.estado, invoiceId: null, firmadoAt: null, firmadoTecnicoAt: null, contenidoHash: null, contenidoVersion: null,
  }),
  // SCRUM-1762aw: las rutas del tiempo y las fotos cogen el parte antes de escribir.
  'parteTrabajo.updateMany': ({ where }) => ({ count: where.id === 2187 && where.merchantId === MERCHANT && where.estado === banco.estado ? 1 : 0 }),
  'parteTrabajo.findMany': [],
  'parteTramo.findMany': ({ select }) => banco.tramos.map((t) => conSelect(t, select)),
  'parteTramo.findFirst': ({ where, select }) => { const t = banco.tramos.find((x) => (where.id ? x.id === where.id : x.fin === null && x.inicio)); return t ? conSelect(t, select) : null; },
  'parteTramo.create': ({ data }) => { banco.escrito = data; const t = { id: 90, inicio: null, fin: null, minutos: null, createdAt: new Date(), ...data }; banco.tramos.push(t); return t; },
  'parteTramo.updateMany': ({ where, data }) => { assert.equal(where.merchantId, MERCHANT); banco.escrito = data; Object.assign(banco.tramos.find((t) => t.id === where.id), data); return { count: 1 }; },
}, [RUTAS]);

const poner = (negocio, tramos, estado = 'borrador') => Object.assign(banco, { negocio, estado, escrito: null, tramos: tramos.map((t, i) => ({ id: i + 1, inicio: null, fin: null, minutos: null, origen: 'fichaje', createdAt: t.inicio ?? new Date('2026-07-14T08:00:00Z'), ...t })) });
async function pedir(metodo, ruta, body = {}, params = {}) {
  const capa = moduloDeDist(RUTAS).default.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `🔴 CIEGO: no encuentro ${metodo} ${ruta}`);
  const r = { status: 200 };
  const res = { status(x) { r.status = x; return res; }, json(j) { r.data = j; return res; }, send(b) { r.data = b; return res; }, setHeader() {} };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '2187', ...params }, body, headers: {} }), res);
  return r;
}
const horas = (t) => t.tramos.map((x) => [x.dia, x.inicioHora, x.finHora]);
const junto = (t) => t.replace(/\s+/g, '');
const fichado = (de, a) => ({ inicio: new Date(de), fin: a ? new Date(a) : null });
const aMano = (de, a) => ({ ...fichado(de, a), origen: 'manual' });
/** Correr algo con el reloj parado en `iso`. */
async function aLas(iso, hacer) {
  const DeVerdad = globalThis.Date; const ahora = DeVerdad.parse(iso);
  globalThis.Date = class extends DeVerdad { constructor(...a) { super(...(a.length ? a : [ahora])); } static now() { return ahora; } };
  try { return await hacer(); } finally { globalThis.Date = DeVerdad; }
}

test('SCRUM-2187d · 🔴 la ficha y el PDF dan lo fichado a la hora de Madrid, en invierno y en verano', async () => {
  poner(ES_SIN_ZONA, [fichado('2026-07-14T16:57:00Z', '2026-07-14T17:59:00Z'), fichado('2026-12-23T23:10:00Z', '2026-12-23T23:40:00Z')], 'firmado');
  const { data } = await pedir('get', '/:id');
  assert.deepEqual(horas(data.tiempo), [['2026-07-14', '18:57', '19:59'], ['2026-12-24', '00:10', '00:40']]);
  assert.equal(data.tiempo.zona, 'Europe/Madrid', 'la zona viaja al móvil');
  assert.equal(data.tiempo.totalCerradosMin, 92, 'la duración no cambia');
  const papel = junto(textoDePdf((await pedir('get', '/:id/pdf')).data));
  assert.match(papel, /14\/07\/2026·18:57.19:59/);
  assert.match(papel, /24\/12\/2026·00:10.00:40/);
});

test('SCRUM-2187d · CONTROL · con zona guardada, o fuera de España, lo de siempre', async () => {
  for (const [quien, negocio, de, a] of NO_CAMBIAN) {
    poner(negocio, [fichado('2026-07-14T16:57:00Z', '2026-07-14T17:59:00Z')], 'firmado');
    assert.deepEqual(horas((await pedir('get', '/:id')).data.tiempo), [['2026-07-14', de, a]], quien);
    assert.match(junto(textoDePdf((await pedir('get', '/:id/pdf')).data)), new RegExp(`${de}.${a}`), quien);
  }
});

test('SCRUM-2187d · 🔴 lo escrito a mano que ya estaba guardado no se mueve, y sale en el orden de las horas que se ven', async () => {
  // «17:30 – 17:45» a mano se guardó como 17:30Z; lo fichado a las 18:00 de Madrid (16:00Z) va DETRÁS.
  poner(ES_SIN_ZONA, [fichado('2026-07-14T16:00:00Z', '2026-07-14T16:30:00Z'), aMano('2026-07-14T17:30:00Z', '2026-07-14T17:45:00Z')]);
  assert.deepEqual(horas((await pedir('get', '/:id')).data.tiempo), [['2026-07-14', '17:30', '17:45'], ['2026-07-14', '18:00', '18:30']]);
});

test('SCRUM-2187d · 🔴 «un rato» cae en el día de Madrid, como «hoy»', async () => {
  const v = D.vistaDeTramos([{ id: 1, inicio: null, fin: null, minutos: 30, origen: 'manual', createdAt: new Date('2026-12-23T23:20:00Z') }], { pintar: 'Europe/Madrid', aMano: 'UTC' }, new Date('2026-12-23T23:30:00Z'));
  assert.deepEqual([v.hoy, v.tramos[0].dia], ['2026-12-24', '2026-12-24']);
});

test('SCRUM-2187d · 🔴 lo apuntado a mano de madrugada cae en HOY, y sale como se escribió', async () => {
  poner(ES_SIN_ZONA, []);
  const { data } = await aLas('2026-12-23T23:30:00Z', () => pedir('post', '/:id/tramos', { de: '00:05', a: '00:20' }));
  assert.equal(data.tiempo.hoy, '2026-12-24');
  assert.deepEqual(horas(data.tiempo), [['2026-12-24', '00:05', '00:20']]);
});

test('SCRUM-2187d · 🔴 corregir un tramo fichado lo deja en su día y a la hora que se escribe', async () => {
  poner(ES_SIN_ZONA, [fichado('2026-12-23T23:10:00Z', '2026-12-23T23:40:00Z')]); // se ve: 24-dic, 00:10 – 00:40
  const { data } = await pedir('patch', '/:id/tramos/:tramoId', { de: '00:10', a: '00:55' }, { tramoId: '1' });
  assert.deepEqual(horas(data.tiempo), [['2026-12-24', '00:10', '00:55']]);
});

test('SCRUM-2187d · 🔴 la hora real de un tramo olvidado se lee en la misma hora que su inicio', async () => {
  poner(ES_SIN_ZONA, [fichado('2026-12-20T16:00:00Z')]); // «desde las 17:00»
  const pide = await pedir('post', '/:id/tramos/parar', {});
  assert.deepEqual([pide.status, pide.data.error, pide.data.tiempo.tramos[0].inicioPared], [400, 'tramo_pide_hora_de_fin', '2026-12-20T17:00']);
  const { data } = await pedir('post', '/:id/tramos/parar', { fin: '2026-12-20T17:30' });
  assert.equal(banco.escrito.fin.toISOString(), '2026-12-20T16:30:00.000Z');
  assert.deepEqual([horas(data.tiempo), data.tiempo.totalCerradosMin], [[['2026-12-20', '17:00', '17:30']], 30]);
});

// ══ ② EL MÓVIL, EN CANARIAS ══════════════════════════════════════════════════════════════════
const con = (c, a) => todos(c).filter((x) => x.getAttribute && x.getAttribute(a) !== null);
const pausa = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const hasta = async (pasa) => { for (let i = 0; i < 300 && !(await pasa()); i++) await pausa(10); };
const ZONAS = { pintar: 'Europe/Madrid', aMano: 'UTC' };

/** La ficha real contra un servidor que pinta con el dominio de verdad. `reloj` lo para en un instante. */
async function movil(inicio, { hoy, reloj } = {}) {
  const s = { red: true, fin: null };
  const ahora = () => new Date(reloj ?? Date.now());
  const tiempo = () => ({ ...D.vistaDeTramos([{ id: 3, inicio: new Date(inicio), fin: s.fin, minutos: null, origen: 'fichaje', createdAt: new Date(inicio) }], ZONAS, ahora()), ...(hoy ? { hoy } : {}) });
  s.pedir = async (_ruta, opts = {}) => {
    if (!s.red) throw Object.assign(new Error('Failed to fetch'), { sinRed: true });
    if ((opts.method || 'GET') === 'GET') {
      return { id: 7, numero: 'PT-2026-007', clienteNombre: 'Cliente Banco', jobId: 70, fecha: '2026-09-02T08:00:00.000Z', obra: 'Obra', tecnicos: [], estado: 'borrador', lineas: [],
        puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, fotos: [], huella: 'h1', tiempo: tiempo() };
    }
    const c = JSON.parse(opts.body);
    s.fin = c.fin ? D.instanteEnPared(c.fin.slice(0, 10), D.leerHora(c.fin.slice(11)), ZONAS.pintar) : D.instanteDelParo(c.haceMs, ahora());
    return { tiempo: tiempo() };
  };
  const b = montarAlmacen(RAIZ, { indexedDB: new IDBFactory() });
  assert.equal(porQueEstariaCiego(b, RAIZ), null, '🔴 SUELO');
  Object.assign(b.ctx, { appMerchantId: 1, appTeamMemberId: 5, appUserRole: 'tecnico', apiRequest: s.pedir });
  if (reloj) b.ctx.Date = class extends Date { constructor(...a) { super(...(a.length ? a : [reloj])); } static now() { return Date.parse(reloj); } };
  const c = b.mk('div'); b.ctx.document.body.appendChild(c);
  await b.ctx.renderParteDetailView(c, 7, { apiRequest: s.pedir, abrirPad: () => {} }); await pausa();
  return {
    s, c, b, hay: (a) => con(c, a).length > 0,
    parar: () => con(c, 'data-tramo-parar')[0].disparar('click'),
    tramo: () => { const [li] = con(c, 'data-tramo-id'); return todos(li).filter((x) => /parte-tramo-(horas|duracion)/.test(x.className || '')).map((x) => x.textContent.trim()).join(' · '); },
    sinSubir: () => con(c, 'data-tramo-sin-subir').map((x) => x.textContent)[0] || null,
    subir: async () => { s.red = true; await b.ctx.drenarSiNoSeEstaDrenando(); await pausa(); },
  };
}

test('SCRUM-2187d · 🔴 el paro sin subir dice la misma hora que cuando sube, con el móvil en Canarias', async () => {
  assert.equal(new Date('2026-12-23T12:00:00Z').getHours(), 12, '🔴 CIEGO: este proceso no está en Canarias');
  assert.equal(new Date('2026-07-23T12:00:00Z').getHours(), 13, '🔴 CIEGO: este proceso no está en Canarias');
  const reloj = '2026-12-23T17:59:00Z';
  const f = await movil('2026-12-23T17:57:00Z', { reloj });
  f.s.red = false; f.parar(); await hasta(() => f.sinSubir());
  assert.match(f.sinSubir(), /18:59/);
  const antes = f.tramo();
  assert.match(antes, /18:57\D+18:59 · 0:02|18:57\D+18:59 · 2 min/);
  await f.subir();
  assert.equal(f.sinSubir(), null, 'SUELO: ha subido');
  assert.equal(f.tramo(), antes);
});

test('SCRUM-2187d · 🔴 la hora real escrita sin cobertura cuenta los mismos minutos que cuando sube', async () => {
  const f = await movil('2026-12-20T17:00:00Z', { reloj: '2026-12-23T12:00:00Z' }); // desde las 18:00
  con(f.c, 'data-tramo-fin')[0].value = '2026-12-20T18:30';
  f.s.red = false; f.parar(); await hasta(() => f.sinSubir());
  const antes = f.tramo();
  assert.match(antes, /18:00\D+18:30 · 30 min/);
  await f.subir();
  assert.equal(f.sinSubir(), null, 'SUELO: ha subido');
  assert.equal(f.tramo(), antes);
});

test('SCRUM-2187d · 🔴 el día también es el del negocio: a las 00:30 de Madrid, lo empezado a las 23:00 pide la hora', async () => {
  const f = await movil('2026-12-22T22:00:00Z', { hoy: '2026-12-22', reloj: '2026-12-22T23:30:00Z' }); // en el móvil aún es día 22
  assert.equal(f.hay('data-tramo-fin'), false, 'SUELO: con la ficha abierta desde antes, aún no la pide');
  f.s.red = false; f.parar(); await hasta(() => f.hay('data-tramo-fin') || f.sinSubir());
  assert.deepEqual([f.hay('data-tramo-fin'), f.sinSubir()], [true, null]);
});
