// SCRUM-1762bg · EL TECLADO ENTRA EN EL AVISO Y NO TOCA LO DE DETRÁS. En `jobsModal` el foco se quedaba en el botón que abría: Tab recorría la
// pantalla de detrás, un Intro apretado mandaba la petición trece veces, y al cerrar se perdía. Aquí se abre la ventana de verdad
// (jobAgendar.js). Las medidas con navegador están en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobAgendar.js', de: '  enfocar(panel);\n  return cerrar;', a: '  return cerrar;', cae: 'SCRUM-1762bg ① · al abrir, el foco entra en la ventana y no en un botón que confirme' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "  panel.setAttribute('tabindex', '-1');\n", a: '', cae: 'SCRUM-1762bg ① · al abrir, el foco entra en la ventana y no en un botón que confirme' },
  { fichero: 'public/dashboard/js/jobDocsReparto.js', de: '  }, boton);\n', a: '  });\n', cae: 'SCRUM-1762bg ③ · al cerrar, por la vía que sea, el foco vuelve a quien abrió' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'enfocar(paradas().pop())', a: 'enfocar(paradas()[0])', cae: 'SCRUM-1762bg ② · Tab y Mayús+Tab dan la vuelta dentro' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'enfocar(paradas()[0])', a: 'enfocar(paradas().pop())', cae: 'SCRUM-1762bg ② · Tab y Mayús+Tab dan la vuelta dentro' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: '.filter(sePuedeEnfocar);\n  overlay', a: ';\n  overlay', cae: 'SCRUM-1762bg ② · Tab y Mayús+Tab dan la vuelta dentro' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "else if (e.key === 'Tab' && !overlay.contains(document.activeElement)) enfocar(panel);", a: '', cae: 'SCRUM-1762bg ② · Tab y Mayús+Tab dan la vuelta dentro' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: '    if (!cerrada) devolverElFoco(quienAbrio);\n', a: '', cae: 'SCRUM-1762bg ③ · al cerrar, por la vía que sea, el foco vuelve a quien abrió' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'if (!cerrada) devolverElFoco', a: 'devolverElFoco', cae: 'SCRUM-1762bg ③ · al cerrar, por la vía que sea, el foco vuelve a quien abrió' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'document.querySelector(\'.overflow-trigger[aria-expanded="true"]\') || ', a: '', cae: 'SCRUM-1762bg ③ · al cerrar, por la vía que sea, el foco vuelve a quien abrió' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "    else if (e.key === 'Enter' && e.repeat && e.target && e.target.tagName === 'BUTTON') e.preventDefault();\n", a: '', cae: 'SCRUM-1762bg ④ · un Intro apretado no pulsa dos veces, ni dentro ni al volver; uno nuevo sí' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "else if (e.key === 'Enter' && e.repeat && ", a: "else if (e.key === 'Enter' && ", cae: 'SCRUM-1762bg ④ · un Intro apretado no pulsa dos veces, ni dentro ni al volver; uno nuevo sí' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "  document.addEventListener('keydown', tragarIntroApretado, true);\n", a: '', cae: 'SCRUM-1762bg ④ · un Intro apretado no pulsa dos veces, ni dentro ni al volver; uno nuevo sí' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "  if (e.repeat && e.key === 'Enter') { e.prev", a: "  if (e.key === 'Enter') { e.prev", cae: 'SCRUM-1762bg ④ · un Intro apretado no pulsa dos veces, ni dentro ni al volver; uno nuevo sí' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "  document.removeEventListener('keydown', tragarIntroApretado, true);\n", a: '', cae: 'SCRUM-1762bg ④ · un Intro apretado no pulsa dos veces, ni dentro ni al volver; uno nuevo sí' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: '    if (otraVez) { puesto = otraVez; enfocar(otraVez); }\n    else if', a: '    if', cae: 'SCRUM-1762bg ⑤ · si la pantalla se repinta, el foco va al botón nuevo de la misma fila, y si no está, al título' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'const zona = fila ?', a: 'const zona = false ?', cae: 'SCRUM-1762bg ⑤ · si la pantalla se repinta, el foco va al botón nuevo de la misma fila, y si no está, al título' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'if (nadieTieneElFoco()) enfocarElTitulo(); }, 400)', a: '}, 400)', cae: 'SCRUM-1762bg ⑤ · si la pantalla se repinta, el foco va al botón nuevo de la misma fila, y si no está, al título' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'if (destino) enfocar(destino); else enfocarElTitulo();', a: 'enfocar(destino);', cae: 'SCRUM-1762bg ⑤ · si la pantalla se repinta, el foco va al botón nuevo de la misma fila, y si no está, al título' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: '    if (window.location.hash !== suPantalla) return null;\n', a: '', cae: 'SCRUM-1762bg ⑤ · si la pantalla se repinta, el foco va al botón nuevo de la misma fila, y si no está, al título' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: '    if (!nadieTieneElFoco() && !enElTitulo) return;\n', a: '', cae: 'SCRUM-1762bk ⑩ · con el navegador en segundo plano, que no avisa del foco, tampoco se le quita a nadie, y a los diez segundos se deja de mirar' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: '  const fin = setTimeout(parar, 10000);', a: '  const fin = 0;', cae: 'SCRUM-1762bk ⑩ · con el navegador en segundo plano, que no avisa del foco, tampoco se le quita a nadie, y a los diez segundos se deja de mirar' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "  document.addEventListener('pointerdown', parar, true);\n", a: '', cae: 'SCRUM-1762bg ⑥ · el foco no se le quita a nadie, y se deja de mirar' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: '  if (dejarDeVigilarElFoco) dejarDeVigilarElFoco();\n', a: '', cae: 'SCRUM-1762bk ⑩ · con el navegador en segundo plano, que no avisa del foco, tampoco se le quita a nadie, y a los diez segundos se deja de mirar' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "  window.addEventListener('focusin', seLoLleva, true);\n", a: '', cae: 'SCRUM-1762bk ⑧ · quien se pone a escribir en otro sitio no acaba pulsando el botón, aunque el repintado se lleve su campo' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "  window.addEventListener('keydown', teclea, true);\n", a: '', cae: 'SCRUM-1762bk ⑧ · quien se pone a escribir en otro sitio no acaba pulsando el botón, aunque el repintado se lleve su campo' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "    window.removeEventListener('focusin', seLoLleva, true);\n", a: '', cae: 'SCRUM-1762bk ⑧ · quien se pone a escribir en otro sitio no acaba pulsando el botón, aunque el repintado se lleve su campo' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "    window.removeEventListener('keydown', teclea, true);\n", a: '', cae: 'SCRUM-1762bk ⑧ · quien se pone a escribir en otro sitio no acaba pulsando el botón, aunque el repintado se lleve su campo' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'e.key.length === 1 && !e.repeat', a: 'e.key.length === 1', cae: 'SCRUM-1762bk ⑨ · lo que ponen la ventana y el repintado no cuenta como que la persona se ha movido' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'e.key && e.key.length === 1 && !e.repeat', a: '!e.repeat', cae: 'SCRUM-1762bk ⑨ · lo que ponen la ventana y el repintado no cuenta como que la persona se ha movido' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'e.key && e.key.length === 1', a: 'e.key.length === 1', cae: 'SCRUM-1762bk ⑨ · lo que ponen la ventana y el repintado no cuenta como que la persona se ha movido' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: 'e.target !== puesto && ', a: '', cae: 'SCRUM-1762bk ⑨ · lo que ponen la ventana y el repintado no cuenta como que la persona se ha movido' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: "e.target !== puesto && e.target.id !== 'view-title'", a: 'e.target !== puesto', cae: 'SCRUM-1762bk ⑨ · lo que ponen la ventana y el repintado no cuenta como que la persona se ha movido' },
  { fichero: 'public/dashboard/js/jobAgendar.js', de: '{ puesto = otraVez; enfocar(otraVez); }', a: 'enfocar(otraVez);', cae: 'SCRUM-1762bk ⑨ · lo que ponen la ventana y el repintado no cuenta como que la persona se ha movido' },
  { fichero: 'public/dashboard/js/jobsView.js', de: "  tr.setAttribute('data-trabajo', j.id);", a: '  ', cae: 'SCRUM-1762bg ⑦ · cada fila de la lista dice de qué trabajo es' },
  // SCRUM-1762bi
  { fichero: 'public/dashboard/js/jobsView.js', de: 'patch(body, okMsg, () => cerrarAviso())', a: 'patch(body, okMsg)', cae: 'SCRUM-1762bi · al cerrar un trabajo desde la lista el aviso se quita; si falla se queda, y con la red lenta se manda una vez' },
  { fichero: 'public/dashboard/js/jobsView.js', de: '      if (alGuardar) alGuardar();\n', a: '', cae: 'SCRUM-1762bi · al cerrar un trabajo desde la lista el aviso se quita; si falla se queda, y con la red lenta se manda una vez' },
  { fichero: 'public/dashboard/js/jobsView.js', de: '(body, okMsg) => patch(body, okMsg, () => cerrarAviso())', a: '(body, okMsg) => { cerrarAviso(); return patch(body, okMsg); }', cae: 'SCRUM-1762bi · al cerrar un trabajo desde la lista el aviso se quita; si falla se queda, y con la red lenta se manda una vez' },
  { fichero: 'public/dashboard/js/jobsView.js', de: "    await patch({ status: 'cerrado' }", a: "    patch({ status: 'cerrado' }", cae: 'SCRUM-1762bi · al cerrar un trabajo desde la lista el aviso se quita; si falla se queda, y con la red lenta se manda una vez' },
];

/** Una pantalla con su título, dos filas con «⋯», un botón suelto, los relojes en la mano y un documento que sabe dónde está el foco. */
function pantalla() {
  const { ctx } = cargarDashboard(RAIZ);
  const doc = ctx.document;
  ctx.location.hash = '#jobs';
  const vigias = new Set();
  ctx.MutationObserver = class {
    constructor(fn) { this.fn = fn; }
    observe() { vigias.add(this); }
    disconnect() { vigias.delete(this); }
  };
  const relojes = new Map();
  let siguiente = 1;
  ctx.setTimeout = (fn, ms) => { relojes.set(siguiente, { fn, ms }); return siguiente++; };
  ctx.clearTimeout = (id) => { relojes.delete(id); };
  const oyen = [];
  doc.addEventListener = (tipo, fn) => { if (!oyen.some((o) => o.tipo === tipo && o.fn === fn)) oyen.push({ tipo, fn }); };
  doc.removeEventListener = (tipo, fn) => { const i = oyen.findIndex((o) => o.tipo === tipo && o.fn === fn); if (i >= 0) oyen.splice(i, 1); };

  // Lo que se escucha en la ventana del navegador, aparte: es lo que nota que la persona se ha movido o teclea.
  const enVentana = [];
  ctx.addEventListener = (tipo, fn) => { enVentana.push({ tipo, fn }); };
  ctx.removeEventListener = (tipo, fn) => { const i = enVentana.findIndex((o) => o.tipo === tipo && o.fn === fn); if (i >= 0) enVentana.splice(i, 1); };
  const avisaALaVentana = (tipo, e) => { for (const o of enVentana.filter((x) => x.tipo === tipo)) o.fn(e); };

  let foco = doc.body;
  const enElDoc = (n) => { for (let x = n; x; x = x.parentNode) if (x === doc.body) return true; return false; };
  Object.defineProperty(doc, 'activeElement', { configurable: true, get: () => (enElDoc(foco) && !foco.disabled ? foco : doc.body) });
  const enfocable = (n) => ['BUTTON', 'INPUT', 'A', 'SELECT', 'TEXTAREA'].includes(n.tagName) || n.hasAttribute('tabindex');
  const crea = doc.createElement;
  doc.createElement = (etiqueta) => {
    const n = crea(etiqueta);
    n.contains = (otro) => { for (let x = otro; x; x = x.parentNode) if (x === n) return true; return false; };
    const busca = n.querySelectorAll; // con varios selectores el banco los da por selector; el navegador, en el orden de la página
    n.querySelectorAll = (sel) => { const orden = todos(n); return busca(sel).sort((a, b) => orden.indexOf(a) - orden.indexOf(b)); };
    n.getClientRects = () => (enElDoc(n) ? [1] : []);
    Object.defineProperty(n, 'isConnected', { get: () => enElDoc(n) });
    n.focus = () => { if (!enElDoc(n) || n.disabled || !enfocable(n)) return; foco = n; if (!p.deFondo) avisaALaVentana('focusin', { type: 'focusin', target: n }); for (const f of [...((n._oyentes || {}).focus || [])]) f({ type: 'focus', target: n }); };
    return n;
  };
  const pon = (etiqueta, texto, padre, atributos = {}) => {
    const n = doc.createElement(etiqueta);
    if (texto) n.textContent = texto;
    for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, v);
    padre.appendChild(n);
    return n;
  };
  const titulo = pon('h1', 'Trabajos', doc.body, { id: 'view-title' });
  const zona = pon('section', '', doc.body, { id: 'view-container' });
  doc.getElementById = (id) => ({ 'view-title': titulo, 'view-container': zona }[id] || null);
  doc.querySelector = (sel) => {
    if (sel.startsWith('.overflow-trigger')) return p.menuAbierto;
    const fila = /data-trabajo="(\d+)"/.exec(sel);
    if (sel.startsWith('#view-container')) return fila ? zona.querySelector(`[data-trabajo="${fila[1]}"]`) : zona;
    return null;
  };
  const p = {
    ctx, doc, titulo, zona, vigias, relojes, menuAbierto: null,
    /** Repinta la zona: una fila por trabajo, cada una con su «⋯», y los botones sueltos que se pidan. */
    pinta(trabajos, sueltos = []) {
      zona.replaceChildren();
      p.filas = Object.fromEntries(trabajos.map((id) => [id, pon('button', '⋯', pon('tr', '', zona, { 'data-trabajo': id }), { 'aria-label': 'Más acciones' })]));
      p.sueltos = sueltos.map((r) => pon('button', r, zona));
      for (const v of [...vigias]) v.fn([]);
    },
    foco: () => doc.activeElement,
    ventana: () => doc.body.children.find((n) => n.className === 'modal-overlay') || null,
    enVentana: () => enVentana.map((o) => o.tipo).sort().join(),
    escuchan: () => oyen.map((o) => o.tipo).sort().join(),
    tecla(key, mas = {}) {
      let parado = false;
      const e = { type: 'keydown', key, target: doc.activeElement, repeat: false, evitado: false, preventDefault() { e.evitado = true; }, stopPropagation() { parado = true; }, ...mas };
      avisaALaVentana('keydown', e);
      for (const o of oyen.filter((x) => x.tipo === 'keydown')) { if (parado) break; o.fn(e); }
      return e;
    },
    toca() { for (const o of oyen.filter((x) => x.tipo === 'pointerdown')) o.fn({ type: 'pointerdown' }); },
    pasa(ms) { for (const [id, r] of [...relojes]) if (r.ms <= ms) { relojes.delete(id); r.fn(); } },
    abre(mas = {}) {
      const cuerpo = doc.createElement('div');
      if (mas.casilla) cuerpo.appendChild(Object.assign(doc.createElement('input'), { type: 'checkbox' }));
      const cerrar = ctx.jobsModal('Prueba', cuerpo, (pie, c) => {
        p.confirmar = doc.createElement('button');
        p.confirmar.textContent = 'Confirmar';
        p.confirmar.disabled = Boolean(mas.apagado);
        p.confirmar.addEventListener('click', () => c());
        pie.appendChild(p.confirmar);
      }, mas.boton);
      assert.ok(p.ventana(), '🔴 CIEGO: la ventana no se ha abierto');
      const [antes, panel, despues] = p.ventana().children;
      Object.assign(p, { antes, panel, despues, cancelar: panel.querySelectorAll('button').find((b) => b.textContent === 'Cancelar') });
      return cerrar;
    },
  };
  p.pinta([1, 2], ['Marcar terminado']);
  return p;
}

test('SCRUM-1762bg ① · al abrir, el foco entra en la ventana y no en un botón que confirme', () => {
  const p = pantalla();
  p.sueltos[0].focus();
  assert.equal(p.foco(), p.sueltos[0], '🔴 CIEGO: el banco no mueve el foco');
  p.abre({ casilla: true });
  assert.equal(p.foco(), p.panel, '🔴 el foco no entra en la ventana (o entra en una casilla o en un botón)');
  const q = pantalla();
  let creados = 0;
  q.ctx.avisarDeVisitaNueva(() => { creados += 1; }, q.sueltos[0]);
  q.pasa(50);
  assert.equal(q.foco().className, 'modal jobs-modal', '🔴 «Crear parte nuevo» nace enfocado: el Intro que abrió el aviso, aún apretado, crea el parte');
  assert.equal(creados, 0);
});

test('SCRUM-1762bg ② · Tab y Mayús+Tab dan la vuelta dentro', () => {
  const p = pantalla();
  p.sueltos[0].focus();
  p.abre({ casilla: true });
  const casilla = p.panel.querySelectorAll('input')[0];
  p.despues.focus();
  assert.equal(p.foco(), casilla, '🔴 pasado el último, el Tab no vuelve al primero');
  p.antes.focus();
  assert.equal(p.foco(), p.confirmar, '🔴 antes del primero, Mayús+Tab no va al último');
  p.confirmar.disabled = true;
  p.antes.focus();
  assert.equal(p.foco(), p.cancelar, '🔴 la vuelta intenta parar en un botón apagado y el foco se queda en el tope');
  p.confirmar.disabled = false;
  p.confirmar.focus();
  p.confirmar.disabled = true;
  assert.equal(p.foco(), p.doc.body, '🔴 CIEGO: el botón apagado sigue con el foco');
  const e = p.tecla('Tab');
  assert.equal(p.foco(), p.panel, '🔴 al apagarse el botón que tenía el foco, el Tab sigue por lo de detrás');
  assert.equal(e.evitado, false, '🔴 el Tab lo mueve el navegador: evitarlo salta el mes y la hora de una fecha');
});

test('SCRUM-1762bg ③ · al cerrar, por la vía que sea, el foco vuelve a quien abrió', () => {
  const vias = {
    Escape: (p) => p.tecla('Escape'),
    Cancelar: (p) => p.cancelar.click(),
    'tocar fuera': (p) => p.ventana().click(),
    confirmar: (p) => p.confirmar.click(),
  };
  for (const [via, cierra] of Object.entries(vias)) {
    const p = pantalla();
    p.sueltos[0].focus();
    p.abre();
    cierra(p);
    assert.equal(p.ventana(), null, `🔴 CIEGO: con «${via}» no se cierra`);
    assert.equal(p.foco(), p.sueltos[0], `🔴 al cerrar con «${via}» el foco no vuelve a quien abrió`);
  }
  const m = pantalla();
  m.menuAbierto = m.filas[2];
  const opcion = m.doc.createElement('button');
  m.doc.body.appendChild(opcion);
  opcion.focus();
  m.abre();
  opcion.remove();
  m.menuAbierto = null;
  m.tecla('Escape');
  assert.equal(m.foco(), m.filas[2], '🔴 abierta desde el «⋯», al cerrar el foco no vuelve al «⋯»');

  const b = pantalla();
  b.sueltos[0].focus();
  b.sueltos[0].disabled = true; // «Abrir parte» se apaga mientras pregunta al servidor
  b.ctx.avisarDeVisitaNueva(() => {}, b.sueltos[0]);
  b.sueltos[0].disabled = false;
  b.tecla('Escape');
  assert.equal(b.foco(), b.sueltos[0], '🔴 si quien abre estaba apagado, el foco no vuelve a él');

  const d = pantalla();
  d.sueltos[0].focus();
  const cerrar = d.abre();
  d.tecla('Escape');
  d.filas[1].focus();
  cerrar();
  assert.equal(d.foco(), d.filas[1], '🔴 cerrar una ventana ya cerrada vuelve a mover el foco');
});

test('SCRUM-1762bg ④ · un Intro apretado no pulsa dos veces, ni dentro ni al volver; uno nuevo sí', () => {
  const p = pantalla();
  p.sueltos[0].focus();
  p.abre({ casilla: true });
  p.confirmar.focus();
  assert.equal(p.tecla('Enter').evitado, false, '🔴 el primer Intro sobre el botón se pierde');
  assert.equal(p.tecla('Enter', { repeat: true }).evitado, true, '🔴 con el Intro apretado, el botón de la ventana se pulsa muchas veces');
  p.confirmar.click();
  const conAviso = p.escuchan().replace('keydown,', '');
  assert.equal(p.tecla('Enter', { repeat: true }).evitado, true, '🔴 el Intro que cerró la ventana, aún apretado, pulsa el botón al que vuelve el foco');
  assert.equal(p.tecla('Enter').evitado, false, '🔴 un Intro nuevo se pierde');
  assert.equal(p.escuchan(), conAviso, '🔴 pulsado un Intro nuevo, se queda alguien escuchando el teclado');
});

test('SCRUM-1762bg ⑤ · si la pantalla se repinta, el foco va al botón nuevo de la misma fila, y si no está, al título', () => {
  const p = pantalla();
  p.filas[2].focus();
  p.abre();
  p.confirmar.click();
  p.pinta([2, 1, 3]);
  assert.equal(p.foco(), p.filas[2], '🔴 al repintarse la lista, el foco no va al «⋯» nuevo del mismo trabajo');
  p.pinta([1, 3]);
  assert.equal(p.foco(), p.doc.body, '🔴 el foco salta a la fila de otro trabajo, o al título antes de tiempo');
  p.pasa(400);
  assert.equal(p.foco(), p.titulo, '🔴 si su fila ya no está, el foco se queda en la página');
  p.pinta([1, 2, 3]);
  assert.equal(p.foco(), p.filas[2], '🔴 la lista que tarda en llegar trae el botón, y el foco se queda en el título');

  const s = pantalla();
  s.abre();
  s.tecla('Escape');
  assert.equal(s.foco(), s.titulo, '🔴 abierta con el dedo, sin foco en nadie, al cerrar se queda en la página');

  const o = pantalla();
  o.sueltos[0].focus();
  o.abre();
  o.confirmar.click();
  o.ctx.location.hash = '#jobs-detail/9';
  o.pinta([], ['Marcar terminado']);
  assert.notEqual(o.foco(), o.sueltos[0], '🔴 en otra pantalla, el foco va a un botón que solo se llama igual');
});

test('SCRUM-1762bg ⑥ · el foco no se le quita a nadie, y se deja de mirar', () => {
  const abierta = () => { const p = pantalla(); p.filas[2].focus(); p.abre(); p.confirmar.click(); assert.equal(p.vigias.size, 1, '🔴 CIEGO: nadie mira si se repinta'); return p; };
  const p = abierta();
  const buscador = p.doc.createElement('input');
  p.doc.body.appendChild(buscador);
  buscador.focus();
  p.pinta([1, 2]);
  assert.equal(p.foco(), buscador, '🔴 quien se ha ido a escribir a otro sitio pierde el foco');
  p.pasa(10000);
  assert.equal(p.vigias.size, 0, '🔴 a los diez segundos sigue mirando');
  assert.equal(p.relojes.size, 0, '🔴 queda un reloj suelto');

  const q = abierta();
  const escuchaban = q.escuchan();
  q.toca();
  assert.equal(q.vigias.size, 0, '🔴 quien toca la pantalla después puede ver moverse el foco');
  assert.equal(q.escuchan(), escuchaban.replace(',pointerdown', ''), '🔴 se queda escuchando los toques');

  const r = abierta();
  r.abre();
  assert.equal(r.vigias.size, 0, '🔴 con otra ventana abierta, la anterior sigue pudiendo sacar el foco');
});

/** Se abre desde el «⋯» del trabajo 2, se confirma y se vuelve a él; la pantalla aún no se ha repintado. */
function guardando() {
  const p = pantalla();
  p.filas[2].focus();
  p.abre();
  p.confirmar.click();
  assert.equal(p.foco(), p.filas[2], '🔴 CIEGO: al cerrar no vuelve al «⋯»');
  assert.equal(p.enVentana(), 'focusin,keydown', '🔴 CIEGO: nadie nota si la persona se mueve');
  return p;
}

test('SCRUM-1762bk ⑧ · quien se pone a escribir en otro sitio no acaba pulsando el botón, aunque el repintado se lleve su campo', () => {
  const p = guardando();
  const campo = p.doc.createElement('input');
  p.zona.appendChild(campo);
  campo.focus();
  assert.equal(p.vigias.size, 0, '🔴 se ha ido a un campo y se sigue mirando');
  assert.equal(p.enVentana(), '', '🔴 se queda alguien escuchando en la ventana');
  p.pinta([1, 2]); // el repintado se lleva el campo
  p.pasa(400);
  assert.equal(p.foco(), p.doc.body, '🔴 el foco salta al «⋯» y lo que se sigue escribiendo lo pulsa');

  const t = guardando();
  t.tecla('a');
  t.pinta([1, 2]);
  t.pasa(400);
  assert.equal(t.foco(), t.doc.body, '🔴 está tecleando y el foco salta al «⋯»');
  assert.equal(t.enVentana(), '');
});

test('SCRUM-1762bk ⑨ · lo que ponen la ventana y el repintado no cuenta como que la persona se ha movido', () => {
  const p = guardando();
  p.tecla(' ', { repeat: true }); // el Espacio con el que se cerró, aún apretado
  p.tecla('Shift');
  p.tecla(undefined); // el autorrelleno del navegador manda teclas sin nombre
  p.pinta([1, 2]);
  assert.equal(p.foco(), p.filas[2], '🔴 nadie ha movido el foco y no vuelve al «⋯»');
  p.pinta([2, 1]);
  assert.equal(p.foco(), p.filas[2], '🔴 al segundo repintado ya no vuelve');
  p.pinta([1]);
  p.pasa(400);
  assert.equal(p.foco(), p.titulo, '🔴 su fila ya no está y el foco no va al título');
  p.pinta([1, 2]);
  assert.equal(p.foco(), p.filas[2], '🔴 que el foco esté en el título, puesto por la app, cuenta como que la persona se ha movido');
  p.filas[2].focus(); // volver a la ventana del navegador repite el aviso en el mismo botón
  p.pinta([2]);
  assert.equal(p.foco(), p.filas[2], '🔴 volver a la pestaña cuenta como moverse');
});

test('SCRUM-1762bk ⑩ · con el navegador en segundo plano, que no avisa del foco, tampoco se le quita a nadie, y a los diez segundos se deja de mirar', () => {
  const p = guardando();
  const buscador = p.doc.createElement('input');
  p.doc.body.appendChild(buscador);
  p.deFondo = true;
  buscador.focus();
  assert.equal(p.vigias.size, 1, '🔴 CIEGO: el banco sí ha avisado');
  p.pinta([1, 2]);
  assert.equal(p.foco(), buscador, '🔴 se le quita el foco a otro sitio');
  p.pasa(10000);
  assert.equal(p.vigias.size, 0, '🔴 a los diez segundos sigue mirando');
  assert.equal(p.enVentana(), '', '🔴 a los diez segundos queda alguien escuchando');

  const r = guardando();
  r.deFondo = true;
  r.abre();
  assert.equal(r.vigias.size, 0, '🔴 con otra ventana abierta, la anterior sigue pudiendo sacar el foco');
});

test('SCRUM-1762bg ⑦ · cada fila de la lista dice de qué trabajo es', () => {
  const { ctx } = cargarDashboard(RAIZ);
  ctx.appUserRole = 'admin';
  const fila = ctx.jobRow({ id: 134, status: 'en_curso', customer: { name: 'Inventado' }, asignados: [] }, ctx.document.createElement('div'), []);
  assert.equal(fila.getAttribute('data-trabajo'), '134', '🔴 la fila no dice de qué trabajo es: al repintarse, el foco no la encuentra');
});

test('SCRUM-1762bi · al cerrar un trabajo desde la lista el aviso se quita; si falla se queda, y con la red lenta se manda una vez', async () => {
  const { ctx } = cargarDashboard(RAIZ);
  ctx.appUserRole = 'admin';
  ctx.setTimeout = () => 0;
  const doc = ctx.document;
  const peticiones = [];
  const avisos = [];
  let contesta = null;
  ctx.apiRequest = (ruta, o) => new Promise((bien, mal) => { peticiones.push(`${o.method} ${ruta} ${o.body}`); contesta = { bien, mal }; });
  ctx.showToast = (t) => avisos.push(t);
  let repintadas = 0;
  ctx.renderJobsView = () => { repintadas += 1; };
  let opciones = [];
  ctx.overflowMenu = (els) => { opciones = els; return doc.createElement('button'); };
  ctx.jobRow({ id: 134, status: 'terminado', customer: { name: 'Inventado' }, asignados: [] }, doc.createElement('div'), []);
  opciones.find((b) => b && b.textContent === 'Cerrar trabajo').click();
  const ventana = () => doc.body.children.find((n) => n.className === 'modal-overlay') || null;
  const boton = todos(ventana()).find((n) => n.tagName === 'BUTTON' && n.textContent !== 'Cancelar');
  const espera = () => new Promise((r) => { setImmediate(r); });
  const UNA = 'PATCH /admin/jobs/134 {"status":"cerrado"}';

  boton.click();
  await espera();
  boton.click();
  await espera();
  assert.deepEqual(peticiones, [UNA], '🔴 con la red lenta, el segundo toque lo manda otra vez');
  assert.ok(ventana(), '🔴 el aviso se quita antes de saber si se ha cerrado');
  contesta.mal(new Error('internal_error'));
  await espera();
  assert.ok(ventana(), '🔴 ha fallado y el aviso se ha ido: no se puede volver a intentar');
  assert.equal(avisos.length, 1, '🔴 el fallo no se dice');
  assert.equal(repintadas, 0);

  boton.click();
  await espera();
  assert.deepEqual(peticiones, [UNA, UNA], '🔴 después de un fallo, el botón no responde');
  contesta.bien({});
  await espera();
  assert.equal(ventana(), null, '🔴 el trabajo está cerrado y el aviso sigue encima, con su botón para cerrarlo otra vez');
  assert.equal(avisos[1], '🔒 Trabajo cerrado');
  assert.equal(repintadas, 1, '🔴 la lista no se repinta');
});
