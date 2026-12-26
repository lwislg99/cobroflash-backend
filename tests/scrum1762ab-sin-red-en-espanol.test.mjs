// SCRUM-1762ab · sin red, ninguna pantalla de S2 enseña el inglés del navegador («Failed to fetch»).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { censo, censoOculto } from './_censo-mensaje-crudo.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/homeView.js', de: "'No se pudo guardar: ' + mensajeParaPersona(err, 'inténtalo de nuevo')", a: "'No se pudo guardar: ' + (err && err.message ? err.message : 'inténtalo de nuevo')", cae: 'SCRUM-1762ab ①' },
  { fichero: 'public/dashboard/js/expensesView.js', de: "'No se pudo eliminar: ' + mensajeParaPersona(err, 'inténtalo de nuevo')", a: "'No se pudo eliminar: ' + err.message", cae: 'SCRUM-1762ab ①' },
  { fichero: 'public/dashboard/js/exportView.js', de: "'No se pudo preparar el archivo: ' + mensajeParaPersona(err, 'inténtalo de nuevo')", a: "'No se pudo preparar el archivo: ' + err.message", cae: 'SCRUM-1762ab ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'mensajeDeFalloCatalogo(e, "Error exportando.")', a: 'mensajeDeErrorCatalogo(e && e.message, "Error exportando.")', cae: 'SCRUM-1762ab ③' },
  { fichero: 'public/dashboard/js/providersView.js', de: "return e && e.name === 'Error' ? e.message : '';", a: "return e ? e.message : '';", cae: 'SCRUM-1762ab ④' },
  { fichero: 'public/dashboard/js/providersView.js', de: "return e && e.name === 'Error' ? e.message : '';", a: "return '';", cae: 'SCRUM-1762ab ⑤' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'return setAlert("error", "El nombre es obligatorio.");', a: 'return setAlert("error", "name_required");', cae: 'SCRUM-1762ab ⑤' },
];

const espera = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const sinRed = () => Promise.reject(new TypeError('Failed to fetch'));

/** El panel, con `p.red` apagable: sin red, `fetch` hace lo que hace el navegador. Los avisos flotantes van a `p.flotantes`. */
function montar() {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  const p = { ctx: b.ctx, red: true, contesta: null, flotantes: [] };
  b.ctx.fetch = async (ruta, o) => {
    if (!p.red) return sinRed();
    const r = String(ruta);
    if (o && o.method && o.method !== 'GET' && p.contesta) return { ok: false, status: 409, json: async () => p.contesta };
    return { ok: true, status: 200, json: async () => (r.startsWith('/admin/providers') ? { ok: true, items: [{ id: 1, name: 'Saltoki', isActive: true }] } : r.startsWith('/admin/products') ? { ok: true, items: [] } : { id: 1 }) };
  };
  b.ctx.showToast = (msg, tipo) => p.flotantes.push([msg, tipo]);
  b.ctx.confirm = () => true;
  p.caja = b.mk('div');
  b.ctx.document.body.appendChild(p.caja);
  p.boton = (rotulo) => {
    const n = todos(b.ctx.document.body).filter((x) => x.tagName === 'BUTTON' && x.textContent.trim() === rotulo).pop();
    assert.ok(n, `🔴 CIEGO: no encuentro «${rotulo}»`);
    return n;
  };
  p.pulsar = async (rotulo) => { p.boton(rotulo).disparar('click'); await espera(); };
  p.aviso = () => todos(p.caja).find((x) => /^alert\b/.test(x.className || '')).textContent;
  return p;
}

test('SCRUM-1762ab ① · «Personalizar Inicio» y borrar un gasto, sin red, lo dicen en español', async () => {
  const p = montar();
  p.red = false;
  p.ctx.openHomePrefsPanel();
  await p.pulsar('Guardar');
  await p.ctx.deleteExpenseItem(7);
  assert.deepEqual(p.flotantes, [['No se pudo guardar: inténtalo de nuevo', 'error'], ['No se pudo eliminar: inténtalo de nuevo', 'error']]);
});

test('SCRUM-1762ab ② · descargar los datos, sin red, lo dice en español', async () => {
  const p = montar();
  p.ctx.renderExportView(p.caja);
  await espera();
  p.red = false;
  const n = todos(p.caja).find((x) => x.id === 'btn-export-zip');
  assert.ok(n, '🔴 CIEGO: no encuentro el botón de descargar');
  n.disparar('click');
  await espera();
  assert.deepEqual(p.flotantes, [['No se pudo preparar el archivo: inténtalo de nuevo', 'error']]);
});

test('SCRUM-1762ab ③ · Productos: «Exportar CSV», sin red, lo dice en español', async () => {
  const p = montar();
  p.red = false; // entra sin red: el negocio no se ha leído y exportar lo vuelve a pedir
  p.ctx.renderProductsView(p.caja);
  await espera();
  await p.pulsar('⬇ Exportar CSV');
  assert.equal(p.aviso(), 'Error exportando.');
});

test('SCRUM-1762ab ④ · Proveedores, sin red: cargar, recargar, crear, editar, desactivar y borrar', async () => {
  const p = montar();
  p.red = false;
  p.ctx.renderProvidersView(p.caja);
  await espera();
  assert.equal(p.aviso(), 'Error cargando proveedores.');
  await p.pulsar('Recargar');
  assert.equal(p.aviso(), 'Error recargando.');
  p.red = true;
  await p.pulsar('Recargar');
  p.red = false;
  todos(p.caja).find((x) => x.getAttribute && x.getAttribute('name') === 'name').value = 'Nuevo';
  const dicho = {};
  for (const rotulo of ['Crear proveedor', 'Desactivar', 'Borrar']) { await p.pulsar(rotulo); dicho[rotulo] = p.aviso(); }
  await p.pulsar('Editar');
  await p.pulsar('Guardar');
  dicho.Guardar = todos(p.ctx.document.body).find((x) => x.id === 'pf-prov-edit-aviso').textContent;
  assert.deepEqual(dicho, { 'Crear proveedor': 'Error creando proveedor.', Desactivar: 'Error actualizando proveedor.', Borrar: 'Error borrando proveedor.', Guardar: 'Error actualizando.' });
});

test('SCRUM-1762ab ⑤ · Proveedores: lo que contesta el servidor se sigue diciendo, y el nombre vacío ya no sale en código', async () => {
  const p = montar();
  p.ctx.renderProvidersView(p.caja);
  await espera();
  await p.pulsar('Crear proveedor');
  assert.equal(p.aviso(), 'El nombre es obligatorio.');
  p.contesta = { ok: false, error: 'provider_in_use' };
  await p.pulsar('Borrar');
  assert.equal(p.aviso(), 'No se puede borrar el proveedor porque está asignado a uno o más productos.');
});

test('SCRUM-1762ab ⑥ · en los ficheros arreglados no queda ningún `.message` de un error que llegue a la pantalla', () => {
  const quedan = [...censo(RAIZ).hallazgos, ...censoOculto(RAIZ).hallazgos].map((h) => [path.basename(h.fichero), h.fragmento]);
  assert.ok(quedan.length > 0, '🔴 CIEGO: el censo no encuentra nada en todo el panel');
  const deLosMios = quedan.filter(([f]) => ['homeView.js', 'expensesView.js', 'exportView.js', 'productsView.js', 'providersView.js'].includes(f));
  // Este `message` no es de un error: es la frase del servidor en una respuesta 200.
  assert.deepEqual(deLosMios.filter(([, t]) => !t.includes('sendResult.message')), []);
});
