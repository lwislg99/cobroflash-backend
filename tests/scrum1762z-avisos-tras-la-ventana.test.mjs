// SCRUM-1762z · lo que falla dentro de una ventana se dice donde se ve: dentro de ella y a la vista.
//
// Medido en navegador a 390, 768 y 1280: en «Editar proveedor» y «Renombrar plantilla» el aviso salía en la página, tapado por la
// ventana; en los dos importadores y en la hoja del albarán salía dentro, pero arriba, y quien pulsa el botón está abajo del todo.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/providersView.js', de: "return avisarEnLaEdicion('El nombre es obligatorio.');", a: "return setAlert('error', 'El nombre es obligatorio.');", cae: 'SCRUM-1762z ①' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'avisarEnLaEdicion(mensajeDeErrorProveedor(', a: "setAlert('error', mensajeDeErrorProveedor(", cae: 'SCRUM-1762z ①' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'id="pf-prov-edit-aviso" role="alert"', a: 'id="pf-prov-edit-aviso"', cae: 'SCRUM-1762z ①' },
  { fichero: 'public/dashboard/js/providersView.js', de: "        avisarEnLaEdicion('');\n        if (!name)", a: '        if (!name)', cae: 'SCRUM-1762z ①' },
  { fichero: 'public/dashboard/js/providersView.js', de: "caja.scrollIntoView({ block: 'nearest' });", a: 'void 0;', cae: 'SCRUM-1762z ①' },
  { fichero: 'public/dashboard/js/providersView.js', de: "id: it.id };\n      avisarEnLaEdicion('');", a: 'id: it.id };', cae: 'SCRUM-1762z ②' },
  { fichero: 'public/dashboard/js/providersView.js', de: "      if (msg && _editingProvider !== guardado) return avisarSinMover('error', msg);\n", a: '', cae: 'SCRUM-1762z ②' },
  { fichero: 'public/dashboard/js/templatesView.js', de: "avisar('Error al renombrar.');", a: "setAlert('error', 'Error al renombrar.');", cae: 'SCRUM-1762z ③' },
  { fichero: 'public/dashboard/js/templatesView.js', de: "    avisar('');\n", a: '', cae: 'SCRUM-1762z ③' },
  { fichero: 'public/dashboard/js/templatesView.js', de: "    if (msg && !overlay.parentNode) return setAlert('error', msg);\n", a: '', cae: 'SCRUM-1762z ③' },
  { fichero: 'public/dashboard/js/importadorCatalogo.js', de: "alertEl.scrollIntoView({ block: 'nearest' });", a: 'void 0;', cae: 'SCRUM-1762z ④' },
  { fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: "alertEl.scrollIntoView({ block: 'nearest' });", a: 'void 0;', cae: 'SCRUM-1762z ④' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "  if (typeof caja.scrollIntoView === 'function') caja.scrollIntoView({ block: 'nearest' });\n", a: '', cae: 'SCRUM-1762z ⑤' },
];

const espera = (ms = 15) => new Promise((r) => setTimeout(r, ms));

/** El panel, con todo lo que se escribe en el aire hasta `contestar(ok)`. */
function montar() {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  const p = { ctx: b.ctx, aire: [] };
  const escribir = async () => {
    if (!await new Promise((r) => p.aire.push(r))) throw Object.assign(new Error('internal_error'), { status: 500, data: { error: 'internal_error' } });
    return { ok: true };
  };
  b.ctx.fetch = async (ruta, o) => {
    if (o && o.method && o.method !== 'GET') {
      const ok = await new Promise((r) => p.aire.push(r));
      return { ok, status: ok ? 200 : 500, json: async () => (ok ? { ok, item: {} } : { ok, error: 'internal_error' }) };
    }
    const r = String(ruta);
    return { ok: true, json: async () => (r.startsWith('/admin/providers') ? { ok: true, items: [{ id: 1, name: 'Saltoki' }] } : { id: 1 }) };
  };
  b.ctx.apiRequest = async (ruta, o) => (o && o.method && o.method !== 'GET' ? escribir() : []);
  p.caja = b.mk('div');
  b.ctx.document.body.appendChild(p.caja);
  p.todo = () => todos(b.ctx.document.body);
  p.id = (id) => {
    const n = p.todo().find((x) => x.id === id);
    assert.ok(n, `🔴 CIEGO: no encuentro #${id}`);
    return n;
  };
  p.boton = (rotulo) => {
    const n = p.todo().filter((x) => x.tagName === 'BUTTON' && x.textContent === rotulo).pop();
    assert.ok(n, `🔴 CIEGO: no encuentro «${rotulo}»`);
    return n;
  };
  p.pulsar = async (n) => { n.disparar('click'); await espera(); };
  p.contestar = async (ok) => { p.aire.splice(0).forEach((f) => f(ok)); await espera(); };
  p.traida = (n) => { const v = []; n.scrollIntoView = (o) => v.push(o.block); return v; };
  return p;
}
const visto = (n) => (n.hidden ? null : n.textContent);

async function proveedor() {
  const p = montar();
  p.ctx.renderProvidersView(p.caja);
  await espera(40);
  await p.pulsar(p.boton('Editar'));
  const pagina = todos(p.caja).find((x) => /^alert\b/.test(x.className || ''));
  const dentro = p.id('pf-prov-edit-aviso');
  const nombre = todos(p.id('pf-prov-edit-save').parentNode.parentNode).find((x) => x.getAttribute && x.getAttribute('name') === 'name');
  return { p, dentro, nombre, avisos: () => [visto(dentro), pagina.textContent || null] };
}

test('SCRUM-1762z ① · «Editar proveedor»: lo que falla se dice dentro de la ventana y no en la página', async () => {
  const { p, dentro, nombre, avisos } = await proveedor();
  const traida = p.traida(dentro);
  assert.deepEqual([dentro.getAttribute('role'), ...avisos()], ['alert', null, null]);
  nombre.value = '';
  await p.pulsar(p.boton('Guardar'));
  assert.deepEqual(avisos(), ['El nombre es obligatorio.', null]);
  nombre.value = 'Saltoki';
  await p.pulsar(p.boton('Guardar'));
  assert.deepEqual(avisos(), [null, null], '🔴 está guardando y sigue puesto el fallo de antes');
  await p.contestar(false);
  assert.deepEqual(avisos(), ['Error actualizando.', null]);
  assert.deepEqual(traida, ['nearest', 'nearest'], '🔴 el aviso puede quedar fuera de la ventana');
  await p.pulsar(p.boton('Guardar'));
  await p.contestar(true);
  assert.deepEqual(avisos(), [null, 'Proveedor actualizado.'], '🔴 guardar bien ya no se dice como siempre');
});

test('SCRUM-1762z ② · «Editar proveedor»: al reabrir sale limpia, y si se cerró mientras guardaba el fallo se dice en la página', async () => {
  const { p, nombre, avisos } = await proveedor();
  nombre.value = '';
  await p.pulsar(p.boton('Guardar'));
  await p.pulsar(p.boton('Cancelar'));
  await p.pulsar(p.boton('Editar'));
  assert.deepEqual(avisos(), [null, null]);
  await p.pulsar(p.boton('Guardar'));
  await p.pulsar(p.boton('Cancelar'));
  await p.contestar(false);
  assert.equal(avisos()[1], 'Error actualizando.', '🔴 no se ha guardado y nadie lo dice');
});

test('SCRUM-1762z ③ · «Renombrar plantilla»: el fallo se dice dentro, y en la página sólo si ya se cerró', async () => {
  const p = montar();
  const pagina = [];
  p.ctx.showRenameModal({ id: 1, name: 'Caldera' }, async () => {}, (...a) => pagina.push(a));
  const dentro = p.id('rename-tpl-aviso');
  p.id('rename-tpl-input').select = () => {}; // el banco no lo trae y la ventana lo llama al abrirse
  const boton = p.id('rename-tpl-btn');
  assert.deepEqual([dentro.getAttribute('role'), visto(dentro)], ['alert', null]);
  boton.onclick();
  await espera();
  await p.contestar(false);
  assert.deepEqual([visto(dentro), pagina, boton.disabled], ['Error al renombrar.', [], false]);
  boton.onclick();
  await espera();
  assert.equal(visto(dentro), null, '🔴 está guardando y sigue puesto el fallo de antes');
  p.id('rename-tpl-close').onclick();
  await p.contestar(false);
  assert.deepEqual(pagina, [['error', 'Error al renombrar.']], '🔴 no se ha guardado y nadie lo dice');
});

test('SCRUM-1762z ④ · los dos importadores traen su aviso a la vista cuando es un fallo, y sólo entonces', async () => {
  const p = montar();
  p.ctx.abrirImportadorVistaPrevia();
  let traida = p.traida(p.id('imp-alert'));
  p.id('imp-seguir').onclick(); // sin archivo ni texto pegado
  assert.deepEqual([p.id('imp-alert').textContent, traida], ['No hemos recibido ningún archivo. Vuelve a elegirlo.', ['nearest']]);

  const q = montar();
  q.ctx.FileReader = class { readAsArrayBuffer(f) { this.onload({ target: { result: f } }); } };
  q.ctx.abrirImportadorCatalogo('productos', {});
  const aviso = q.id('imp-alert');
  traida = q.traida(aviso);
  const entrada = q.id('imp-fichero');
  entrada.files = [new TextEncoder().encode('Nombre;Precio\nA;1').buffer];
  entrada.disparar('change');
  await espera();
  assert.deepEqual([aviso.textContent, traida], ['Leyendo el archivo…', []], '🔴 mueve la página sin que haya fallado nada');
  await q.contestar(false);
  assert.deepEqual([/\berror\b/.test(aviso.className), traida], [true, ['nearest']]);
});

test('SCRUM-1762z ⑤ · la hoja del albarán trae el fallo a la vista: «Guardar» está debajo de todas las líneas', async () => {
  const p = montar();
  const linea = { concepto: 'Cable', cantidad: 1, unidad: 'ud', precioUnitario: 10, tipoIva: 21 };
  p.ctx.openAlbEditorSheet({ id: 5, numero: 'AB260005', estado: 'borrador', modoValoracion: 'VALORADO', version: 1, notas: '', lineas: [linea] },
    { cur: 'EUR', refresh() {}, setStatus() { assert.fail('🔴 el fallo se ha dicho detrás de la hoja'); } });
  const caja = p.todo().find((x) => x.className === 'alert error' && !x.id);
  assert.ok(caja, '🔴 CIEGO: no encuentro la caja de la hoja');
  const traida = p.traida(caja);
  const guardar = p.todo().find((x) => x.tagName === 'BUTTON' && /^Guardar/.test(x.textContent));
  await p.pulsar(guardar);
  await p.contestar(false);
  assert.deepEqual([caja.textContent, caja.style.display, traida], ['No se pudo guardar el albarán.', 'block', ['nearest']]);
});
