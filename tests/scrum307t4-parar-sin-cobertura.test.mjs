// SCRUM-307 (T4) · PARAR EL TIEMPO SIN COBERTURA, Y LUEGO FIRMAR.
//
// ① la RUTA real con la base doblada: la hora sale del reloj del servidor. ② la ficha, la cola y el almacén
// REALES sobre `fake-indexeddb`; se dobla el servidor. El corte de verdad, en Edge a 390 px, está medido en
// `docs/master/SCRUM-307.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { IDBFactory } from 'fake-indexeddb';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { todos } from './_banco-vistas.mjs';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';
const D = createRequire(import.meta.url)('../dist/modules/jobs/domain/parteTramos.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/parteTramos.ts', de: 'new Date(ahora.getTime() - haceMs)', a: 'new Date(ahora.getTime())',
    cae: 'la hora es la de cuando se pulsó' },
  { fichero: 'src/modules/jobs/domain/parteTramos.ts', de: '!Number.isInteger(haceMs) || haceMs < 0', a: '!Number.isInteger(haceMs)',
    cae: 'lo que no puede ser' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'tramoId !== undefined && abierto.id !== tramoId', a: 'false',
    cae: 'solo para SU tramo' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'abiertoDeOtroDia(abierto, zona, pulsado)', a: 'abiertoDeOtroDia(abierto, zona, ahora)',
    cae: 'la hora es la de cuando se pulsó' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'try { guardado = await window.guardarParoPendiente(nuevo); }', a: 'try { }',
    cae: 'sin cobertura se para' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'cuerpo.haceMs = Date.now() - paro.pulsadoEn;', a: 'cuerpo.haceMs = 0;',
    cae: 'al volver la cobertura' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '    await subirParosPendientes(); // SCRUM-307 (T4)', a: '    // SCRUM-307 (T4)',
    cae: 'al volver la cobertura' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '    await elParoVaPrimero(documentoId, tipo);\n', a: '',
    cae: 'con el pad abierto' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'paros.some(esDelParte(f.albaranId))', a: 'false',
    cae: 'si el paro no sube, la firma espera' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "if (error && error.code === 'tramo_no_corriendo') return", a: "if (error && error.code === 'nunca') return",
    cae: 'repetirlo no hace daño' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (!paro.mio || paro.rechazado) continue;', a: 'if (paro.rechazado) continue;',
    cae: 'el de otra persona' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "if (r.como === 'no_vale' && r.error.status === 400) {", a: 'if (false) {',
    cae: 'si el servidor dice que no' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: 'mio: p.cuenta === cuenta', a: 'mio: true',
    cae: 'el de otra persona' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'await buscarElParo(parte);', a: '',
    cae: 'sin cobertura se para' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'esc(TEXTOS.paradoSinSubir.replace', a: "''.concat(''.replace",
    cae: 'sin cobertura se para' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (!horaReal && dia > corre.dia) {', a: 'if (false) {',
    cae: 'abierta desde ayer' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (que.noVale) avisarDelTiempo(contenedor, TEXTOS.noSeGuardoElCambio);', a: '',
    cae: 'si el servidor dice que no' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (paros[i].mio) parte.paroPendiente = paros[i];', a: 'parte.paroPendiente = paros[i];',
    cae: 'el de otra persona' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'soltarElParo(paro);', a: '',
    cae: 'si el servidor dice que no' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: 'return Promise.race([abierta, vencido])', a: 'return Promise.race([abierta])',
    cae: 'la del parte espera dos pasadas' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: " || !window.indexedDB) return [];", a: ') return [];',
    cae: 'en un navegador sin almacén' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'const PASADAS_A_CIEGAS = 3;', a: 'const PASADAS_A_CIEGAS = 1e9;',
    cae: 'la del parte espera dos pasadas' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'const reloj = setTimeout(drenarSiNoSeEstaDrenando, 30000);', a: 'const reloj = null;',
    cae: 'la del parte espera dos pasadas' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'aCiegas = leidos ? 0 : aCiegas + 1;', a: 'aCiegas = aCiegas + 1;',
    cae: 'empieza de cero' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'parosDeEstaPagina.set(pendiente.clave, pendiente);', a: '',
    cae: 'el paro sigue yendo antes que la firma' },
  { fichero: 'public/dashboard/js/app.js', de: 'if (paros) preguntas.push(TEXTO_TIEMPO_SIN_SUBIR_AL_CERRAR);', a: '',
    cae: 'cerrar sesión' },
];

// ══ ① LA RUTA ════════════════════════════════════════════════════════════════════════════════
const base = { tramo: null, estado: 'borrador', escrito: null };
inyectarBase({
  'parteTrabajo.findFirst': () => ({ id: 1939, merchantId: MERCHANT, jobId: null, numero: 'PT', fecha: '2026-12-04T08:00:00.000Z', lineas: [], tecnicos: [], estado: base.estado }),
  // SCRUM-1762aw: las rutas del tiempo y las fotos cogen el parte antes de escribir.
  'parteTrabajo.updateMany': ({ where }) => ({ count: where.id === 1939 && where.merchantId === MERCHANT && where.estado === base.estado ? 1 : 0 }),
  'parteTrabajo.findMany': [],
  'merchant.findUnique': () => ({ timezone: 'Europe/Madrid' }),
  'parteTramo.findMany': () => [base.tramo],
  'parteTramo.findFirst': () => (base.tramo.fin === null ? base.tramo : null),
  'parteTramo.updateMany': ({ where, data }) => { assert.equal(where.merchantId, MERCHANT); base.escrito = data; Object.assign(base.tramo, data); return { count: 1 }; },
}, [RUTAS]);
async function parar(body) {
  const capa = moduloDeDist(RUTAS).default.stack.find((l) => l.route && l.route.path === '/:id/tramos/parar');
  const r = { status: 200 };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = JSON.parse(JSON.stringify(j)); return res; }, setHeader() {} };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '1939' }, body, headers: {} }), res);
  return r;
}
const MIN = 60_000;
const medianoche = () => D.instanteEnPared(D.vistaDeTramos([], 'Europe/Madrid', new Date()).hoy, 0, 'Europe/Madrid').getTime();
const corriendoDesde = (ms) => { base.escrito = null; base.estado = 'borrador'; base.tramo = { id: 5, inicio: new Date(ms), fin: null, minutos: null, origen: 'fichaje', createdAt: new Date(ms) }; };

test('SCRUM-307 T4 · ruta · 🔴 la hora es la de cuando se pulsó, contada desde el reloj del servidor', async () => {
  // Todo ayer, para que no dependa de a qué hora corra: de 10:00 a 10:40, y sube ahora.
  const alas10 = medianoche() - 14 * 60 * MIN;
  corriendoDesde(alas10);
  const r = await parar({ tramoId: 5, haceMs: Date.now() - (alas10 + 40 * MIN) });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok(Math.abs(base.escrito.fin.getTime() - (alas10 + 40 * MIN)) < 5000, `🔴 se ha apuntado ${base.escrito.fin.toISOString()}`);
  assert.equal(r.data.tiempo.totalCerradosMin, 40);
});

test('SCRUM-307 T4 · ruta · el día que cuenta es el de cuando se pulsó: si no es el del inicio, pide la hora', async () => {
  corriendoDesde(medianoche() - 14 * 60 * MIN);
  const r = await parar({ tramoId: 5, haceMs: 0 });
  assert.deepEqual([r.status, r.data.error, base.escrito], [400, 'tramo_pide_hora_de_fin', null]);
});

test('SCRUM-307 T4 · ruta · 🔴 lo que no puede ser no se apunta', async () => {
  const alas10 = medianoche() - 14 * 60 * MIN;
  for (const [haceMs, error] of [[-MIN, 'tramo_hora_invalida'], ['60000', 'tramo_hora_invalida'], [1.5, 'tramo_hora_invalida'], [null, 'tramo_hora_invalida'],
    [Number.MAX_SAFE_INTEGER, 'tramo_hora_invalida'], [Date.now() - alas10 + MIN, 'tramo_fin_antes_que_inicio']]) {
    corriendoDesde(alas10);
    const r = await parar({ tramoId: 5, haceMs });
    assert.deepEqual([r.status, r.data.error, base.escrito], [400, error, null], `con ${haceMs}`);
  }
});

test('SCRUM-307 T4 · ruta · 🔴 solo para SU tramo; repetirlo da «ya no corre», y firmado no entra', async () => {
  corriendoDesde(Date.now() - 1000);
  const otro = await parar({ tramoId: 4, haceMs: 0 });
  assert.deepEqual([otro.status, otro.data.error, base.escrito], [409, 'tramo_no_corriendo', null], '🔴 un paro que llega tarde para otro tramo');
  assert.ok(otro.data.tiempo, 'trae la vista para repintar');
  assert.equal((await parar({ tramoId: 'x', haceMs: 0 })).data.error, 'invalid_id');
  base.estado = 'firmado';
  assert.equal((await parar({ tramoId: 5, haceMs: 0 })).data.error, 'parte_locked');
});

// ══ ② EL MÓVIL ═══════════════════════════════════════════════════════════════════════════════
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 25) => new Promise((r) => setTimeout(r, ms));
/** Espera a que pase, sin fiarse de lo rápida que vaya la máquina. Si no pasa en 3 s, sigue y lo dice el `assert`. */
const hasta = async (pasa) => { for (let i = 0; i < 300 && !(await pasa()); i++) await pausa(10); };
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const no = (status, code, data) => Object.assign(new Error(`API ${status}`), { status, code, data });
const dia = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** El servidor, que sobrevive a cerrar la app. Apunta lo que le llega, en orden. */
function servidor(ayer = false) {
  const inicio = Date.now() - (ayer ? 24 * 60 : 90) * MIN;
  const suDia = dia(Date.now() - (ayer ? 24 * 60 : 0) * MIN); // el día va aparte: a la una de la madrugada, hace 90 min es ayer
  const s = { red: true, rompe: null, llego: [], corre: true, firmado: {} };
  s.tiempo = () => ({ hoy: suDia, totalCerradosMin: s.corre ? 0 : 45, tramos: [{ id: 3, inicio: new Date(inicio).toISOString(), fin: s.corre ? null : 'x', minutos: null,
    origen: 'fichaje', dia: suDia, inicioHora: '09:00', finHora: s.corre ? null : '09:45', inicioPared: `${suDia}T00:00`, corriendo: s.corre, duracionMin: s.corre ? null : 45 }] });
  s.pedir = async (ruta, opts = {}) => {
    if (!s.red) throw sinRed();
    const que = ruta.split('/').slice(4).join('/');
    if ((opts.method || 'GET') === 'GET') {
      return { id: 7, numero: 'PT-2026-007', clienteNombre: 'Cliente Banco', jobId: 70, fecha: '2026-09-02T08:00:00.000Z', obra: 'Obra', tecnicos: [], estado: 'borrador',
        lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }], firmoElCliente: !!s.firmado.firmar, firmoElTecnico: !!s.firmado['firmar-tecnico'],
        puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, fotos: [], huella: 'h1', tiempo: s.tiempo() };
    }
    const cuerpo = JSON.parse(opts.body || '{}');
    s.llego.push([que, cuerpo]);
    if (s.rompe && s.rompe.test(que)) throw s.error;
    if (que === 'tramos/parar') {
      if (!s.corre) throw no(409, 'tramo_no_corriendo', { tiempo: s.tiempo() });
      s.corre = false;
      return { tiempo: s.tiempo() };
    }
    assert.ok(!s.corre, '🔴🔴 ha llegado una firma con el tiempo corriendo');
    s.firmado[que] = true;
    return { ok: true };
  };
  s.que = () => s.llego.map(([q]) => q);
  return s;
}

/** Un móvil: `disco` es su IndexedDB, que sobrevive a cerrar la app; `quien`, la cuenta que está dentro. */
async function movil(s, disco = new IDBFactory(), quien = {}) {
  const b = montarAlmacen(RAIZ, { indexedDB: disco });
  assert.equal(porQueEstariaCiego(b, RAIZ), null, '🔴 SUELO');
  Object.assign(b.ctx, { appMerchantId: 1, appTeamMemberId: 5, appUserRole: 'tecnico', apiRequest: s.pedir }, quien);
  const c = b.mk('div'); b.ctx.document.body.appendChild(c);
  const pads = [];
  const f = {
    b, c, disco, pads,
    abrir: async () => { const ok = await b.ctx.renderParteDetailView(c, 7, { apiRequest: s.pedir, abrirPad: (p) => pads.push(p) }); await pausa(); return ok; },
    hay: (a) => con(c, a).length > 0,
    pulsar: (a) => con(c, a)[0].disparar('click'),
    parar: async () => { f.pulsar('data-tramo-parar'); await hasta(() => !f.hay('data-tramo-parar') || f.aviso()); },
    aviso: () => con(c, 'data-tramo-aviso').map((x) => x.textContent).join('') || null,
    sinSubir: () => con(c, 'data-tramo-sin-subir').map((x) => x.textContent)[0] || null,
    paros: async () => (await b.ctx.leerParosPendientes()).paros,
    enCola: async () => (await b.ctx.leerFirmasPendientes()).firmas.length,
    firmar: async (cual = 'data-parte-firmar') => {
      const n = pads.length; f.pulsar(cual); await hasta(() => pads.length > n);
      assert.equal(pads.length, n + 1, '🔴 no deja firmar');
      return pads[n].onConfirm('data:image/png;base64,AAAA', { firmadoPorNombre: 'Vecino' }).then(() => null, (e) => e.message);
    },
    volver: async () => { s.red = true; await b.ctx.drenarSiNoSeEstaDrenando(); await pausa(); },
  };
  return f;
}
/** Parado en el sótano: abierto con red, cortada, y «Parar». */
async function paradoSinRed(s) { const f = await movil(s); await f.abrir(); s.red = false; await f.parar(); return f; }

test('SCRUM-307 T4 · 🔴 sin cobertura se para, se dice que no ha subido, deja firmar, y sigue así al volver a abrir', async () => {
  const s = servidor();
  const f = await movil(s); await f.abrir();
  assert.equal(f.sinSubir(), null);
  s.red = false;
  f.pulsar('data-parte-firmar'); await pausa();
  assert.equal(f.pads.length, 0, 'CONTROL: con el tiempo corriendo no se firma');
  await f.parar();
  assert.equal(f.hay('data-tramo-parar'), false, '🔴 sigue corriendo');
  assert.match(f.sinSubir(), /^Parado a las \d\d:\d\d\. Se subirá cuando vuelva la conexión\.$/);
  assert.match(con(f.c, 'data-tramos-total')[0].textContent, /30/, 'cuenta el tiempo hasta que se pulsó');
  assert.match(await f.firmar(), /La firma está guardada en este móvil/);
  const g = await movil(s, f.disco); await g.abrir();
  assert.equal(g.hay('data-tramo-parar'), false, '🔴 al recargar vuelve a correr');
  assert.ok(g.sinSubir());
  assert.deepEqual(s.llego, [], 'SUELO: sin red no llega nada');
});

test('SCRUM-307 T4 · 🔴 al volver la cobertura sube primero el paro, con lo que hace que se pulsó, y después la firma', async () => {
  const s = servidor();
  const f = await paradoSinRed(s);
  await f.firmar();
  const [paro] = await f.paros();
  await f.b.ctx.guardarParoPendiente({ parteId: paro.parteId, tramoId: paro.tramoId, pulsadoEn: paro.pulsadoEn - 45 * MIN }); // hace 45 min
  await f.volver();
  assert.deepEqual(s.que(), ['tramos/parar', 'firmar']);
  const [, cuerpo] = s.llego[0];
  assert.equal(cuerpo.tramoId, 3);
  assert.ok(cuerpo.haceMs >= 45 * MIN && cuerpo.haceMs < 46 * MIN, `🔴 dice que hace ${cuerpo.haceMs} ms`);
  assert.deepEqual([(await f.paros()).length, await f.enCola(), f.sinSubir()], [0, 0, null]);
});

test('SCRUM-307 T4 · 🔴 si el paro no sube, la firma espera; en cuanto sube, va detrás', async () => {
  const s = servidor();
  const f = await paradoSinRed(s); await f.firmar();
  s.rompe = /parar/; s.error = no(500, 'internal_error');
  await f.volver();
  assert.deepEqual([s.que(), await f.enCola(), (await f.paros()).length], [['tramos/parar'], 1, 1]);
  s.rompe = null; await f.volver();
  assert.deepEqual([s.que(), await f.enCola()], [['tramos/parar', 'tramos/parar', 'firmar'], 0]);
});

test('SCRUM-307 T4 · 🔴 con el pad abierto cuando vuelve la red, el paro sube antes que la firma', async () => {
  const s = servidor();
  const f = await paradoSinRed(s);
  f.pulsar('data-parte-firmar-tecnico'); await hasta(() => f.pads.length === 1);
  s.red = true;
  await f.pads[0].onConfirm('data:image/png;base64,AAAA', { firmadoPorNombre: 'Téc' });
  assert.deepEqual(s.que(), ['tramos/parar', 'firmar-tecnico']);
});

test('SCRUM-307 T4 · repetirlo no hace daño: si ya había llegado, no se dice nada y se olvida', async () => {
  const s = servidor();
  const f = await paradoSinRed(s);
  s.corre = false; // llegó, y lo que se perdió fue la respuesta
  await f.volver();
  assert.deepEqual([(await f.paros()).length, f.aviso(), f.sinSubir(), f.hay('data-tramo-parar')], [0, null, null, false]);
});

test('SCRUM-307 T4 · 🔴 si el servidor dice que no, se dice, el tiempo vuelve a correr y la firma espera a que se pare bien', async () => {
  const s = servidor();
  const f = await paradoSinRed(s); await f.firmar();
  s.rompe = /parar/; s.error = no(400, 'tramo_fin_antes_que_inicio');
  await f.volver();
  assert.equal(f.aviso(), 'No se ha podido guardar el cambio — vuelve a intentarlo');
  assert.deepEqual([f.hay('data-tramo-parar'), f.sinSubir(), await f.enCola()], [true, null, 1]);
  await f.volver();
  assert.equal(s.llego.length, 1, 'no se insiste con uno que no vale');
  const g = await movil(s, f.disco); await g.abrir();
  assert.ok(g.aviso(), '🔴 al volver a abrir no se dice nada');
  s.rompe = null; await g.parar(); await hasta(async () => !(await g.enCola()));
  assert.deepEqual([(await g.paros()).length, await g.enCola(), s.que().at(-1)], [0, 0, 'firmar']);
});

test('SCRUM-307 T4 · 🔴 el de otra persona ni se ve ni se sube ni se pierde, y la firma de ese parte espera', async () => {
  const s = servidor();
  const f = await paradoSinRed(s); await f.firmar();
  s.red = true;
  const otra = await movil(s, f.disco, { appTeamMemberId: 6 });
  await otra.volver(); await otra.abrir();
  assert.deepEqual([s.llego, otra.sinSubir(), otra.hay('data-tramo-parar'), (await otra.paros()).length], [[], null, true, 1]);
  const yo = await movil(s, f.disco); await yo.volver();
  assert.deepEqual(s.que(), ['tramos/parar', 'firmar']);
});

test('SCRUM-307 T4 · 🔴 con la ficha abierta desde ayer, sin cobertura se pide la hora y no se guarda nada', async () => {
  const s = servidor(true);
  const f = await movil(s); await f.abrir(); s.red = false;
  assert.equal(f.hay('data-tramo-fin'), false, 'SUELO: aún no la pide');
  f.pulsar('data-tramo-parar'); await hasta(() => f.hay('data-tramo-fin'));
  assert.deepEqual([f.hay('data-tramo-fin'), (await f.paros()).length], [true, 0]);
  const hora = `${dia(Date.now() - 24 * 60 * MIN)}T23:59`;
  con(f.c, 'data-tramo-fin')[0].value = hora;
  await f.parar();
  assert.match(f.sinSubir(), /23:59/);
  await f.volver();
  assert.deepEqual(s.llego, [['tramos/parar', { tramoId: 3, fin: hora }]]);
});

test('SCRUM-307 T4 · con cobertura va directo: ni aviso ni nada guardado; y si ni llega ni se puede guardar, no se para', async () => {
  const s = servidor();
  const f = await movil(s); await f.abrir(); await f.parar();
  assert.deepEqual([s.que(), f.sinSubir(), (await f.paros()).length], [['tramos/parar'], null, 0]);
  const otro = servidor(); const g = await movil(otro); await g.abrir(); otro.red = false;
  g.b.ctx.guardarParoPendiente = async () => ({ estado: 'FALLO' });
  await g.parar();
  assert.deepEqual([g.hay('data-tramo-parar'), g.aviso()], [true, 'No se ha podido guardar el cambio — vuelve a intentarlo']);
});

// ══ EL ALMACÉN QUE NO CONTESTA: ni bien ni mal. `yaqu-partes` no abre nunca; la cola de firmas, en su base, sí. ══
async function conElAlmacenAtascado(s, disco = new IDBFactory()) {
  const a = { atascado: false };
  const f = await movil(s, { open: (n, v) => (a.atascado && n === 'yaqu-partes' ? {} : disco.open(n, v)) });
  f.b.ctx.PLAZO_RED_MS = 200; // el común de `api.js`: 40 ms para el almacén
  f.atascar = (si) => { a.atascado = si; };
  f.reintentos = [];
  const deVerdad = f.b.ctx.setTimeout;
  f.b.ctx.setTimeout = (fn, ms, ...r) => (ms === 30000 ? f.reintentos.push(fn) : deVerdad(fn, ms, ...r));
  return f;
}
/** Si no acaba en 3 s, está colgado. */
const acaba = (p) => Promise.race([Promise.resolve(p).then((v) => ({ v })), pausa(3000).then(() => 'COLGADO')]);
const TRAZO = { signatureData: 'data:image/png;base64,AAAA', firmadoPorNombre: 'Vecino' };

test('SCRUM-307 T4 · 🔴 si el almacén no contesta, la firma del albarán sube como siempre; la del parte espera dos pasadas y a la tercera sube', { timeout: 20000 }, async () => {
  const s = servidor(); s.corre = false;
  const f = await conElAlmacenAtascado(s);
  await f.b.ctx.encolarFirma(7, TRAZO, 'parte');
  await f.b.ctx.encolarFirma(9, TRAZO, 'albaran');
  const rutas = []; f.b.ctx.apiRequest = async (ruta) => { rutas.push(ruta); return { ok: true }; };
  f.atascar(true);
  assert.notEqual(await acaba(f.b.ctx.drenarSiNoSeEstaDrenando()), 'COLGADO', '🔴 ninguna firma sube');
  assert.deepEqual([rutas, f.reintentos.length], [['/admin/albaranes/9/firmar'], 1], 'y se vuelve a intentar sola');
  await acaba(f.reintentos[0]()); // entera: la siguiente no empieza con esta a medias
  assert.equal(f.reintentos.length, 2);
  assert.equal(rutas.length, 1, 'la segunda pasada también espera');
  await acaba(f.reintentos[1]());
  assert.deepEqual([rutas[1], await f.enCola()], ['/admin/partes/7/firmar', 0], '🔴 la firma del cliente no sube nunca');
});

test('SCRUM-307 T4 · en un navegador sin almacén no puede haber un paro guardado: la firma del parte no espera', async () => {
  const s = servidor(); s.corre = false;
  const f = await movil(s);
  f.b.ctx.indexedDB = undefined;
  const firma = { claveIdempotencia: 'firma:parte:7', albaranId: 7, tipo: 'parte', ...TRAZO, encoladaEn: 1 };
  f.b.ctx.leerFirmasPendientes = async () => ({ estado: f.b.ctx.GUARDADO, firmas: [firma] });
  f.b.ctx.quitarFirmaPendiente = async () => ({ estado: f.b.ctx.GUARDADO });
  const r = await f.b.ctx.drenarFirmasPendientes(async () => ({ ok: true }));
  assert.deepEqual([r.subidas, r.fallidas.length], [1, 0]);
});

test('SCRUM-307 T4 · si el almacén vuelve a contestar, la cuenta de pasadas empieza de cero', { timeout: 20000 }, async () => {
  const s = servidor(); s.rompe = /firmar/; s.error = no(500, 'internal_error'); s.corre = false;
  const f = await conElAlmacenAtascado(s);
  await f.b.ctx.encolarFirma(7, TRAZO, 'parte');
  f.atascar(true); await f.volver(); await f.volver();
  f.atascar(false); await f.volver();
  assert.equal(s.llego.length, 1, 'SUELO: con el almacén bien, lo intenta');
  f.atascar(true); await f.volver(); await f.volver();
  assert.equal(s.llego.length, 1);
});

test('SCRUM-307 T4 · 🔴 si el almacén no contesta, «Parar» se manda igual, firmar no se queda colgado y la ficha se abre', { timeout: 20000 }, async () => {
  const s = servidor();
  const f = await conElAlmacenAtascado(s);
  f.atascar(true);
  assert.notEqual(await acaba(f.abrir()), 'COLGADO');
  await f.parar();
  assert.deepEqual([s.que(), f.hay('data-tramo-parar')], [['tramos/parar'], false]);
  assert.notEqual(await acaba(f.firmar()), 'COLGADO');
  assert.deepEqual(s.que(), ['tramos/parar', 'firmar']);
  assert.notEqual(await acaba(f.b.ctx.purgarDatosLocales()), 'COLGADO', 'cerrar sesión tampoco se cuelga');
});

test('SCRUM-307 T4 · 🔴 parado sin red y el almacén deja de contestar: el paro sigue yendo antes que la firma', { timeout: 20000 }, async () => {
  const s = servidor();
  const f = await conElAlmacenAtascado(s); await f.abrir(); s.red = false; await f.parar();
  assert.ok(f.sinSubir(), 'SUELO');
  f.atascar(true); s.red = true;
  assert.notEqual(await acaba(f.firmar()), 'COLGADO');
  assert.deepEqual(s.que(), ['tramos/parar', 'firmar']);
});

test('SCRUM-307 T4 · 🔴 cerrar sesión con un paro sin subir: se pregunta antes, y si se cierra no queda nada', async () => {
  const s = servidor();
  const f = await paradoSinRed(s);
  const preguntas = []; let dice = false;
  f.b.ctx.confirm = (t) => { preguntas.push(t); return dice; };
  f.b.ctx.navigator.onLine = false;
  assert.equal(await f.b.ctx.confirmarCierreConFirmasSinSubir(), false);
  assert.deepEqual(preguntas, ['Has parado el tiempo de un parte y aún no se ha subido. Si cierras sesión ahora, se pierde la hora a la que paraste. ¿Cerrar sesión?']);
  assert.equal((await f.paros()).length, 1, '🔴 dijo que no y se ha borrado');
  dice = true;
  assert.equal(await f.b.ctx.confirmarCierreConFirmasSinSubir(), true);
  await f.b.ctx.purgarDatosLocales();
  assert.equal((await (await movil(s, f.disco)).paros()).length, 0);
});
