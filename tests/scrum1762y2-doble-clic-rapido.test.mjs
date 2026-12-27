// SCRUM-1762y2 · en Productos, un doble clic hace UN cambio en EL producto pulsado, también si el servidor contesta antes del segundo.
//
// SCRUM-1762y apagaba el botón mientras se enviaba. Con el servidor rápido la lista ya se había repintado, y el segundo clic caía en
// un botón nuevo: deshacía el cambio o, si el aviso había bajado las filas, desactivaba OTRO producto.
//
// El banco no tiene pantalla: aquí un clic es un SITIO, y pasa antes por los oyentes de captura del documento, como en el navegador.
// Que las filas no se mueven y que el aviso se ve está medido en navegador, en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { vigilarPeticiones } from './_esperar-respuestas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.catalogo-productos' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/productsView.js', de: '          const acabar = tragarClicRepetido(clic);\n          try {', a: '          const acabar = () => {};\n          try {', cae: 'SCRUM-1762y2 ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'const PV_REPETIDO_MS = 600;', a: 'const PV_REPETIDO_MS = 0;', cae: 'SCRUM-1762y2 ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'const PV_REPETIDO_MS = 600;', a: 'const PV_REPETIDO_MS = 3000;', cae: 'SCRUM-1762y2 ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: "    if (e === primero || !cerca(e.clientX, primero.clientX) || !cerca(e.clientY, primero.clientY)) return;\n", a: '', cae: 'SCRUM-1762y2 ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: '      const acabar = tragarClicRepetido(clic);\n      try {\n        setAlert(null, "");\n  \n', a: '      const acabar = () => {};\n      try {\n        setAlert(null, "");\n  \n', cae: 'SCRUM-1762y2 ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: '          const acabar = tragarClicRepetido(clic);\n          setAlert(null, "");\n', a: '          const acabar = () => {};\n          setAlert(null, "");\n', cae: 'SCRUM-1762y2 ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: '            const acabar = tragarClicRepetido(clic);\n            saveBtn', a: '            const acabar = () => {};\n            saveBtn', cae: 'SCRUM-1762y2 ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: '            avisarSinMover("success", "Estado', a: '            setAlert("success", "Estado', cae: 'SCRUM-1762y2 ④' },
  { fichero: 'public/dashboard/js/productsView.js', de: '            avisarSinMover("error", activando', a: '            setAlert("error", activando', cae: 'SCRUM-1762y2 ④' },
  { fichero: 'public/dashboard/js/productsView.js', de: '        alert.insertAdjacentElement("afterend", sitio);\n', a: '', cae: 'SCRUM-1762y2 ④' },
  { fichero: 'public/dashboard/js/productsView.js', de: '      if (!botonDeEstado.size) uiSkeletonRows', a: '      uiSkeletonRows', cae: 'SCRUM-1762y2 ④' },
  { fichero: 'public/dashboard/js/productsView.js', de: '        devolverAviso(); // van los dos', a: '        // van los dos', cae: 'SCRUM-1762y2 ④' },
  { fichero: 'public/dashboard/css/styles.css', de: '#view-container > .catalogo-productos { animation-name: yaqu-fade-in-opacidad; }\n', a: '', cae: 'SCRUM-1762y2 ④' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'nuevo.focus({ preventScroll: true });', a: 'void 0;', cae: 'SCRUM-1762y2 ⑤' },
  { fichero: 'public/dashboard/js/productsView.js', de: "  if (e && e.name === 'TypeError') return mensajeParaPersona(e, respaldo);\n", a: '', cae: 'SCRUM-1762y2 ⑥' },
];

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// Lo que tardan guardar, releer y el segundo clic. Con los tres primeros fallaba en yaqu.app.
const TIEMPOS = [[60, 60, 200], [100, 100, 350], [150, 150, 450], [300, 60, 150]];

async function montar({ guardar = 5, releer = 5 } = {}) {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  const p = { enviados: [], falla: null, listaCaida: false, doc: b.ctx.document, lento: false };
  const items = [1, 2, 3].map((id) => ({ id, name: `P${id}`, description: '', price: 10, vat: null, cost: null, provider: null, isActive: true }));
  b.ctx.fetch = async (ruta, o) => {
    const r = String(ruta);
    if (o && o.method) {
      await espera(guardar);
      if (p.falla === 'red') return Promise.reject(new TypeError('Failed to fetch'));
      if (p.falla) return { ok: false, json: async () => ({ ok: false, error: 'internal_error' }) };
      const cuerpo = JSON.parse(o.body);
      const id = Number((r.match(/products\/(\d+)/) || [])[1]);
      p.enviados.push([id || 'alta', cuerpo.isActive]);
      if (id && 'isActive' in cuerpo) items.find((x) => x.id === id).isActive = cuerpo.isActive;
      return { ok: true, json: async () => ({ ok: true, item: {} }) };
    }
    if (r.startsWith('/admin/products')) {
      if (p.lento) await espera(releer);
      if (p.listaCaida) return Promise.reject(new TypeError('Failed to fetch'));
      return { ok: true, json: async () => ({ ok: true, items: items.map((x) => ({ ...x })) }) };
    }
    return { ok: true, json: async () => (r.startsWith('/admin/providers') ? { ok: true, items: [] } : { id: 1 }) };
  };
  Object.assign(p, vigilarPeticiones(b.ctx)); // `p.quieto()`: el servidor ya ha contestado a todo
  const captura = new Set();
  b.ctx.document.addEventListener = (tipo, f, enCaptura) => { if (tipo === 'click' && enCaptura === true) captura.add(f); };
  b.ctx.document.removeEventListener = (tipo, f) => { captura.delete(f); };
  const conmutador = b.ctx.switchTipoArticulo; // SCRUM-634: el banco no lee `[name=…]` de un campo puesto como propiedad
  b.ctx.switchTipoArticulo = Object.assign((op) => {
    const sw = conmutador(op);
    todos(sw.nodo).forEach((n) => { if (n.name && n.setAttribute) n.setAttribute('name', n.name); });
    return sw;
  }, conmutador);
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderProductsView(c);
  await p.quieto();
  p.lento = true;
  const con = (clase, raiz = c) => todos(raiz).filter((n) => String(n.className || '').split(/\s+/).includes(clase));
  p.con = con;
  p.boton = (rotulo) => {
    const n = todos(b.ctx.document.body).filter((x) => x.tagName === 'BUTTON' && x.textContent === rotulo).pop();
    assert.ok(n, `🔴 CIEGO: no encuentro «${rotulo}»`);
    return n;
  };
  /** Los dos botones de la fila `i`, tal como está pintada AHORA. */
  p.fila = (i) => todos(con('prod-fila')[i]).filter((n) => n.tagName === 'BUTTON');
  /** Un clic en el punto (x, y), que cae en `n`: primero la captura del documento y, si nadie lo para, el botón. */
  p.clic = (n, x, y) => {
    let parado = false;
    const e = { type: 'click', target: n, clientX: x, clientY: y, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() { parado = true; } };
    if (n.disabled) return;
    for (const f of [...captura]) if (!parado) f(e);
    if (!parado) (n._oyentes.click || []).slice().forEach((f) => f.call(n, e));
  };
  p.campo = (nombre) => todos(con('prod-alta')[0]).find((x) => x.getAttribute && x.getAttribute('name') === nombre);
  p.aviso = con('alert')[0];
  assert.equal(con('prod-fila').length, 3, '🔴 CIEGO: la lista no se ha cargado');
  return p;
}

test('SCRUM-1762y2 ① · con los tiempos medidos, un doble clic es un cambio, caiga el segundo en el mismo producto o en otro', async () => {
  for (const [guardar, releer, hueco] of TIEMPOS) {
    for (const cae of [1, 0]) { // el mismo sitio de la pantalla, con su botón repintado o con el de otra fila
      const p = await montar({ guardar, releer });
      p.clic(p.fila(1)[1], 900, 400);
      await espera(hueco);
      p.clic(p.fila(cae)[1], 903, 398);
      await espera(guardar + releer + 60);
      assert.deepEqual(p.enviados, [[2, false]], `🔴 ${guardar}/${releer}/${hueco}: el segundo clic ha cambiado ${cae ? 'otra vez el mismo' : 'OTRO producto'}`);
    }
  }
});

test('SCRUM-1762y2 ② · un segundo cambio a propósito funciona, y el clic en otro producto no espera', async () => {
  const p = await montar({ guardar: 60, releer: 60 });
  p.clic(p.fila(1)[1], 900, 400);
  await espera(180);
  p.clic(p.fila(2)[1], 900, 460); // la fila de abajo
  await espera(900);
  p.clic(p.fila(1)[1], 900, 400);
  await espera(180);
  assert.deepEqual(p.enviados, [[2, false], [3, false], [2, true]], '🔴 se ha tragado un cambio hecho a propósito');
});

test('SCRUM-1762y2 ③ · la misma grieta en «Crear», «Guardar» y «Editar»: el segundo clic no cae en lo que quede debajo', async () => {
  const p = await montar();
  p.campo('name').value = 'Magnetotérmico';
  p.campo('price').value = '12';
  p.clic(p.boton('Crear producto'), 500, 700);
  await p.quieto();
  p.clic(p.boton('Crear producto'), 500, 700);
  await p.quieto();
  assert.equal(p.aviso.textContent, 'Producto creado.', '🔴 crear: el segundo clic lo tapa con «El nombre es obligatorio.»');

  p.clic(p.fila(0)[0], 800, 400);
  const ventana = p.doc.querySelector('.modal-overlay');
  assert.ok(ventana && ventana._padre, '🔴 CIEGO: no se ha abierto la ventana');
  p.clic(ventana, 800, 400);
  assert.ok(ventana._padre, '🔴 editar: el segundo clic cae fuera de la ventana y la cierra');

  p.clic(p.boton('Guardar'), 600, 500);
  await p.quieto();
  p.clic(p.fila(0)[1], 600, 500);
  await p.quieto();
  assert.deepEqual(p.enviados.map((e) => e[0]), ['alta', 1], '🔴 guardar: la ventana se va y el segundo clic desactiva el producto de debajo');
});

test('SCRUM-1762y2 ④ · el aviso de Activar/Desactivar flota y no mueve las filas: ni al salir, ni con otro puesto, ni al releer', async () => {
  for (const falla of [null, 'servidor']) {
    const p = await montar({ guardar: 5, releer: 40 });
    p.falla = falla;
    const releyendo = p.hastaPedir(2); // guardar y releer: se mira con la lista en el aire. Si falla, no se relee
    p.clic(p.fila(1)[1], 900, 400);
    await releyendo;
    assert.ok(p.aviso.classList.contains('prod-aviso-fijo'), `🔴 ${falla || 'bien'}: el aviso empuja las filas, y con la página bajada no se ve`);
    assert.equal(p.con('prod-aviso-hueco').length, 0, '🔴 no había otro aviso: no hay hueco que guardar');
    assert.equal(p.con('prod-fila').length, 3, '🔴 al releer se quitan las filas y la página encoge');
  }
  const p = await montar();
  p.clic(p.boton('Crear producto'), 500, 700); // «El nombre es obligatorio.», en su sitio de siempre
  await espera(10);
  p.clic(p.fila(1)[1], 900, 400);
  await p.quieto();
  assert.deepEqual(p.con('prod-aviso-hueco').map((n) => n.textContent), ['El nombre es obligatorio.'], '🔴 el aviso de antes se va y las filas suben');
  p.listaCaida = true;
  p.clic(p.fila(2)[1], 900, 460);
  await p.quieto();
  assert.deepEqual([p.aviso.classList.contains('prod-aviso-fijo'), p.con('prod-aviso-hueco').length], [false, 0], '🔴 con la lista caída los dos avisos van juntos, en su sitio');
  assert.ok(CSS.includes('[data-lista="productos"] > .prod-aviso-fijo { position: fixed;'), '🔴 la clase no fija nada');
  assert.ok(CSS.includes('#view-container > .catalogo-productos { animation-name: yaqu-fade-in-opacidad; }'), '🔴 con el `transform` de la aparición, lo fijo se mueve con la página');
});

test('SCRUM-1762y2 ⑤ · tras repintar, el foco va al botón nuevo de ese producto, salvo que la persona se haya ido', async () => {
  for (const seVa of [false, true]) {
    const p = await montar({ guardar: 5, releer: 20 });
    const n = p.fila(1)[1];
    p.doc.activeElement = n;
    p.clic(n, 0, 0);
    p.doc.activeElement = seVa ? p.campo('name') : p.doc.body; // lo que hace el navegador al desactivarlo
    const enfocados = [];
    const crear = p.doc.createElement;
    p.doc.createElement = (t) => {
      const x = crear.call(p.doc, t);
      if (String(t).toLowerCase() === 'button') { x.focus = () => enfocados.push(x); Object.defineProperty(x, 'isConnected', { value: true, configurable: true }); }
      return x;
    };
    await p.quieto();
    assert.deepEqual(enfocados.map((x) => x === p.fila(1)[1] && x.textContent), seVa ? [] : ['Activar'], seVa ? '🔴 le quita el foco a quien ya estaba en otro sitio' : '🔴 con teclado se pierde el sitio en la lista');
  }
});

test('SCRUM-1762y2 ⑥ · sin red, crear, guardar y activar dicen su texto de siempre, no el inglés del navegador', async () => {
  const p = await montar();
  p.falla = 'red';
  p.campo('name').value = 'X';
  p.campo('price').value = '1';
  p.clic(p.boton('Crear producto'), 500, 700);
  await espera(30);
  const dichos = [p.aviso.textContent];
  p.clic(p.fila(1)[1], 900, 400);
  await espera(30);
  dichos.push(p.aviso.textContent);
  p.clic(p.fila(0)[0], 800, 300);
  const enLaVentana = todos(p.boton('Guardar').parentNode.parentNode).find((x) => x.id === 'pf-edit-aviso'); // SCRUM-1762ac
  p.clic(p.boton('Guardar'), 600, 500);
  await espera(30);
  dichos.push(enLaVentana.textContent);
  assert.deepEqual(dichos, ['Error creando producto.', 'Error actualizando estado.', 'Error actualizando.']);
});
