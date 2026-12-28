// SCRUM-1762bc · TRES RESTOS DEL «⋯»: con «Atrás» se quedaba encima de la pantalla nueva; el segundo toque de un doble toque sobre una opción
// pulsaba lo que hay debajo; y al elegir con Intro se perdía el foco. Y uno más: tras deslizar la hoja, el toque que solo frena la página no
// la cerraba. Aquí se abre el «⋯» de verdad (api.js). Las medidas con navegador están en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/api.js', de: "    window.addEventListener('popstate', onAtras);\n", a: '', cae: 'SCRUM-1762bc ① · con «Atrás» el menú se cierra, y cerrado no deja a nadie escuchando' },
  { fichero: 'public/dashboard/js/api.js', de: "    window.removeEventListener('popstate', onAtras);\n", a: '', cae: 'SCRUM-1762bc ① · con «Atrás» el menú se cierra, y cerrado no deja a nadie escuchando' },
  { fichero: 'public/dashboard/js/api.js', de: '    if (vigia) vigia.disconnect();\n', a: '', cae: 'SCRUM-1762bc ① · con «Atrás» el menú se cierra, y cerrado no deja a nadie escuchando' },
  { fichero: 'public/dashboard/js/api.js', de: 'if (pantalla() !== suPantalla) close(false); });', a: '});', cae: 'SCRUM-1762bc ② · si algo abre otra pantalla se cierra; si se repinta la misma, no' },
  { fichero: 'public/dashboard/js/api.js', de: 'if (pantalla() !== suPantalla) close(false); });', a: 'close(false); });', cae: 'SCRUM-1762bc ② · si algo abre otra pantalla se cierra; si se repinta la misma, no' },
  { fichero: 'public/dashboard/js/api.js', de: "if (e.detail > 0 && typeof tragarClicRepetido === 'function') tragarClicRepetido(e)();", a: '', cae: 'SCRUM-1762bc ③ · el segundo toque sobre una opción no pulsa lo de debajo; los demás toques sí llegan' },
  { fichero: 'public/dashboard/js/api.js', de: "if (e.detail > 0 && typeof tragarClicRepetido === 'function')", a: "if (typeof tragarClicRepetido === 'function')", cae: 'SCRUM-1762bc ④ · al elegir con Intro el foco vuelve al «⋯»; con el ratón no se mueve' },
  { fichero: 'public/dashboard/js/api.js', de: 'const suelto = e.detail === 0 && ', a: 'const suelto = ', cae: 'SCRUM-1762bc ④ · al elegir con Intro el foco vuelve al «⋯»; con el ratón no se mueve' },
  { fichero: 'public/dashboard/js/api.js', de: 'if (suelto && trigger.isConnected && pantalla()', a: 'if (false && trigger.isConnected && pantalla()', cae: 'SCRUM-1762bc ④ · al elegir con Intro el foco vuelve al «⋯»; con el ratón no se mueve' },
  { fichero: 'public/dashboard/js/api.js', de: ' && !document.querySelector(VENTANA_ABIERTA)) trigger', a: ') trigger', cae: 'SCRUM-1762bc ⑤ · el foco no se le quita a una ventana, a quien ya lo tenga ni a otra pantalla' },
  { fichero: 'public/dashboard/js/api.js', de: ' && (!foco || foco === document.body || items.includes(foco));', a: ';', cae: 'SCRUM-1762bc ⑤ · el foco no se le quita a una ventana, a quien ya lo tenga ni a otra pantalla' },
  { fichero: 'public/dashboard/js/api.js', de: 'trigger.isConnected && pantalla() === suPantalla', a: 'trigger.isConnected', cae: 'SCRUM-1762bc ⑤ · el foco no se le quita a una ventana, a quien ya lo tenga ni a otra pantalla' },
  { fichero: 'public/dashboard/js/api.js', de: 'if (suelto && trigger.isConnected && ', a: 'if (suelto && ', cae: 'SCRUM-1762bc ⑤ · el foco no se le quita a una ventana, a quien ya lo tenga ni a otra pantalla' },
  { fichero: 'public/dashboard/js/api.js', de: "    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return; } // el Intro que", a: '    // el Intro que', cae: 'SCRUM-1762bc ⑥ · con el Intro aún apretado el «⋯» no se vuelve a abrir' },
  { fichero: 'public/dashboard/js/api.js', de: "      overlay.addEventListener('pointerup', onLevantar);\n", a: '', cae: 'SCRUM-1762bc ⑦ · un toque sin `click` sobre la capa también la cierra, y no toca el menú siguiente' },
  { fichero: 'public/dashboard/js/api.js', de: '    clearTimeout(sinClic);\n    overflowOpenClose', a: '    overflowOpenClose', cae: 'SCRUM-1762bc ⑦ · un toque sin `click` sobre la capa también la cierra, y no toca el menú siguiente' },
  { fichero: 'public/dashboard/js/api.js', de: "    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return; } // el que abrió", a: '    // el que abrió', cae: 'SCRUM-1762bc ⑧ · el Intro o el Espacio que abre el «⋯», aún apretado, no elige; una pulsación nueva sí' },
  { fichero: 'public/dashboard/js/api.js', de: "if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return; } // el que abrió", a: "if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return; } // el que abrió", cae: 'SCRUM-1762bc ⑧ · el Intro o el Espacio que abre el «⋯», aún apretado, no elige; una pulsación nueva sí' },
];

/** Una pantalla con su «⋯», un botón «Cobrar» que manda su petición, los relojes en la mano y un documento que recuerda quién escucha. */
function pantalla({ ancho = 390, alElegir } = {}) {
  const { ctx } = cargarDashboard(RAIZ);
  Object.assign(ctx, { innerWidth: ancho, innerHeight: 844, scrollX: 0, scrollY: 0 });
  ctx.location.hash = '#jobs-detail/1';
  ctx.appState = { view: 'jobs-detail' };
  const doc = ctx.document;
  const vigias = new Set();
  ctx.MutationObserver = class {
    constructor(fn) { this.fn = fn; }
    observe() { vigias.add(this); }
    disconnect() { vigias.delete(this); }
  };
  const relojes = new Map();
  let siguiente = 1;
  ctx.setTimeout = (fn, ms) => { relojes.set(siguiente, { fn, ms }); return siguiente++; };
  ctx.clearTimeout = (id) => { relojes.delete(id); };
  const crea = doc.createElement;
  doc.createElement = (etiqueta) => {
    const n = crea(etiqueta);
    n.contains = (otro) => { for (let x = otro; x; x = x.parentNode) if (x === n) return true; return false; };
    n.focus = () => { doc.activeElement = n; };
    return n;
  };
  const oyen = [];
  doc.addEventListener = (tipo, fn) => { oyen.push({ tipo, fn }); };
  doc.removeEventListener = (tipo, fn) => { const i = oyen.findIndex((o) => o.tipo === tipo && o.fn === fn); if (i >= 0) oyen.splice(i, 1); };
  let ventana = null;
  doc.querySelector = (sel) => (sel.includes('.modal-overlay') ? ventana : null);
  doc.activeElement = doc.body;

  const peticiones = [];
  const cobrar = doc.createElement('button');
  cobrar.addEventListener('click', () => peticiones.push('POST /cobrar'));
  const opcion = doc.createElement('button');
  const p = {
    ctx, doc, cobrar, opcion, peticiones, relojes, vigias,
    ponVentana() { ventana = doc.createElement('div'); },
    capa: () => doc.body.children.find((n) => n.className === 'modal-overlay') || null,
    abierto: () => boton.getAttribute('aria-expanded') === 'true',
    escuchan: () => oyen.map((o) => o.tipo).concat(Object.entries(ctx._oyentes).flatMap(([t, f]) => f.map(() => t))).sort(),
    repinta() { for (const v of [...vigias]) v.fn([]); },
    pasa(ms) { for (const [id, r] of [...relojes]) if (r.ms <= ms) { relojes.delete(id); r.fn(); } },
    manda(type, target, mas = {}) {
      let parado = false;
      const e = { type, target, currentTarget: target, detail: 1, clientX: 100, clientY: 700, evitado: false,
        preventDefault() { e.evitado = true; }, stopPropagation() { parado = true; }, stopImmediatePropagation() { parado = true; }, ...mas };
      const camino = [];
      for (let n = target; n && n !== doc.body && n !== doc; n = n.parentNode) camino.push(n);
      for (const o of oyen.filter((x) => x.tipo === type)) { if (parado) break; o.fn(e); }
      for (const n of camino) { if (parado) break; for (const f of [...((n._oyentes || {})[type] || [])]) f(e); }
      return e;
    },
    abre() { p.manda('click', boton); assert.ok(p.abierto(), '🔴 CIEGO: el «⋯» no se ha abierto'); doc.activeElement = opcion; return p; },
  };
  if (alElegir) opcion.addEventListener('click', () => alElegir(p));
  const boton = ctx.overflowMenu([opcion]);
  boton.getBoundingClientRect = () => ({ width: 44, height: 44, top: 400, bottom: 444, left: 300, right: 344 });
  boton.isConnected = true;
  p.boton = boton;
  p.antes = p.escuchan();
  return p;
}

test('SCRUM-1762bc ① · con «Atrás» el menú se cierra, y cerrado no deja a nadie escuchando', () => {
  for (const ancho of [390, 1280]) {
    const p = pantalla({ ancho });
    assert.ok(!p.antes.includes('popstate'), '🔴 el menú escucha «Atrás» sin estar abierto');
    for (let vez = 1; vez <= 3; vez += 1) {
      p.abre();
      assert.ok(p.escuchan().includes('popstate'), '🔴 abierto, el menú no se entera de «Atrás»');
      for (const f of [...(p.ctx._oyentes.popstate || [])]) f({ type: 'popstate', state: null });
      assert.equal(p.abierto(), false, `🔴 a ${ancho}, con «Atrás» el menú se queda encima de la pantalla nueva`);
      assert.equal(p.capa(), null, '🔴 con «Atrás» se queda la capa gris');
      assert.deepEqual(p.escuchan(), p.antes, `🔴 a ${ancho}, cerrado ${vez} veces, el menú deja a alguien escuchando`);
      assert.equal(p.vigias.size, 0, '🔴 el menú cerrado sigue mirando la pantalla');
    }
  }
});

test('SCRUM-1762bc ② · si algo abre otra pantalla se cierra; si se repinta la misma, no', () => {
  const p = pantalla().abre();
  p.repinta();
  assert.equal(p.abierto(), true, '🔴 un repintado de la misma pantalla cierra el menú bajo el dedo');
  p.ctx.appState.view = 'jobs';
  p.repinta();
  assert.equal(p.abierto(), false, '🔴 se ha abierto otra pantalla y el menú sigue encima');
  const q = pantalla({ ancho: 1280 }).abre();
  q.ctx.location.hash = '#jobs-detail/2';
  q.repinta();
  assert.equal(q.abierto(), false, '🔴 se ha abierto la ficha de otro y el menú sigue encima');
});

test('SCRUM-1762bc ③ · el segundo toque sobre una opción no pulsa lo de debajo; los demás toques sí llegan', () => {
  for (const ancho of [390, 1280]) {
    const p = pantalla({ ancho }).abre();
    p.manda('click', p.opcion);
    assert.equal(p.abierto(), false, '🔴 CIEGO: elegir no cierra el menú');
    p.manda('click', p.cobrar, { clientX: 104, clientY: 698 });
    assert.deepEqual(p.peticiones, [], `🔴 a ${ancho}, el segundo toque sobre la opción pulsa el «Cobrar» de debajo`);
    p.manda('click', p.cobrar, { clientX: 100, clientY: 500 });
    assert.equal(p.peticiones.length, 1, '🔴 un toque en otro sitio, justo después de elegir, se pierde');
    p.pasa(600);
    p.manda('click', p.cobrar);
    assert.equal(p.peticiones.length, 2, '🔴 pasado el doble toque, uno normal en ese sitio se pierde');
  }
});

test('SCRUM-1762bc ④ · al elegir con Intro el foco vuelve al «⋯»; con el ratón no se mueve', () => {
  for (const ancho of [390, 1280]) {
    const p = pantalla({ ancho }).abre();
    p.manda('click', p.opcion, { detail: 0 });
    assert.equal(p.abierto(), false, '🔴 CIEGO: elegir no cierra el menú');
    assert.equal(p.doc.activeElement, p.boton, `🔴 a ${ancho}, al elegir con Intro el foco se pierde`);
    assert.deepEqual(p.escuchan(), p.antes, '🔴 al elegir con Intro se queda escuchando algo: el Intro siguiente se perdería');
    p.abre().manda('click', p.opcion, { detail: 1 });
    assert.notEqual(p.doc.activeElement, p.boton, '🔴 al elegir con el dedo o el ratón el foco salta al «⋯»');
  }
});

test('SCRUM-1762bc ⑤ · el foco no se le quita a una ventana, a quien ya lo tenga ni a otra pantalla', () => {
  const elige = (alElegir) => { const p = pantalla({ alElegir }).abre(); p.manda('click', p.opcion, { detail: 0 }); assert.equal(p.abierto(), false, '🔴 CIEGO: elegir no cierra el menú'); return p; };
  let p = elige((x) => x.ponVentana());
  assert.notEqual(p.doc.activeElement, p.boton, '🔴 la opción abre una ventana y el foco se queda detrás, en el «⋯»');
  p = elige((x) => x.cobrar.focus());
  assert.equal(p.doc.activeElement, p.cobrar, '🔴 la opción había puesto el foco en su sitio y el «⋯» se lo quita');
  p = elige((x) => { x.ctx.appState.view = 'invoices'; });
  assert.notEqual(p.doc.activeElement, p.boton, '🔴 la opción abre otra pantalla y el foco se va al «⋯» de la vieja');
  p = elige((x) => { x.boton.isConnected = false; });
  assert.notEqual(p.doc.activeElement, p.boton, '🔴 el foco se manda a un «⋯» que ya no está');
});

test('SCRUM-1762bc ⑥ · con el Intro aún apretado el «⋯» no se vuelve a abrir', () => {
  const p = pantalla();
  for (const key of ['Enter', ' ']) {
    const e = p.manda('keydown', p.boton, { key, repeat: true });
    assert.deepEqual([p.abierto(), e.evitado], [false, true], '🔴 con la tecla aún apretada el «⋯» se reabre y elige otra vez');
  }
  p.manda('keydown', p.boton, { key: 'Enter' });
  assert.equal(p.abierto(), true, '🔴 Intro ya no abre el «⋯»');
});

test('SCRUM-1762bc ⑦ · un toque sin `click` sobre la capa también la cierra, y no toca el menú siguiente', () => {
  const p = pantalla().abre();
  for (const t of ['pointerdown', 'pointerup']) p.manda(t, p.capa());
  assert.equal(p.abierto(), true, '🔴 se cierra al levantar el dedo: el `click` que viene caería en lo de debajo');
  p.pasa(350);
  assert.equal(p.abierto(), false, '🔴 el toque que solo frena la página no cierra el menú');
  p.abre();
  for (const t of ['pointerdown', 'pointerup']) p.manda(t, p.capa().children[0]);
  p.pasa(350);
  assert.equal(p.abierto(), true, '🔴 tocar la propia hoja la cierra');
  for (const t of ['pointerdown', 'pointerup', 'click']) p.manda(t, p.capa());
  p.abre().pasa(350);
  assert.equal(p.abierto(), true, '🔴 el reloj del toque anterior cierra el menú que se acaba de abrir');
});

test('SCRUM-1762bc ⑧ · el Intro o el Espacio que abre el «⋯», aún apretado, no elige; una pulsación nueva sí', () => {
  for (const key of ['Enter', ' ']) {
    let elegidas = 0;
    const p = pantalla({ alElegir: () => { elegidas += 1; } });
    // Lo que hace el navegador: si nadie evita la tecla, el botón que tiene el foco se pulsa.
    const tecla = (repeat) => { const en = p.doc.activeElement; if (!p.manda('keydown', en, { key, repeat }).evitado) p.manda('click', en, { detail: 0 }); };
    p.boton.focus();
    tecla(false);
    assert.deepEqual([p.abierto(), p.doc.activeElement === p.opcion], [true, true], '🔴 CIEGO: el «⋯» no se abre con la tecla, o el foco no va a la primera opción');
    for (let i = 0; i < 5; i += 1) tecla(true);
    assert.deepEqual([elegidas, p.abierto()], [0, true], '🔴 dejar apretada la tecla al abrir el «⋯» elige la primera opción');
    tecla(false);
    assert.deepEqual([elegidas, p.abierto()], [1, false], '🔴 una pulsación nueva, justo después de soltar, ya no elige');
  }
});
