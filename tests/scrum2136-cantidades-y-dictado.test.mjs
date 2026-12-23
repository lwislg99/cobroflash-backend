// tests/scrum2136-cantidades-y-dictado.test.mjs — SCRUM-2136 (restos de SCRUM-1683)
//
//   ① El parte FIRMADO alinea cada cantidad con su cabecera «Cant.» en TODAS las anchuras: la regla vivía
//     dentro de una `@media (min-width…)` y a 390 px la cifra iba a la izquierda y la cabecera a la derecha.
//   ② La descripción de la propuesta del dictado es un `textarea` que crece, como la de las líneas guardadas:
//     en el `input` de una línea, a 390 px se cortaba.
//   ③ Y esa casilla no hereda el aspecto del cuadro del dictado, que vive en la misma tarjeta: con 88 px de alto
//     mínimo, «Revisión de sifón» ocupaba el doble que en el parte.
//
// Lo que NO mide: las cajas pintadas. Eso va en navegador, `docs/master/evidencias/SCRUM-2136/medir.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.parte-bloque td.parte-col-unds { text-align: right; font-variant-numeric: tabular-nums; }', a: '', cae: 'SCRUM-2136 ①' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "conectarDescripcion(d); // SCRUM-2136", a: '', cae: 'SCRUM-2136 ②' },
  { fichero: 'public/dashboard/css/styles.css', de: '[data-parte-dictado] textarea[data-dictado-texto] { min-height: 88px; }', a: '[data-parte-dictado] textarea { min-height: 88px; }', cae: 'SCRUM-2136 ③' },
];

// ═══ ① LA CANTIDAD, BAJO SU CABECERA ═══════════════════════════════════════════════════════════

/** El CSS que vale a cualquier anchura: sin comentarios y sin lo que vive dentro de un bloque `@…{ }`. */
function cssSinArrobas(css) {
  const limpio = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let fuera = '';
  let i = 0;
  while (i < limpio.length) {
    if (limpio[i] !== '@') { fuera += limpio[i++]; continue; }
    const llave = limpio.indexOf('{', i);
    const punto = limpio.indexOf(';', i);
    if (punto !== -1 && (llave === -1 || punto < llave)) { i = punto + 1; continue; }
    let nivel = 1;
    i = llave + 1;
    while (i < limpio.length && nivel > 0) { if (limpio[i] === '{') nivel++; else if (limpio[i] === '}') nivel--; i++; }
  }
  return fuera;
}

/** El último `text-align` que se declara para ese selector exacto, o null. */
function alineado(css, selector) {
  let valor = null;
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1].split(',').map((s) => s.trim()).includes(selector)) continue;
    const a = m[2].match(/text-align:\s*([a-z]+)/);
    if (a) valor = a[1];
  }
  return valor;
}

test('SCRUM-2136 ① · la cantidad y su cabecera se alinean igual en cualquier anchura, no sólo en la ancha', () => {
  const css = cssSinArrobas(fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8'));
  assert.ok(css.length > 50000, `🔴 CIEGO: quedan ${css.length} caracteres de CSS fuera de las @media`);
  assert.equal(alineado(css, '.parte-bloque th.parte-col-unds'), 'right', '🔴 CIEGO: no encuentro la alineación de la cabecera «Cant.»');
  assert.equal(alineado(css, '.parte-bloque td.parte-col-unds'), 'right',
    '🔴 en el móvil la cantidad del parte firmado no va bajo «Cant.»');
});

// ═══ ② LA PROPUESTA DEL DICTADO ════════════════════════════════════════════════════════════════

const LARGA = 'Cambio de latiguillos del lavabo y llave de escuadra & sellado de la junta de la encimera';
const PARTE = {
  id: 7, numero: 'PT-2026-001', clienteNombre: 'Cliente QA', fecha: '2026-09-02T08:00:00.000Z', obra: '', referencia: '',
  entrada: '09:15', salida: '12:45', desplazamientos: 1, kilometros: 12, tecnicos: ['Uno'], tipo: 'mantenimiento',
  lineas: [], notas: '', estado: 'borrador', firmoElCliente: false, firmoElTecnico: false,
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
};
const PROPUESTA = {
  propuesta: {
    vacia: false, sinBloque: [], datosRetirados: [],
    mano_obra: [{ unds: 1, descripcion: LARGA }], materiales: [{ unds: 2, descripcion: 'Detector' }],
  },
  avisos: { cantidadesRetiradas: 'Falta la cantidad', datosRetirados: 'AVISO', sin_lineas_reconocidas: 'x' },
};

const esperar = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const con = (c, atr) => todos(c).filter((n) => n.getAttribute && n.getAttribute(atr) !== null);

async function conPropuesta() {
  const enviadas = [];
  const banco = cargarDashboard(RAIZ, {
    datos: (url, opts = {}) => {
      const metodo = String(opts.method || 'GET').toUpperCase();
      if (metodo === 'POST' && /\/admin\/partes\/7\/dictado$/.test(String(url))) return PROPUESTA;
      if (metodo === 'PATCH') { enviadas.push(JSON.parse(opts.body)); return PARTE; }
      if (/\/admin\/partes\/7$/.test(String(url))) return PARTE;
      return {};
    },
  });
  const c = banco.mk('div');
  banco.ctx.document.body.appendChild(c);
  assert.equal(await banco.ctx.window.renderParteDetailView(c, 7), true, '🔴 CIEGO: la ficha no se pintó');
  c.querySelector('[data-dictado-texto]').value = 'He cambiado los latiguillos';
  assert.ok(c.querySelector('[data-dictado-ordenar]').click() > 0, '🔴 CIEGO: «Ordenar en líneas» no escucha');
  await esperar();
  const desc = con(c, 'data-propuesta-desc');
  assert.equal(desc.length, 2, '🔴 CIEGO: la propuesta no trae sus dos descripciones');
  return { c, desc, enviadas };
}

test('SCRUM-2136 ② · la descripción propuesta es un textarea de una fila, entera y con su rótulo', async () => {
  const { desc } = await conPropuesta();
  for (const d of desc) {
    assert.equal(d.tagName, 'TEXTAREA', '🔴 una sola línea: a 390 px la descripción larga se corta');
    assert.equal(d.getAttribute('rows'), '1');
    assert.equal(d.getAttribute('aria-label'), 'Descripción');
  }
  assert.equal(desc[0].value, LARGA, '🔴 la descripción no llega entera al campo');
});

test('SCRUM-2136 ② · crece con su texto, Intro no mete un salto y uno pegado entra en el parte como espacio', async () => {
  const { c, desc, enviadas } = await conPropuesta();
  const teclado = (desc[0]._oyentes || {}).keydown || [];
  assert.ok(teclado.length > 0, '🔴 nadie escucha el teclado: Intro metería un salto en una línea del papel');
  let cancelado = 0;
  for (const f of teclado) f({ key: 'Enter', preventDefault() { cancelado += 1; } });
  assert.ok(cancelado > 0, '🔴 Intro no se cancela');

  Object.assign(desc[0], { scrollHeight: 81, offsetHeight: 44, clientHeight: 41 });
  desc[0].value = 'Cambio de latiguillos\ny llave de escuadra';
  desc[0].disparar('input');
  assert.equal(desc[0].value, 'Cambio de latiguillos y llave de escuadra');
  assert.equal(desc[0].style.height, '84px', '🔴 la casilla no crece hasta enseñar el texto entero');

  c.querySelector('[data-propuesta-confirmar]').click();
  await esperar();
  const mandadas = enviadas.flatMap((e) => e.lineas || []);
  assert.ok(mandadas.some((l) => l.descripcion === 'Cambio de latiguillos y llave de escuadra'), `🔴 lo corregido no llega al parte (${JSON.stringify(mandadas)})`);
});

// ═══ ③ EL CUADRO DEL DICTADO NO CONTAGIA A LAS DESCRIPCIONES ═══════════════════════════════════

test('SCRUM-2136 ③ · las reglas del cuadro del dictado nombran ese cuadro, no cualquier textarea de la tarjeta', () => {
  const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const selectores = [...css.matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1].split(',')).map((s) => s.trim())
    .filter((s) => /(\[data-parte-dictado\]|\.parte-dictado)\s+textarea/.test(s));
  assert.ok(selectores.length >= 4, `🔴 CIEGO: ${selectores.length} reglas del cuadro del dictado (eran 4)`);
  assert.deepEqual(selectores.filter((s) => !s.includes('textarea[data-dictado-texto]')), [],
    '🔴 esa regla también alcanza a las descripciones propuestas');
});
