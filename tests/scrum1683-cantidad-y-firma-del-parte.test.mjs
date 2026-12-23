// tests/scrum1683-cantidad-y-firma-del-parte.test.mjs — SCRUM-1683
//
// LA CANTIDAD SE LEE IGUAL EN TODAS PARTES, Y EL PAD DICE POR QUÉ NO DEJA CONFIRMAR.
//
//   ① PDF: «Cant.» desde el corte; un parte cuya PRIMERA firma es anterior conserva «UNDS» y nada más cambia.
//   ② FICHA: «Cant.» en los dos bloques, «2,5» también firmado, y sin la guía de las horas.
//   ③ PAD: las líneas van bajo su bloque y a la derecha sólo la cantidad (se leía «1 Materiales»).
//   ④ PAD: la pregunta de las calidades se lee, y «Confirmar firma» apagado dice qué falta, uno a la vez.
//
// Textos firmados: SCRUM-1656 comentario 23940. Se ejecuta el código real sobre el banco de vistas y `dist/`.
// Lo que NO mide: un navegador (el alto del pad, `scripts/guard-pad-de-firma-cabe.mjs`).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { ALBARAN_ROTULOS, PARTE_AYUDAS, firmanteCalidadOpciones } from '../dist/modules/jobs/domain/albaranFirmante.js';
import { generatePartePdf } from '../dist/modules/jobs/infra/partePdf.service.js';
import { firmasParaVer } from '../dist/modules/jobs/domain/firmasDelParte.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/infra/partePdf.service.ts', de: 'Math.min(...instantes) < CANTIDAD_DESDE', a: 'Math.max(...instantes) < CANTIDAD_DESDE', cae: 'SCRUM-1683 ①' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'esc(numeroParaLeer(unds))', a: 'esc(unds)', cae: 'SCRUM-1683 ②' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '        if (g.rotulo) {', a: '        if (false) {', cae: 'SCRUM-1683 ③' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '    syncOk(); // nace apagado, y diciendo por qué', a: '    okBtn.disabled = true;', cae: 'SCRUM-1683 ④' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '          cuerpo.appendChild(pregunta);', a: '', cae: 'SCRUM-1683 ④' },
];

// ═══ ① EL PDF ══════════════════════════════════════════════════════════════════════════════════

/** Las cadenas que pinta pdfkit, en orden (flujos inflados, operador TJ en hexadecimal). */
function textosDelPdf(buf) {
  const crudo = buf.toString('latin1');
  const dec = new TextDecoder('windows-1252');
  const out = [];
  for (const m of crudo.matchAll(/stream\r?\n/g)) {
    const ini = m.index + m[0].length;
    const fin = crudo.indexOf('endstream', ini);
    let contenido;
    try { contenido = zlib.inflateSync(buf.subarray(ini, fin)).toString('latin1'); } catch { continue; }
    for (const t of contenido.matchAll(/\[([^\]]*)\]\s*TJ/g)) {
      out.push(dec.decode(Buffer.from([...t[1].matchAll(/<([0-9a-fA-F]*)>/g)].map((h) => h[1]).join(''), 'hex')));
    }
  }
  return out;
}

async function papel(clienteAt, tecnicoAt) {
  return textosDelPdf(await generatePartePdf({
    numero: 'PT-2026-013', fecha: new Date('2026-12-04T08:00:00.000Z'), zona: 'Europe/Madrid',
    emisor: { nombre: 'Emisor QA', nif: null, direccion: null, telefono: null, logoUrl: null },
    cliente: { nombre: 'Cliente QA', nif: null }, obra: null, referencia: null, tipo: null, tecnicos: [],
    entrada: null, salida: null, desplazamientos: null, kilometros: null,
    lineas: [{ bloque: 'mano_obra', unds: 2.5, descripcion: 'Horas' }, { bloque: 'materiales', unds: 1, descripcion: 'Latiguillo' }],
    notas: null, tiempo: null, fotos: [], contenidoHash: null,
    firmas: firmasParaVer({ firmadoAt: clienteAt, firmadoPorNombre: 'A', firmadoTecnicoAt: tecnicoAt, firmadoTecnicoNombre: 'B' }, 'Europe/Madrid'),
  }));
}
const cuenta = (textos, literal) => textos.filter((t) => t === literal).length;

test('SCRUM-1683 ① · PDF: un parte YA firmado conserva «UNDS»; los de después dicen «Cant.»', async () => {
  const ANTES = new Date('2026-12-04T09:32:00.000Z');
  const DESPUES = new Date('2027-01-15T09:00:00.000Z');
  for (const [caso, c, t, unds, cant] of [
    ['los dos firmaron antes', ANTES, ANTES, 2, 0],
    ['sólo el técnico, antes', null, ANTES, 2, 0],
    ['el técnico antes y el cliente después: el contenido se cerró con la PRIMERA', DESPUES, ANTES, 2, 0],
    ['el último segundo de antes del corte', new Date('2026-12-27T22:59:59.000Z'), null, 2, 0],
    ['el corte', new Date('2026-12-27T23:00:00.000Z'), null, 0, 2],
    ['los dos firmaron después', DESPUES, DESPUES, 0, 2],
  ]) {
    const textos = await papel(c, t);
    assert.ok(textos.includes('Latiguillo'), `🔴 CIEGO: el extractor no ve las líneas (${caso})`);
    assert.equal(cuenta(textos, 'UNDS'), unds, `🔴 ${caso}: «UNDS»`);
    assert.equal(cuenta(textos, 'Cant.'), cant, `🔴 ${caso}: «Cant.»`);
  }
});

test('SCRUM-1683 ① · PDF: entre uno y otro sólo cambia esa palabra', async () => {
  const viejo = await papel(new Date('2026-12-04T09:32:00.000Z'), null);
  const nuevo = await papel(new Date('2027-01-15T09:32:00.000Z'), null);
  const sinFecha = (xs) => xs.filter((t) => !t.startsWith('Firmado el '));
  assert.deepEqual(sinFecha(viejo).map((t) => (t === 'UNDS' ? 'Cant.' : t)), sinFecha(nuevo));
});

// ═══ EL BANCO ══════════════════════════════════════════════════════════════════════════════════

const PARTE = {
  id: 7, numero: 'PT-2026-001', clienteNombre: 'Cliente QA', fecha: '2026-09-02T08:00:00.000Z', obra: '', referencia: '',
  entrada: '09:15', salida: '12:45', desplazamientos: 1, kilometros: 12.5, tecnicos: ['Uno'], tipo: 'mantenimiento',
  // A propósito, desordenadas: el material primero.
  lineas: [
    { bloque: 'materiales', unds: 1, descripcion: 'Latiguillo' },
    { bloque: 'mano_obra', unds: 2.5, descripcion: 'Horas de trabajo' },
    { bloque: 'materiales', unds: 3, descripcion: 'Junta' },
  ],
  notas: '', estado: 'borrador', firmoElCliente: false, firmoElTecnico: false,
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
};
const FIRMADO = { ...PARTE, estado: 'firmado', puedeEditarContenido: { ok: false, motivo: 'firmado' } };

function montar() {
  const responder = (d) => ({
    ok: true, status: 200, headers: { get: () => 'application/json' },
    json: async () => d, blob: async () => ({}), text: async () => JSON.stringify(d),
  });
  const banco = cargarDashboard(RAIZ, {
    red: {
      fetch: async () => responder({}),
      navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    },
  });
  const doc = banco.ctx.document;
  const crear = doc.createElement;
  doc.createElement = function (tag) {
    const n = crear.call(this, tag);
    if (String(tag).toLowerCase() === 'canvas') {
      n.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });
      n.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 190 });
      n.setPointerCapture = () => {};
    }
    return n;
  };
  const w = banco.ctx.window;
  w.appAlbaranRotulos = ALBARAN_ROTULOS;
  w.appAlbaranFirmanteOpciones = firmanteCalidadOpciones();
  w.appParteAyudas = PARTE_AYUDAS;
  return banco;
}

function htmlDelParte(parte) {
  const contenedor = { innerHTML: '' };
  assert.equal(montar().ctx.window.renderParte(contenedor, parte), true, '🔴 la vista se negó a pintar');
  assert.ok(contenedor.innerHTML.length > 1500, `🔴 CIEGO: pintó ${contenedor.innerHTML.length} caracteres`);
  return contenedor.innerHTML;
}

function abrirPad(quien) {
  const banco = montar();
  banco.ctx.window.firmarConRedDeSeguridad = async () => ({ rechazada: true });
  assert.equal(banco.ctx.window.firmarParte(PARTE, {}, quien), true, '🔴 CIEGO: el pad no se abrió');
  const pad = todos(banco.ctx.document.body).filter((n) => n.getAttribute && n.getAttribute('role') === 'dialog').pop();
  assert.ok(pad, '🔴 CIEGO: no hay pad en el DOM');
  const nodo = (sel) => { const n = pad.querySelector(sel); assert.ok(n, `🔴 CIEGO: el pad no trae ${sel}`); return n; };
  return {
    pad, nodo,
    falta: () => nodo('[data-sp-falta]').textContent,
    ok: () => todos(pad).find((n) => n.tagName === 'BUTTON' && n.textContent === 'Confirmar firma'),
    escribir: (n, v) => { n.value = v; n.disparar('input'); },
    trazar: () => { const c = nodo('canvas'); c.disparar('pointerdown'); c.disparar('pointermove'); },
  };
}

// ═══ ② LA FICHA ════════════════════════════════════════════════════════════════════════════════

test('SCRUM-1683 ② · ficha: «Cant.» en los dos bloques, sin la guía de las horas', () => {
  const abierto = htmlDelParte(PARTE);
  for (const html of [abierto, htmlDelParte(FIRMADO)]) {
    assert.equal(html.split('parte-col-unds">Cant.<').length - 1, 2, '🔴 la cabecera de la cantidad no es «Cant.» en los dos bloques');
    assert.ok(!html.includes('UNDS'), '🔴 sigue diciendo «UNDS»');
  }
  // La guía salía sólo con los dos selectores de hora. Lo que va ahora detrás del título son las casillas.
  assert.ok(abierto.includes('type="time"'), '🔴 CIEGO: sin selector de hora la guía no salía nunca');
  assert.match(abierto, /Horas y desplazamiento<\/h4><div class="parte-horas-par"/, '🔴 hay algo entre el título y las horas: ¿ha vuelto la guía?');
});

test('SCRUM-1683 ② · ficha: firmado se lee «2,5», y la casilla editable conserva el punto que exige', () => {
  const firmado = htmlDelParte(FIRMADO);
  assert.ok(firmado.includes('parte-col-unds">2,5<'), '🔴 el parte firmado no dice «2,5»');
  assert.ok(firmado.includes('12,5 km'), '🔴 los kilómetros firmados no dicen «12,5 km»');
  const abierto = htmlDelParte(PARTE);
  assert.ok(abierto.includes('value="2.5"') && abierto.includes('value="12.5"'),
    '🔴 una casilla `type="number"` con «2,5» en su `value` sale VACÍA: se perdería el dato');
});

// ═══ ③ EL RESUMEN DEL PAD ══════════════════════════════════════════════════════════════════════

test('SCRUM-1683 ③ · pad: cada línea bajo su bloque, y a la derecha sólo la cantidad', () => {
  for (const quien of ['cliente', 'tecnico']) {
    const resumen = abrirPad(quien).nodo('[data-firma-albaran]');
    const grupos = todos(resumen).filter((n) => n.getAttribute && n.getAttribute('data-firma-grupo'));
    assert.deepEqual(grupos.map((g) => g.textContent), ['Mano de obra', 'Materiales'], '🔴 los bloques no encabezan sus líneas, en el orden del papel');
    const celdas = todos(resumen).filter((n) => n.tagName === 'TABLE')
      .map((t) => [...t.innerHTML.matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((m) => m[1]));
    assert.deepEqual(celdas, [['Horas de trabajo', '2,5'], ['Latiguillo', '1', 'Junta', '3']],
      '🔴 la cantidad no va sola («1 Materiales»), o falta una línea de las que se firman');
  }
});

test('SCRUM-1683 ③ · pad: una línea sin bloque conocido no se calla; el albarán, con su unidad y su tabla única', () => {
  const banco = montar();
  let recibido = null;
  banco.ctx.window.firmarParte({ ...PARTE, lineas: [{ bloque: 'otro', unds: 4, descripcion: 'Suelta' }, ...PARTE.lineas] },
    { abrirPad: (o) => { recibido = o; }, firmar: async () => ({}) }, 'cliente');
  assert.equal(recibido.albaran.lineas.length, 4, '🔴 se firma algo que el pad no enseña');
  assert.equal(recibido.albaran.lineas[3].concepto, 'Suelta');

  banco.ctx.window.openSignaturePad({ albaran: { cliente: 'X', lineas: [{ concepto: 'Tubo', cantidad: 2.5, unidad: 'm' }, { concepto: 'Codo', cantidad: 1 }] } });
  const nodos = todos(banco.ctx.document.body);
  const tablas = nodos.filter((n) => n.tagName === 'TABLE');
  assert.equal(tablas.length, 1, '🔴 el albarán ya no pinta su tabla única');
  assert.match(tablas[0].innerHTML, />2,5 m</, '🔴 el albarán ha perdido la unidad');
  assert.equal(nodos.filter((n) => n.getAttribute && n.getAttribute('data-firma-grupo')).length, 0);
});

// ═══ ④ POR QUÉ NO DEJA CONFIRMAR ═══════════════════════════════════════════════════════════════

test('SCRUM-1683 ④ · pad del cliente: dice qué falta, uno a la vez, y calla cuando ya se puede', () => {
  const p = abrirPad('cliente');
  assert.equal(p.falta(), 'Falta el nombre de quien firma.', '🔴 «Confirmar firma» nace apagado y no dice por qué');
  assert.equal(p.ok().disabled, true);
  assert.equal(p.ok().getAttribute('aria-describedby'), p.nodo('[data-sp-falta]').id, '🔴 el lector de pantalla no lo une al botón');

  p.escribir(p.nodo('#sp-nombre'), 'Persona QA');
  assert.equal(p.falta(), 'Falta la firma en el recuadro.');
  p.trazar();
  assert.equal(p.falta(), '', '🔴 dice que falta algo con el botón encendido');
  assert.equal(p.ok().disabled, false);

  todos(p.pad).find((n) => n.tagName === 'BUTTON' && n.textContent === 'Borrar').click();
  assert.equal(p.falta(), 'Falta la firma en el recuadro.', '🔴 borrado el trazo, vuelve a callar');
});

test('SCRUM-1683 ④ · «Otro» marcado y vacío dice que falta escribirlo; sin marcar nada, no bloquea', () => {
  const p = abrirPad('cliente');
  p.escribir(p.nodo('#sp-nombre'), 'Persona QA');
  p.trazar();
  const lista = todos(p.pad).find((n) => n.getAttribute && n.getAttribute('role') === 'radiogroup');
  const libre = firmanteCalidadOpciones().find((c) => c.libre);
  const radio = todos(lista).find((n) => n.type === 'radio' && n.value === libre.id);
  assert.ok(radio, '🔴 CIEGO: no está la opción «Otro»');
  radio.checked = true;
  const consulta = lista.querySelector;
  lista.querySelector = function (s) { return /:checked/.test(s) ? radio : consulta.call(this, s); };
  lista.disparar('change');
  assert.equal(p.falta(), 'Falta escribir en calidad de qué firma.');
  assert.equal(p.ok().disabled, true);
  p.escribir(todos(lista).find((n) => n.type === 'text'), 'Vecina');
  assert.equal(p.falta(), '');
  assert.equal(p.ok().disabled, false);
});

test('SCRUM-1683 ④ · la pregunta de las calidades se LEE encima de ellas; al técnico no se le hace', () => {
  const p = abrirPad('cliente');
  const pregunta = p.nodo('#sp-calidad-pregunta');
  assert.equal(pregunta.textContent, ALBARAN_ROTULOS.firmadoPorCalidad);
  const orden = todos(p.pad);
  const lista = orden.find((n) => n.getAttribute && n.getAttribute('role') === 'radiogroup');
  assert.ok(orden.indexOf(pregunta) < orden.indexOf(lista), '🔴 la pregunta va detrás de sus respuestas');
  assert.equal(lista.getAttribute('aria-labelledby'), pregunta.id);
  assert.equal(abrirPad('tecnico').pad.querySelector('#sp-calidad-pregunta'), null);
});
