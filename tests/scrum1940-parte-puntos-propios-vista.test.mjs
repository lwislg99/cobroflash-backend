// SCRUM-1940 · LA HOJA DEL PARTE PINTA SUS PROPIOS «QUÉ HAY QUE HACER», DISTINTOS DE LOS DEL TRABAJO.
//
// Pedido del PILOTO-1 (4-dic): además de la tarea heredada del trabajo (SCRUM-1662d, de solo lectura),
// el admin o el operario apuntan en el propio parte puntos que solo son de ese parte. Se fija:
//   ① «Del trabajo» es el literal firmado (SCRUM-1656, firma nº50) y marca SOLO el párrafo heredado;
//   ② borrador: los puntos propios, en lista, cada uno con «Quitar», y la casilla con «Añadir» — en un
//      bloque HERMANO, pegado debajo del heredado, que sigue sin nada que pulsar (1662d ④);
//   ③ 🔴 firmado = solo lectura: la lista sin un botón ni una casilla; firmado sin puntos, nada;
//   ④ el rótulo «Qué hay que hacer» sale UNA vez por hoja y nunca sobre nada (1662d ③);
//   ⑤ los puntos son texto: lo que se escribe se lee, no se interpreta;
//   ⑥ las clases pintadas tienen regla en la hoja de estilos, y no hay `style=` nuevo;
//   ⑦ el cable: «Añadir» (e Intro) y «Quitar» mandan la lista ENTERA en `queHayQueHacerPropio`; si falla,
//      se dice con el literal ya firmado `noSeGuardoElCambio` y lo tecleado no se pierde.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos, clasesDeLasHojas } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = path.join(RAIZ, 'public', 'dashboard', 'js', 'parteDetailView.js');
const FICHA = path.join(RAIZ, 'docs', 'microcopy', '2026-12-04-SCRUM-1940-del-trabajo.md');
const ROTULO = 'Qué hay que hacer';
const DEL_TRABAJO = 'Del trabajo';
const TAREA = 'Cambiar el termo del baño.';
const PUNTOS = ['Llevar la escalera grande', 'Avisar al portero antes de cortar el agua'];

const BASE = Object.freeze({
  id: 23, numero: 'PT-2026-015', clienteNombre: 'Cliente de pruebas', jobId: 84,
  fecha: '2026-11-16T08:00:00.000Z', obra: null, referencia: null,
  entrada: '09:10', salida: '11:40', desplazamientos: 2, kilometros: 8,
  tecnicos: [], tipo: null,
  lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Revisión' }],
  notas: null,
});
const BORRADOR = Object.freeze({
  ...BASE, estado: 'borrador', firmoElCliente: false, firmoElTecnico: false,
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
});
const YA_FIRMADO = Object.freeze({
  ...BASE, estado: 'firmado', firmoElCliente: true, firmoElTecnico: true,
  puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null },
});

const conClase = (n, clase) => String(n.className || '').split(/\s+/).includes(clase);
const textoDe = (n) => todos(n).map((x) => x._texto || '').join('');
const attr = (n, a) => (n.getAttribute ? n.getAttribute(a) : null);
const INTERACTIVOS = ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A', 'DETAILS', 'SUMMARY'];

function pintar(parte) {
  const b = cargarDashboard(RAIZ);
  const c = b.mk('div');
  assert.equal(b.ctx.renderParte(c, parte), true, '🔴 SUELO: la vista se negó a pintar el parte');
  assert.ok(c.hijos.length >= 3 && c.hijos[0].tagName === 'HEADER', '🔴 SUELO: la hoja ya no empieza por la cabecera');
  const heredado = todos(c).filter((n) => attr(n, 'data-parte-tarea') === '1');
  const propio = todos(c).filter((n) => attr(n, 'data-parte-tarea-propia') === '1');
  return { c, heredado, propio };
}
const vecesTexto = (raiz, t) => todos(raiz).filter((n) => (n._texto || '').trim() === t).length;
const puntosPintados = (bloque) => todos(bloque).filter((n) => conClase(n, 'parte-tarea-punto-texto')).map(textoDe);

test('SCRUM-1940 ① «Del trabajo» es el literal firmado, y la firma tiene su ficha', () => {
  const { ctx } = cargarDashboard(RAIZ);
  assert.equal(ctx.PARTE_TEXTOS.delTrabajo, DEL_TRABAJO);
  assert.ok(fs.existsSync(FICHA), '🔴 falta la ficha de la firma en docs/microcopy/');
  const lineas = fs.readFileSync(FICHA, 'utf8').split(/\r?\n/);
  assert.ok(lineas.includes('> ' + DEL_TRABAJO), '🔴 la ficha no cita el literal en su propia línea de cita');
  assert.ok(lineas.some((l) => l.startsWith('**Aprobado por el orquestador por delegación del fundador**') && l.includes('SCRUM-1656')),
    '🔴 la ficha no lleva la línea de firma');
});

test('SCRUM-1940 ① «Del trabajo» marca SOLO el párrafo heredado, dentro de su bloque, en los dos estados', () => {
  for (const p of [BORRADOR, YA_FIRMADO]) {
    const { c, heredado, propio } = pintar({ ...p, queHayQueHacer: TAREA, queHayQueHacerPropio: PUNTOS });
    assert.equal(heredado.length, 1, `🔴 (${p.estado}) un bloque heredado`);
    assert.equal(vecesTexto(heredado[0], DEL_TRABAJO), 1, `🔴 (${p.estado}) «Del trabajo» va en el bloque heredado`);
    assert.equal(vecesTexto(c, DEL_TRABAJO), 1, `🔴 (${p.estado}) «Del trabajo» sale una sola vez`);
    assert.equal(propio.length, 1, `🔴 (${p.estado}) un bloque propio`);
    assert.equal(vecesTexto(propio[0], DEL_TRABAJO), 0, `🔴 (${p.estado}) los puntos propios NO llevan «Del trabajo»`);
  }
  // Sin tarea del trabajo no hay nada que marcar.
  const { c } = pintar({ ...BORRADOR, queHayQueHacer: null, queHayQueHacerPropio: PUNTOS });
  assert.equal(vecesTexto(c, DEL_TRABAJO), 0, '🔴 sin tarea del trabajo, «Del trabajo» no se pinta sobre nada');
});

test('SCRUM-1940 ② BORRADOR: los puntos en lista, cada uno con «Quitar», y la casilla con «Añadir», pegados debajo del heredado', () => {
  const { c, heredado, propio } = pintar({ ...BORRADOR, queHayQueHacer: TAREA, queHayQueHacerPropio: PUNTOS });
  assert.equal(c.hijos[1], heredado[0], 'el heredado sigue justo debajo de la cabecera (1662d ②)');
  assert.equal(c.hijos[2], propio[0], '🔴 el bloque propio va pegado debajo del heredado');
  assert.deepEqual(puntosPintados(propio[0]), PUNTOS, '🔴 los puntos, en orden y tal cual');
  assert.equal(todos(propio[0]).filter((n) => n.tagName === 'UL').length, 1, '🔴 los propios van en una lista');
  const quitar = todos(propio[0]).filter((n) => n.tagName === 'BUTTON' && attr(n, 'data-parte-punto-quitar') !== null);
  assert.deepEqual(quitar.map((b) => attr(b, 'data-parte-punto-quitar')), ['0', '1'], '🔴 un «Quitar» por punto');
  assert.ok(quitar.every((b) => textoDe(b) === 'Quitar'), '🔴 «Quitar» es el literal firmado de SCRUM-1939');
  const casilla = todos(propio[0]).filter((n) => n.tagName === 'INPUT' && attr(n, 'data-parte-punto-nuevo') === '1');
  assert.equal(casilla.length, 1, '🔴 una casilla para añadir');
  assert.equal(attr(casilla[0], 'aria-label'), ROTULO, '🔴 la casilla tiene nombre accesible');
  assert.equal(attr(casilla[0], 'data-parte-campo'), null, 'la casilla NO entra en el cable de los campos del parte');
  const anadir = todos(propio[0]).filter((n) => n.tagName === 'BUTTON' && attr(n, 'data-parte-punto-anadir') === '1');
  assert.equal(anadir.length, 1);
  assert.equal(textoDe(anadir[0]), 'Añadir', '🔴 «Añadir» es el literal firmado de SCRUM-1939');
  // El heredado sigue de solo lectura (1662d ④).
  assert.deepEqual(todos(heredado[0]).filter((n) => INTERACTIVOS.includes(n.tagName)).map((n) => n.tagName), []);
});

test('SCRUM-1940 ② BORRADOR sin puntos: solo la casilla con «Añadir», sin rótulo sobre nada', () => {
  for (const tarea of [TAREA, null]) {
    const { c, propio } = pintar({ ...BORRADOR, queHayQueHacer: tarea, queHayQueHacerPropio: [] });
    assert.equal(propio.length, 1, '🔴 en borrador siempre se puede añadir');
    assert.equal(todos(propio[0]).filter((n) => n.tagName === 'UL').length, 0, 'sin puntos, ni una lista vacía');
    assert.equal(todos(propio[0]).filter((n) => attr(n, 'data-parte-punto-nuevo') === '1').length, 1);
    assert.equal(vecesTexto(c, ROTULO), tarea ? 1 : 0, '🔴 el rótulo: una vez con tarea, ninguna sin nada que rotular (1662d ③)');
  }
});

test('SCRUM-1940 ③ 🔴 FIRMADO = solo lectura: la lista sin nada que pulsar ni escribir; sin puntos, nada', () => {
  const { propio } = pintar({ ...YA_FIRMADO, queHayQueHacer: TAREA, queHayQueHacerPropio: PUNTOS });
  assert.equal(propio.length, 1);
  assert.deepEqual(puntosPintados(propio[0]), PUNTOS, '🔴 firmado, los puntos se siguen leyendo');
  assert.deepEqual(todos(propio[0]).filter((n) => INTERACTIVOS.includes(n.tagName)).map((n) => n.tagName), [],
    '🔴 firmado, ni «Quitar», ni casilla, ni «Añadir»');
  // CONTROL POSITIVO: el mismo parte en borrador SÍ tiene interactivos ahí; el filtro no está ciego.
  const b = pintar({ ...BORRADOR, queHayQueHacer: TAREA, queHayQueHacerPropio: PUNTOS }).propio[0];
  assert.ok(todos(b).filter((n) => INTERACTIVOS.includes(n.tagName)).length >= 3, '🔴 CONTROL: el filtro de interactivos está ciego');
  for (const vacio of [[], undefined, null, 'texto', [7, '', '  ']]) {
    const dato = vacio === undefined ? { ...YA_FIRMADO } : { ...YA_FIRMADO, queHayQueHacerPropio: vacio };
    assert.equal(pintar(dato).propio.length, 0, `🔴 firmado sin puntos (${JSON.stringify(vacio)}) no pinta el bloque`);
  }
});

test('SCRUM-1940 ④ el rótulo sale UNA vez por hoja: arriba si hay tarea del trabajo, en el propio si no', () => {
  const conTarea = pintar({ ...YA_FIRMADO, queHayQueHacer: TAREA, queHayQueHacerPropio: PUNTOS });
  assert.equal(vecesTexto(conTarea.c, ROTULO), 1);
  assert.equal(vecesTexto(conTarea.heredado[0], ROTULO), 1, 'con tarea, el rótulo es el del bloque heredado');
  const sinTarea = pintar({ ...YA_FIRMADO, queHayQueHacer: null, queHayQueHacerPropio: PUNTOS });
  assert.equal(sinTarea.heredado.length, 0);
  assert.equal(vecesTexto(sinTarea.c, ROTULO), 1, '🔴 sin tarea del trabajo, los puntos propios llevan el rótulo');
  assert.equal(vecesTexto(sinTarea.propio[0], ROTULO), 1);
});

test('SCRUM-1940 ⑤ los puntos son texto: las marcas se leen, no se interpretan', () => {
  const conMarcas = 'Poner <b>dos</b> manos & "rematar"';
  const { propio } = pintar({ ...BORRADOR, queHayQueHacerPropio: [conMarcas] });
  assert.deepEqual(todos(propio[0]).filter((n) => n.tagName === 'B').map((n) => n.tagName), [], '🔴 la marca se convirtió en un elemento');
  const leido = puntosPintados(propio[0])[0]
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');
  assert.equal(leido, conMarcas);
});

test('SCRUM-1940 ⑥ las clases pintadas tienen regla en la hoja de estilos, y no hay `style=` en el bloque', () => {
  const clases = clasesDeLasHojas(RAIZ);
  assert.ok(clases.has('parte-cabecera') && !clases.has('parte-clase-que-no-existe'), '🔴 CONTROL del lector de hojas');
  const { heredado, propio } = pintar({ ...BORRADOR, queHayQueHacer: TAREA, queHayQueHacerPropio: PUNTOS });
  const pintadas = [...new Set([...todos(heredado[0]), ...todos(propio[0])]
    .flatMap((n) => String(n.className || '').split(/\s+/).filter(Boolean)))];
  assert.ok(pintadas.includes('parte-tarea-origen') && pintadas.includes('parte-tarea-propia'));
  assert.deepEqual(pintadas.filter((c) => !clases.has(c)), [], '🔴 clase pintada sin regla: se vería desnuda');
  assert.deepEqual([...todos(propio[0])].filter((n) => attr(n, 'style') !== null).length, 0, '🔴 `style=` en línea');
});

// ══ ⑦ EL CABLE ═════════════════════════════════════════════════════════════════════════════════
function el(attrs = {}, props = {}) {
  return {
    attrs: { ...attrs }, listeners: {}, value: '', focado: false, ...props,
    getAttribute(n) { return n in this.attrs ? this.attrs[n] : null; },
    setAttribute(n, v) { this.attrs[n] = String(v); },
    addEventListener(t, f) { (this.listeners[t] ||= []).push(f); },
    focus() { this.focado = true; },
    disparar(t, ev) { for (const f of this.listeners[t] || []) f(ev || {}); },
  };
}
function montarCable(parte, piezas, { falla = false } = {}) {
  const llamadas = [];
  const uno = {}; const todos_ = {};
  for (const [sel, e] of Object.entries(piezas)) (Array.isArray(e) ? todos_ : uno)[sel] = e;
  const seccion = el();
  seccion.querySelector = (sel) => uno[sel] ?? null;
  seccion.querySelectorAll = (sel) => todos_[sel] ?? [];
  // Repintar SUSTITUYE la sección por la que sale del molde; se guarda para mirarla.
  const repintadas = [];
  seccion.replaceWith = (nueva) => { repintadas.push(nueva); };
  const contenedor = { querySelector: (sel) => (sel === '[data-parte-tarea-propia]' ? seccion : null) };
  const molde = () => {
    const nueva = el(); nueva.hijos = []; nueva.querySelector = () => null; nueva.querySelectorAll = () => [];
    nueva.appendChild = (h) => { nueva.hijos.push(h); };
    return { set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; }, firstChild: nueva };
  };
  const ctx = {
    console, window: null,
    document: { createElement: (t) => (t === 'div' ? molde() : { setAttribute(n, v) { this[n] = v; }, textContent: '' }) },
    Date, Array, Object, String, Number, JSON, Math, Intl, Promise,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(JS, 'utf8'), ctx, { filename: 'parteDetailView.js' });
  const pedir = async (ruta, op) => {
    llamadas.push({ ruta, metodo: op.method, cuerpo: op.body ? JSON.parse(op.body) : undefined });
    if (falla) throw Object.assign(new Error('500'), { code: 'internal_error' });
    const cuerpo = JSON.parse(op.body);
    return { queHayQueHacerPropio: cuerpo.queHayQueHacerPropio };
  };
  ctx.parteAtarPuntosPropios(contenedor, parte, 7, pedir);
  return { llamadas, parte, repintadas };
}
const tras = () => new Promise((r) => setImmediate(r));

test('SCRUM-1940 ⑦ «Añadir» → PATCH con la lista ENTERA (los de antes y el nuevo, recortado); dos toques son UN gesto', async () => {
  const casilla = el({}, { value: '  Cortar el agua  ' }); const anadir = el();
  const { llamadas, parte } = montarCable({ ...BORRADOR, queHayQueHacerPropio: [...PUNTOS] }, {
    '[data-parte-punto-nuevo]': casilla, '[data-parte-punto-anadir]': anadir,
  });
  anadir.disparar('click'); anadir.disparar('click');
  await tras();
  assert.deepEqual(llamadas, [{ ruta: '/admin/partes/7', metodo: 'PATCH', cuerpo: { queHayQueHacerPropio: [...PUNTOS, 'Cortar el agua'] } }]);
  assert.deepEqual([...parte.queHayQueHacerPropio], [...PUNTOS, 'Cortar el agua'], 'el parte se queda con lo que devolvió el servidor');
});

test('SCRUM-1940 ⑦ Intro en la casilla añade; la casilla vacía no manda nada', async () => {
  const casilla = el({}, { value: 'Llevar llave inglesa' }); const anadir = el();
  const { llamadas } = montarCable({ ...BORRADOR, queHayQueHacerPropio: [] }, {
    '[data-parte-punto-nuevo]': casilla, '[data-parte-punto-anadir]': anadir,
  });
  casilla.disparar('keydown', { key: 'Enter', preventDefault() {} });
  await tras();
  assert.deepEqual(llamadas.map((l) => l.cuerpo), [{ queHayQueHacerPropio: ['Llevar llave inglesa'] }]);

  const vacia = el({}, { value: '   ' }); const boton = el();
  const otro = montarCable({ ...BORRADOR, queHayQueHacerPropio: [] }, { '[data-parte-punto-nuevo]': vacia, '[data-parte-punto-anadir]': boton });
  boton.disparar('click');
  await tras();
  assert.deepEqual(otro.llamadas, [], '🔴 un punto vacío no se manda');
  assert.equal(vacia.focado, true, 'se devuelve el foco a la casilla');
});

test('SCRUM-1940 ⑦ «Quitar» → PATCH con la lista sin ESE punto', async () => {
  const q0 = el({ 'data-parte-punto-quitar': '0' }); const q1 = el({ 'data-parte-punto-quitar': '1' });
  const { llamadas } = montarCable({ ...BORRADOR, queHayQueHacerPropio: [...PUNTOS] }, { '[data-parte-punto-quitar]': [q0, q1] });
  q1.disparar('click');
  await tras();
  assert.deepEqual(llamadas.map((l) => l.cuerpo), [{ queHayQueHacerPropio: [PUNTOS[0]] }]);
});

test('SCRUM-1940 ⑦ si el guardado falla, se dice con el literal firmado y lo tecleado no se pierde', async () => {
  const casilla = el({}, { value: 'Revisar la caldera' }); const anadir = el();
  const { llamadas, parte, repintadas } = montarCable({ ...BORRADOR, queHayQueHacerPropio: [...PUNTOS] }, {
    '[data-parte-punto-nuevo]': casilla, '[data-parte-punto-anadir]': anadir,
  }, { falla: true });
  anadir.disparar('click');
  await tras();
  assert.equal(llamadas.length, 1);
  assert.deepEqual([...parte.queHayQueHacerPropio], PUNTOS, '🔴 lo que no se guardó no queda en el parte como si sí');
  assert.equal(repintadas.length, 1, 'el bloque se repinta con lo que había');
  const aviso = repintadas[0].hijos.find((h) => h['data-parte-punto-aviso'] === '1');
  assert.ok(aviso, '🔴 el fallo se dice');
  assert.equal(aviso.textContent, 'No se ha podido guardar el cambio — vuelve a intentarlo');
  assert.equal(aviso.role, 'alert');
});

test('SCRUM-1940 ⑦ 🔴 firmado, el cable no ata nada aunque hubiera botones', async () => {
  const anadir = el(); const casilla = el({}, { value: 'algo' });
  const { llamadas } = montarCable({ ...YA_FIRMADO, queHayQueHacerPropio: [] }, {
    '[data-parte-punto-nuevo]': casilla, '[data-parte-punto-anadir]': anadir,
  });
  anadir.disparar('click');
  await tras();
  assert.deepEqual(llamadas, []);
  assert.equal((anadir.listeners.click || []).length, 0);
});
