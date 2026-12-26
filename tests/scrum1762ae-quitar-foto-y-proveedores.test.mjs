// SCRUM-1762ae · «Quitarla» quita lo que se ve, y en Proveedores guardar uno no cierra la ventana de otro.
//
// ① ② Al editar un gasto con foto, elegir otra y pulsar «Quitarla» dejaba la pantalla sin foto, pero se guardaba la de antes. Ahora se
//     descarta la nueva y vuelve la que había; pulsarla otra vez, con ésa a la vista, la quita. Lo que se ve es lo que se guarda.
// ④ ⑤ Lo mismo que en Productos (SCRUM-1762ad): al guardarse un proveedor se cerraba la ventana de otro abierto mientras tanto.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/expensesView.js', de: '      volverAElegir(); // SCRUM-1762ae', a: "      previewEsDeUnaFotoNueva = false;\n      preview.removeAttribute('src'); preview.style.display = 'none';\n      cajaElegida.style.display = 'none';\n      cajaElegir.style.display = 'flex'; //", cae: 'SCRUM-1762ae ①' },
  { fichero: 'public/dashboard/js/expensesView.js', de: '      volverAElegir(); // SCRUM-1762ae', a: '      //', cae: 'SCRUM-1762ae ②' },
  { fichero: 'public/dashboard/js/expensesView.js', de: "      if (hayFotoDeEntrada && !previewEsDeUnaFotoNueva) fotoQuitada = true;", a: '', cae: 'SCRUM-1762ae ①' },
  { fichero: 'public/dashboard/js/expensesView.js', de: "      if (inputArchivo) inputArchivo.value = '';\n      volverA", a: '      volverA', cae: 'SCRUM-1762ae ①' },
  { fichero: 'public/dashboard/js/expensesView.js', de: 'if (!previewEsDeUnaFotoNueva) return; // SCRUM-1762ae', a: '// SCRUM-1762ae', cae: 'SCRUM-1762ae ③' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'if (_editingProvider === guardado) closeProviderEditModal();', a: 'closeProviderEditModal();', cae: 'SCRUM-1762ae ④' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'if (_editingProvider === guardado) closeProviderEditModal();', a: '', cae: 'SCRUM-1762ae ⑤' },
];

const espera = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const GUARDADA = '/admin/expenses/52/foto';
const NUEVA = 'data:image/jpeg;base64,/9j/4AAQ';

/** El gasto abierto. `guarda()` devuelve qué foto viaja: `undefined` es «no se toca», `null` es «se borra». */
function gasto(datos, { tardaEnLeer = 0 } = {}) {
  const mandado = [];
  const fetch = async (ruta, o) => {
    if (o && o.method && /\/admin\/expenses/.test(String(ruta))) mandado.push(JSON.parse(o.body));
    return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => [], text: async () => '[]' };
  };
  const b = cargarDashboard(RAIZ, { red: { fetch } });
  b.ctx.FileReader = class { readAsDataURL() { this.result = NUEVA; setTimeout(() => this.onload(), tardaEnLeer); } };
  b.ctx.fotoParaGuardar = async () => NUEVA;
  b.ctx.openExpenseModal(datos);
  const el = (id) => b.ctx.document.getElementById(id);
  for (const id of ['exp-receipt', 'exp-receipt-camara']) { // en el navegador, vaciar `value` suelta el fichero; el banco no lo hace
    Object.defineProperty(el(id), 'value', { get: () => '', set() { this.files = []; } });
  }
  return {
    el,
    ve: () => (el('exp-foto-elegida').style.display === 'none' ? null
      : [el('exp-foto-preview').src, el('exp-foto-dice').textContent, el('exp-foto-ver').style.display !== 'none', el('exp-leer-ticket').style.display !== 'none']),
    elige: async (id = 'exp-receipt') => { el(id).files = [{ name: 't.jpg' }]; el(id).disparar('change'); await espera(); },
    quita: () => el('exp-foto-quitar').disparar('click'),
    guarda: async () => {
      el('exp-concept').value = 'Cable';
      el('exp-amount').value = '10';
      el('exp-save').disparar('click');
      await espera(40);
      assert.equal(mandado.length, 1, '🔴 CIEGO: el gasto no se ha guardado');
      return mandado[0].receiptData;
    },
  };
}
const CON_FOTO = { id: 52, tieneFoto: true, date: '2026-10-01T09:00:00.000Z' };
const LA_GUARDADA = [GUARDADA, 'Foto guardada', true, false];

test('SCRUM-1762ae ① · «Quitarla» descarta la recién elegida y vuelve la guardada; otra vez, quita ésa. Lo que se ve es lo que se guarda', async () => {
  for (const id of ['exp-receipt', 'exp-receipt-camara']) {
    const g = gasto(CON_FOTO);
    await g.elige(id);
    assert.equal(g.ve()[0], NUEVA, '🔴 CIEGO: la nueva no ha salido');
    g.quita();
    assert.deepEqual(g.ve(), LA_GUARDADA, '🔴 parece que el gasto se queda sin foto');
    assert.equal(await g.guarda(), undefined, '🔴 la guardada está a la vista y no es la que queda');
  }
  const g = gasto(CON_FOTO);
  await g.elige();
  g.quita();
  g.quita();
  assert.equal(g.ve(), null);
  assert.equal(g.el('exp-foto-elegir').style.display, 'flex', '🔴 no se puede elegir otra');
  assert.equal(await g.guarda(), null, '🔴 no se ve foto y la de antes sigue guardada');
});

test('SCRUM-1762ae ② · sin foto guardada, «Quitarla» vuelve a elegir, como siempre; y la guardada se quita a la primera', async () => {
  const nuevo = gasto(null);
  await nuevo.elige();
  nuevo.quita();
  assert.equal(nuevo.ve(), null);
  assert.equal(await nuevo.guarda(), undefined);
  const g = gasto(CON_FOTO);
  g.quita();
  assert.equal(g.ve(), null);
  assert.equal(await g.guarda(), null);
});

test('SCRUM-1762ae ③ · si se quita antes de que acabe de leerse, la descartada no tapa la guardada', async () => {
  const g = gasto(CON_FOTO, { tardaEnLeer: 60 });
  await g.elige();
  g.quita();
  await espera(80);
  assert.deepEqual(g.ve(), LA_GUARDADA);
});

/** Proveedores con dos fichas. Lo que se guarda se queda en el aire hasta `contestar()`. */
async function proveedores() {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  const items = [1, 2].map((id) => ({ id, name: `P${id}`, isActive: true }));
  const enElAire = [];
  b.ctx.fetch = async (ruta, o) => {
    if (o && o.method) {
      await new Promise((r) => enElAire.push(r));
      return { ok: true, json: async () => ({ ok: true, item: {} }) };
    }
    return { ok: true, json: async () => (String(ruta).startsWith('/admin/providers') ? { ok: true, items } : { id: 1 }) };
  };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderProvidersView(c);
  await espera(40);
  const nodo = (id) => todos(b.ctx.document.body).find((x) => x.id === id);
  const pulsa = async (n) => { assert.ok(n, '🔴 CIEGO: falta un botón'); n.disparar('click'); await espera(); };
  return {
    editar: (cual) => pulsa(todos(c).filter((x) => x.tagName === 'BUTTON' && x.textContent === 'Editar')[cual]),
    guardar: () => pulsa(nodo('pf-prov-edit-save')),
    cancelar: () => pulsa(nodo('pf-prov-edit-cancel')),
    contestar: async () => { assert.equal(enElAire.length, 1, '🔴 CIEGO: no se está guardando'); enElAire.pop()(); await espera(); },
    aviso: () => todos(c).find((x) => /^alert\b/.test(x.className || '')).textContent,
    /** El nombre que se está editando, o null si no hay ventana. */
    ventana: () => {
      const caja = nodo('pf-prov-edit-aviso');
      return caja ? todos(caja.parentNode).find((x) => x.getAttribute && x.getAttribute('name') === 'name').value : null;
    },
  };
}

test('SCRUM-1762ae ④ · al guardarse un proveedor no se cierra la ventana de otro, que además se puede guardar', async () => {
  const p = await proveedores();
  await p.editar(0);
  await p.guardar();
  await p.cancelar();
  await p.editar(1);
  assert.equal(p.ventana(), 'P2', '🔴 CIEGO: no se ha abierto el segundo');
  await p.contestar();
  assert.equal(p.ventana(), 'P2', '🔴 se ha cerrado la ventana en la que se estaba escribiendo');
  assert.equal(p.aviso(), 'Proveedor actualizado.');
  await p.guardar();
  await p.contestar();
  assert.equal(p.ventana(), null);
});

test('SCRUM-1762ae ⑤ · guardar cierra su propia ventana, como siempre', async () => {
  const p = await proveedores();
  await p.editar(0);
  await p.guardar();
  assert.equal(p.ventana(), 'P1', '🔴 CIEGO: se cierra antes de guardar');
  await p.contestar();
  assert.equal(p.ventana(), null);
});
