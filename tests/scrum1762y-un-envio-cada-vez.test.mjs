// SCRUM-1762y · en Productos, mientras un botón está enviando no puede mandar otra vez; al acabar se suelta, vaya bien o mal.
//
// Antes «Crear producto» y «Activar/Desactivar» seguían vivos: un doble clic mandaba dos altas, y el rechazo de la segunda por
// nombre repetido tapaba «Producto creado.». Y en el móvil los avisos del alta quedaban por encima de la pantalla.
// El banco no apaga un botón desactivado ni lleva el foco: `pulsar` respeta `disabled` como el navegador, y el foco se lleva a mano.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/productsView.js', de: 'const soltar = ocuparBoton(createBtn);', a: 'const soltar = () => {};', cae: 'SCRUM-1762y ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'const soltar = ocuparBoton(toggleBtn);', a: 'const soltar = () => {};', cae: 'SCRUM-1762y ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'const soltar = ocuparBoton(saveBtn);', a: 'const soltar = () => {};', cae: 'SCRUM-1762y ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: '      } finally {\n        soltar();\n', a: '      } finally {\n', cae: 'SCRUM-1762y ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: '          } finally {\n            soltar();\n', a: '          } finally {\n', cae: 'SCRUM-1762y ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: "              saveBtn.textContent = 'Guardar';\n              soltar();", a: "              saveBtn.textContent = 'Guardar';", cae: 'SCRUM-1762y ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'btn.focus({ preventScroll: true });', a: 'void 0;', cae: 'SCRUM-1762y ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: ' && (!ahora || ahora === document.body)', a: '', cae: 'SCRUM-1762y ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'const soltar = ocuparBoton(btn);', a: 'const soltar = () => {};', cae: 'SCRUM-1762y ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'refresh, btn)) soltar();', a: 'refresh, btn)) void 0;', cae: 'SCRUM-1762y ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: '    btn.disabled = true; // el de arriba carga lo mismo\n', a: '', cae: 'SCRUM-1762y ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: "      ok.textContent = 'Cargar catálogo';\n      btn.disabled = false;\n      soltar();", a: "      ok.textContent = 'Cargar catálogo';", cae: 'SCRUM-1762y ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'alert.scrollIntoView({ block: "nearest" });', a: 'void 0;', cae: 'SCRUM-1762y ④' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'alert.scrollIntoView({ block: "nearest" });', a: 'alert.scrollIntoView({ block: "start" });', cae: 'SCRUM-1762y ④' },
  { fichero: 'public/dashboard/js/productsView.js', de: '            // SCRUM-1762y · el aviso anterior NO', a: '            setAlert(null, ""); // SCRUM-1762y · el aviso anterior NO', cae: 'SCRUM-1762y ⑤' },
];

const PRODUCTO = { id: 1, name: 'Enchufe doble', description: '', price: 10, vat: null, cost: null, provider: null, isActive: true };
const CARGAR = '📚 Cargar el catálogo de mi gremio';
const espera = (ms = 15) => new Promise((r) => setTimeout(r, ms));

/** Lo que se manda se queda en el aire hasta `contestar(ok)`: es el rato en el que cabía el segundo clic. */
async function montar(items = [PRODUCTO]) {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  const p = { enviados: 0, enElAire: [], toasts: [], doc: b.ctx.document };
  b.ctx.fetch = async (ruta, o) => {
    const r = String(ruta);
    if (o && o.method) {
      p.enviados += 1;
      const ok = await new Promise((res) => p.enElAire.push(res));
      return { ok, json: async () => (ok ? { ok, item: {} } : { ok, error: 'internal_error' }) };
    }
    const cuerpo = r.startsWith('/admin/products') ? { ok: true, items } : r.startsWith('/admin/providers') ? { ok: true, items: [] } : { id: 1 };
    return { ok: true, json: async () => cuerpo };
  };
  b.ctx.apiRequest = async () => {
    p.enviados += 1;
    const d = await new Promise((res) => p.enElAire.push(res));
    if (d instanceof Error) throw d;
    return d;
  };
  b.ctx.updateMerchantProfile = async () => ({});
  b.ctx.showToast = (t) => p.toasts.push(t);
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
  p.boton = (rotulo) => {
    const n = todos(b.ctx.document.body).filter((x) => x.tagName === 'BUTTON' && x.textContent === rotulo).pop();
    assert.ok(n, `🔴 CIEGO: no encuentro «${rotulo}»`);
    return n;
  };
  p.pulsar = async (n) => { if (!n.disabled) n.disparar('click'); await espera(); };
  p.contestar = async (con) => { p.enElAire.splice(0).forEach((f) => f(con)); await espera(); };
  p.campo = (n) => todos(todos(c).find((x) => /\bprod-alta\b/.test(x.className || ''))).find((x) => x.getAttribute && x.getAttribute('name') === n);
  p.alerta = todos(c).find((x) => /^alert\b/.test(x.className || ''));
  p.traido = [];
  p.alerta.scrollIntoView = (o) => { p.traido.push([p.alerta.textContent, o.block]); };
  return p;
}
const ACCIONES = {
  crear: async (p) => { p.campo('name').value = 'Magnetotérmico'; p.campo('price').value = '12'; return p.boton('Crear producto'); },
  desactivar: async (p) => p.boton('Desactivar'),
  guardar: async (p) => { await p.pulsar(p.boton('Editar')); return p.boton('Guardar'); },
};

test('SCRUM-1762y ① · mientras se envía no se manda otra vez, y al acabar el botón vuelve, bien o mal', async () => {
  for (const [que, preparar] of Object.entries(ACCIONES)) {
    for (const bien of [true, false]) {
      const p = await montar();
      const n = await preparar(p);
      await p.pulsar(n);
      assert.equal(p.enviados, 1, `🔴 CIEGO: ${que} no ha llegado al servidor`);
      await p.pulsar(n);
      assert.equal(p.enviados, 1, `🔴 ${que}: el segundo clic ha mandado otra vez`);
      await p.contestar(bien);
      assert.equal(n.disabled, false, `🔴 ${que}: ha acabado ${bien ? 'bien' : 'mal'} y el botón sigue apagado`);
    }
  }
  const p = await montar(); // sin nombre no se envía nada, y el botón tampoco se queda apagado
  await p.pulsar(p.boton('Crear producto'));
  assert.deepEqual([p.enviados, p.boton('Crear producto').disabled], [0, false]);
});

test('SCRUM-1762y ② · el foco vuelve al botón, salvo que la persona se haya ido a otro sitio', async () => {
  for (const seVa of [false, true]) {
    const p = await montar();
    const n = await ACCIONES.crear(p);
    const enfocado = [];
    n.focus = (o) => { enfocado.push(o); };
    Object.defineProperty(n, 'isConnected', { value: true, configurable: true });
    p.doc.activeElement = n;
    await p.pulsar(n);
    p.doc.activeElement = seVa ? p.campo('name') : p.doc.body; // lo que hace el navegador al desactivarlo
    await p.contestar(true);
    assert.deepEqual(JSON.parse(JSON.stringify(enfocado)), seVa ? [] : [{ preventScroll: true }], seVa ? '🔴 le quita el foco a quien ya estaba escribiendo' : '🔴 con teclado se pierde el sitio');
  }
});

test('SCRUM-1762y ③ · el catálogo del gremio: ni el botón ni el selector de oficio cargan dos veces', async () => {
  const p = await montar([]);
  const n = p.boton(CARGAR);
  await p.pulsar(n);
  await p.pulsar(n);
  assert.equal(p.enviados, 1, '🔴 el segundo clic ha cargado otra vez');
  await p.contestar({ inserted: 0, skipped: 'no_catalog_for_trade' });
  assert.deepEqual([n.disabled, n.textContent], [false, CARGAR], '🔴 no se ha cargado nada y el botón no vuelve');

  await p.pulsar(n);
  await p.contestar(Object.assign(new Error('x'), { code: 'trade_required' }));
  todos(p.doc.body).find((x) => x.id === 'products-trade-select').value = 'electricista';
  const ok = todos(p.doc.body).find((x) => x.id === 'products-trade-ok');
  await p.pulsar(ok);
  await p.pulsar(ok);
  await p.pulsar(n);
  assert.equal(p.enviados, 3, '🔴 mientras carga el oficio elegido, otro botón ha cargado también');
  await p.contestar(new Error('x'));
  assert.deepEqual([ok.disabled, n.disabled], [false, false], '🔴 ha fallado y no se puede reintentar');
});

test('SCRUM-1762y ④ · los avisos del alta se traen a la vista, sin mover la página si ya se ven', async () => {
  const p = await montar();
  await p.pulsar(p.boton('Crear producto'));
  for (const bien of [false, true]) {
    await p.pulsar(await ACCIONES.crear(p));
    await p.contestar(bien);
  }
  assert.deepEqual(p.traido, [['El nombre es obligatorio.', 'nearest'], ['Error creando producto.', 'nearest'], ['Producto creado.', 'nearest']]);
});

test('SCRUM-1762y ⑤ · al desactivar, el aviso que hubiera no se va: subirían las filas y el segundo clic caería en otro producto', async () => {
  const p = await montar();
  await p.pulsar(p.boton('Crear producto'));
  await p.pulsar(p.boton('Desactivar'));
  assert.deepEqual([p.enviados, p.alerta.hidden], [1, false], '🔴 la lista ha saltado bajo el dedo');
  await p.contestar(true);
  assert.equal(p.alerta.textContent, 'Estado actualizado.');
});
