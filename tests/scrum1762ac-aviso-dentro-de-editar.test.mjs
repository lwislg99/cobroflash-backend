// SCRUM-1762ac · lo que falla en «Editar» producto se dice dentro de su ventana.
//
// Salía en la página, detrás de la ventana: en el móvil no se veía y parecía que «Guardar» no hacía nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/productsView.js', de: "return avisarEnLaEdicion('El nombre es obligatorio.');", a: "return setAlert('error', 'El nombre es obligatorio.');", cae: 'SCRUM-1762ac ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: "return avisarEnLaEdicion('El precio debe ser mayor que 0.');", a: "return setAlert('error', 'El precio debe ser mayor que 0.');", cae: 'SCRUM-1762ac ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: "avisarEnLaEdicion(mensajeDeFalloCatalogo(e, 'Error actualizando.'), guardado);", a: "setAlert('error', mensajeDeFalloCatalogo(e, 'Error actualizando.'));", cae: 'SCRUM-1762ac ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: "mensajeDeFalloCatalogo(e, 'Error actualizando.'), guardado", a: "e.message, guardado", cae: 'SCRUM-1762ac ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'id="pf-edit-aviso" role="alert"', a: 'id="pf-edit-aviso"', cae: 'SCRUM-1762ac ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: "caja.scrollIntoView({ block: 'nearest' });", a: 'void 0;', cae: 'SCRUM-1762ac ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: "            avisarEnLaEdicion('');\n            if (!name)", a: '            if (!name)', cae: 'SCRUM-1762ac ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: "id: it.id };\n          avisarEnLaEdicion('');", a: 'id: it.id };', cae: 'SCRUM-1762ac ④' },
  { fichero: 'public/dashboard/js/productsView.js', de: "          if (msg && _editing !== guardado) return avisarSinMover('error', msg);\n", a: '', cae: 'SCRUM-1762ac ④' },
  { fichero: 'public/dashboard/js/productsView.js', de: "if (msg && _editing !== guardado) return avisarSinMover('error', msg);", a: "if (msg && _editing !== guardado) return setAlert('error', msg);", cae: 'SCRUM-1762ac ④' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'if (msg && _editing !== guardado)', a: 'if (msg && !_editing)', cae: 'SCRUM-1762ac ④' },
];

const espera = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const FALLO = 'Error actualizando.';

/** Productos con dos artículos. Lo que se guarda se queda en el aire hasta `contestar(ok)`. */
async function productos() {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  const items = [1, 2].map((id) => ({ id, name: `P${id}`, description: '', price: 10, vat: null, cost: null, provider: null, isActive: true }));
  const enElAire = [];
  b.ctx.fetch = async (ruta, o) => {
    if (o && o.method) {
      const ok = await new Promise((r) => enElAire.push(r));
      return { ok, json: async () => (ok ? { ok, item: {} } : { ok, error: 'internal_error' }) };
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
  const nodo = (id) => todos(b.ctx.document.body).find((x) => x.id === id);
  const p = { traido: [] };
  p.editar = async (cual) => {
    const n = todos(c).filter((x) => x.tagName === 'BUTTON' && x.textContent === 'Editar')[cual];
    assert.ok(n, '🔴 CIEGO: no encuentro «Editar»');
    n.disparar('click');
    p.caja = nodo('pf-edit-aviso');
    assert.ok(p.caja, '🔴 la ventana no tiene dónde decir lo que falla');
    p.caja.scrollIntoView = (o) => { p.traido.push(o.block); };
    p.ventana = p.caja.parentNode.parentNode;
    await espera();
  };
  p.campo = (n) => todos(p.ventana).find((x) => x.getAttribute && x.getAttribute('name') === n);
  p.guardar = async () => { nodo('pf-edit-save').disparar('click'); await espera(); };
  p.cancelar = async () => { nodo('pf-edit-cancel').disparar('click'); await espera(); };
  p.contestar = async (ok) => { assert.equal(enElAire.length, 1, '🔴 CIEGO: no se está guardando'); enElAire.pop()(ok); await espera(); };
  p.pagina = todos(c).find((x) => /^alert\b/.test(x.className || ''));
  /** [lo que dice la ventana, lo que dice la página] */
  p.dicen = () => [p.caja, p.pagina].map((x) => (x.hidden ? null : x.textContent));
  return p;
}

test('SCRUM-1762ac ③ · lo que falla en «Editar» se dice dentro de la ventana, y no se repite en la página', async () => {
  const p = await productos();
  await p.editar(0);
  assert.deepEqual([p.caja.getAttribute('role'), ...p.dicen()], ['alert', null, null]);
  for (const [nombre, precio, dice] of [['', '10', 'El nombre es obligatorio.'], ['P1', '0', 'El precio debe ser mayor que 0.']]) {
    p.campo('name').value = nombre;
    p.campo('price').value = precio;
    await p.guardar();
    assert.deepEqual(p.dicen(), [dice, null]);
  }
  p.campo('price').value = '10';
  await p.guardar();
  assert.deepEqual(p.dicen(), [null, null], '🔴 está guardando y sigue puesto el fallo de antes');
  await p.contestar(false);
  assert.deepEqual(p.dicen(), [FALLO, null]);
  assert.deepEqual(p.traido, ['nearest', 'nearest', 'nearest'], '🔴 en el móvil el aviso puede quedar fuera de la ventana');
  await p.guardar();
  await p.contestar(true);
  assert.equal(p.dicen()[1], 'Producto actualizado.', '🔴 guardar bien ya no se dice como siempre');
});

test('SCRUM-1762ac ④ · la ventana se abre sin el aviso de antes; y el fallo de una ya cerrada va en la página, a la vista', async () => {
  const p = await productos();
  await p.editar(0);
  p.campo('name').value = '';
  await p.guardar();
  await p.cancelar();
  await p.editar(0);
  assert.deepEqual(p.dicen(), [null, null]);
  for (const abreOtro of [false, true]) {
    await p.guardar();
    await p.cancelar();
    if (abreOtro) await p.editar(1);
    await p.contestar(false);
    assert.deepEqual(p.dicen(), [null, FALLO], abreOtro ? '🔴 el fallo de un producto sale en la ventana de otro' : '🔴 no se ha guardado y nadie lo dice');
    assert.ok(p.pagina.classList.contains('prod-aviso-fijo'), '🔴 con la página bajada no se ve');
    if (!abreOtro) await p.editar(0);
  }
});
