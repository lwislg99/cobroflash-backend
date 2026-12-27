// SCRUM-1762ab · en Proveedores, lo que se hace en una fila se dice donde se ve, y un doble clic es un cambio.
//
// «Proveedor actualizado.» salía arriba de la página: bajando a la fila no se veía. Y con el servidor rápido el segundo clic de un doble
// clic caía en el botón ya repintado y deshacía el cambio. Es lo de Productos (SCRUM-1762x, y, y2 e y3), con sus mismas piezas.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { vigilarPeticiones } from './_esperar-respuestas.mjs';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.catalogo-productos' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/providersView.js', de: "avisarSinMover('success', 'Proveedor actualizado.');", a: "setAlert('success', 'Proveedor actualizado.');", cae: 'SCRUM-1762ab ⑦' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'avisarSinMover("success", "Estado del', a: 'setAlert("success", "Estado del', cae: 'SCRUM-1762ab ⑦' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'avisarSinMover("success", "Proveedor borrado', a: 'setAlert("success", "Proveedor borrado', cae: 'SCRUM-1762ab ⑦' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'avisarSinMover("error", mensajeDeErrorProveedor(codigoDelFalloProveedor(e), "Error borrando', a: 'setAlert("error", mensajeDeErrorProveedor(codigoDelFalloProveedor(e), "Error borrando', cae: 'SCRUM-1762ab ⑦' },
  { fichero: 'public/dashboard/js/providersView.js', de: '      if (!hayLista) uiSkeletonRows', a: '      uiSkeletonRows', cae: 'SCRUM-1762ab ⑦' },
  { fichero: 'public/dashboard/css/styles.css', de: '[data-lista="proveedores"] > .prod-aviso-fijo,\n', a: '', cae: 'SCRUM-1762ab ⑦' },
  { fichero: 'public/dashboard/css/styles.css', de: '#view-container > [data-lista="proveedores"] { animation-name: yaqu-fade-in-opacidad; }\n', a: '', cae: 'SCRUM-1762ab ⑦' },
  { fichero: 'public/dashboard/js/providersView.js', de: '          const acabar = tragarClicRepetido(clic);\n          try {', a: '          const acabar = () => {};\n          try {', cae: 'SCRUM-1762ab ⑧' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'const soltar = ocuparBoton(toggleBtn);', a: 'const soltar = () => {};', cae: 'SCRUM-1762ab ⑨' },
  { fichero: 'public/dashboard/js/providersView.js', de: '        toggleBtn.dataset.repite = `proveedor-${it.id}`;\n', a: '', cae: 'SCRUM-1762ab ⑨' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'const acabar = tragarClicRepetido(clic); // el segundo clic caía fuera', a: 'const acabar = () => {}; // el segundo clic caía fuera', cae: 'SCRUM-1762ab ⑩' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'const acabar = tragarClicRepetido(clic); // el segundo clic caía en la', a: 'const acabar = () => {}; // el segundo clic caía en la', cae: 'SCRUM-1762ab ⑩' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'const acabar = tragarClicRepetido(clic); // el segundo clic tapaba', a: 'const acabar = () => {}; // el segundo clic tapaba', cae: 'SCRUM-1762ab ⑩' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'if (alert.hidden || !alert.classList.contains("success")) return', a: 'return', cae: 'SCRUM-1762ab ⑪' },
  { fichero: 'public/dashboard/js/providersView.js', de: '        tableWrap.hidden = true;\n', a: '', cae: 'SCRUM-1762ab ⑪' },
  { fichero: 'public/dashboard/js/providersView.js', de: '      if (cajaDeCarga) cajaDeCarga.remove();\n', a: '', cae: 'SCRUM-1762ab ⑪' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'alert.scrollIntoView({ block: "center" });', a: 'void 0;', cae: 'SCRUM-1762ab ⑪' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'alert.scrollIntoView({ block: "nearest" });', a: 'void 0;', cae: 'SCRUM-1762ab ⑩' },
];

const espera = (ms = 30) => new Promise((r) => setTimeout(r, ms));

/** Tres proveedores, y clics que pasan por la captura del documento, como en el navegador. `guardar` y `releer`: lo que tarda el servidor. */
async function montar({ guardar = 2, releer = 2 } = {}) {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  b.ctx.confirm = () => true;
  const doc = b.ctx.document;
  const p = { enviados: [], falla: null, listaCaida: false };
  const items = [1, 2, 3].map((id) => ({ id, name: `P${id}`, isActive: true }));
  b.ctx.fetch = async (ruta, o) => {
    if (o && o.method) {
      await espera(guardar);
      if (p.falla) return { ok: false, json: async () => ({ ok: false, error: p.falla }) };
      const id = Number((String(ruta).match(/providers\/(\d+)/) || [])[1]);
      const cuerpo = o.body ? JSON.parse(o.body) : {};
      p.enviados.push([o.method, id || 'alta', cuerpo.isActive]);
      if ('isActive' in cuerpo) items.find((x) => x.id === id).isActive = cuerpo.isActive;
      return { ok: true, json: async () => ({ ok: true, item: {}, deleted: true }) };
    }
    if (!String(ruta).startsWith('/admin/providers')) return { ok: true, json: async () => ({ id: 1 }) };
    await espera(releer);
    if (p.listaCaida) throw new TypeError('Failed to fetch');
    return { ok: true, json: async () => ({ ok: true, items: items.map((x) => ({ ...x })) }) };
  };
  Object.assign(p, vigilarPeticiones(b.ctx)); // `p.quieto()`: el servidor ya ha contestado a todo
  const captura = new Set();
  doc.addEventListener = (tipo, f, enCaptura) => { if (tipo === 'click' && enCaptura === true) captura.add(f); };
  doc.removeEventListener = (tipo, f) => captura.delete(f);
  const c = b.mk('div');
  doc.body.appendChild(c);
  b.ctx.renderProvidersView(c);
  await p.quieto();
  p.c = c;
  p.clic = (n, x = 0, y = 0, detail = 1) => {
    if (n.disabled) return;
    let parado = false;
    const e = { type: 'click', target: n, currentTarget: n, clientX: x, clientY: y, detail, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() { parado = true; } };
    for (const f of [...captura]) if (!parado) f(e);
    if (!parado) (n._oyentes.click || []).slice().forEach((f) => f.call(n, e));
  };
  /** [Editar, Activar/Desactivar, Borrar] de la fila `i`, tal como está pintada AHORA. */
  p.fila = (i) => {
    const editar = todos(c).filter((x) => x.tagName === 'BUTTON' && x.textContent === 'Editar');
    assert.equal(editar.length, 3, '🔴 CIEGO: la lista no está pintada');
    return editar[i].parentNode.children;
  };
  p.boton = (rotulo) => {
    const n = todos(doc.body).filter((x) => x.tagName === 'BUTTON' && x.textContent === rotulo).pop();
    assert.ok(n, `🔴 CIEGO: no encuentro «${rotulo}»`);
    return n;
  };
  p.avisos = () => todos(c).filter((x) => /^alert\b/.test(x.className || '') && !x.hidden).map((x) => x.textContent);
  p.aviso = todos(c).find((x) => /^alert\b/.test(x.className || ''));
  p.fijo = () => (p.aviso.classList.contains('prod-aviso-fijo') ? p.aviso.textContent : `NO FIJO: ${p.aviso.textContent}`);
  p.nombre = () => todos(c).find((x) => x.getAttribute && x.getAttribute('name') === 'name');
  p.trae = [];
  p.aviso.scrollIntoView = (o) => p.trae.push(o.block);
  return p;
}

test('SCRUM-1762ab ⑦ · guardar, activar/desactivar y borrar lo dicen en el aviso fijo, que se ve con la página bajada, y la lista no encoge', async () => {
  const p = await montar({ releer: 30 });
  p.clic(p.fila(2)[0]);
  const releyendo = p.hastaPedir(2); // guardar y releer
  p.clic(p.boton('Guardar'), 500, 500);
  await releyendo;
  p.fila(2); // releyendo, y las filas siguen ahí
  await p.quieto();
  assert.equal(p.fijo(), 'Proveedor actualizado.');
  p.clic(p.fila(1)[1], 100, 100);
  await p.quieto();
  assert.equal(p.fijo(), 'Estado del proveedor actualizado.');
  p.clic(p.fila(0)[2], 900, 900);
  await p.quieto();
  assert.equal(p.fijo(), 'Proveedor borrado.');
  p.falla = 'provider_in_use';
  p.clic(p.fila(0)[2], 900, 900);
  await p.quieto();
  assert.equal(p.fijo(), 'No se puede borrar el proveedor porque está asignado a uno o más productos.');
  assert.ok(CSS.includes('[data-lista="proveedores"] > .prod-aviso-fijo,\n[data-lista="productos"] > .prod-aviso-fijo { position: fixed;'), '🔴 la clase no fija nada en Proveedores');
  assert.ok(CSS.includes('#view-container > [data-lista="proveedores"] { animation-name: yaqu-fade-in-opacidad; }'), '🔴 con la otra aparición, lo fijo se mueve con la página');
});

test('SCRUM-1762ab ⑧ · un doble clic es un cambio con el servidor rápido, caiga en el mismo proveedor o en otro; después, funciona', async () => {
  for (const cae of [1, 0]) {
    const p = await montar();
    p.clic(p.fila(1)[1], 900, 400);
    await p.quieto();
    p.clic(p.fila(cae)[1], 903, 398);
    await p.quieto();
    assert.deepEqual(p.enviados, [['PUT', 2, false]], `🔴 el segundo clic ha cambiado ${cae ? 'otra vez el mismo' : 'OTRO proveedor'}`);
    p.clic(p.fila(2)[1], 900, 600); // otro sitio: no espera
    await espera(700);
    p.clic(p.fila(1)[1], 900, 400);
    await p.quieto();
    assert.deepEqual(p.enviados.slice(1), [['PUT', 3, false], ['PUT', 2, true]], '🔴 se ha tragado un cambio hecho a propósito');
  }
});

test('SCRUM-1762ab ⑨ · mientras se envía el botón no manda otra vez, y Enter mantenido sobre el repintado tampoco', async () => {
  const p = await montar({ guardar: 30 });
  const boton = p.fila(1)[1];
  p.clic(boton, 0, 0, 0);
  assert.equal(boton.disabled, true, '🔴 se puede pulsar mientras se envía');
  await p.quieto();
  assert.notEqual(p.fila(1)[1], boton, '🔴 CIEGO: la lista no se ha repintado');
  p.clic(p.fila(1)[1], 0, 0, 0);
  await p.quieto();
  assert.deepEqual(p.enviados, [['PUT', 2, false]]);
  p.falla = 'internal_error';
  const otro = p.fila(0)[1];
  p.clic(otro, 0, 0, 0);
  await p.quieto();
  assert.deepEqual([p.fijo(), otro.disabled], ['Error actualizando proveedor.', false], '🔴 tras un fallo el botón se queda muerto');
});

test('SCRUM-1762ab ⑩ · el segundo clic de «Editar», «Guardar» y «Crear proveedor» no cae en lo que quede debajo', async () => {
  const p = await montar();
  p.clic(p.fila(1)[0], 700, 400);
  p.clic(p.boton('Cancelar'), 700, 400);
  p.clic(p.boton('Guardar'), 600, 300);
  await p.quieto();
  p.clic(p.fila(0)[2], 600, 300);
  await p.quieto();
  assert.deepEqual(p.enviados.map((x) => x.slice(0, 2)), [['PUT', 2]], '🔴 se ha cerrado la ventana, o el segundo clic ha borrado otro proveedor');
  p.nombre().value = 'Nuevo';
  p.clic(p.boton('Crear proveedor'), 200, 200);
  await p.quieto();
  p.clic(p.boton('Crear proveedor'), 200, 200);
  await p.quieto();
  assert.deepEqual(p.avisos(), ['Proveedor creado.'], '🔴 el segundo clic tapa que se ha creado');
  assert.deepEqual(p.trae, ['nearest'], '🔴 en el móvil el aviso del alta queda por encima de la pantalla');
});

test('SCRUM-1762ab ⑪ · si se guarda y la lista no vuelve, se dicen las dos cosas; al recargar queda la lista sola', async () => {
  const p = await montar();
  p.listaCaida = true;
  p.clic(p.fila(1)[1], 100, 100);
  await p.quieto();
  assert.deepEqual(p.avisos(), ['Estado del proveedor actualizado.', 'Error cargando proveedores.'], '🔴 dice que ha fallado algo que sí se ha hecho');
  assert.equal(p.aviso.classList.contains('prod-aviso-fijo'), false, '🔴 los dos van juntos, en su sitio');
  assert.deepEqual(p.trae, ['center']);
  const tabla = todos(p.c).find((x) => x.className === 'table-scroll');
  assert.equal(tabla.hidden, true, '🔴 la fila de antes sigue diciendo «Activo»');
  p.listaCaida = false;
  p.clic(p.boton('Recargar'), 5, 5);
  await p.quieto();
  assert.deepEqual([p.avisos(), tabla.hidden], [[], false]);
});
