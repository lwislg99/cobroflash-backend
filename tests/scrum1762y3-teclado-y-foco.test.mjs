// SCRUM-1762y3 · en Productos, lo que se traga tras un clic es lo REPETIDO, no lo siguiente que se haga con el teclado.
//
// SCRUM-1762y2 comparaba el sitio de la pantalla, y con teclado todos los clics llegan con (0, 0): tras «Desactivar» se perdía el Enter
// en otro producto, el Espacio en «Solo activos» y el Enter en «Cancelar». Con teclado (`detail` 0) se compara el botón.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/productsView.js', de: '    if (e.detail === 0 || primero.detail === 0) return mismoBoton(e.target);\n', a: '', cae: 'SCRUM-1762y3 ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'return mismoBoton(e.target);', a: 'return false;', cae: 'SCRUM-1762y3 ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: '        toggleBtn.dataset.repite = `estado-${it.id}`;\n', a: '', cae: 'SCRUM-1762y3 ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'dataset.repite = `estado-${it.id}`;', a: "dataset.repite = 'estado';", cae: 'SCRUM-1762y3 ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: "  document.addEventListener('mousedown', sinFoco, true);\n  return", a: '  return', cae: 'SCRUM-1762y3 ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: "              avisarSinMover('success', 'Producto act", a: "              setAlert('success', 'Producto act", cae: 'SCRUM-1762y3 ④' },
];

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function montar() {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  const doc = b.ctx.document;
  const p = { enviados: [], doc };
  const items = [1, 2, 3].map((id) => ({ id, name: `P${id}`, description: '', price: 10, vat: null, cost: null, provider: null, isActive: true }));
  b.ctx.fetch = async (ruta, o) => {
    const r = String(ruta);
    if (o && o.method) {
      await espera(10);
      const id = Number((r.match(/products\/(\d+)/) || [])[1]);
      p.enviados.push(id);
      Object.assign(items.find((x) => x.id === id), JSON.parse(o.body));
      return { ok: true, json: async () => ({ ok: true, item: {} }) };
    }
    const cuerpo = r.startsWith('/admin/products') ? { ok: true, items: items.map((x) => ({ ...x })) } : r.startsWith('/admin/providers') ? { ok: true, items: [] } : { id: 1 };
    return { ok: true, json: async () => cuerpo };
  };
  const conmutador = b.ctx.switchTipoArticulo; // SCRUM-634: el banco no lee `[name=…]` de un campo puesto como propiedad
  b.ctx.switchTipoArticulo = Object.assign((op) => {
    const sw = conmutador(op);
    todos(sw.nodo).forEach((n) => { if (n.name && n.setAttribute) n.setAttribute('name', n.name); });
    return sw;
  }, conmutador);
  const captura = { click: new Set(), mousedown: new Set() };
  doc.addEventListener = (tipo, f, enCaptura) => { if (captura[tipo] && enCaptura === true) captura[tipo].add(f); };
  doc.removeEventListener = (tipo, f) => { if (captura[tipo]) captura[tipo].delete(f); };
  const c = b.mk('div');
  doc.body.appendChild(c);
  b.ctx.renderProductsView(c);
  await espera(40);
  p.con = (clase) => todos(c).filter((n) => String(n.className || '').split(/\s+/).includes(clase));
  p.fila = (i) => todos(p.con('prod-fila')[i]).filter((n) => n.tagName === 'BUTTON');
  p.boton = (rotulo) => todos(doc.body).filter((x) => x.tagName === 'BUTTON' && x.textContent === rotulo).pop();
  /** Un suceso que baja por el documento. Devuelve si alguien lo ha parado, y si le han quitado lo que hace el navegador. */
  const lanzar = (tipo, n, datos) => {
    const r = { parado: false, impedido: false };
    const e = { type: tipo, target: n, currentTarget: n, ...datos, preventDefault() { r.impedido = true; }, stopPropagation() {}, stopImmediatePropagation() { r.parado = true; } };
    for (const f of [...captura[tipo]]) if (!r.parado) f(e);
    if (tipo === 'click' && !r.parado) (n._oyentes.click || []).slice().forEach((f) => f.call(n, e));
    return r;
  };
  p.tecla = (n) => (n.disabled ? { parado: true } : lanzar('click', n, { clientX: 0, clientY: 0, detail: 0 }));
  p.raton = (n, x, y, detail = 1) => {
    if (n.disabled) return;
    if (!lanzar('mousedown', n, { clientX: x, clientY: y, detail }).impedido) doc.activeElement = n; // el foco lo da el navegador
    lanzar('click', n, { clientX: x, clientY: y, detail });
  };
  assert.equal(p.con('prod-fila').length, 3, '🔴 CIEGO: la lista no se ha cargado');
  return p;
}

test('SCRUM-1762y3 ① · con teclado, tras «Desactivar» funcionan otro producto, «Solo activos» y «Cancelar»', async () => {
  const p = await montar();
  p.tecla(p.fila(1)[1]);
  await espera(60);
  p.tecla(p.fila(2)[1]);
  await espera(60);
  assert.deepEqual(p.enviados, [2, 3], '🔴 el Enter en el otro producto se ha perdido');
  assert.equal(p.tecla(p.con('prod-solo-activos')[0].children[0]).parado, false, '🔴 el Espacio en «Solo activos» se ha perdido');

  const q = await montar();
  q.tecla(q.fila(0)[0]);
  const ventana = q.doc.querySelector('.modal-overlay');
  assert.ok(ventana && ventana._padre, '🔴 CIEGO: no se ha abierto la ventana');
  q.tecla(q.boton('Cancelar'));
  assert.ok(!ventana._padre, '🔴 «Cancelar» con Enter no cierra');
});

test('SCRUM-1762y3 ② · Enter dos veces o mantenido en el mismo botón, aunque se haya repintado, es un envío; pasado un rato, otro', async () => {
  const p = await montar();
  const viejo = p.fila(1)[1];
  p.tecla(viejo);
  await espera(60);
  assert.notEqual(p.fila(1)[1], viejo, '🔴 CIEGO: la lista no se ha repintado');
  for (let i = 0; i < 10; i += 1) { p.tecla(p.fila(1)[1]); await espera(100); } // mantenido más de lo que dura la espera
  assert.deepEqual(p.enviados, [2], '🔴 el Enter mantenido activa y desactiva');
  await espera(700);
  p.tecla(p.fila(1)[1]);
  await espera(60);
  assert.deepEqual(p.enviados, [2, 2], '🔴 se ha tragado un cambio hecho a propósito');
});

test('SCRUM-1762y3 ③ · con «Solo activos», el segundo clic no da el foco al producto que sube a ese sitio', async () => {
  const p = await montar();
  const casilla = p.con('prod-solo-activos')[0].children[0];
  casilla.checked = true;
  p.raton(p.fila(1)[1], 900, 400);
  p.doc.activeElement = p.doc.body; // lo que hace el navegador al desactivarlo
  await espera(60);
  assert.equal(p.con('prod-fila').length, 2, '🔴 CIEGO: la fila no se ha ido');
  p.raton(p.fila(1)[1], 900, 400, 2);
  await espera(40);
  assert.deepEqual([p.enviados, p.doc.activeElement === p.doc.body], [[2], true], '🔴 el foco está en otro producto: un Enter lo desactivaría');
  p.raton(p.fila(0)[1], 900, 300); // otro sitio: es un clic de verdad, y su foco también
  await espera(40);
  assert.deepEqual(p.enviados, [2, 1]);
});

test('SCRUM-1762y3 ④ · «Producto actualizado.» sale en el aviso fijo, que se ve con la página bajada', async () => {
  const p = await montar();
  p.raton(p.fila(2)[0], 800, 500);
  p.raton(p.boton('Guardar'), 600, 300);
  await espera(60);
  const aviso = p.con('alert')[0];
  assert.deepEqual([aviso.textContent, aviso.classList.contains('prod-aviso-fijo')], ['Producto actualizado.', true], '🔴 se ha guardado y no se ve');
});
