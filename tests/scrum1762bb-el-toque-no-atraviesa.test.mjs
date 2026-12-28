// SCRUM-1762bb · EN EL MÓVIL, CERRAR EL «⋯» TOCANDO FUERA NO PULSA LO QUE HAY DEBAJO. La capa gris se quitaba al apoyar el dedo y el `click`,
// que llega al levantarlo, caía en lo que hubiera debajo: un «Cobrar», o el propio «⋯», que reabría. Aquí se abre el «⋯» de verdad (api.js) y
// el dedo sigue el orden del navegador: cada suceso va a lo que esté encima EN ESE MOMENTO. Las medidas con navegador, en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/api.js', de: "overlay.addEventListener('click', onCapa);", a: "overlay.addEventListener('pointerdown', onCapa);", cae: 'SCRUM-1762bb ① · tocar fuera, encima de «Cobrar», cierra y no cobra; el toque siguiente sí llega' },
  { fichero: 'public/dashboard/js/api.js', de: "overlay.addEventListener('click', onCapa);", a: "overlay.addEventListener('pointerdown', onCapa);", cae: 'SCRUM-1762bb ② · volver a tocar el «⋯» lo cierra y no lo reabre; el toque siguiente lo abre' },
  { fichero: 'public/dashboard/js/api.js', de: "    if (!mobile) { document.addEventListener('pointerdown', onDocPointer, true); window", a: "    document.addEventListener('pointerdown', onDocPointer, true);\n    if (!mobile) { window", cae: 'SCRUM-1762bb ① · tocar fuera, encima de «Cobrar», cierra y no cobra; el toque siguiente sí llega' },
  { fichero: 'public/dashboard/js/api.js', de: "      overlay.addEventListener('pointercancel', onCapa);\n", a: '', cae: 'SCRUM-1762bb ③ · arrastrar el dedo por la capa la cierra, y por la hoja no' },
  { fichero: 'public/dashboard/js/api.js', de: 'if (e.target === overlay) close(false);', a: 'close(false);', cae: 'SCRUM-1762bb ③ · arrastrar el dedo por la capa la cierra, y por la hoja no' },
  { fichero: 'public/dashboard/js/api.js', de: "document.addEventListener('pointerdown', onDocPointer, true); window", a: 'window', cae: 'SCRUM-1762bb ⑤ · con ratón (1280) sigue cerrándose al apretar, y no hay capa' },
];

/** El «⋯» de la pantalla, con un «Cobrar» que manda su petición, y un dedo. */
function pantalla(ancho = 390) {
  const { ctx } = cargarDashboard(RAIZ);
  Object.assign(ctx, { innerWidth: ancho, innerHeight: 844, scrollX: 0, scrollY: 0 });
  const doc = ctx.document;
  // El banco no guarda a quien escucha en el documento, ni sabe qué nodo contiene a cuál.
  const crea = doc.createElement;
  doc.createElement = (etiqueta) => {
    const n = crea(etiqueta);
    n.contains = (otro) => { for (let x = otro; x; x = x.parentNode) if (x === n) return true; return false; };
    return n;
  };
  const delDocumento = [];
  doc.addEventListener = (tipo, fn) => { delDocumento.push({ tipo, fn }); };
  doc.removeEventListener = (tipo, fn) => { const i = delDocumento.findIndex((o) => o.tipo === tipo && o.fn === fn); if (i >= 0) delDocumento.splice(i, 1); };
  const peticiones = [];
  const elegidas = [];
  const cobrar = doc.createElement('button');
  cobrar.addEventListener('click', () => peticiones.push('POST /cobrar'));
  const opcion = doc.createElement('button');
  opcion.addEventListener('click', () => elegidas.push('Editar'));
  const boton = ctx.overflowMenu([opcion]);
  boton.getBoundingClientRect = () => ({ width: 44, height: 44, top: 400, bottom: 444, left: 300, right: 344 });
  const capa = () => doc.body.children.find((n) => n.className === 'modal-overlay') || null;
  /** Un suceso: antes los que escuchan en el documento y después el nodo tocado y los que lo contienen. */
  const manda = (type, target, mas = {}) => {
    let parado = false;
    const e = { type, target, preventDefault() {}, stopPropagation() { parado = true; }, ...mas };
    const camino = [];
    for (let n = target; n && n !== doc.body && n !== doc; n = n.parentNode) camino.push(n);
    for (const o of delDocumento.filter((x) => x.tipo === type)) o.fn(e);
    for (const n of camino) { if (parado) break; for (const f of [...((n._oyentes || {})[type] || [])]) f(e); }
  };
  const encima = (debajo) => capa() || debajo;
  return {
    boton, cobrar, opcion, peticiones, elegidas, capa, manda,
    hoja: () => capa().children[0],
    abierto: () => boton.getAttribute('aria-expanded') === 'true',
    /** Un toque en el sitio de `debajo`: si la capa está puesta, la capa va encima. */
    toca(debajo) { for (const t of ['pointerdown', 'pointerup', 'click']) manda(t, encima(debajo)); },
  };
}

function conLaHoja() {
  const p = pantalla();
  p.toca(p.boton);
  assert.ok(p.abierto() && p.capa(), '🔴 CIEGO: el «⋯» no ha abierto su hoja con la capa');
  return p;
}

test('SCRUM-1762bb ① · tocar fuera, encima de «Cobrar», cierra y no cobra; el toque siguiente sí llega', () => {
  const p = conLaHoja();
  p.toca(p.cobrar);
  assert.equal(p.abierto(), false, '🔴 tocar fuera no cierra el menú');
  assert.equal(p.capa(), null, '🔴 el menú se cierra y la capa gris se queda puesta');
  assert.deepEqual(p.peticiones, [], '🔴 al cerrar el menú tocando fuera se pulsa el «Cobrar» que hay debajo');
  p.toca(p.cobrar);
  assert.deepEqual(p.peticiones, ['POST /cobrar'], '🔴 el toque siguiente, el que sí quería cobrar, se pierde');
});

test('SCRUM-1762bb ② · volver a tocar el «⋯» lo cierra y no lo reabre; el toque siguiente lo abre', () => {
  const p = conLaHoja();
  p.toca(p.boton);
  assert.equal(p.abierto(), false, '🔴 al volver a tocar el «⋯» el menú se cierra y se reabre');
  p.toca(p.boton);
  assert.equal(p.abierto(), true, '🔴 después de cerrarlo, el «⋯» no vuelve a abrir al primer toque');
});

test('SCRUM-1762bb ③ · arrastrar el dedo por la capa la cierra, y por la hoja no', () => {
  const p = conLaHoja();
  for (const t of ['pointerdown', 'pointercancel']) p.manda(t, p.hoja());
  p.manda('click', p.hoja());
  assert.equal(p.abierto(), true, '🔴 mover o tocar la propia hoja, sin elegir nada, cierra el menú');
  for (const t of ['pointerdown', 'pointercancel']) p.manda(t, p.capa());
  assert.equal(p.abierto(), false, '🔴 arrastrar por fuera ya no cierra el menú');
});

test('SCRUM-1762bb ④ · elegir una opción y Escape siguen cerrando', () => {
  const p = conLaHoja();
  for (const t of ['pointerdown', 'pointerup', 'click']) p.manda(t, p.opcion);
  assert.deepEqual([p.elegidas, p.abierto()], [['Editar'], false], '🔴 la opción no se elige una vez, o el menú se queda abierto');
  const q = conLaHoja();
  q.manda('keydown', q.opcion, { key: 'Escape' });
  assert.deepEqual([q.abierto(), q.capa()], [false, null], '🔴 Escape ya no cierra el menú, o deja la capa puesta');
});

test('SCRUM-1762bb ⑤ · con ratón (1280) sigue cerrándose al apretar, y no hay capa', () => {
  const p = pantalla(1280);
  p.toca(p.boton);
  assert.ok(p.abierto(), '🔴 CIEGO: el «⋯» no se ha abierto');
  assert.equal(p.capa(), null, '🔴 en escritorio ha salido la capa del móvil');
  p.manda('pointerdown', p.cobrar);
  assert.equal(p.abierto(), false, '🔴 en escritorio, apretar fuera ya no cierra el menú');
});
