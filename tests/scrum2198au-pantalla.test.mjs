// tests/scrum2198au-pantalla.test.mjs — SCRUM-2198au
//
// El editor de las listas de revisión, pulsando: empezar una vacía, bloques cerrados que se abren, se renombran, se ordenan y se
// cambian de sitio sus puntos, y archivar la que nadie usa. Datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montar as banco, plano } from './_banco-mantenimientos.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "return apiRequest('/admin/maintenance/listas/propias', {", a: "return apiRequest('/admin/maintenance/listas', {", cae: 'SCRUM-2198au P1' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: 'if (!seccion && !filas.length) continue;', a: '', cae: 'SCRUM-2198au P1' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: "if (nueva && !porBloque.size) nuevoBloque('', []).plegable.open = true;", a: '', cae: 'SCRUM-2198au P1' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: 'if (!seccion) return no(b, TEXTOS.faltaNombre, b.nombre);', a: '', cae: 'SCRUM-2198au P2' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: 'if (nombres.has(seccion)) return no(', a: 'if (false) return no(', cae: 'SCRUM-2198au P2' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: 'if (!filas.length) return no(b, TEXTOS.vacio, b.nombre);', a: '', cae: 'SCRUM-2198au P2' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: 'const no = (b, frase, control) => { b.plegable.open = true; mal', a: 'const no = (b, frase, control) => { mal', cae: 'SCRUM-2198au P2' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: 'porBloque.forEach((puntos, nombre) => nuevoBloque(nombre, puntos));', a: 'porBloque.forEach((puntos, nombre) => { nuevoBloque(nombre, puntos).plegable.open = true; });', cae: 'SCRUM-2198au P3' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: "if (cuantos() >= PUNTOS_MAX) { window.showToast(rotulos.demasiadosPuntos, 'warn'); return; }", a: '', cae: 'SCRUM-2198au P3' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: 'caja.insertBefore(b, dir < 0 ? todos[i - 1] : todos[i + 1].nextSibling);', a: 'caja.insertBefore(b, todos[0]);', cae: 'SCRUM-2198au P4' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: 'destino.filas.appendChild(fila);', a: 'fila.remove();', cae: 'SCRUM-2198au P4' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: "    function cambiado() { if (cerrarMover) cerrarMover(); refrescar(); alCambiar(); }", a: '    function cambiado() { if (cerrarMover) cerrarMover(); refrescar(); }', cae: 'SCRUM-2198au P5' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: "if (n && !window.confirm(", a: 'if (false && !window.confirm(', cae: 'SCRUM-2198au P5' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: "      usados.add('propio-' + n);\n", a: '', cae: 'SCRUM-2198au P5' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'const sinUso = l.usedBy && l.usedBy.installations === 0;', a: 'const sinUso = true;', cae: 'SCRUM-2198au P6' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (usoDe(l)) caja.appendChild(createElement('p', 'lista-uso', usoDe(l)));", a: '', cae: 'SCRUM-2198au P6' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (!window.confirm(poner(LISTAS.seguroArchivar, { lista: l.name }))) return;', a: '', cae: 'SCRUM-2198au P7' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (uso) pintarListas(zona, l.id);', a: '', cae: 'SCRUM-2198au P7' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (err && err.code === 'demasiadas_listas') return poner(LISTAS.demasiadas, { max: (err.data.details || {}).max });", a: '', cae: 'SCRUM-2198au P8' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (err && err.status === 404) throw window.errorParaPersona(LISTAS.yaNoEsta);', a: '', cae: 'SCRUM-2198au P8' },
];

const punto = (id, seccion, texto = `Se mira ${id}`, ambito = 'instalacion') => ({ id, seccion, texto, ambito });
const DE_SERIE = [{ clave: 'alarma_anual', name: 'Revisión anual de alarma', intervalMonths: 12, maxIntervalMonths: 14, standardRef: 'Norma A', standardDate: '2011-02-18', items: [punto('a1', 'Central')] }];
const lista = (extra = {}) => ({
  id: 3, version: 4, name: 'La mía', intervalMonths: 12, maxIntervalMonths: null, standardRef: null, standardDate: null, usedBy: { installations: 0, paused: 0 },
  items: [punto('c1', 'Central'), punto('c2', 'Central'), punto('d1', 'Detectores', 'Detecta', 'elemento'), punto('s1', 'Sirena')], ...extra,
});

/** «Listas de revisión» abierta. `responde`: `{ 'POST /listas/propias': … }`; `listas` es lo que hay y se puede cambiar. */
async function montar(listas, responde = {}) {
  const p = await banco((cual) => {
    if (cual === 'GET /listas') return { deSerie: DE_SERIE, listas: p0.listas };
    if (cual in responde) return typeof responde[cual] === 'function' ? responde[cual]() : responde[cual];
    if (cual === 'GET /revisiones/buscar') return { hoy: '2026-12-29', porPagina: 200, total: 0, revisiones: [], opciones: {} };
    return undefined;
  });
  p0.listas = listas;
  const preguntas = [];
  p.ctx.confirm = (t) => { preguntas.push(t); return p.contesta; };
  await p.pulsar(p.cual('pestana-listas'));
  const bloques = () => p.nodos().filter((n) => n.dataset && n.dataset.bloque);
  const bloque = (nombre) => bloques().find((b) => b.nombre.value === nombre);
  return Object.assign(p, {
    contesta: true, preguntas, bloques, bloque,
    resumenes: () => bloques().map((b) => plano(b.plegable.hijos[0])),
    de: (nodo, accion) => p.los(accion).filter((b) => b.closest('[data-bloque]') === nodo),
    guardado: () => p.mandado.at(-1)[1].items.map((x) => [x.id, x.seccion]),
  });
}
const p0 = { listas: [] };

test('SCRUM-2198au P1 · 🔴 «Empezar una vacía» crea una lista propia con su nombre, sus meses y sus bloques', async () => {
  const p = await montar([], { 'POST /listas/propias': () => { p0.listas = [lista({ id: 9 })]; return { status: 201, cuerpo: lista({ id: 9 }) }; } });
  await p.pulsar(p.cual('lista-vacia'));
  assert.match(p.texto(), /Lista nueva/);
  assert.equal(p.bloques().length, 1);
  assert.equal(p.bloques()[0].plegable.open, true, '🔴 el primer bloque sale cerrado: no se ve qué hay que hacer');
  p.campo('name').value = ' Mi revisión ';
  p.campo('intervalMonths').value = '6';
  await p.enviar();
  assert.match(p.texto(), /La lista necesita al menos un punto\./);
  assert.deepEqual(p.mandado, []);
  const [b] = p.bloques();
  await p.escribir(b.nombre, 'Limpieza');
  await p.tecla(b.nombre, 'Enter'); // pasa a escribir el primer punto
  p.foco.nodo.value = 'Filtros  limpios';
  await p.tecla(p.foco.nodo, 'Enter'); // y este, al siguiente
  p.foco.nodo.value = 'Sin polvo';
  await p.pulsar(p.cual('anadir-bloque')); // se queda en blanco: no cuenta
  await p.enviar();
  assert.deepEqual(p.mandado, [['POST /admin/maintenance/listas/propias', {
    name: 'Mi revisión', intervalMonths: 6, maxIntervalMonths: null,
    items: [punto('propio-1', 'Limpieza', 'Filtros limpios'), punto('propio-2', 'Limpieza', 'Sin polvo')],
  }]]);
  assert.match(p.texto(), /Tus listas.*La mía/);
  assert.equal(p.foco.nodo.dataset.mant, 'editar-lista');
  assert.deepEqual(p.avisos, ['Guardado.']);
});

test('SCRUM-2198au P2 · 🔴 lo que falta se dice en su bloque, que se abre, y no se manda nada', async () => {
  const p = await montar([lista()]);
  await p.pulsar(p.cual('editar-lista'));
  const falla = async (b, frase) => {
    for (const x of p.bloques()) x.plegable.open = false;
    await p.enviar();
    assert.match(p.texto(), frase);
    assert.deepEqual(p.bloques().filter((x) => x.plegable.open), [b], '🔴 el bloque con el fallo sigue cerrado');
    assert.deepEqual(p.mandado, []);
  };
  const central = p.bloque('Central'), sirena = p.bloque('Sirena');
  await p.escribir(central.nombre, '  ');
  assert.match(p.resumenes()[0], /^Bloque sin nombre/);
  await falla(central, /Ponle un nombre al bloque\./);
  await p.escribir(central.nombre, ' Sirena ');
  await falla(sirena, /Ya hay un bloque que se llama «Sirena»\. Cambia el nombre de uno de los dos\./);
  await p.escribir(central.nombre, 'Central');
  await p.pulsar(p.de(sirena, 'quitar-punto')[0]);
  await falla(sirena, /Este bloque no tiene puntos\. Añade uno o quita el bloque\./);
});

test('SCRUM-2198au P3 · 🔴 con cien puntos se ven los bloques cerrados con su recuento, y no cabe el ciento uno', async () => {
  const items = Array.from({ length: 100 }, (_, i) => punto(`p${i}`, `Bloque ${Math.floor(i / 10) + 1}`, `Punto ${i}`, i < 3 ? 'elemento' : 'instalacion'));
  const p = await montar([lista({ items })], { 'PUT /listas/3': lista({ items }) });
  await p.pulsar(p.cual('editar-lista'));
  assert.match(p.texto(), /100 puntos en 10 bloques/);
  assert.deepEqual(p.bloques().map((b) => Boolean(b.plegable.open)), Array(10).fill(false), '🔴 sale la lista entera abierta');
  assert.deepEqual(p.resumenes().slice(0, 2), ['Bloque 1 3 en cada aparato 10 puntos', 'Bloque 2 10 puntos']);
  await p.pulsar(p.cual('anadir-punto'));
  assert.equal(p.avisos.length, 1);
  assert.match(p.texto(), /100 puntos en 10 bloques/, '🔴 deja pasar de cien');
  await p.enviar();
  assert.deepEqual(p.mandado[0][1].items, items, '🔴 guardar sin tocar nada cambia la lista');
});

test('SCRUM-2198au P4 · 🔴 renombrar, ordenar y mover un punto de bloque: se guarda así, y cada punto conserva su id', async () => {
  const p = await montar([lista()], { 'PUT /listas/3': lista() });
  await p.pulsar(p.cual('editar-lista'));
  assert.deepEqual(p.los('subir-bloque').filter((b) => !b._padre.hidden), [], 'las flechas, solo al ordenar');
  await p.pulsar(p.cual('ordenar-bloques'));
  assert.ok(p.los('subir-bloque').every((b) => !b._padre.hidden));
  assert.deepEqual([p.los('subir-bloque')[0].disabled, p.los('bajar-bloque')[2].disabled], [true, true]);
  await p.pulsar(p.los('bajar-bloque')[0]);
  assert.deepEqual(p.bloques().map((b) => b.nombre.value), ['Detectores', 'Central', 'Sirena']);
  await p.pulsar(p.de(p.bloque('Sirena'), 'subir-bloque')[0]);
  assert.deepEqual(p.bloques().map((b) => b.nombre.value), ['Detectores', 'Sirena', 'Central']);
  await p.pulsar(p.cual('ordenar-bloques'));

  await p.escribir(p.bloque('Sirena').nombre, 'Sirenas');
  const central = p.bloque('Central');
  await p.pulsar(p.de(central, 'mover-punto')[0]);
  const destino = p.campo('a-que-bloque');
  assert.deepEqual(destino.hijos.map((o) => o.textContent), ['Detectores', 'Sirenas'], 'ofrece los otros, con el nombre de ahora');
  destino.value = '1';
  await p.pulsar(p.cual('mover-punto-si'));
  assert.deepEqual(p.avisos, ['Punto movido a «Sirenas».']);
  assert.deepEqual(p.resumenes(), ['Detectores 1 en cada aparato 1 punto', 'Sirenas 2 puntos', 'Central 1 punto']);
  await p.enviar();
  assert.deepEqual(p.guardado(), [['d1', 'Detectores'], ['s1', 'Sirenas'], ['c1', 'Sirenas'], ['c2', 'Central']]);
  assert.equal(p.mandado[0][1].items[0].ambito, 'elemento');
});

test('SCRUM-2198au P5 · quitar un bloque con puntos pregunta antes, cuenta como cambio, y un id quitado no vuelve', async () => {
  const p = await montar([lista({ items: [punto('propio-1', 'Central'), punto('propio-2', 'Central'), punto('s1', 'Sirena')] })], { 'PUT /listas/3': lista() });
  await p.pulsar(p.cual('editar-lista'));
  p.contesta = false;
  await p.pulsar(p.los('quitar-bloque')[0]);
  await p.pulsar(p.los('quitar-bloque')[1]);
  assert.deepEqual(p.preguntas, ['¿Quitar el bloque «Central» con sus 2 puntos?', '¿Quitar el bloque «Sirena» con su punto?']);
  assert.equal(p.bloques().length, 2, '🔴 lo ha quitado sin que nadie diga que sí');
  p.contesta = true;
  const sirena = p.bloque('Sirena');
  await p.pulsar(p.los('quitar-bloque')[0]);
  p.contesta = false;
  await p.pulsar(p.cual('pestana-vence'));
  assert.equal(p.preguntas.at(-1), '¿Salir sin guardar los cambios de la lista?');
  for (const texto of ['Uno', 'Dos']) { await p.pulsar(p.de(sirena, 'anadir-punto')[0]); p.foco.nodo.value = texto; }
  await p.enviar();
  assert.deepEqual(p.guardado(), [['s1', 'Sirena'], ['propio-3', 'Sirena'], ['propio-4', 'Sirena']], '🔴 un punto nuevo hereda el id de otro');
});

test('SCRUM-2198au P6 · 🔴 dice cuántas instalaciones la usan, y solo se puede archivar la que no usa nadie', async () => {
  const uso = async (installations, paused) => {
    const p = await montar([lista({ usedBy: { installations, paused } })]);
    const enLaLista = p.texto();
    const sePuede = p.los('archivar-lista').length;
    await p.pulsar(p.cual('editar-lista'));
    const frase = /La usan? [^.]*\./;
    assert.equal(p.texto().match(frase)?.[0], enLaLista.match(frase)?.[0], '🔴 el editor no dice lo mismo que la lista');
    return [enLaLista.match(frase)?.[0], sePuede];
  };
  assert.deepEqual(await uso(0, 0), [undefined, 1]);
  assert.deepEqual(await uso(1, 0), ['La usa 1 instalación.', 0]);
  assert.deepEqual(await uso(1, 1), ['La usa 1 instalación, que está en pausa.', 0]);
  assert.deepEqual(await uso(7, 0), ['La usan 7 instalaciones.', 0]);
  assert.deepEqual(await uso(7, 2), ['La usan 7 instalaciones, 2 en pausa.', 0]);
  // Lo propio nunca lleva norma; la de serie, sí: es el control de que se está leyendo.
  const p = await montar([lista()]);
  const [mias, deSerie] = p.texto().split('De serie');
  assert.doesNotMatch(mias, /Norma de referencia/);
  assert.match(deSerie, /Norma de referencia/);
});

test('SCRUM-2198au P7 · 🔴 archivar pregunta, y si entre medias la usa alguien lo dice y se vuelve a mirar', async () => {
  const p = await montar([lista(), lista({ id: 4, name: 'La otra' })], {
    'POST /listas/3/archivar': () => { p0.listas = p0.listas.filter((l) => l.id !== 3); return { id: 3, archivedAt: '2026-12-29T10:00:00.000Z' }; },
    'POST /listas/4/archivar': () => { p0.listas = [lista({ id: 4, name: 'La otra', usedBy: { installations: 2, paused: 0 } })]; return { status: 409, cuerpo: { error: 'lista_en_uso', details: { installations: 2, paused: 0 } } }; },
  });
  const archivadas = () => p.pedidas.filter((r) => r.endsWith('/archivar'));
  p.contesta = false;
  await p.pulsar(p.los('archivar-lista')[0]);
  assert.deepEqual(p.preguntas, ['¿Archivar «La mía»? Dejará de salir en tus listas y no podrás recuperarla. Lo ya hecho no cambia.']);
  assert.deepEqual(archivadas(), []);
  p.contesta = true;
  await p.pulsar(p.los('archivar-lista')[0]);
  assert.deepEqual(archivadas(), ['POST /admin/maintenance/listas/3/archivar']);
  assert.doesNotMatch(p.texto(), /La mía/);
  await p.pulsar(p.los('archivar-lista')[0]);
  assert.deepEqual(p.avisos, ['Lista archivada.', 'No se ha archivado: ahora la usan 2 instalaciones.']);
  assert.match(p.texto(), /La otra.*La usan 2 instalaciones\./, '🔴 la pantalla sigue diciendo que no la usa nadie');
  assert.equal(p.los('archivar-lista').length, 0);
});

test('SCRUM-2198au P8 · 🔴 con veinte listas, o si alguien ha archivado la que se edita, se dice y lo escrito sigue ahí', async () => {
  const p = await montar([], { 'POST /listas/propias': { status: 409, cuerpo: { error: 'demasiadas_listas', details: { max: 20 } } } });
  await p.pulsar(p.cual('lista-vacia'));
  p.campo('name').value = 'La veintiuna';
  p.campo('intervalMonths').value = '12';
  await p.escribir(p.bloques()[0].nombre, 'Equipo');
  await p.pulsar(p.cual('anadir-punto'));
  p.foco.nodo.value = 'Se mira';
  await p.enviar();
  assert.match(p.texto(), /Ya tienes 20 listas, el máximo\. Archiva una que no uses para poder crear otra\./);
  assert.equal(p.campo('name').value, 'La veintiuna');

  const q = await montar([lista()], { 'PUT /listas/3': { status: 404, cuerpo: { error: 'not_found' } } });
  await q.pulsar(q.cual('editar-lista'));
  q.campo('name').value = 'Otro nombre';
  await q.enviar();
  assert.match(q.texto(), /Esta lista ya no está: alguien la ha archivado\. Copia lo que quieras conservar\./);
  assert.equal(q.campo('name').value, 'Otro nombre', '🔴 lo escrito se ha perdido');
});
