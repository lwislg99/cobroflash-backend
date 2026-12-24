// SCRUM-1769c · en «Trabajo nuevo» se encuentra al cliente escribiendo «Perez», «Naki» o «perez jose», y «Peres» enseña
// parecidos sin elegir a ninguno.
//
// EJECUTA `buscadorDeClientes.js`, `clienteContado.js` y `jobNuevoModal.js` tal cual, en `vm`, con un DOM de juguete que
// solo sabe lo que el modal usa. El recorrido en navegador: `docs/master/evidencias/SCRUM-1769/banco-buscar-cliente.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const RAIZ = path.resolve(import.meta.dirname, '..');
const PIEZAS = ['buscadorDeClientes.js', 'clienteContado.js', 'jobNuevoModal.js'].map((f) => [f, fs.readFileSync(path.join(RAIZ, 'public/dashboard/js', f), 'utf8')]);

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/clienteContado.js', de: 'return tecleadas.every(function (p) { return todo.indexOf(p) >= 0; });', a: 'return false;', cae: 'SCRUM-1769c ②' },
  { fichero: 'public/dashboard/js/clienteContado.js', de: 'return aUnaLetra(tecleada, delNombre) ||', a: 'return true ||', cae: 'SCRUM-1769c ③' },
  { fichero: 'public/dashboard/js/clienteContado.js', de: 'if (tecleada.length < MINIMO_PARA_PARECERSE) return false;', a: '', cae: 'SCRUM-1769c ③' },
  { fichero: 'public/dashboard/js/clienteContado.js', de: "if (coinciden.length) return { tipo: 'coinciden', clientes: coinciden };", a: '', cae: 'SCRUM-1769c ①' },
  { fichero: 'public/dashboard/js/jobNuevoModal.js', de: '        sel.value = String(c.id);\n        previo = sel.value;', a: '        previo = sel.value;', cae: 'SCRUM-1769c ⑤' },
  { fichero: 'public/dashboard/js/jobNuevoModal.js', de: "    var r = tecleado && lista.length ? window.clienteContado.buscar(lista, tecleado) : null;", a: "    var r = tecleado && lista.length ? window.clienteContado.buscar(lista, tecleado) : null;\n    if (r && r.clientes.length) sel.value = String(r.clientes[0].id);", cae: 'SCRUM-1769c ④' },
  { fichero: 'public/dashboard/js/jobNuevoModal.js', de: 'buscar.hidden = !lista.length;', a: 'buscar.hidden = false;', cae: 'SCRUM-1769c ⑥' },
];

/** Un nodo de juguete; el `<select>` sabe parsear sus `<option>` y no acepta un valor que no está. */
function nodo(tag = 'div') {
  const oyentes = {};
  let opciones = [], valor = '';
  const n = {
    tag, hijos: [], hidden: false, textContent: '', style: {}, disabled: false,
    appendChild(h) { n.hijos.push(h); return h; }, setAttribute(k, v) { n[k] = v; }, focus() {}, prepend() {}, remove() {},
    addEventListener(t, f) { (oyentes[t] = oyentes[t] || []).push(f); },
    lanzar(t) { (oyentes[t] || []).forEach((f) => f({ target: n })); },
    get opciones() { return opciones; },
    set innerHTML(h) {
      n.hijos = [];
      opciones = [...String(h).matchAll(/<option value="([^"]*)"\s*>([^<]*)<\/option>/g)].map((m) => ({ value: m[1], text: m[2] }));
      valor = opciones.length ? opciones[0].value : '';
    },
    get value() { return valor; },
    set value(v) { valor = tag !== 'select' || opciones.some((o) => o.value === String(v)) ? String(v) : ''; },
  };
  return n;
}

const CLIENTES = [
  { id: 901, name: 'José Pérez Núñez', phone: '+34012345678', internalRef: 'OBRA-7' }, { id: 902, name: 'Ñaki Etxeberria' },
  { id: 903, name: 'Comunidad Avenida' }, { id: 904, name: 'Ana Gil' }, { id: 905, name: null, numero: 12, email: 'taller@ejemplo.test' },
];

async function montar(clientes = CLIENTES) {
  const ids = { '#tn-cliente': nodo('select') };
  for (const id of ['#tn-buscar-cliente', '#tn-cliente-nota', '#tn-cliente-lista', '#tn-alert', '#tn-crear', '#tn-cerrar', '#tn-tipo', '#tn-direccion', '#tn-descripcion', '.modal']) ids[id] = nodo();
  const altas = [], posts = [];
  let primero = true;
  const ctx = {
    document: { createElement: (t) => { const n = nodo(t); if (primero) { primero = false; n.querySelector = (q) => ids[q]; } return n; }, body: nodo() },
    cabeceraModal: () => ({}), escHtml: (s) => String(s), altaClienteModal: { abrirNuevo: (o) => altas.push(o) },
    apiRequest: (url, o) => { if (url === '/admin/customers') return Promise.resolve(clientes.slice()); posts.push(JSON.parse(o.body)); return Promise.resolve({ id: 1 }); },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const [filename, codigo] of PIEZAS) vm.runInContext(codigo, ctx, { filename });
  ctx.abrirModalTrabajoNuevo(() => {});
  await new Promise((r) => setImmediate(r));
  const [sel, campo, nota, ul, btn] = ['#tn-cliente', '#tn-buscar-cliente', '#tn-cliente-nota', '#tn-cliente-lista', '#tn-crear'].map((k) => ids[k]);
  const botones = () => ul.hijos.map((li) => li.hijos[0]);
  return {
    ctx, sel, campo, nota, ul, btn, altas, posts, botones,
    teclear(v) { campo.value = v; campo.lanzar('input'); return botones().map((b) => b.hijos.map((x) => x.textContent).join(' | ')); },
  };
}

test('SCRUM-1769c ① · «Perez», «Naki», «avenida» y el teléfono encuentran a su cliente', async () => {
  const m = await montar();
  assert.deepEqual(m.teclear('Perez'), ['José Pérez Núñez | +34012345678 · OBRA-7']);
  assert.deepEqual(m.teclear('Naki'), ['Ñaki Etxeberria']);
  assert.deepEqual(m.teclear('avenida'), ['Comunidad Avenida']);
  assert.deepEqual(m.teclear('012 34 56 78'), ['José Pérez Núñez | +34012345678 · OBRA-7']);
  assert.deepEqual(m.teclear('taller'), ['#12'], 'sin nombre, el número por empresa');
  assert.equal(m.nota.hidden, true, 'si coincide alguien no hay nada que preguntar');
});

test('SCRUM-1769c ② · las palabras valen en cualquier orden: «perez jose»', async () => {
  const m = await montar();
  assert.deepEqual(m.teclear('perez jose'), ['José Pérez Núñez | +34012345678 · OBRA-7']);
  assert.equal(m.nota.hidden, true);
  assert.deepEqual(m.teclear('perez ana'), [], 'cada palabra tiene que estar en el MISMO cliente');
});

test('SCRUM-1769c ③ · «Peres» enseña parecidos con la pregunta firmada; lo que no se parece, no', async () => {
  const m = await montar();
  assert.deepEqual(m.teclear(' Peres '), ['José Pérez Núñez | +34012345678 · OBRA-7']);
  assert.equal(m.nota.textContent, 'No hay ningún «Peres». ¿Es alguno de estos?');
  assert.equal(m.nota.hidden, false);
  for (const t of ['Prez', 'Perrez', 'Preez', 'jose peres', 'Etxeverr', 'cominidad']) assert.equal(m.teclear(t).length, 1, `«${t}» no enseña su parecido`);
  for (const t of ['Ada', 'Lopez', 'Pares nada', 'zzzz']) {
    assert.deepEqual(m.teclear(t), [], `«${t}» no se parece a nadie`);
    assert.equal(m.nota.textContent, 'Sin resultados para tu búsqueda');
  }
});

test('SCRUM-1769c ④ · teclear nunca elige ni quita al elegido', async () => {
  const m = await montar();
  m.teclear('Peres');
  assert.equal(m.sel.value, '', '🔴 un parecido se ha elegido solo');
  m.btn.onclick();
  assert.deepEqual(m.posts, [], '🔴 se abre un trabajo sin que nadie eligiera al cliente');
  m.teclear('Perez');
  assert.equal(m.sel.value, '', '🔴 una coincidencia única se ha elegido sola');
  m.sel.value = '903';
  m.teclear('Naki');
  assert.equal(m.sel.value, '903', '🔴 buscar ha quitado al cliente elegido');
});

test('SCRUM-1769c ⑤ · pulsar el botón elige, recoge la búsqueda y es lo que se manda', async () => {
  const m = await montar();
  m.teclear('Peres');
  m.botones()[0].lanzar('click');
  assert.equal(m.sel.value, '901');
  assert.deepEqual([m.campo.value, m.ul.hidden, m.nota.hidden, m.ul.hijos.length], ['', true, true, 0]);
  m.btn.onclick();
  assert.deepEqual(m.posts.map((p) => p.customerId), [901]);
});

test('SCRUM-1769c ⑥ · sin clientes no hay buscador; con ciento veinte salen cuatro; «+ Nuevo cliente» sigue en su sitio', async () => {
  const vacio = await montar([]);
  assert.equal(vacio.campo.hidden, true, '🔴 un buscador sin nadie a quien buscar');
  assert.equal(vacio.sel.opciones[1].text, '+ Nuevo cliente');
  vacio.sel.value = '__alta_cliente__';
  vacio.sel.lanzar('change');
  vacio.altas[0].alGuardar({ id: 7, name: 'Recién creado' });
  assert.deepEqual([vacio.sel.value, vacio.campo.hidden], ['7', false]);

  const muchos = Array.from({ length: 120 }, (_, i) => ({ id: i + 1, name: `Vecino Pérez ${i + 1}` }));
  const m = await montar(muchos);
  assert.equal(m.campo.hidden, false);
  assert.equal(m.campo.placeholder, 'Buscar por nombre, teléfono, email o referencia…');
  assert.equal(m.teclear('perez').length, 4);
  assert.deepEqual(m.teclear('perez 118'), ['Vecino Pérez 118']);
  assert.equal(m.sel.opciones.length, 122, 'el desplegable sigue entero mientras se busca');
  assert.equal(m.sel.opciones[1].text, '+ Nuevo cliente');
});
