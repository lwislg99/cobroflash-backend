// SCRUM-1762bm · «ATRÁS» CON UNA VENTANA ABIERTA. Antes cambiaba la pantalla de debajo y la ventana se quedaba encima de otra. Ahora, sin nada
// escrito, se cierra con su propio botón y la pantalla se queda; con algo escrito o un trazo, no se mueve nada. Aquí corre la pieza de verdad
// (ventanaYAtras.js) con un historial de mentira que hace lo que el navegador. Las medidas con navegador están en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const leer = (f) => fs.readFileSync(RAIZ + f, 'utf8').replace(/\r\n/g, '\n');
const PIEZA = 'public/dashboard/js/ventanaYAtras.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: '      window.history.go(vuelta);\n', a: '', cae: 'SCRUM-1762bm ① · sin nada escrito, «Atrás» cierra la ventana y la pantalla se queda; el siguiente ya cambia' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: '    e.stopImmediatePropagation();\n', a: '', cae: 'SCRUM-1762bm ① · sin nada escrito, «Atrás» cierra la ventana y la pantalla se queda; el siguiente ya cambia' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: '    if (boton) boton.click();\n', a: '', cae: 'SCRUM-1762bm ① · sin nada escrito, «Atrás» cierra la ventana y la pantalla se queda; el siguiente ya cambia' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: '    clearTimeout(plazo);\n    volverA = null;', a: '    volverA = null;', cae: 'SCRUM-1762bm ① · sin nada escrito, «Atrás» cierra la ventana y la pantalla se queda; el siguiente ya cambia' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: 'if (!ventana || hayAlgoEscrito(ventana)) return;', a: 'if (!ventana) return;', cae: 'SCRUM-1762bm ② · con algo escrito, elegido o firmado no se mueve nada, por muchos «Atrás» que se den' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: "    ventana.addEventListener('change', tocar);\n", a: '', cae: 'SCRUM-1762bm ② · con algo escrito, elegido o firmado no se mueve nada, por muchos «Atrás» que se den' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: "=== 'CANVAS') tocar();", a: "=== 'CANVAS') {}", cae: 'SCRUM-1762bm ② · con algo escrito, elegido o firmado no se mueve nada, por muchos «Atrás» que se den' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: '    return camposDeTexto(ventana).some(', a: '    return false && camposDeTexto(ventana).some(', cae: 'SCRUM-1762bm ② · con algo escrito, elegido o firmado no se mueve nada, por muchos «Atrás» que se den' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: '[c, c.value || \'\']', a: "[c, '']", cae: 'SCRUM-1762bm ③ · lo que la ventana ya traía puesto no cuenta como escrito, ni al volver a enseñarla' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: '/display:\\s*none/.test(c.oldValue)) apuntar(c.target)', a: '/display:\\s*none/.test(c.oldValue)) {}', cae: 'SCRUM-1762bm ③ · lo que la ventana ya traía puesto no cuenta como escrito, ni al volver a enseñarla' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: '.filter((n) => esVentana(n) && seVe(n)).pop()', a: '.filter((n) => esVentana(n) && seVe(n)).shift()', cae: 'SCRUM-1762bm ④ · con dos ventanas, «Atrás» quita la de encima; una escondida no cuenta' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: 'esVentana(n) && seVe(n)', a: 'esVentana(n)', cae: 'SCRUM-1762bm ④ · con dos ventanas, «Atrás» quita la de encima; una escondida no cuenta' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: "n.tagName !== 'DIALOG' && ", a: '', cae: 'SCRUM-1762bm ⑤ · sin ventana, y en facturas y clientes, todo sigue como estaba' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: "|| APARTE.test('#' + deDonde) ", a: '', cae: 'SCRUM-1762bm ⑤ · sin ventana, y en facturas y clientes, todo sigue como estaba' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: ' || !laDeEncima()) return;', a: ') return;', cae: 'SCRUM-1762bm ⑤ · sin ventana, y en facturas y clientes, todo sigue como estaba' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: "movido === 0 || ", a: "", cae: 'SCRUM-1762bm ⑥ · un enlace o una dirección nueva llevan a su sitio aunque haya una ventana abierta' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: "window.dispatchEvent(new Event('hashchange')); ", a: "", cae: 'SCRUM-1762bm ⑥ · un enlace o una dirección nueva llevan a su sitio aunque haya una ventana abierta' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: "vuelta = movido === null ? 1 : -movido;", a: "vuelta = 1;", cae: 'SCRUM-1762bm ⑧ · «Adelante» y dos «Atrás» muy seguidos también dejan la pantalla donde estaba' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: "      window.history.go(-movido); // otro", a: "      // otro", cae: 'SCRUM-1762bm ⑧ · «Adelante» y dos «Atrás» muy seguidos también dejan la pantalla donde estaba' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: "movido * vuelta < 0", a: "true", cae: 'SCRUM-1762bm ⑧ · «Adelante» y dos «Atrás» muy seguidos también dejan la pantalla donde estaba' },
  { fichero: 'public/dashboard/js/ventanaYAtras.js', de: "      volverA = null;\n      return;", a: "      volverA = null;", cae: 'SCRUM-1762bm ⑧ · «Adelante» y dos «Atrás» muy seguidos también dejan la pantalla donde estaba' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "  cancelar.setAttribute('data-cierra-ventana', '');", a: ' ', cae: 'SCRUM-1762bm ⑦ · las ventanas sin ✕ dicen cuál es su botón, y la pieza se carga antes que el router' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: "    cancelBtn.setAttribute('data-cierra-ventana', '');", a: '   ', cae: 'SCRUM-1762bm ⑦ · las ventanas sin ✕ dicen cuál es su botón, y la pieza se carga antes que el router' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'btn-sm" data-cierra-ventana>', a: 'btn-sm">', cae: 'SCRUM-1762bm ⑦ · las ventanas sin ✕ dicen cuál es su botón, y la pieza se carga antes que el router' },
  { fichero: 'public/dashboard/index.html', de: '  <script src="./js/ventanaYAtras.js"></script>', a: '  ', cae: 'SCRUM-1762bm ⑦ · las ventanas sin ✕ dicen cuál es su botón, y la pieza se carga antes que el router' },
];

/** Un panel con historial: `pila` son las direcciones, `pintadas` lo que habría pintado el router. */
function panel(pila = ['#home', '#jobs'], { moderno = true, en = pila.length - 1 } = {}) {
  const oyen = [];
  const pendientes = [];
  const vigias = [];
  const relojes = new Map();
  const nodo = (props = {}, hijos = []) => {
    const n = {
      nodeType: 1, tagName: 'DIV', clase: '', atr: {}, style: {}, children: hijos, _oyentes: {}, clics: 0,
      matches: (sel) => (sel.includes('.modal-overlay') && n.clase === 'modal-overlay') || (sel.includes('[role="dialog"]') && n.atr.role === 'dialog') || n.tagName === 'DIALOG',
      addEventListener(t, f) { (n._oyentes[t] ||= []).push(f); },
      todos: () => n.children.flatMap((h) => [h, ...h.todos()]),
      querySelectorAll: () => n.todos().filter((h) => ['INPUT', 'TEXTAREA'].includes(h.tagName)),
      querySelector: () => n.todos().find((h) => h.clase === 'modal-close' || 'data-cierra-ventana' in h.atr) || null,
      manda(tipo, target) { for (const f of n._oyentes[tipo] || []) f({ type: tipo, target }); },
      click() { n.clics += 1; n.alPulsar(); },
      ...props,
    };
    return n;
  };
  const body = nodo();
  let i = en;
  const alCambiar = [];
  const avisa = (de, navigationType) => { for (const f of alCambiar) f({ from: { index: de }, navigationType }); };
  const p = {
    pendientes, nodo, body, pila, pintadas: [], relojes,
    donde: () => pila[i],
    ventana({ campos = [], clase = 'modal-overlay', atr = {} } = {}) {
      const cerrar = nodo({ tagName: 'BUTTON', clase: 'modal-close', alPulsar: () => v.quita() });
      const v = nodo({ clase }, [nodo({ atr }, [cerrar, ...campos])]);
      v.cerrar = cerrar;
      v.quita = () => { body.children = body.children.filter((n) => n !== v); };
      v.abierta = () => body.children.includes(v);
      body.children = [...body.children, v];
      for (const w of vigias.filter((x) => x.de === body)) w.fn([{ addedNodes: [v] }]);
      return v;
    },
    estilo(v, display) {
      const antes = v.style.display ? `display: ${v.style.display}` : '';
      v.style.display = display;
      for (const w of vigias.filter((x) => x.de === v)) w.fn([{ target: v, oldValue: antes }]);
    },
    mueve(n) {
      if (!pila[i + n]) return;
      const oldURL = 'https://yaqu.app/dashboard/' + pila[i];
      i += n;
      ctx.location.hash = pila[i];
      avisa(i - n, 'traverse');
      p.cambia(oldURL);
      while (pendientes.length) p.mueve(pendientes.shift());
    },
    cambia(oldURL) {
      let parado = false;
      const e = { type: 'hashchange', oldURL, stopImmediatePropagation() { parado = true; } };
      for (const f of oyen) { if (parado) break; f(e); }
    },
    /** Un enlace, o la dirección escrita a mano: una pantalla nueva, sin nada delante. */
    enlace(h) {
      const oldURL = 'https://yaqu.app/dashboard/' + pila[i];
      pila.splice(i + 1, pila.length, h);
      i += 1;
      ctx.location.hash = h;
      avisa(i - 1, 'push');
      p.cambia(oldURL);
      while (pendientes.length) p.mueve(pendientes.shift());
    },
    atras() { p.mueve(-1); return p; },
    pasa() { for (const [id, f] of [...relojes]) { relojes.delete(id); f(); } },
  };
  const ctx = {
    location: { hash: pila[i] },
    history: {
      go(n) { pendientes.push(n); },
    },
    document: { body },
    addEventListener(t, f) { assert.equal(t, 'hashchange', `🔴 la pieza se queda oyendo «${t}» desde que carga`); oyen.push(f); },
    MutationObserver: class { constructor(fn) { this.fn = fn; } observe(de) { vigias.push({ fn: this.fn, de }); } },
    setTimeout(f) { relojes.set(relojes.size + 1, f); return relojes.size; },
    clearTimeout(id) { relojes.delete(id); },
  };
  if (moderno) ctx.navigation = { get currentEntry() { return { index: i }; }, addEventListener(t, f) { assert.equal(t, 'currententrychange'); alCambiar.push(f); } };
  ctx.Event = class { constructor(type) { this.type = type; } };
  ctx.dispatchEvent = (e) => p.cambia(e.oldURL);
  ctx.window = ctx;
  const lista = leer('public/dashboard/js/api.js').match(/^const VENTANA_ABIERTA = .*$/m);
  assert.ok(lista, '🔴 CIEGO: api.js ya no dice qué es una ventana');
  vm.runInNewContext(`${lista[0]}\n${leer(PIEZA)}`, ctx);
  assert.equal(oyen.length, 1, '🔴 CIEGO: la pieza no oye el cambio de dirección');
  oyen.push(() => p.pintadas.push(ctx.location.hash)); // el router, que se carga después
  return p;
}
const campo = (p, mas = {}) => p.nodo({ tagName: 'INPUT', type: 'text', value: '', defaultValue: '', ...mas });

test('SCRUM-1762bm ① · sin nada escrito, «Atrás» cierra la ventana y la pantalla se queda; el siguiente ya cambia', () => {
  for (const [forma, moderno] of [[{}, true], [{}, false], [{ clase: '', atr: { role: 'dialog' } }, true]]) {
    const p = panel(['#home', '#jobs'], { moderno });
    const v = p.ventana(forma);
    p.atras();
    assert.equal(v.abierta(), false, '🔴 con «Atrás» la ventana se queda encima');
    assert.equal(v.cerrar.clics, 1, '🔴 la ventana no se cierra con su propio botón, una vez');
    assert.equal(p.donde(), '#jobs', '🔴 con «Atrás» cambia la pantalla de debajo');
    assert.deepEqual(p.pintadas, [], '🔴 el router repinta la pantalla al cerrar una ventana');
    assert.equal(p.relojes.size, 0, '🔴 el plazo sigue corriendo: movería la dirección después');
    p.atras();
    assert.deepEqual(p.pintadas, ['#home'], '🔴 cerrada la ventana, el siguiente «Atrás» no lleva a la pantalla anterior');
  }
});

test('SCRUM-1762bm ② · con algo escrito, elegido o firmado no se mueve nada, por muchos «Atrás» que se den', () => {
  const casos = {
    'un campo escrito': (v, c) => { c.value = 'Fuga'; v.manda('input', c); },
    'un campo dictado, sin aviso': (v, c) => { c.value = 'Fuga'; },
    'una foto o un desplegable elegidos': (v, c) => v.manda('change', c),
    'un trazo de firma': (v) => v.manda('pointerdown', { tagName: 'CANVAS' }),
  };
  for (const [que, hacer] of Object.entries(casos)) {
    const p = panel();
    const c = campo(p);
    const v = p.ventana({ campos: [c] });
    hacer(v, c);
    for (let vez = 1; vez <= 3; vez += 1) {
      p.atras();
      assert.equal(v.abierta(), true, `🔴 ${que}: «Atrás» cierra la ventana y se pierde`);
      assert.equal(p.donde(), '#jobs', `🔴 ${que}: «Atrás» cambia la pantalla de debajo`);
    }
    assert.deepEqual(p.pintadas, [], `🔴 ${que}: el router repinta debajo`);
  }
  const p = panel();
  const v = p.ventana();
  v.manda('pointerdown', { tagName: 'P' });
  p.atras();
  assert.equal(v.abierta(), false, '🔴 tocar el texto de una ventana cuenta como firmar');
});

test('SCRUM-1762bm ③ · lo que la ventana ya traía puesto no cuenta como escrito, ni al volver a enseñarla', () => {
  const p = panel();
  const c = campo(p, { value: 'Grifo' });
  const v = p.ventana({ campos: [c] });
  v.cerrar.alPulsar = () => p.estilo(v, 'none');
  p.atras();
  assert.equal(v.style.display, 'none', '🔴 una ventana que se abre rellena no se cierra con «Atrás»');
  c.value = 'Tubo';
  p.estilo(v, 'flex');
  p.atras();
  assert.equal(v.style.display, 'none', '🔴 la ventana de otro producto, sin tocar, no se cierra con «Atrás»');
  p.estilo(v, 'flex');
  c.value = 'Tubo de cobre';
  p.atras();
  assert.equal(v.style.display, 'flex', '🔴 en una ventana reutilizada se pierde lo escrito');
});

test('SCRUM-1762bm ④ · con dos ventanas, «Atrás» quita la de encima; una escondida no cuenta', () => {
  const p = panel();
  const abajo = p.ventana();
  const arriba = p.ventana();
  p.atras();
  assert.deepEqual([abajo.abierta(), arriba.abierta()], [true, false], '🔴 «Atrás» no quita solo la ventana de encima');
  p.atras();
  assert.equal(abajo.abierta(), false, '🔴 el segundo «Atrás» no quita la que quedaba');
  p.ventana().style.display = 'none';
  p.atras();
  assert.deepEqual(p.pintadas, ['#home'], '🔴 una ventana escondida se come el «Atrás»');
});

test('SCRUM-1762bm ⑤ · sin ventana, y en facturas y clientes, todo sigue como estaba', () => {
  const p = panel();
  p.body.children.push(p.nodo({ tagName: 'DIALOG' })); // la hoja de los filtros la cierra el navegador
  p.atras();
  p.mueve(1);
  assert.deepEqual(p.pintadas, ['#home', '#jobs'], '🔴 sin ventana, «Atrás» y «Adelante» no llevan a su pantalla');
  for (const h of ['#customers', '#customer-360/84', '#invoices', '#invoice-detail/226', '#invoices-new']) {
    const q = panel(['#home', h]);
    const v = q.ventana();
    q.atras();
    assert.deepEqual([q.pintadas, v.cerrar.clics], [['#home'], 0], `🔴 ${h}: ha cambiado, y ahí solo se mide`);
  }
});

test('SCRUM-1762bm ⑥ · un enlace o una dirección nueva llevan a su sitio aunque haya una ventana abierta', () => {
  for (const moderno of [true, false]) {
    const p = panel(['#home', '#jobs'], { moderno });
    const v = p.ventana();
    p.enlace('#quotes-detail/236');
    if (moderno) assert.equal(p.relojes.size, 0, '🔴 el enlace espera para nada');
    p.pasa();
    assert.deepEqual([p.donde(), p.pintadas, v.cerrar.clics], ['#quotes-detail/236', ['#quotes-detail/236'], 0], `🔴 ${moderno ? '' : 'sin saber de dónde viene, '}el enlace no lleva a su pantalla`);
    v.quita();
    p.atras();
    assert.deepEqual(p.pintadas, ['#quotes-detail/236', '#jobs'], '🔴 después de un enlace, «Atrás» ya no va a la anterior');
  }
});

test('SCRUM-1762bm ⑧ · «Adelante» y dos «Atrás» muy seguidos también dejan la pantalla donde estaba', () => {
  const p = panel(['#home', '#jobs', '#quotes-list', '#expenses'], { en: 1 });
  const v = p.ventana();
  p.mueve(1);
  assert.deepEqual([p.donde(), v.abierta(), p.pintadas], ['#jobs', false, []], '🔴 «Adelante» con una ventana abierta cambia la pantalla de debajo');
  const q = panel(['#home', '#jobs', '#expenses']);
  const w = q.ventana();
  q.pendientes.push(-1); // el segundo, antes de que el primero se haya deshecho
  q.atras();
  assert.deepEqual([q.donde(), w.abierta(), q.pintadas, w.cerrar.clics], ['#expenses', false, [], 1], '🔴 dos «Atrás» muy seguidos dejan otra pantalla');
  const r = panel(['#home', '#jobs', '#quotes-list', '#expenses'], { en: 1, moderno: false });
  r.ventana();
  r.mueve(1);
  assert.deepEqual(r.pintadas, [r.donde()], '🔴 en un navegador viejo, la pantalla que se ve no es la de la dirección');
});

test('SCRUM-1762bm ⑦ · las ventanas sin ✕ dicen cuál es su botón, y la pieza se carga antes que el router', () => {
  for (const [f, boton] of [['jobAgendar.js', 'cancelar'], ['signaturePad.js', 'cancelBtn']]) {
    const txt = leer('public/dashboard/js/' + f);
    assert.ok(txt.includes(`${boton}.textContent = 'Cancelar';`), `🔴 CIEGO: ${f} ya no tiene ese «Cancelar»`);
    assert.ok(txt.includes(`${boton}.setAttribute('data-cierra-ventana', '');`), `🔴 ${f}: «Atrás» no sabe con qué botón cerrar`);
  }
  assert.match(leer('public/dashboard/js/homeView.js'), /id="hp-cancel"[^>]* data-cierra-ventana>/, '🔴 «Personalizar Home» no se cierra con «Atrás»');
  const orden = [...leer('public/dashboard/index.html').matchAll(/<script src="\.\/js\/([^"?]+)/g)].map((m) => m[1]);
  const yo = orden.indexOf('ventanaYAtras.js');
  assert.ok(yo >= 0, '🔴 el panel no carga la pieza');
  for (const f of ['app.js', 'customersView.js']) assert.ok(orden.indexOf(f) > yo, `🔴 ${f} oye el cambio de dirección antes que la pieza`);
});
