// SCRUM-307 (T7) · EL RECUADRO DE LA FIRMA SE CIERRA SOLO CUANDO SUBE, Y SI SE DESCARTA UNA SEGUNDA SE DICE.
//
// Con «Sin conexión. La firma está guardada en este móvil…» puesto, el recuadro seguía abierto después de subir. Y si se
// firmaba dos veces, el servidor se quedaba con una y nadie decía que la otra no valía. La ficha, el pad, la cola y el
// almacén REALES sobre `fake-indexeddb`; se dobla el servidor. En navegador a 390: `docs/master/SCRUM-307.md` §18.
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
  { fichero: 'public/dashboard/js/signaturePad.js', de: '        hayAviso = true;\n', a: '', cae: 'el albarán: con' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '        if (!hayAviso) return;\n        confirmada = true;\n', a: '        if (!hayAviso) return;\n', cae: 'el parte: con' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '        if (!hayAviso) return;\n', a: '', cae: 'sin haber firmado en él' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '      trazoSinMandar = true;\n', a: '', cae: 'a medio trazar' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '      trazoSinMandar = false;\n', a: '', cae: 'el albarán: con' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: 'if (hasInk && trazoSinMandar)', a: 'if (trazoSinMandar)', cae: 'borrada y sin volver a trazar' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'Es la que vale.', a: 'Vale esa.', cae: 'a medio trazar' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '      decirSiSeDescarto(clave);\n', a: '', cae: 'se manda otra' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '  for (const c of confirmadas) decirSiSeDescarto(claveDeFirma(c.documentoId, c.tipo)); // SCRUM-307 (T7)\n', a: '', cae: 'con el recuadro ya cerrado' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '  las.ultima = null;\n', a: '', cae: 'las dos de camino' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (window.confirmaElServidor(respuesta)) las.vale = trazo;', a: '', cae: 'la segunda se corta' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (primeraVez && (', a: 'if ((', cae: 'pudo ser la segunda' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '!las.trazos.get(las.ultima) && [...las.trazos.values()].some(Boolean)', a: '!las.trazos.get(las.ultima)', cae: 'desde otro sitio' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'window.navigator && window.navigator.onLine === false', a: 'false', cae: 'con el recuadro ya cerrado' },
];

const pausa = (ms = 25) => new Promise((r) => setTimeout(r, ms));
/** Espera a que pase. Si no pasa en 3 s, sigue y lo dice el `assert`. */
const hasta = async (pasa) => { const fin = Date.now() + 3000; while (Date.now() < fin && !(await pasa())) await pausa(10); };
const SE_DESCARTO = 'Ya había subido la firma anterior. Es la que vale.';
const GUARDADA = /^Sin conexión\. La firma está guardada en este móvil/;
const DOC = {
  albaran: { ruta: '/admin/albaranes/7/firmar', boton: (n) => n.dataset && n.dataset.accion === 'btnFirmarAqui' },
  parte: { ruta: '/admin/partes/7/firmar', boton: (n) => n.getAttribute && n.getAttribute('data-parte-firmar') !== null },
  'parte-tecnico': { ruta: '/admin/partes/7/firmar-tecnico', boton: (n) => n.getAttribute && n.getAttribute('data-parte-firmar-tecnico') !== null },
};

/** Un móvil con la ficha 7 abierta. `sePierde`: el servidor guarda la firma y la respuesta no llega. */
async function movil(tipo) {
  const b = montarAlmacen(RAIZ, { indexedDB: new IDBFactory() });
  assert.equal(porQueEstariaCiego(b, RAIZ), null, '🔴 SUELO');
  const ctx = b.ctx;
  const m = {
    ctx, get red() { return ctx.navigator.onLine; }, set red(hay) { ctx.navigator.onLine = hay; }, llego: [], guardo: {}, trazo: 'A', dicho: [], lecturas: 0,
    alRecibir: null, sePierde: false,
    pedir: async (ruta, o = {}) => {
      if (!m.red) throw Object.assign(new Error('Failed to fetch'), { sinRed: true });
      if ((o.method || 'GET') === 'GET') {
        if (/\/fotos/.test(ruta)) return [];
        m.lecturas += 1;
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
      if (m.sePierde) throw Object.assign(new Error('Failed to fetch'), { sinRed: true }); // llegó, y la respuesta no
      return { ok: true };
    },
  };
  Object.assign(ctx, { appMerchantId: 1, appTeamMemberId: 5, appUserRole: 'admin', apiRequest: m.pedir, PLAZO_RED_MS: 15000, showToast: (texto, clase) => m.dicho.push([texto, clase]),
    appAlbaranRotulos: dom.ALBARAN_ROTULOS, appAlbaranAyudas: dom.ALBARAN_AYUDAS, appAlbaranFirmanteOpciones: dom.firmanteCalidadOpciones() });
  // El mini-DOM no dibuja: el recuadro recibe un contexto inerte, y su imagen acaba en el trazo que toque.
  const crear = ctx.document.createElement.bind(ctx.document);
  ctx.document.createElement = (tag) => {
    const n = crear(tag);
    if (String(tag).toLowerCase() === 'canvas') Object.assign(n, { getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 150 }), setPointerCapture: () => {}, toDataURL: () => 'data:image/png;base64,' + 'A'.repeat(400) + m.trazo });
    return n;
  };
  ctx.navigator = Object.assign(ctx.navigator || {}, { onLine: true });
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
  m.cierres = []; const abrir = ctx.openSignaturePad;
  ctx.openSignaturePad = (o) => abrir({ ...o, onClose: (c) => { m.cierres.push(c.confirmada); return o.onClose(c); } });
  /** Firma y se queda con el aviso de «guardada en este móvil». */
  m.firmarSinRed = async (trazo) => {
    m.red = false;
    if (m.pad() === 'CERRADO') await m.abrirPad(); else m.boton(/^Borrar$/).click();
    m.trazar(trazo); m.pulsar(); await hasta(() => m.pad()); assert.match(m.pad(), GUARDADA, '🔴 SUELO');
  };
  m.vuelve = () => { m.red = true; return m.ctx.drenarSiNoSeEstaDrenando(); };
  m.cerrado = async () => { await hasta(() => m.pad() === 'CERRADO' && !m.ofrece()); await pausa(50); };
  return m;
}

async function seCierraSolo(tipo) {
  const m = await movil(tipo); await m.firmarSinRed('A');
  await m.vuelve(); await m.cerrado();
  assert.deepEqual([m.pad(), m.cierres, m.llego, m.guardo[tipo], m.ofrece()], ['CERRADO', [true], ['A'], 'A', false]);
  assert.deepEqual(m.dicho, [], '🔴 dice que se ha descartado una firma y sólo hubo una');
}

test('SCRUM-307 T7 · 🔴 el albarán: con «guardada en este móvil» puesto, sube y el recuadro se cierra solo', { timeout: 20000 }, async () => {
  await seCierraSolo('albaran');
});

test('SCRUM-307 T7 · 🔴 el parte: con «guardada en este móvil» puesto, sube y el recuadro se cierra solo', { timeout: 20000 }, async () => {
  await seCierraSolo('parte');
});

test('SCRUM-307 T7 · 🔴 la firma del técnico: con «guardada en este móvil» puesto, sube y el recuadro se cierra solo', { timeout: 20000 }, async () => {
  await seCierraSolo('parte-tecnico');
});

test('SCRUM-307 T7 · 🔴 un recuadro abierto sin haber firmado en él no se cierra, ni se repinta debajo', { timeout: 20000 }, async () => {
  const m = await movil('albaran');
  await m.ctx.encolarFirma(7, { signatureData: 'data:image/png;base64,Z', firmadoPorNombre: 'Ana' }, 'albaran');
  await m.abrirPad(); const antes = m.lecturas;
  await m.vuelve(); await pausa(100);
  assert.deepEqual([m.llego, m.pad(), m.lecturas, m.ofrece()], [['Z'], '', antes, true]);
  m.boton(/^Cancelar$/).click(); await m.cerrado();
  assert.deepEqual([m.lecturas, m.ofrece()], [antes + 1, false], 'al cerrarlo, la ficha se pone al día');
});

test('SCRUM-307 T7 · 🔴 sube la primera con la segunda a medio trazar: se cierra, y se dice que vale la primera', { timeout: 20000 }, async () => {
  for (const tipo of ['albaran', 'parte']) {
    const m = await movil(tipo); await m.firmarSinRed('A');
    m.boton(/^Borrar$/).click(); m.trazar('B');
    await m.vuelve(); await m.cerrado();
    assert.deepEqual([m.pad(), m.llego, m.guardo[tipo], m.dicho], ['CERRADO', ['A'], 'A', [[SE_DESCARTO, 'warn']]], tipo);
  }
});

test('SCRUM-307 T7 · borrada y sin volver a trazar: se cierra y no se dice nada', { timeout: 20000 }, async () => {
  const m = await movil('albaran'); await m.firmarSinRed('A');
  m.trazar('A'); m.boton(/^Borrar$/).click();
  await m.vuelve(); await m.cerrado();
  assert.deepEqual([m.pad(), m.dicho], ['CERRADO', []]);
});

test('SCRUM-307 T7 · 🔴 las dos de camino y vale la primera: se dice UNA vez', { timeout: 20000 }, async () => {
  const m = await movil('parte'); await m.firmarSinRed('A');
  const suelta = {}; m.alRecibir = (n) => new Promise((ok) => { suelta[n] = ok; });
  const vaciado = m.vuelve(); await hasta(() => m.llego.length === 1);
  m.boton(/^Borrar$/).click(); m.trazar('B'); m.pulsar(); await hasta(() => m.llego.length === 2);
  suelta[1](); await vaciado; suelta[2](); await m.cerrado();
  assert.deepEqual([m.pad(), m.llego, m.guardo.parte, m.dicho], ['CERRADO', ['A', 'B'], 'A', [[SE_DESCARTO, 'warn']]]);
});

test('SCRUM-307 T7 · 🔴 vale la primera y la segunda se corta: se dice igual', { timeout: 20000 }, async () => {
  const m = await movil('albaran'); await m.firmarSinRed('A');
  const suelta = {}; m.alRecibir = (n) => new Promise((ok, no) => { suelta[n] = (e) => (e ? no(e) : ok()); });
  const vaciado = m.vuelve(); await hasta(() => m.llego.length === 1);
  m.boton(/^Borrar$/).click(); m.trazar('B'); m.pulsar(); await hasta(() => m.llego.length === 2);
  suelta[1](); await vaciado; suelta[2](Object.assign(new Error('Failed to fetch'), { sinRed: true })); await m.cerrado();
  assert.deepEqual([m.pad(), m.guardo.albaran, m.dicho], ['CERRADO', 'A', [[SE_DESCARTO, 'warn']]]);
});

test('SCRUM-307 T7 · 🔴 la que llegó pudo ser la segunda: si no se sabe, no se dice que vale la primera', { timeout: 20000 }, async () => {
  const m = await movil('albaran'); await m.abrirPad(); m.trazar('A');
  m.alRecibir = async () => { throw Object.assign(new Error('Failed to fetch'), { sinRed: true }); };
  m.pulsar(); await hasta(() => m.pad()); m.alRecibir = null;
  m.boton(/^Borrar$/).click(); m.trazar('B'); m.sePierde = true; m.pulsar(); await hasta(() => m.llego.length === 2 && m.pad());
  m.sePierde = false; m.pulsar(); await m.cerrado();
  assert.deepEqual([m.pad(), m.llego, m.guardo.albaran, m.dicho], ['CERRADO', ['A', 'B', 'B'], 'B', []]);
});

test('SCRUM-307 T7 · 🔴 la primera llegó y la respuesta se perdió; se manda otra: se dice que vale la primera', { timeout: 20000 }, async () => {
  const m = await movil('albaran'); await m.abrirPad(); m.trazar('A'); m.sePierde = true; m.pulsar();
  await hasta(() => m.pad()); m.sePierde = false;
  m.boton(/^Borrar$/).click(); m.trazar('B'); m.pulsar(); await m.cerrado();
  assert.deepEqual([m.pad(), m.llego, m.guardo.albaran, m.dicho], ['CERRADO', ['A', 'B'], 'A', [[SE_DESCARTO, 'warn']]]);
});

test('SCRUM-307 T7 · 🔴 la segunda espera en la cola con el recuadro ya cerrado: al subir también se dice', { timeout: 20000 }, async () => {
  const m = await movil('parte'); await m.abrirPad(); m.trazar('A'); m.sePierde = true; m.pulsar();
  await hasta(() => m.pad()); m.sePierde = false; await m.firmarSinRed('B');
  m.boton(/^Cancelar$/).click(); await m.vuelve(); await m.cerrado();
  assert.deepEqual([m.llego, m.guardo.parte, m.dicho], [['A', 'B'], 'A', [[SE_DESCARTO, 'warn']]]);
});

test('SCRUM-307 T7 · la primera llegó, la respuesta se perdió y se manda la misma otra vez: no hay segunda firma, no se dice nada', { timeout: 20000 }, async () => {
  const m = await movil('albaran'); await m.abrirPad(); m.trazar('A'); m.sePierde = true; m.pulsar();
  await hasta(() => m.pad()); m.sePierde = false;
  m.pulsar(); await m.cerrado();
  assert.deepEqual([m.pad(), m.llego, m.guardo.albaran, m.dicho], ['CERRADO', ['A', 'A'], 'A', []]);
});

test('SCRUM-307 T7 · 🔴 si la que vale es la segunda no se dice que vale la primera', { timeout: 20000 }, async () => {
  const m = await movil('parte'); await m.firmarSinRed('A'); await m.firmarSinRed('B');
  await m.vuelve(); await m.cerrado();
  assert.deepEqual([m.pad(), m.llego, m.guardo.parte, m.dicho], ['CERRADO', ['B'], 'B', []]);
});

test('SCRUM-307 T7 · 🔴 firmado desde otro sitio: no se habla de una «firma anterior» que aquí no hubo', { timeout: 20000 }, async () => {
  const m = await movil('albaran'); m.guardo.albaran = 'Z';
  await m.abrirPad(); m.trazar('A'); m.pulsar(); await m.cerrado();
  assert.deepEqual([m.pad(), m.dicho], ['CERRADO', []]);
});

test('SCRUM-307 T7 · 🔴 el parte ha cambiado y no está firmado: no se dice que vale la anterior', { timeout: 20000 }, async () => {
  const m = await movil('parte'); await m.abrirPad(); m.trazar('A');
  m.alRecibir = async () => { throw Object.assign(new Error('Failed to fetch'), { sinRed: true }); };
  m.pulsar(); await hasta(() => m.pad());
  m.alRecibir = async () => { throw Object.assign(new Error('409'), { status: 409, code: 'parte_cambiado' }); };
  m.boton(/^Borrar$/).click(); m.trazar('B'); m.pulsar(); await hasta(() => m.pad() === 'CERRADO');
  assert.deepEqual([m.pad(), m.guardo.parte, m.dicho], ['CERRADO', undefined, []]);
});
