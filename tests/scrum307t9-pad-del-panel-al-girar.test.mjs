// tests/scrum307t9-pad-del-panel-al-girar.test.mjs — SCRUM-307 · T9
//
// SI SE GIRA EL MÓVIL CON EL RECUADRO DE FIRMA DEL PANEL ABIERTO, CABE ENTERO Y LA FIRMA NO CAMBIA.
//
// Medido en Chromium antes de tocar: abierto en apaisado medía 470 px y al girar a 390 seguía midiendo 470: se veía el
// 83 % (el 68 % a 320). La firma se guardaba entera, pero parte quedaba fuera de la vista.
//
// Se abre el pad REAL en el banco, con un lienzo que guarda los píxeles que pisa cada trazo y que, como el de verdad,
// se borra y pierde la escala al cambiarle `width` o `height`.
//
// ⚠️ LÍMITE: no pinta suavizado ni grosor, ni mide la tarjeta. El navegador se midió aparte (docs/master/SCRUM-307.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // el recuadro se queda como se abrió: lo de antes
    fichero: 'public/dashboard/js/signaturePad.js',
    de: "window.addEventListener('resize', alGirar);",
    a: '',
    cae: 'SCRUM-307 T9 · 🔴 con la firma hecha en apaisado, al girar cabe entera y la imagen es la misma',
  },
  { // con trazo se rehace el lienzo: la firma se borra
    fichero: 'public/dashboard/js/signaturePad.js',
    de: 'if (hasInk) ensenarRecuadro(); else estrenarRecuadro();',
    a: 'estrenarRecuadro();',
    cae: 'SCRUM-307 T9 · 🔴 con la firma hecha en apaisado, al girar cabe entera y la imagen es la misma',
  },
  { // sin trazo sólo se encoge: el recuadro en blanco se queda bajo
    fichero: 'public/dashboard/js/signaturePad.js',
    de: 'if (hasInk) ensenarRecuadro(); else estrenarRecuadro();',
    a: 'ensenarRecuadro();',
    cae: 'SCRUM-307 T9 · 🔴 sin firmar, al girar queda como si se abriera ahí, en los dos sentidos',
  },
  { // se encoge a lo ancho y no a lo alto: se ve deformada
    fichero: 'public/dashboard/js/signaturePad.js',
    de: 'canvas.style.height = `${cssH * escala}px`;',
    a: 'canvas.style.height = `${cssH}px`;',
    cae: 'SCRUM-307 T9 · 🔴 con la firma hecha en apaisado, al girar cabe entera y la imagen es la misma',
  },
  { // el trazo de después de girar no sale bajo el dedo
    fichero: 'public/dashboard/js/signaturePad.js',
    de: 'return { x: (e.clientX - r.left) / escala, y: (e.clientY - r.top) / escala };',
    a: 'return { x: e.clientX - r.left, y: e.clientY - r.top };',
    cae: 'SCRUM-307 T9 · 🔴 después de girar se sigue firmando donde está el dedo, y al volver no se pierde nada',
  },
  { // una firma hecha en vertical se agranda en apaisado
    fichero: 'public/dashboard/js/signaturePad.js',
    de: 'escala = Math.min(1, anchoQueCabe() / cssW);',
    a: 'escala = anchoQueCabe() / cssW;',
    cae: 'SCRUM-307 T9 · una firma hecha en vertical ya cabe en apaisado, y no cambia de tamaño',
  },
  { // «Borrar» deja el recuadro encogido
    fichero: 'public/dashboard/js/signaturePad.js',
    de: 'estrenarRecuadro(); // en blanco, y a la medida de esta ventana',
    a: 'ctx.clearRect(0, 0, cssW, cssH);',
    cae: 'SCRUM-307 T9 · 🔴 «Borrar» después de girar lo deja en blanco y a la medida de esa ventana',
  },
  { // el teclado encoge el recuadro
    fichero: 'public/dashboard/js/signaturePad.js',
    de: 'if (window.innerWidth === anchoDeVentana) return;',
    a: '',
    cae: 'SCRUM-307 T9 · el teclado y la barra del navegador no mueven el recuadro',
  },
  { // cada pad cerrado sigue escuchando
    fichero: 'public/dashboard/js/signaturePad.js',
    de: "window.removeEventListener('resize', alGirar);",
    a: '',
    cae: 'SCRUM-307 T9 · al cerrarse deja de escuchar los giros',
  },
];

/** El lienzo: `px` son los píxeles con tinta, en la medida de la IMAGEN. */
function ponerLienzo(nodo) {
  let w = 300, h = 150, escala = 1, px = new Set(), punta = null, tramo = [];
  const vaciar = () => { px = new Set(); escala = 1; punta = null; tramo = []; };
  const pisa = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); if (X >= 0 && Y >= 0 && X < w && Y < h) px.add(`${X},${Y}`); };
  const ctx = {
    scale(x, y) { assert.equal(x, y, '🔴 la firma se deforma'); escala *= x; },
    clearRect() { px = new Set(); },
    beginPath() { tramo = []; punta = null; },
    moveTo(x, y) { punta = [x * escala, y * escala]; },
    lineTo(x, y) { const q = [x * escala, y * escala]; if (punta) tramo.push([punta, q]); punta = q; },
    stroke() { for (const [a, b] of tramo) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1; for (let i = 0; i <= n; i++) pisa(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); } },
  };
  Object.defineProperty(nodo, 'width', { get: () => w, set(v) { w = Math.floor(v); vaciar(); } });
  Object.defineProperty(nodo, 'height', { get: () => h, set(v) { h = Math.floor(v); vaciar(); } });
  // La medida en pantalla, venga de `style.width` o del `cssText`: manda la última que se puso.
  const medida = (cual) => parseFloat(nodo.style[cual]) || parseFloat((new RegExp(`(?:^|;)${cual}:([\\d.]+)px`).exec(nodo.style.cssText || '') || [])[1]);
  nodo.getContext = () => ctx;
  nodo.setPointerCapture = () => {};
  nodo.getBoundingClientRect = () => ({ left: 40, top: 30, width: medida('width'), height: medida('height') });
  nodo.toDataURL = () => `data:image/png;base64,${w}x${h}:${[...px].sort().join(';')}`.padEnd(300, '.');
  nodo.tinta = () => [...px];
}

const APAISADO = [844, 390], VERTICAL = [390, 844];
function abrir([an, al], dpr = 3) {
  const banco = cargarDashboard(RAIZ);
  const w = banco.ctx;
  const crear = w.document.createElement;
  let lienzo = null;
  w.document.createElement = function (tag) {
    const n = crear.call(this, tag);
    if (String(tag).toLowerCase() === 'canvas') { ponerLienzo(n); lienzo = n; }
    return n;
  };
  Object.assign(w, { innerWidth: an, innerHeight: al, devicePixelRatio: dpr });
  const oyentes = () => (w._oyentes.resize || []).length;
  const antes = oyentes();
  const enviadas = [];
  const pad = w.openSignaturePad({ title: 'Firma del cliente', onConfirm: async (d) => { enviadas.push(d); } });
  assert.ok(lienzo, '🔴 CIEGO: el pad no ha montado su recuadro');
  const dedo = (ev, x, y) => lienzo._oyentes[ev].forEach((f) => f({ clientX: 40 + x, clientY: 30 + y, pointerId: 1, preventDefault() {} }));
  const boton = (texto) => todos(w.document.body).find((n) => n.tagName === 'BUTTON' && n.textContent === texto);
  return {
    lienzo, pad, enviadas, boton, deMas: () => oyentes() - antes,
    caja: () => { const r = lienzo.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; },
    imagen: () => [lienzo.width, lienzo.height],
    trazar(...puntos) { dedo('pointerdown', ...puntos[0]); for (const p of puntos.slice(1)) dedo('pointermove', ...p); dedo('pointerup', 0, 0); },
    girar([x, y]) { w.innerWidth = x; w.innerHeight = y; (w._oyentes.resize || []).forEach((f) => f()); },
    /** ¿Hay tinta donde el dedo ve el punto (x, y) del recuadro? */
    tintaEn(x, y) { const r = lienzo.getBoundingClientRect(), k = lienzo.width / r.width, v = lienzo.height / r.height; return lienzo.tinta().some((p) => { const [a, b] = p.split(',').map(Number); return Math.abs(a - x * k) <= 4 && Math.abs(b - y * v) <= 4; }); },
  };
}
const DE_LADO_A_LADO = [[20, 40], [200, 120], [455, 60]];

test('SCRUM-307 T9 · 🔴 con la firma hecha en apaisado, al girar cabe entera y la imagen es la misma', async () => {
  for (const [dpr, ventana, ancho] of [[1, VERTICAL, 310], [3, VERTICAL, 310], [3, [320, 568], 240]]) {
    const p = abrir(APAISADO, dpr);
    p.trazar(...DE_LADO_A_LADO);
    const antes = p.lienzo.toDataURL();
    assert.ok(p.lienzo.tinta().length > 300, '🔴 CIEGO: el trazo de prueba no deja tinta');
    p.girar(ventana);
    const [w, h] = p.caja();
    assert.equal(w, ancho, `🔴 en una ventana de ${ventana[0]} el recuadro mide ${w}`);
    assert.ok(Math.abs(w / h - p.lienzo.width / p.lienzo.height) < 0.03, `🔴 se ve deformada: ${w}×${h}`);
    assert.equal(p.lienzo.toDataURL(), antes, '🔴 al girar ha cambiado la imagen de la firma');
    p.boton('Confirmar firma').click();
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(p.enviadas, [antes], '🔴 lo que se manda no es lo que se firmó');
  }
});

test('SCRUM-307 T9 · 🔴 sin firmar, al girar queda como si se abriera ahí, en los dos sentidos', () => {
  for (const [desde, hasta] of [[APAISADO, VERTICAL], [VERTICAL, APAISADO]]) {
    const p = abrir(desde), nuevo = abrir(hasta);
    p.girar(hasta);
    assert.deepEqual([p.caja(), p.imagen()], [nuevo.caja(), nuevo.imagen()]);
    p.trazar([20, 40], [200, 100]);
    assert.ok(p.tintaEn(200, 100), '🔴 el trazo no sale bajo el dedo');
  }
});

test('SCRUM-307 T9 · 🔴 después de girar se sigue firmando donde está el dedo, y al volver no se pierde nada', () => {
  const p = abrir(APAISADO);
  p.trazar(...DE_LADO_A_LADO);
  const primera = p.lienzo.tinta();
  p.girar(VERTICAL);
  assert.equal(p.caja()[0], 310, '🔴 el recuadro no cabe');
  p.trazar([10, 90], [300, 85]);
  for (const [x, y] of [[10, 90], [155, 87.5], [300, 85]]) assert.ok(p.tintaEn(x, y), `🔴 el trazo nuevo no sale bajo el dedo en (${x}, ${y})`);
  const las2 = new Set(p.lienzo.tinta());
  assert.ok(primera.every((k) => las2.has(k)), '🔴 se ha perdido parte de la primera firma');
  const imagen = p.lienzo.toDataURL();
  for (let i = 0; i < 5; i++) { p.girar(APAISADO); p.girar(VERTICAL); }
  p.girar(APAISADO);
  assert.equal(p.lienzo.toDataURL(), imagen, '🔴 girando se pierde firma');
  assert.deepEqual(p.caja(), [470, 150], '🔴 al volver no recupera su tamaño');
});

test('SCRUM-307 T9 · una firma hecha en vertical ya cabe en apaisado, y no cambia de tamaño', () => {
  const p = abrir(VERTICAL);
  p.trazar([20, 40], [290, 180]);
  const antes = p.lienzo.toDataURL();
  p.girar(APAISADO);
  assert.deepEqual([p.caja(), p.lienzo.toDataURL()], [[310, 190], antes]);
});

test('SCRUM-307 T9 · 🔴 «Borrar» después de girar lo deja en blanco y a la medida de esa ventana', () => {
  const p = abrir(APAISADO);
  p.trazar(...DE_LADO_A_LADO);
  p.girar(VERTICAL);
  p.boton('Borrar').click();
  assert.deepEqual([p.lienzo.tinta().length, p.caja(), p.imagen()], [0, [310, 190], [930, 570]]);
  assert.equal(p.boton('Confirmar firma').disabled, true);
  p.trazar([10, 10], [300, 180]);
  assert.ok(p.tintaEn(300, 180), '🔴 después de «Borrar» no se puede firmar');
});

test('SCRUM-307 T9 · el teclado y la barra del navegador no mueven el recuadro', () => {
  const p = abrir(VERTICAL);
  p.girar([390, 500]);
  assert.deepEqual(p.caja(), [310, 190]);
});

test('SCRUM-307 T9 · al cerrarse deja de escuchar los giros', () => {
  const p = abrir(VERTICAL);
  assert.equal(p.deMas(), 1, '🔴 CIEGO: el pad no escucha los giros');
  p.pad.close();
  assert.equal(p.deMas(), 0);
});
