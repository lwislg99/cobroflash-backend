// tests/scrum307t8-firma-al-girar.test.mjs — SCRUM-307 · T8
//
// AL GIRAR EL MÓVIL, LA FIRMA SE CONSERVA ENTERA EN LAS DOS PÁGINAS PÚBLICAS (presupuesto y albarán).
//
// Medido en Chromium antes de tocar: firmando en apaisado (recuadro de 406 px) y girando a vertical
// (304 px), `resize()` recortaba lo que quedaba a la derecha, y eso era lo que se enviaba.
//
// Se ejecuta el guion REAL que sirve cada página sobre un lienzo que sí guarda píxeles (los que
// pisa cada trazo) y que se comporta como el de verdad en lo que importa aquí: cambiar `width` o
// `height` lo borra y le quita la escala, y `putImageData` recorta lo que no cabe.
//
// ⚠️ LÍMITE: no pinta suavizado ni grosor. El navegador de verdad se midió aparte (docs/master/SCRUM-307.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { PRESUPUESTO_FIRMA_JS } from '../dist/modules/system/app/routes/quoteDecisionNavegador.js';
import { ALBARAN_FIRMA_JS } from '../dist/modules/jobs/app/routes/albaranFirmaNavegador.js';


export const MUTACIONES_QUE_ME_TUMBAN = [
  { // no se mira hasta dónde llega la tinta a lo ancho: el recorte de antes
    fichero: 'src/modules/system/app/routes/quoteDecisionNavegador.ts',
    de: 'var k=Math.max(dens,maxX/rect.width,maxY/rect.height);',
    a: 'var k=Math.max(dens,maxY/rect.height);',
    cae: 'SCRUM-307 T8 · presupuesto: la firma hecha en apaisado sale entera al girar a vertical, a densidad 1, 2 y 3',
  },
  { // ni a lo alto: al volver a apaisado se corta lo de abajo
    fichero: 'src/modules/system/app/routes/quoteDecisionNavegador.ts',
    de: 'var k=Math.max(dens,maxX/rect.width,maxY/rect.height);',
    a: 'var k=Math.max(dens,maxX/rect.width);',
    cae: 'SCRUM-307 T8 · presupuesto: tras girar se sigue dibujando donde está el dedo, sin tapar lo de antes',
  },
  { // el lienzo crece y no vuelve nunca a su tamaño
    fichero: 'src/modules/system/app/routes/quoteDecisionNavegador.ts',
    de: 'var k=Math.max(dens,maxX/rect.width,maxY/rect.height);',
    a: 'var k=Math.max(dens,u,maxX/rect.width,maxY/rect.height);',
    cae: 'SCRUM-307 T8 · presupuesto: «Borrar» después de girar deja el recuadro limpio y a su tamaño',
  },
  { // crece aunque la firma quepa
    fichero: 'src/modules/system/app/routes/quoteDecisionNavegador.ts',
    de: 'var k=Math.max(dens,maxX/rect.width,maxY/rect.height);',
    a: 'var k=Math.max(dens,(hasSig?canvas.width:0)/rect.width,maxY/rect.height);',
    cae: 'SCRUM-307 T8 · presupuesto: una firma que cabe no cambia de tamaño al girar',
  },
  { // se dibuja con la escala de antes de girar: el trazo no sale bajo el dedo
    fichero: 'src/modules/system/app/routes/quoteDecisionNavegador.ts',
    de: 'ctx.scale(u,u);',
    a: 'ctx.scale(dens,dens);',
    cae: 'SCRUM-307 T8 · presupuesto: tras girar se sigue dibujando donde está el dedo, sin tapar lo de antes',
  },
  { // lo de después de girar sale más grueso
    fichero: 'src/modules/system/app/routes/quoteDecisionNavegador.ts',
    de: 'ctx.lineWidth=2.5*dens/u;',
    a: 'ctx.lineWidth=2.5;',
    cae: 'SCRUM-307 T8 · presupuesto: tras girar se sigue dibujando donde está el dedo, sin tapar lo de antes',
  },
  { // la densidad nueva se aplica a una firma ya dibujada
    fichero: 'src/modules/system/app/routes/quoteDecisionNavegador.ts',
    de: 'if(!hasSig){dens=window.devicePixelRatio||1;maxX=0;maxY=0;}',
    a: 'dens=window.devicePixelRatio||1;if(!hasSig){maxX=0;maxY=0;}',
    cae: 'SCRUM-307 T8 · presupuesto: si cambia la densidad con la firma hecha, sigue en su sitio',
  },
  { // se rehace el lienzo aunque el recuadro no haya cambiado
    fichero: 'src/modules/system/app/routes/quoteDecisionNavegador.ts',
    de: 'if(k===u&&canvas.width===w&&canvas.height===h)return;',
    a: '',
    cae: 'SCRUM-307 T8 · presupuesto: la barra del navegador o el teclado no cortan el trazo a medias',
  },
  { // «Borrar» no devuelve el lienzo a su tamaño
    fichero: 'src/modules/system/app/routes/quoteDecisionNavegador.ts',
    de: 'hasSig=false;\n    resize();',
    a: 'hasSig=false;',
    cae: 'SCRUM-307 T8 · presupuesto: «Borrar» después de girar deja el recuadro limpio y a su tamaño',
  },
  { // los píxeles no se copian al lienzo nuevo
    fichero: 'src/modules/system/app/routes/quoteDecisionNavegador.ts',
    de: 'ctx.putImageData(prev,0,0);',
    a: '',
    cae: 'SCRUM-307 T8 · presupuesto: girando ida y vuelta diez veces no se pierde nada y la imagen no crece',
  },
  { // no se mira hasta dónde llega la tinta a lo ancho: el recorte de antes
    fichero: 'src/modules/jobs/app/routes/albaranFirmaNavegador.ts',
    de: 'var k=Math.max(dens,maxX/r.width,maxY/r.height);',
    a: 'var k=Math.max(dens,maxY/r.height);',
    cae: 'SCRUM-307 T8 · albaran: la firma hecha en apaisado sale entera al girar a vertical, a densidad 1, 2 y 3',
  },
  { // ni a lo alto: al volver a apaisado se corta lo de abajo
    fichero: 'src/modules/jobs/app/routes/albaranFirmaNavegador.ts',
    de: 'var k=Math.max(dens,maxX/r.width,maxY/r.height);',
    a: 'var k=Math.max(dens,maxX/r.width);',
    cae: 'SCRUM-307 T8 · albaran: tras girar se sigue dibujando donde está el dedo, sin tapar lo de antes',
  },
  { // el lienzo crece y no vuelve nunca a su tamaño
    fichero: 'src/modules/jobs/app/routes/albaranFirmaNavegador.ts',
    de: 'var k=Math.max(dens,maxX/r.width,maxY/r.height);',
    a: 'var k=Math.max(dens,u,maxX/r.width,maxY/r.height);',
    cae: 'SCRUM-307 T8 · albaran: «Borrar» después de girar deja el recuadro limpio y a su tamaño',
  },
  { // crece aunque la firma quepa
    fichero: 'src/modules/jobs/app/routes/albaranFirmaNavegador.ts',
    de: 'var k=Math.max(dens,maxX/r.width,maxY/r.height);',
    a: 'var k=Math.max(dens,(hasSig?canvas.width:0)/r.width,maxY/r.height);',
    cae: 'SCRUM-307 T8 · albaran: una firma que cabe no cambia de tamaño al girar',
  },
  { // se dibuja con la escala de antes de girar: el trazo no sale bajo el dedo
    fichero: 'src/modules/jobs/app/routes/albaranFirmaNavegador.ts',
    de: 'ctx.scale(u,u);',
    a: 'ctx.scale(dens,dens);',
    cae: 'SCRUM-307 T8 · albaran: tras girar se sigue dibujando donde está el dedo, sin tapar lo de antes',
  },
  { // lo de después de girar sale más grueso
    fichero: 'src/modules/jobs/app/routes/albaranFirmaNavegador.ts',
    de: 'ctx.lineWidth=2.5*dens/u;',
    a: 'ctx.lineWidth=2.5;',
    cae: 'SCRUM-307 T8 · albaran: tras girar se sigue dibujando donde está el dedo, sin tapar lo de antes',
  },
  { // la densidad nueva se aplica a una firma ya dibujada
    fichero: 'src/modules/jobs/app/routes/albaranFirmaNavegador.ts',
    de: 'if(!hasSig){dens=window.devicePixelRatio||1;maxX=0;maxY=0;}',
    a: 'dens=window.devicePixelRatio||1;if(!hasSig){maxX=0;maxY=0;}',
    cae: 'SCRUM-307 T8 · albaran: si cambia la densidad con la firma hecha, sigue en su sitio',
  },
  { // se rehace el lienzo aunque el recuadro no haya cambiado
    fichero: 'src/modules/jobs/app/routes/albaranFirmaNavegador.ts',
    de: 'if(k===u&&canvas.width===w&&canvas.height===h)return;',
    a: '',
    cae: 'SCRUM-307 T8 · albaran: la barra del navegador o el teclado no cortan el trazo a medias',
  },
  { // «Borrar» no devuelve el lienzo a su tamaño
    fichero: 'src/modules/jobs/app/routes/albaranFirmaNavegador.ts',
    de: 'hasSig=false;resize();',
    a: 'hasSig=false;',
    cae: 'SCRUM-307 T8 · albaran: «Borrar» después de girar deja el recuadro limpio y a su tamaño',
  },
  { // los píxeles no se copian al lienzo nuevo
    fichero: 'src/modules/jobs/app/routes/albaranFirmaNavegador.ts',
    de: 'ctx.putImageData(prev,0,0);',
    a: '',
    cae: 'SCRUM-307 T8 · albaran: girando ida y vuelta diez veces no se pierde nada y la imagen no crece',
  },
];

const PAGINAS = {
  presupuesto: { js: PRESUPUESTO_FIRMA_JS, datos: 'presupuesto-firma-datos' },
  albaran: { js: ALBARAN_FIRMA_JS, datos: 'albaran-firma-datos' },
};

/** El lienzo: `px` son los píxeles con tinta. */
function lienzoDeMentira(caja) {
  let w = 300, h = 150, escala = 1, px = new Set(), punta = null;
  const borrar = () => { px = new Set(); escala = 1; punta = null; };
  const pisa = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); if (X >= 0 && Y >= 0 && X < w && Y < h) px.add(`${X},${Y}`); };
  let tramo = [];
  const ctx = {
    scale(x, y) { assert.equal(x, y, '🔴 la escala no es la misma a lo ancho y a lo alto: la firma se deforma'); escala *= x; },
    getImageData: (_x, _y, an, al) => ({ an, al, px: new Set(px) }),
    putImageData(d, x, y) { for (const p of d.px) { const [a, b] = p.split(',').map(Number); pisa(a + x, b + y); } },
    clearRect(x, y, an, al) { for (const p of [...px]) { const [a, b] = p.split(',').map(Number); if (a >= x * escala && b >= y * escala && a < (x + an) * escala && b < (y + al) * escala) px.delete(p); } },
    beginPath() { tramo = []; punta = null; },
    moveTo(x, y) { punta = [x * escala, y * escala]; },
    lineTo(x, y) { const q = [x * escala, y * escala]; if (punta) tramo.push([punta, q]); punta = q; },
    stroke() { for (const [a, b] of tramo) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1; for (let i = 0; i <= n; i++) pisa(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); } },
  };
  const oyentes = {};
  return {
    oyentes, ctx, getContext: () => ctx, grosor: () => ctx.lineWidth * escala,
    get width() { return w; }, set width(v) { w = Math.floor(v); borrar(); },
    get height() { return h; }, set height(v) { h = Math.floor(v); borrar(); },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: caja.w, height: caja.h }),
    addEventListener: (ev, f) => { oyentes[ev] = f; },
    toDataURL: () => ({ w, h, px: [...px].sort() }),
    parentElement: { classList: { add() {}, remove() {} } },
  };
}

function abrir(cual, w, h, dpr) {
  const caja = { w, h };
  const lienzo = lienzoDeMentira(caja);
  const botones = {};
  const deVentana = [];
  const datos = { textContent: JSON.stringify({ textos: {} }) };
  const nodo = (id) => (botones[id] ||= { style: {}, addEventListener(_ev, f) { this.pulsar = f; } });
  const ids = { 'sig-canvas': lienzo, [PAGINAS[cual].datos]: datos, 'sig-clear': nodo('sig-clear'), 'sig-placeholder': nodo('sig-placeholder'), 'btn-accept': nodo('btn-accept'), 'btn-sign': nodo('btn-sign') };
  const window = { devicePixelRatio: dpr, addEventListener: (ev, f) => { if (ev === 'resize') deVentana.push(f); } };
  vm.runInNewContext(PAGINAS[cual].js, { window, document: { getElementById: (id) => ids[id] || null, querySelectorAll: () => [], querySelector: () => null } });
  assert.ok(lienzo.oyentes.mousedown && deVentana.length, 'CIEGO: el guion no ha montado el lienzo');
  const raton = (ev, x, y) => lienzo.oyentes[ev]({ preventDefault() {}, clientX: x, clientY: y });
  return {
    lienzo, window,
    trazar(...puntos) { raton('mousedown', ...puntos[0]); for (const p of puntos.slice(1)) raton('mousemove', ...p); raton('mouseup', 0, 0); },
    raton,
    girar(an, al = caja.h, d = window.devicePixelRatio) { caja.w = an; caja.h = al; window.devicePixelRatio = d; deVentana.forEach((f) => f()); },
    borrar: () => nodo('sig-clear').pulsar(),
    firma: () => window.getSignatureData(),
    /** ¿Hay tinta donde el dedo ve el punto (x, y) del recuadro? */
    tintaEn(x, y) { const k = lienzo.width / caja.w; return lienzo.toDataURL().px.some((p) => { const [a, b] = p.split(',').map(Number); return Math.abs(a - x * k) <= 2 && Math.abs(b - y * k) <= 2; }); },
  };
}

const ANCHA = [[20, 40], [200, 120], [395, 60]]; // casi de lado a lado de los 406 px del apaisado
const incluye = (firma, antes) => { const s = new Set(firma.px); return antes.px.every((p) => s.has(p)); };

const entera = (cual) => () => {
  for (const dpr of [1, 2, 3]) for (const an of [304, 234]) {
    const p = abrir(cual, 406, 150, dpr);
    p.trazar(...ANCHA);
    const antes = p.firma();
    assert.ok(antes.px.length > 300, 'CIEGO: el trazo de prueba no deja tinta');
    p.girar(an);
    const ahora = p.firma();
    assert.equal(ahora.px.length, antes.px.length, `🔴 a densidad ${dpr}, al pasar a ${an} px quedan ${ahora.px.length} de ${antes.px.length} píxeles de la firma`);
    assert.deepEqual(ahora.px, antes.px, '🔴 la firma se ha movido o deformado');
    assert.ok(Math.abs(ahora.w / ahora.h - an / 150) < 0.02, '🔴 el lienzo no guarda la proporción del recuadro: en pantalla se ve deformada');
  }
};

const idaYVuelta = (cual) => () => {
  const p = abrir(cual, 406, 150, 3);
  p.trazar(...ANCHA);
  const antes = p.firma();
  for (let i = 0; i < 10; i++) { p.girar(304); p.girar(406); }
  assert.deepEqual(p.firma(), antes, '🔴 tras girar diez veces la imagen no es la misma');
};

const seguirDibujando = (cual) => () => {
  const p = abrir(cual, 406, 150, 2);
  p.trazar(...ANCHA);
  const antes = p.firma();
  const grosor = p.lienzo.grosor();
  p.girar(304);
  assert.ok(Math.abs(p.lienzo.grosor() - grosor) < 0.01, '🔴 el trazo nuevo sale más grueso que el de antes en la imagen que se envía');
  p.trazar([10, 140], [290, 145]);
  for (const [x, y] of [[10, 140], [150, 142.5], [290, 145]]) assert.ok(p.tintaEn(x, y), `🔴 el trazo nuevo no sale bajo el dedo en (${x}, ${y})`);
  assert.ok(incluye(p.firma(), antes), '🔴 se ha perdido parte de la primera firma');
  const dos = p.firma();
  p.girar(406);
  assert.equal(p.firma().px.length, dos.px.length, '🔴 lo dibujado abajo en vertical se recorta al volver a apaisado');
};

const laQueCabe = (cual) => () => {
  const p = abrir(cual, 406, 150, 3);
  p.trazar([20, 40], [200, 100]);
  p.girar(304);
  assert.deepEqual([p.firma().w, p.firma().h], [912, 450]);
};

const otraDensidad = (cual) => () => {
  const p = abrir(cual, 406, 150, 1);
  p.trazar([20, 40], [200, 100]);
  p.girar(406, 150, 2);
  assert.ok(p.tintaEn(200, 100), '🔴 la firma se ha encogido en la pantalla');
  p.trazar([300, 100], [350, 100]);
  assert.ok(p.tintaEn(350, 100), '🔴 el trazo nuevo no sale bajo el dedo');
};

const sinHueco = (cual) => () => {
  const p = abrir(cual, 304, 150, 2);
  p.raton('mousedown', 20, 50); p.raton('mousemove', 60, 50);
  p.girar(304); // la ventana cambia de alto y el recuadro no
  p.raton('mousemove', 160, 50);
  assert.ok(p.tintaEn(110, 50), '🔴 queda un hueco en el trazo');
};

const borrar = (cual) => () => {
  const p = abrir(cual, 406, 150, 2);
  p.trazar(...ANCHA);
  p.girar(304);
  p.borrar();
  assert.equal(p.firma(), null);
  assert.equal(p.lienzo.toDataURL().px.length, 0, '🔴 «Borrar» deja tinta');
  p.trazar([10, 10], [100, 100]);
  assert.deepEqual([p.firma().w, p.firma().h], [608, 300], '🔴 la firma nueva no nace a tamaño normal');
  assert.ok(p.tintaEn(100, 100));
};

test('SCRUM-307 T8 · presupuesto: la firma hecha en apaisado sale entera al girar a vertical, a densidad 1, 2 y 3', entera('presupuesto'));
test('SCRUM-307 T8 · presupuesto: girando ida y vuelta diez veces no se pierde nada y la imagen no crece', idaYVuelta('presupuesto'));
test('SCRUM-307 T8 · presupuesto: tras girar se sigue dibujando donde está el dedo, sin tapar lo de antes', seguirDibujando('presupuesto'));
test('SCRUM-307 T8 · presupuesto: una firma que cabe no cambia de tamaño al girar', laQueCabe('presupuesto'));
test('SCRUM-307 T8 · presupuesto: si cambia la densidad con la firma hecha, sigue en su sitio', otraDensidad('presupuesto'));
test('SCRUM-307 T8 · presupuesto: la barra del navegador o el teclado no cortan el trazo a medias', sinHueco('presupuesto'));
test('SCRUM-307 T8 · presupuesto: «Borrar» después de girar deja el recuadro limpio y a su tamaño', borrar('presupuesto'));
test('SCRUM-307 T8 · albaran: la firma hecha en apaisado sale entera al girar a vertical, a densidad 1, 2 y 3', entera('albaran'));
test('SCRUM-307 T8 · albaran: girando ida y vuelta diez veces no se pierde nada y la imagen no crece', idaYVuelta('albaran'));
test('SCRUM-307 T8 · albaran: tras girar se sigue dibujando donde está el dedo, sin tapar lo de antes', seguirDibujando('albaran'));
test('SCRUM-307 T8 · albaran: una firma que cabe no cambia de tamaño al girar', laQueCabe('albaran'));
test('SCRUM-307 T8 · albaran: si cambia la densidad con la firma hecha, sigue en su sitio', otraDensidad('albaran'));
test('SCRUM-307 T8 · albaran: la barra del navegador o el teclado no cortan el trazo a medias', sinHueco('albaran'));
test('SCRUM-307 T8 · albaran: «Borrar» después de girar deja el recuadro limpio y a su tamaño', borrar('albaran'));
