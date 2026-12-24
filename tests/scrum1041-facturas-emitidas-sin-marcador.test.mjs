// tests/scrum1041-facturas-emitidas-sin-marcador.test.mjs — SCRUM-1041
//
// LOS 4 TEXTOS DE LA CARD «FACTURAS EMITIDAS» (exportView.js), FIRMADOS POR EL ORQUESTADOR POR DELEGACIÓN
// (docs/microcopy/2026-09-22-SCRUM-1041-facturas-emitidas.md, SCRUM-1041 c.16306), YA NO LLEVAN `[PENDIENTE microcopy oficial]`.
//
// BLOQUE B (24-dic-2026) · los 5 avisos del libro (`libroRegistroView.js`) tampoco lo llevan ya. Hasta
// hoy esta prueba exigía lo CONTRARIO, porque esperaban al asesor (`docs/legal/PREGUNTAS_ASESOR.md`
// §21). El fundador autorizó por escrito cambiar los textos y esta prueba; los textos, en SCRUM-1041
// c.24647: solo hechos, sin consejos. El FONDO (aconsejar, bloquear la descarga, decir el importe que
// queda fuera) sigue siendo del asesor. Aquí se pinta la pantalla de verdad y se lee lo que sale.
//
// Por AST, no por texto (SCRUM-203): un marcador dentro de un COMENTARIO no llega a la pantalla
// y no cuenta — mismo criterio que `tests/scrum402-marcador-no-se-pinta.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR_JS = path.join(RAIZ, 'public/dashboard/js');
const MARCA = '[PENDIENTE';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/libroRegistroView.js',
    de: "' facturas y no ha salido ningún asiento.'",
    a: "' facturas y no sale ningún asiento.'",
    cae: 'los 5 avisos del libro pintan su texto EXACTO, y ninguno lleva «[PENDIENTE»',
  },
  {
    fichero: 'public/dashboard/js/libroRegistroView.js',
    de: 'Se ha revisado 1 factura y no',
    a: 'Se han revisado 1 factura y no',
    cae: 'los 5 avisos del libro pintan su texto EXACTO, y ninguno lleva «[PENDIENTE»',
  },
  {
    fichero: 'public/dashboard/js/libroRegistroView.js',
    de: 'No se han podido leer los importes de estas facturas: ',
    a: 'Hay importes que no se han podido leer: ',
    cae: 'los 5 avisos del libro pintan su texto EXACTO, y ninguno lleva «[PENDIENTE»',
  },
  {
    fichero: 'public/dashboard/js/libroRegistroView.js',
    de: "avisoAjenas: 'Se han",
    a: "avisoAjenas: '[PENDIENTE microcopy oficial] Se han",
    cae: 'los 5 avisos del libro pintan su texto EXACTO, y ninguno lleva «[PENDIENTE»',
  },
  {
    fichero: 'public/dashboard/js/libroRegistroView.js',
    de: "' factura sin número no aparece como asiento.'",
    a: "' facturas sin número no aparecen como asiento.'",
    cae: 'los 5 avisos del libro pintan su texto EXACTO, y ninguno lleva «[PENDIENTE»',
  },
  {
    fichero: 'public/dashboard/js/libroRegistroView.js',
    de: "trazaNoSellado: 'Albarán posterior al sello'",
    a: "trazaNoSellado: 'Albarán posterior'",
    cae: 'los 5 avisos del libro pintan su texto EXACTO, y ninguno lleva «[PENDIENTE»',
  },
];

/** Marcadores que viven en un LITERAL (los que pueden pintarse) — mismo criterio que SCRUM-402. */
function marcadoresEnLiterales(codigo, nombre) {
  const sf = ts.createSourceFile(nombre, codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const hallados = [];
  const v = (n) => {
    const trozos = ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)
      ? [n]
      : ts.isTemplateExpression(n) ? [n.head, ...n.templateSpans.map((s) => s.literal)] : [];
    if (trozos.some((t) => t.text.includes(MARCA))) {
      hallados.push(sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1);
    }
    ts.forEachChild(n, v);
  };
  v(sf);
  return hallados;
}

const leer = (nombre) => fs.readFileSync(path.join(DIR_JS, nombre), 'utf8');

test('SCRUM-1041 · SUELO: el detector VE un marcador puesto a mano en el libro', () => {
  const firmado = 'Se han descartado facturas que no son de este negocio.';
  const vista = leer('libroRegistroView.js');
  const conMarca = vista.replace(firmado, '[PENDIENTE microcopy oficial] ' + firmado);
  assert.notEqual(conMarca, vista, '🔴 la sustitución no encontró el texto: el fixture no vale.');
  assert.equal(marcadoresEnLiterales(conMarca, 'libroRegistroView.js').length, 1,
    '🔴 ESCÁNER CIEGO: si no ve el que se le pone a mano, su "cero" no significa nada.');
});

test('SCRUM-1041 · CONTROL NEGATIVO: un marcador dentro de un comentario no cuenta', () => {
  const falso = '// [PENDIENTE microcopy oficial] esto es un comentario\nconst x = "ok";';
  assert.equal(marcadoresEnLiterales(falso, 'x.js').length, 0,
    '🔴 el detector acusa a un comentario: cobraría un impuesto sobre la claridad del código.');
});

test('SCRUM-1041 · ROJO histórico: con el texto de antes, el detector SÍ caía', () => {
  const viejo = leer('exportView.js').replace(
    'Un CSV con las facturas que has emitido en un trimestre.',
    '[PENDIENTE microcopy oficial]',
  );
  assert.notEqual(viejo, leer('exportView.js'), '🔴 la sustitución no encontró el texto nuevo: el fixture no vale.');
  assert.ok(marcadoresEnLiterales(viejo, 'exportView.js').length > 0,
    '🔴 con el marcador puesto a mano el detector no lo ve: no es que el ticket esté hecho, es que el test está ciego.');
});

test('SCRUM-1041 · exportView.js: CERO marcadores pintables (los 4 de la card «Facturas emitidas»)', () => {
  const hallados = marcadoresEnLiterales(leer('exportView.js'), 'exportView.js');
  assert.deepEqual(hallados, [],
    `🔴 exportView.js todavía tiene marcador en la(s) línea(s) ${hallados.join(', ')}.`);
});

test('SCRUM-1041 · los 4 textos aprobados están, literales, en exportView.js', () => {
  const vista = leer('exportView.js');
  const APROBADOS = [
    'Un CSV con las facturas que has emitido en un trimestre.',
    '>Año</label>',
    '>Trimestre</label>',
    '>Descargar CSV</button>',
  ];
  for (const t of APROBADOS) {
    assert.ok(vista.includes(t),
      `🔴 no encuentro el texto aprobado exacto «${t}» en exportView.js. Un renombre también es ` +
      'microcopy nueva y la aprueba el fundador (regla 30).');
  }
});

// ── BLOQUE B · los 5 avisos del libro, PINTADOS ──────────────────────────────────────────────────

function nodo(tagName) {
  const n = {
    tagName: String(tagName).toUpperCase(), children: [], style: {}, dataset: {}, className: '', _t: '',
    classList: { add() {}, remove() {}, contains: () => false },
    appendChild(c) { n.children.push(c); return c; },
    append(...cs) { n.children.push(...cs); },
    setAttribute(k, v) { n[k] = v; }, addEventListener() {},
    get textContent() { return n._t + n.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); },
    set textContent(v) { n._t = String(v); n.children = []; },
    set innerHTML(v) { n._t = String(v); n.children = []; },
    get innerHTML() { return n._t; },
  };
  return n;
}

/** Los textos de cada nodo de la pantalla del libro, pintada con esa respuesta del servidor. */
async function pintarLibro(respuesta) {
  const contenedor = nodo('div');
  const ctx = {
    document: { createElement: nodo, createTextNode: (t) => { const n = nodo('#text'); n.textContent = t; return n; } },
    window: {}, Intl, Date, Array, Number, String, Boolean, Object, JSON, isNaN, console,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['api.js', 'contacto.js']) vm.runInContext(leer(f), ctx, { filename: f });
  ctx.apiRequest = async () => respuesta;
  vm.runInContext(leer('libroRegistroView.js'), ctx, { filename: 'libroRegistroView.js' });
  ctx.window.renderLibroRegistroView(contenedor);
  for (let k = 0; k < 5; k++) await new Promise((r) => setImmediate(r));
  const textos = [];
  (function baja(n) { if (typeof n === 'string') return; textos.push(n._t); n.children.forEach(baja); })(contenedor);
  return textos;
}

const ASIENTO = {
  numero: 'F-1', fecha: '2026-03-04T10:00:00.000Z', tipo: 'F1', clienteId: 3, base: 100, cuota: 21,
  total: 121, moneda: 'EUR', estado: 'paid', enlaces: { albaranes: [], albaranesNoSellados: 0 },
};
const LIBRO = { asientos: [ASIENTO], miradas: 1, ajenas: 0, sinNumero: 0, importesIlegibles: [] };

const AVISOS = [
  ['descuadre', { ...LIBRO, asientos: [], miradas: 40 }, 'Se han revisado 40 facturas y no ha salido ningún asiento.'],
  ['descuadre, una', { ...LIBRO, asientos: [], miradas: 1 }, 'Se ha revisado 1 factura y no ha salido ningún asiento.'],
  ['importes ilegibles', { ...LIBRO, importesIlegibles: ['F-1', 'F-7'] }, 'No se han podido leer los importes de estas facturas: F-1, F-7.'],
  ['ajenas', { ...LIBRO, ajenas: 2 }, 'Se han descartado facturas que no son de este negocio.'],
  ['sin número, una', { ...LIBRO, sinNumero: 1 }, '1 factura sin número no aparece como asiento.'],
  ['sin número, varias', { ...LIBRO, sinNumero: 3 }, '3 facturas sin número no aparecen como asiento.'],
  ['albarán posterior', { ...LIBRO, asientos: [{ ...ASIENTO, enlaces: { albaranes: [], albaranesNoSellados: 2 } }] }, 'Albarán posterior al sello ×2'],
];

test('SCRUM-1041 · los 5 avisos del libro pintan su texto EXACTO, y ninguno lleva «[PENDIENTE»', async () => {
  for (const [nombre, respuesta, texto] of AVISOS) {
    const textos = await pintarLibro(respuesta);
    assert.ok(textos.includes(texto),
      `🔴 «${nombre}» no pinta «${texto}». Lo pintado: ${JSON.stringify(textos.filter(Boolean))}`);
    assert.deepEqual(textos.filter((t) => t.includes(MARCA)), [], `🔴 «${nombre}» enseña el marcador.`);
  }
});

test('SCRUM-1041 · un libro que cuadra no pinta ninguno de los 5 avisos', async () => {
  const textos = await pintarLibro(LIBRO);
  assert.ok(textos.includes('F-1'), '🔴 CIEGO: la tabla no se ha pintado.');
  // Los mismos trozos que la prueba de arriba ve pintados cuando toca.
  const trozos = ['ningún asiento', 'No se han podido leer', 'de este negocio', 'sin número', 'posterior al sello'];
  for (const z of trozos) assert.ok(AVISOS.some((a) => a[2].includes(z)), `🔴 CIEGO: «${z}» no es de ningún aviso.`);
  assert.deepEqual(textos.filter((t) => trozos.some((z) => t.includes(z))), [],
    '🔴 un aviso de excepción sale en un libro que cuadra.');
});

test('SCRUM-1041 · libroRegistroView.js: CERO marcadores en sus literales', () => {
  const hallados = marcadoresEnLiterales(leer('libroRegistroView.js'), 'libroRegistroView.js');
  assert.deepEqual(hallados, [],
    `🔴 libroRegistroView.js todavía tiene marcador en la(s) línea(s) ${hallados.join(', ')}.`);
});
