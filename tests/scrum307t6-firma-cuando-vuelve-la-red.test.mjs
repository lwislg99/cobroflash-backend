// SCRUM-307 (T6) · EL PAD PEDÍA REPETIR UNA FIRMA QUE YA ESTABA EN YAQU.
//
// Con la cola de firmas sin contestar y sin red, el pad dice «inténtalo otra vez». Vuelve la red, la cola la sube sola,
// y el pad seguía pidiéndola. La ficha, el pad, la cola y el almacén REALES sobre `fake-indexeddb`; se dobla el
// servidor. Visto en navegador a 390 y 1280: `docs/master/SCRUM-307.md` §17.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { IDBFactory } from 'fake-indexeddb';
import { todos } from './_banco-vistas.mjs';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const dom = createRequire(import.meta.url)('../dist/modules/jobs/domain/albaranFirmante.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/signaturePad.js', de: '        if (!hayAviso) return;\n        confirmada = true;\n        close();\n', a: '', cae: 'el albarán: la cola la sube' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '        if (!hayAviso) return;\n        confirmada = true;\n        close();\n', a: '        if (!hayAviso) return;\n        close();\n', cae: 'el parte: la cola la sube' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: 'if (yaSubio) { confirmada = true; close(); return; }', a: '', cae: 'se corta' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '      hayAviso = false;\n', a: '', cae: 'se le deja acabar' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: 'f.tipo === documento.tipo && ', a: '', cae: 'OTRO documento' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: ' && String(f.documentoId) === String(documento.id)', a: '', cae: 'OTRO documento' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '      dejarDeEscuchar();\n', a: '', cae: 'deja de escuchar' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '        documento,\n', a: '', cae: 'el albarán: la cola la sube' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      documento: documento,\n', a: '', cae: 'el parte: la cola la sube' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '{ tipo: cual.tipo, id: parte.id }', a: "{ tipo: 'parte', id: parte.id }", cae: 'firma del técnico' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '        hayAviso = true;\n', a: '        hayAviso = !/^Sin conexión/.test(e.message);\n', cae: 'guardada en este móvil' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '        hayAviso = true;\n', a: '        hayAviso = !/^No hemos podido/.test(e.message);\n', cae: 'el servidor falla' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "{ tipo: 'albaran', id: alb.id }", a: "{ tipo: 'albaran', id: alb.numero }", cae: 'guardada en este móvil' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '{ tipo: cual.tipo, id: parte.id }', a: '{ tipo: cual.tipo, id: parte.numero }', cae: 'guardada en este móvil' },
];

const pausa = (ms = 25) => new Promise((r) => setTimeout(r, ms));
/** Espera a que pase. Si no pasa en 6 s, sigue y lo dice el `assert` (contando vueltas se iba al tope de la prueba). */
const hasta = async (pasa) => { const fin = Date.now() + 6000; while (Date.now() < fin && !(await pasa())) await pausa(10); };
const PIDE_REPETIR = 'No se ha podido conectar. La firma sigue en pantalla: inténtalo otra vez cuando tengas señal.';
const GUARDADA = /^Sin conexión\. La firma está guardada en este móvil/;
const DOC = {
  albaran: { ruta: '/admin/albaranes/7/firmar', boton: (n) => n.dataset && n.dataset.accion === 'btnFirmarAqui' },
  parte: { ruta: '/admin/partes/7/firmar', boton: (n) => n.getAttribute && n.getAttribute('data-parte-firmar') !== null },
  'parte-tecnico': { ruta: '/admin/partes/7/firmar-tecnico', boton: (n) => n.getAttribute && n.getAttribute('data-parte-firmar-tecnico') !== null },
};

/** Un móvil con la ficha 7 abierta. `atascar(true)`: lo que se pida a `yaqu` espera; `atascar(false)`: entra, en su orden. */
async function movil(tipo) {
  const disco = new IDBFactory(); const esperando = []; let atascado = false;
  const abrir = (n, v) => {
    if (!atascado || n !== 'yaqu') return disco.open(n, v);
    const falsa = {};
    esperando.push(() => {
      const r = disco.open(n, v);
      for (const que of ['onupgradeneeded', 'onsuccess', 'onerror', 'onblocked']) r[que] = (ev) => { falsa.result = r.readyState === 'done' && !r.error ? r.result : undefined; falsa.error = r.error; if (falsa[que]) falsa[que](ev); };
    });
    return falsa;
  };
  const b = montarAlmacen(RAIZ, { indexedDB: { open: abrir } });
  assert.equal(porQueEstariaCiego(b, RAIZ), null, '🔴 SUELO');
  const ctx = b.ctx;
  const m = {
    ctx, red: true, llego: [], guardo: {}, trazo: 'A', escuchas: 0, alRecibir: null,
    atascar: (si) => { atascado = si; if (!si) for (const soltar of esperando.splice(0)) soltar(); },
    pedir: async (ruta, o = {}) => {
      if (!m.red) throw Object.assign(new Error('Failed to fetch'), { sinRed: true });
      if ((o.method || 'GET') === 'GET') {
        if (/\/fotos/.test(ruta)) return [];
        return /albaranes\/7$/.test(ruta) ? {
          id: 7, numero: 'ALB-7', estado: m.guardo.albaran ? 'firmado' : 'emitido', fecha: '2026-12-24T08:00:00.000Z', lineas: [{ concepto: 'Tubo', cantidad: 2, unidad: 'm' }],
          customer: { name: 'Cliente' }, job: { id: 3, titulo: 'Obra' }, estadoFacturacion: 'sin_facturar', modoValoracion: 'SIN_VALORAR', pendientes: [], enviadoParaFirma: false,
        } : {
          id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: '2026-12-24T08:00:00.000Z', obra: 'Obra', tecnicos: [], estado: 'borrador', lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }],
          firmoElCliente: !!m.guardo.parte, firmoElTecnico: !!m.guardo['parte-tecnico'], puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, fotos: [], huella: 'h1',
        };
      }
      const de = Object.keys(DOC).find((t) => DOC[t].ruta === ruta);
      if (!de) return { ok: true };
      const n = m.llego.push(JSON.parse(o.body).signatureData.slice(-1));
      if (m.alRecibir) await m.alRecibir(n);
      // Como el servidor (SCRUM-1302k/s): una firma, y a la repetida «ya la tengo».
      if (m.guardo[de]) throw Object.assign(new Error('409'), { status: 409, code: de === 'albaran' ? 'albaran_locked' : 'parte_locked' });
      m.guardo[de] = JSON.parse(o.body).signatureData.slice(-1);
      return { ok: true };
    },
  };
  Object.assign(ctx, { appMerchantId: 1, appTeamMemberId: 5, appUserRole: 'admin', apiRequest: m.pedir, PLAZO_RED_MS: 300, // 60 ms para el almacén
    appAlbaranRotulos: dom.ALBARAN_ROTULOS, appAlbaranAyudas: dom.ALBARAN_AYUDAS, appAlbaranFirmanteOpciones: dom.firmanteCalidadOpciones() });
  const escuchar = ctx.alConfirmarseFirmas;
  ctx.alConfirmarseFirmas = (fn) => { m.escuchas += 1; let viva = true; const dejar = escuchar(fn); return () => { if (viva) m.escuchas -= 1; viva = false; dejar(); }; };
  // El mini-DOM no dibuja: el recuadro recibe un contexto inerte, y su imagen acaba en el trazo que toque.
  const crear = ctx.document.createElement.bind(ctx.document);
  ctx.document.createElement = (tag) => {
    const n = crear(tag);
    if (String(tag).toLowerCase() === 'canvas') Object.assign(n, { getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 150 }), setPointerCapture: () => {}, toDataURL: () => 'data:image/png;base64,' + 'A'.repeat(400) + m.trazo });
    return n;
  };
  await ctx.leerFirmasPendientes();
  const c = b.mk('div'); ctx.document.body.appendChild(c);
  if (tipo === 'albaran') await ctx.renderAlbaranDetailView(c, 7); else await ctx.renderParteDetailView(c, 7);
  await pausa(50);
  m.ofrece = () => todos(c).some(DOC[tipo].boton);
  const enElPad = (f) => todos(ctx.document.body).filter((n) => n && n.className === 'firma-pad').flatMap((p) => todos(p)).find(f);
  const boton = (t) => enElPad((n) => n.tagName === 'BUTTON' && t.test(n._texto));
  m.pad = () => { const a = enElPad((n) => n.getAttribute && n.getAttribute('data-sp-aviso') !== null); return a ? a._texto || '' : 'CERRADO'; };
  m.trazar = (cual) => { m.trazo = cual; const l = enElPad((n) => n.tagName === 'CANVAS'); for (const e of ['pointerdown', 'pointermove', 'pointerup']) l.disparar(e); };
  m.pulsar = () => boton(/^(Confirmar firma|Reintentar)$/).click();
  m.boton = (t) => boton(t);
  m.abrirPad = async () => {
    todos(c).find(DOC[tipo].boton).click();
    await hasta(() => m.pad() !== 'CERRADO'); assert.notEqual(m.pad(), 'CERRADO', '🔴 SUELO: el pad no se abre');
    const nombre = enElPad((n) => n.tagName === 'INPUT' && n.type === 'text'); nombre.value = 'Ana'; nombre.disparar('input');
  };
  /** Cola sin contestar y sin red: el pad se queda pidiendo repetir la firma A. */
  m.hastaElAviso = async () => {
    m.atascar(true); m.red = false; await m.abrirPad(); m.trazar('A'); m.pulsar();
    await hasta(() => m.pad()); assert.equal(m.pad(), PIDE_REPETIR, '🔴 SUELO');
  };
  /** Vuelve la red y la cola contesta. */
  m.vuelve = () => { m.red = true; m.atascar(false); return m.ctx.drenarSiNoSeEstaDrenando(); };
  return m;
}

async function terminaSolo(tipo) {
  const m = await movil(tipo); await m.hastaElAviso();
  await m.vuelve(); await hasta(() => m.pad() === 'CERRADO' && !m.ofrece());
  assert.equal(m.pad(), 'CERRADO', '🔴 pide repetir una firma que ya está en YaQu');
  assert.deepEqual([m.llego, m.guardo[tipo], m.ofrece()], [['A'], 'A', false]);
  return m;
}

test('SCRUM-307 T6 · 🔴 el albarán: la cola la sube con el pad abierto, y el pad termina solo', { timeout: 20000 }, async () => {
  await terminaSolo('albaran');
});

test('SCRUM-307 T6 · 🔴 el parte: la cola la sube con el pad abierto, y termina como si hubiera subido a la primera', { timeout: 20000 }, async () => {
  const m = await movil('parte'); let cierre; const abrir = m.ctx.openSignaturePad;
  m.ctx.openSignaturePad = (o) => abrir({ ...o, onClose: (c) => { cierre = c; return o.onClose(c); } });
  await m.hastaElAviso(); await m.vuelve(); await hasta(() => m.pad() === 'CERRADO' && !m.ofrece());
  assert.deepEqual([m.pad(), m.llego, m.ofrece()], ['CERRADO', ['A'], false], '🔴 pide repetir una firma que ya está en YaQu');
  assert.equal(cierre.confirmada, true, '🔴 se cierra como si se hubiera cancelado: no lleva al PDF firmado');
});

test('SCRUM-307 T6 · 🔴 la firma del técnico, igual', { timeout: 20000 }, async () => {
  await terminaSolo('parte-tecnico');
});

test('SCRUM-307 T6 · 🔴 mientras la cola no contesta, el pad sigue como estaba: no se da por subida', { timeout: 20000 }, async () => {
  const m = await movil('albaran'); await m.hastaElAviso();
  m.red = true; await m.ctx.drenarSiNoSeEstaDrenando(); await pausa(100);
  assert.deepEqual([m.pad(), m.llego], [PIDE_REPETIR, []], '🔴 dice que ha subido sin haber podido mirar');
  m.atascar(false); await hasta(() => m.pad() === 'CERRADO');
  assert.deepEqual([m.pad(), m.llego], ['CERRADO', ['A']]);
});

/** La de la cola está de camino; se pulsa «Reintentar» y las dos quedan en el servidor. `suelta[n]()` contesta la n. */
async function lasDosDeCamino(m, trazo) {
  const suelta = {}; m.alRecibir = (n) => new Promise((ok, no) => { suelta[n] = (e) => (e ? no(e) : ok()); });
  const vaciado = m.vuelve(); await hasta(() => m.llego.length === 1);
  if (trazo) { m.boton(/^Borrar$/).click(); m.trazar(trazo); }
  m.pulsar(); await hasta(() => m.llego.length === 2); assert.equal(m.llego.length, 2, '🔴 SUELO');
  return { suelta, vaciado };
}

test('SCRUM-307 T6 · 🔴 sube la de la cola y la de «Reintentar» se corta: tampoco se pide repetir', { timeout: 20000 }, async () => {
  const m = await movil('albaran'); await m.hastaElAviso();
  const { suelta, vaciado } = await lasDosDeCamino(m);
  suelta[1](); await vaciado;
  m.alRecibir = null; suelta[2](Object.assign(new Error('Failed to fetch'), { sinRed: true }));
  await hasta(() => m.pad() !== ''); await pausa(50);
  assert.deepEqual([m.pad(), m.guardo.albaran], ['CERRADO', 'A'], '🔴 dice que se enviará algo que ya está en YaQu');
  await m.ctx.drenarSiNoSeEstaDrenando();
  assert.equal((await m.ctx.leerFirmasPendientes()).firmas.length, 0);
});

test('SCRUM-307 T6 · con «Reintentar» en marcha se le deja acabar, y queda una sola firma', { timeout: 20000 }, async () => {
  const m = await movil('albaran'); await m.hastaElAviso();
  const { suelta, vaciado } = await lasDosDeCamino(m, 'B');
  suelta[1](); await vaciado; await pausa(30);
  assert.equal(m.pad(), '', 'el intento sigue en marcha');
  suelta[2](); await hasta(() => m.pad() === 'CERRADO' && !m.ofrece());
  assert.deepEqual([m.pad(), m.llego, m.guardo.albaran, m.ofrece()], ['CERRADO', ['A', 'B'], 'A', false]);
});

test('SCRUM-307 T6 · 🔴 borrar y volver a trazar mientras sube: el pad termina y no se manda una segunda', { timeout: 20000 }, async () => {
  const m = await movil('parte'); await m.hastaElAviso();
  m.boton(/^Borrar$/).click(); m.trazar('B');
  await m.vuelve(); await hasta(() => m.pad() === 'CERRADO' && !m.ofrece());
  assert.deepEqual([m.pad(), m.llego, m.guardo.parte], ['CERRADO', ['A'], 'A']);
});

test('SCRUM-307 T6 · si se vuelve a firmar sin red, sube la última y solo ésa', { timeout: 20000 }, async () => {
  const m = await movil('parte'); await m.hastaElAviso();
  m.boton(/^Borrar$/).click(); m.trazar('B'); m.pulsar(); await hasta(() => m.pad());
  await m.vuelve(); await hasta(() => m.pad() === 'CERRADO');
  assert.deepEqual([m.pad(), m.llego, m.guardo.parte], ['CERRADO', ['B'], 'B']);
});

test('SCRUM-307 T6 · 🔴 el servidor falla con la firma ya en la cola: cuando sube, no se pide más', { timeout: 20000 }, async () => {
  const m = await movil('albaran'); await m.abrirPad(); m.trazar('A');
  m.alRecibir = async () => { throw Object.assign(new Error('500'), { status: 500 }); };
  m.pulsar(); await hasta(() => m.pad()); assert.match(m.pad(), /^No hemos podido registrar la firma/, 'SUELO');
  m.alRecibir = null; await m.ctx.drenarSiNoSeEstaDrenando(); await hasta(() => m.pad() === 'CERRADO');
  assert.deepEqual([m.pad(), m.guardo.albaran], ['CERRADO', 'A']);
});

test('SCRUM-307 T6 · 🔴 sube la firma de OTRO documento: el pad sigue pidiendo la suya', { timeout: 20000 }, async () => {
  const m = await movil('parte'); await m.hastaElAviso(); m.atascar(false); await pausa(100);
  await m.ctx.quitarFirmaPendiente('firma:parte:7'); // la suya no está: lo que suba será sólo lo ajeno
  const cuerpo = { signatureData: 'data:image/png;base64,XX', firmadoPorNombre: 'Otro' };
  await m.ctx.encolarFirma(7, cuerpo, 'albaran'); await m.ctx.encolarFirma(8, cuerpo, 'parte');
  const oido = []; m.ctx.alConfirmarseFirmas((l) => oido.push(...l.map((x) => x.tipo + ':' + x.documentoId)));
  m.red = true; await m.ctx.drenarSiNoSeEstaDrenando(); await pausa(50);
  assert.deepEqual([oido.sort(), m.pad()], [['albaran:7', 'parte:8'], PIDE_REPETIR]);
});

test('SCRUM-307 T6 · con el aviso de «guardada en este móvil» tampoco se queda abierto (T7)', { timeout: 20000 }, async () => {
  for (const tipo of ['albaran', 'parte']) {
    const m = await movil(tipo); m.red = false; await m.abrirPad(); m.trazar('A'); m.pulsar();
    await hasta(() => m.pad()); assert.match(m.pad(), GUARDADA, 'SUELO');
    await m.vuelve(); await hasta(() => m.pad() === 'CERRADO');
    assert.deepEqual([m.guardo[tipo], m.pad()], ['A', 'CERRADO'], tipo);
  }
});

test('SCRUM-307 T6 · al cancelar, el pad deja de escuchar a la cola', { timeout: 20000 }, async () => {
  const m = await movil('albaran'); const antes = m.escuchas;
  await m.abrirPad(); assert.equal(m.escuchas, antes + 1, 'SUELO');
  m.boton(/^Cancelar$/).click();
  assert.equal(m.escuchas, antes);
});
