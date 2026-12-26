// SCRUM-1762ad · dos fallos al editar: la foto descartada de un gasto, y la ventana del segundo producto.
//
// ① Al editar un gasto con foto, elegir otra y cancelar después el selector dejaba la miniatura de la descartada. Se guardaba la de antes.
// ② Si se cerraba «Editar» mientras un producto se guardaba y se abría otro, al acabar el primero se cerraba la ventana del segundo.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/expensesView.js', de: "      preview.src = `/admin/expenses/${expense.id}/foto`; preview.style.display = 'block';\n", a: '', cae: 'SCRUM-1762ad ①' },
  { fichero: 'public/dashboard/js/expensesView.js', de: "/foto`; preview.style.display = 'block';\n      btnVerla.style.display = 'inline-block';\n", a: "/foto`; preview.style.display = 'block';\n", cae: 'SCRUM-1762ad ①' },
  { fichero: 'public/dashboard/js/expensesView.js', de: "      btnLeerTicket.style.display = 'none'; // sin fichero elegido no hay qué leer\n", a: '', cae: 'SCRUM-1762ad ①' },
  { fichero: 'public/dashboard/js/expensesView.js', de: 'if (hayFotoDeEntrada && previewEsDeUnaFotoNueva) { // SCRUM-1762ad', a: 'if (previewEsDeUnaFotoNueva) { // SCRUM-1762ad', cae: 'SCRUM-1762ad ②' },
  { fichero: 'public/dashboard/js/expensesView.js', de: 'if (hayFotoDeEntrada && previewEsDeUnaFotoNueva) { // SCRUM-1762ad', a: 'if (hayFotoDeEntrada) { // SCRUM-1762ad', cae: 'SCRUM-1762ad ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'if (_editing === guardado) closeEditModal();', a: 'closeEditModal();', cae: 'SCRUM-1762ad ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'if (_editing === guardado) closeEditModal();', a: '', cae: 'SCRUM-1762ad ④' },
];

const espera = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const GUARDADA = '/admin/expenses/52/foto';
const NUEVA = 'data:image/jpeg;base64,/9j/4AAQ';

/** El gasto abierto. `elige(false)` es lo que manda el navegador al cancelar el selector con una foto ya elegida. */
function gasto(datos) {
  const cuerpo = { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => [], text: async () => '[]' };
  const b = cargarDashboard(RAIZ, { red: { fetch: async () => cuerpo } });
  b.ctx.FileReader = class { readAsDataURL() { this.result = NUEVA; queueMicrotask(() => this.onload()); } };
  b.ctx.openExpenseModal(datos);
  const el = (id) => b.ctx.document.getElementById(id);
  return {
    el,
    foto: () => (el('exp-foto-elegida').style.display === 'none' ? null : el('exp-foto-preview').src),
    elige: async (hay) => { el('exp-receipt').files = hay ? [{ name: 't.jpg' }] : []; el('exp-receipt').disparar('change'); await espera(5); },
  };
}

test('SCRUM-1762ad ① · al cancelar el selector vuelve la foto que ya tenía el gasto, y se puede ver', async () => {
  const g = gasto({ id: 52, tieneFoto: true, date: '2026-10-01T09:00:00.000Z' });
  await g.elige(true);
  assert.equal(g.foto(), NUEVA, '🔴 CIEGO: la miniatura nueva no ha salido');
  g.el('exp-foto-preview').disparar('error'); // una que el navegador no sabe pintar esconde «Verla»
  assert.equal(g.el('exp-foto-ver').style.display, 'none', '🔴 CIEGO: «Verla» sigue');
  await g.elige(false);
  assert.equal(g.foto(), GUARDADA, '🔴 se ve la descartada, y se guardará la otra');
  assert.equal(g.el('exp-foto-preview').style.display, 'block');
  assert.equal(g.el('exp-foto-ver').style.display, 'inline-block', '🔴 la foto guardada se queda sin «Verla»');
  assert.equal(g.el('exp-leer-ticket').style.display, 'none', '🔴 ofrece leer un ticket que ya no está elegido');
});

test('SCRUM-1762ad ② · sin foto guardada se vuelve a elegir, y una quitada a propósito no reaparece', async () => {
  const nuevo = gasto(null);
  await nuevo.elige(true);
  await nuevo.elige(false);
  assert.equal(nuevo.foto(), null);
  assert.equal(nuevo.el('exp-foto-ver').style.display, 'inline-block'); // dentro de la caja escondida, como antes
  assert.notEqual(nuevo.el('exp-foto-preview').style.display, 'block', '🔴 un gasto sin foto enseña una');

  const g = gasto({ id: 52, tieneFoto: true, date: '2026-10-01T09:00:00.000Z' });
  g.el('exp-foto-quitar').disparar('click');
  g.el('exp-foto-preview').src = '';
  await g.elige(false);
  assert.equal(g.foto(), null, '🔴 la foto quitada ha vuelto');
  assert.equal(g.el('exp-foto-preview').src || '', '', '🔴 se vuelve a pedir la foto quitada');
});

/** Productos con dos artículos. Lo que se guarda se queda en el aire hasta `contestar()`. */
async function productos() {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  const items = [1, 2].map((id) => ({ id, name: `P${id}`, description: '', price: 10, vat: null, cost: null, provider: null, isActive: true }));
  const enElAire = [];
  b.ctx.fetch = async (ruta, o) => {
    if (o && o.method) {
      await new Promise((r) => enElAire.push(r));
      return { ok: true, json: async () => ({ ok: true, item: {} }) };
    }
    const r = String(ruta);
    const cuerpo = r.startsWith('/admin/products') ? { ok: true, items } : r.startsWith('/admin/providers') ? { ok: true, items: [] } : { id: 1 };
    return { ok: true, json: async () => cuerpo };
  };
  const conmutador = b.ctx.switchTipoArticulo; // SCRUM-634: el banco no lee `[name=…]` de un campo puesto como propiedad
  b.ctx.switchTipoArticulo = Object.assign((op) => {
    const sw = conmutador(op);
    todos(sw.nodo).forEach((n) => { if (n.name && n.setAttribute) n.setAttribute('name', n.name); });
    return sw;
  }, conmutador);
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderProductsView(c);
  await espera(40);
  const enTodo = () => todos(b.ctx.document.body);
  const pulsa = async (n) => { assert.ok(n, '🔴 CIEGO: falta un botón'); n.disparar('click'); await espera(); };
  return {
    editar: (cual) => pulsa(todos(c).filter((x) => x.tagName === 'BUTTON' && x.textContent === 'Editar')[cual]),
    guardar: () => pulsa(enTodo().find((x) => x.id === 'pf-edit-save')),
    cancelar: () => pulsa(enTodo().find((x) => x.id === 'pf-edit-cancel')),
    contestar: async () => { assert.equal(enElAire.length, 1, '🔴 CIEGO: no se está guardando'); enElAire.pop()(); await espera(); },
    aviso: () => todos(c).find((x) => /^alert\b/.test(x.className || '')).textContent,
    /** El nombre que se está editando, o null si no hay ventana. */
    ventana: () => {
      const v = enTodo().find((x) => /\bprod-modal\b/.test(x.className || ''));
      return v ? todos(v).find((x) => x.getAttribute && x.getAttribute('name') === 'name').value : null;
    },
  };
}

test('SCRUM-1762ad ③ · al guardarse un producto no se cierra la ventana de otro, que además se puede guardar', async () => {
  const p = await productos();
  await p.editar(0);
  await p.guardar();
  await p.cancelar();
  await p.editar(1);
  assert.equal(p.ventana(), 'P2', '🔴 CIEGO: no se ha abierto el segundo');
  await p.contestar();
  assert.equal(p.ventana(), 'P2', '🔴 se ha cerrado la ventana en la que se estaba escribiendo');
  assert.equal(p.aviso(), 'Producto actualizado.');
  await p.guardar();
  await p.contestar();
  assert.equal(p.ventana(), null);
});

test('SCRUM-1762ad ④ · guardar cierra su propia ventana, como siempre', async () => {
  const p = await productos();
  await p.editar(0);
  await p.guardar();
  assert.equal(p.ventana(), 'P1', '🔴 CIEGO: se cierra antes de guardar');
  await p.contestar();
  assert.equal(p.ventana(), null);
});
