// tests/scrum1500-el-cotejo-contra-el-master.test.mjs — SCRUM-1500
//
// EL CENSO DE COMENTARIOS DEL ESQUEMA COMPARABA EL COMENTARIO CONTRA EL CÓDIGO, Y NUNCA CONTRA EL
// MÁSTER. Si el código se salía del máster y el comentario lo acompañaba, salía «coincide».
//
// Lo que se sujeta aquí es EL CRITERIO del instrumento nuevo
// (`docs/master/evidencias/scrum1500/cotejo.cjs`), sobre casos fabricados: tres conjuntos —lo que
// dice el comentario (C), lo que decide el código (D) y lo que fija el máster (M)— y un veredicto.
//
// SCRUM-1500b · DESDE AQUÍ TAMBIÉN CORRE EL INSTRUMENTO SOBRE EL ÁRBOL, en la tanda normal. Lo decidió
// el orquestador de Javier en Jira (SCRUM-1500, comentario 18831, 8-oct-2026): un fichero de test, no
// un workflow, y extendiendo este instrumento, no escribiendo otro. Hasta entonces este fichero decía
// que no lo corría, porque el instrumento localizaba cada comentario por su número de línea y habría
// caído con cualquier cambio del esquema; ahora lo localiza por modelo y campo.
//
// 🔴 LO QUE SE VIGILA ES QUE LA PREGUNTA SIGA SIENDO «¿CÓDIGO = MÁSTER?» Y NO «¿COMENTARIO = CÓDIGO?».
//    Por eso el control no es que salga verde: es que CAIGA un comentario que coincide con el código
//    y no con el máster (los casos «CAE»), y que NO se nombre el que sí coincide con el máster.
//
// LOS PARADOS. Eran tres (`QuoteRequest.status`, `ParteTrabajo.estado`, `TeamMember.status`) y
// esperaban al fundador (regla 27). SCRUM-1529c (13-oct-2026) aplicó sus decisiones a la Parte L:
// dos ya coincidían con el máster y su excepción se borró. El tercero, `ParteTrabajo.estado`, tuvo
// una excepción puente mientras el código declaró `facturado`; SCRUM-1535 lo quitó del código y la
// borró. Hoy no hay ninguno: los tres se miran, y el mecanismo de la excepción se prueba PLANTANDO
// aquí el caso de entonces (`conElParado` y `EXCEPCION_PLANTADA`), no con un defecto vivo del árbol.
//
// QUÉ NO HACE: no coteja los campos del esquema que no están en la tabla del instrumento (los
// cuenta y los nombra en su salida), ni las transiciones, ni nada contra una base.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  veredicto, censoViejo, valoresDeLista, valoresDelMaster, esEstado,
  CAMPOS, PARADOS, cotejar, juzgar, pintaJuicio,
} = require('../docs/master/evidencias/scrum1500/cotejo.cjs');

// SCRUM-1500i · cada una de estas cambia UN literal del instrumento y tiene que tumbar el caso que
// nombra `cae`. Las corre el meta-guard (`node scripts/meta-guard-mutaciones.mjs <este fichero>`).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // vuelve la pregunta vieja: el código se compara con el COMENTARIO, no con el máster
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: 'const sobran = menos(D, M);\n  const faltan = menos(M, D);',
    a: 'const sobran = menos(D, C || M);\n  const faltan = menos(C || M, D);',
    cae: 'CAE: un comentario que coincide con el CÓDIGO y no con el MÁSTER sale nombrado' },
  { // se apaga «el código tiene un valor que el máster no»
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: 'if (sobran.length > 0) return {',
    a: 'if (false) return {',
    cae: 'EL CONTROL QUE LO SEPARA DE SU PADRE' },
  { // lo que se para y no tiene excepción deja de nombrarse
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: 'if (!e) { di(f.campo, f.veredicto, f.noExistePorque || f.porque); continue; }',
    a: 'if (!e) { continue; }',
    cae: 'EL PARADO no es un agujero: sin su excepción cae' },
  { // CODIGO_FUERA_DEL_MASTER deja de ser un veredicto que para
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: "const SE_PARA = new Set(['NO_EXISTE', 'CIEGO', 'CODIGO_FUERA_DEL_MASTER',",
    a: "const SE_PARA = new Set(['NO_EXISTE', 'CIEGO',",
    cae: 'EL PARADO no es un agujero: sin su excepción cae' }, // SCRUM-1535: el árbol ya no tiene ese veredicto; lo tiene el plantado
  { // la excepción ampara cualquier veredicto que pare
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: 'if (f.veredicto !== e.veredicto) rota(',
    a: 'if (false) rota(',
    cae: 'la excepción cubre lo que se decidió y nada más' },
  { // la excepción ampara cualquier valor nuevo del código
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: 'if (!mismos(f.D, e.D)) rota(',
    a: 'if (false) rota(',
    cae: 'la excepción cubre lo que se decidió y nada más' },
  { // la excepción ampara cualquier lista del máster
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: 'if (!mismos(f.M, e.M)) rota(',
    a: 'if (false) rota(',
    cae: 'la excepción cubre lo que se decidió y nada más' },
  { // la excepción no comprueba que siga montada en src/
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: 'if (f.cierre.length === 0 && f.sitios.length === 0) rota(',
    a: 'if (false) rota(',
    cae: 'la excepción cubre lo que se decidió y nada más' },
  { // la excepción no mira las líneas nuevas del máster que juntan sus valores
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: 'if (sinLeer.length > 0) rota(',
    a: 'if (false) rota(',
    cae: '«el máster no lo fija» lo declara la tabla, y no se cree a ciegas' },
  { // una excepción que sobra no se dice
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: "if (e) { usadas.add(e); di(f.campo, 'EXCEPCION_SOBRANTE',",
    a: "if (e) { usadas.add(e); (() => {})(f.campo, 'EXCEPCION_SOBRANTE',",
    cae: 'la excepción cubre lo que se decidió y nada más' },
  { // una excepción huérfana no se dice
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: 'for (const e of parados) if (!usadas.has(e)) di(',
    a: 'for (const e of parados) if (false) di(',
    cae: 'la excepción cubre lo que se decidió y nada más' },
  { // una excepción sin papeles no se dice
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: "if (!e[k] || !String(e[k]).trim()) di(e.campo, 'EXCEPCION_SIN_PAPELES',",
    a: "if (false) di(e.campo, 'EXCEPCION_SIN_PAPELES',",
    cae: 'la excepción cubre lo que se decidió y nada más' },
  { // «el máster no lo fija» se cree a ciegas
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: "if (f.rastro && f.rastro.juntas.length > 0) di(f.campo, 'POSIBLE_LISTA_EN_EL_MASTER',",
    a: "if (false) di(f.campo, 'POSIBLE_LISTA_EN_EL_MASTER',",
    cae: '«el máster no lo fija» lo declara la tabla, y no se cree a ciegas' },
  { // un comentario que deja de enumerar no se dice
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: "if (f.veredicto !== 'NO_EXISTE' && (f.C || []).length > 0 === f.sinLista) {",
    a: 'if (false) {',
    cae: 'el comentario se localiza por modelo y campo' },
  { // un control que sale mal no se dice
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: 'if (f.veredicto !== f.control) di(',
    a: 'if (false) di(',
    cae: 'la excepción cubre lo que se decidió y nada más' },
  { // el comentario vuelve a localizarse por posición, siempre el mismo bloque de líneas
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: "if (c.comentario === 'cabecera') rango = bloqueSobre(abre[0]);",
    a: "if (c.comentario === 'cabecera') rango = [1420, 1425];",
    cae: 'el comentario se localiza por modelo y campo' },
  { // un campo que no está en su modelo se da por existente
    fichero: 'docs/master/evidencias/scrum1500/cotejo.cjs',
    de: 'if (suyas.length !== 1) return { existe: false,',
    a: 'if (suyas.length > 1) return { existe: false,',
    cae: 'EL ÁRBOL: ningún comentario de la tabla se sale del máster' },
];

const S = (...v) => new Set(v);
const base = { existe: true, masterDeclarado: true, masterMotivo: null, campo: 'Modelo.status' };

test('SCRUM-1500 · EL CONTROL QUE LO SEPARA DE SU PADRE: comentario y código iguales, máster distinto → NO sale «coincide»', () => {
  // Es `QuoteRequest.status` tal cual: el censo viejo lo daba por bueno.
  const C = S('pending', 'read', 'done');
  const D = S('pending', 'read', 'done');
  const M = S('new', 'seen', 'converted', 'discarded');
  assert.equal(censoViejo(C, D), 'coincide', 'el censo viejo tiene que seguir diciendo «coincide»: es el defecto');
  const v = veredicto({ ...base, C, D, M });
  assert.equal(v.veredicto, 'CODIGO_FUERA_DEL_MASTER');
  assert.deepEqual(v.sobran, ['done', 'pending', 'read']);
  assert.deepEqual(v.faltan, ['converted', 'discarded', 'new', 'seen']);
});

test('SCRUM-1500 · la otra mitad del control: comentario, código y máster iguales → «coincide con el máster»', () => {
  const C = S('borrador', 'emitido', 'firmado');
  const v = veredicto({ ...base, C, D: S('borrador', 'emitido', 'firmado'), M: S('firmado', 'emitido', 'borrador') });
  assert.equal(censoViejo(C, S('borrador', 'emitido', 'firmado')), 'coincide');
  assert.equal(v.veredicto, 'COINCIDE_CON_EL_MASTER');
});

test('SCRUM-1500 · los dos cajones de en medio: comentario atrasado, y máster que manda lo que nadie escribe', () => {
  const D = S('a', 'b');
  assert.equal(veredicto({ ...base, C: S('a'), D, M: S('a', 'b') }).veredicto, 'COMENTARIO_ATRASADO');
  const falta = veredicto({ ...base, C: D, D, M: S('a', 'b', 'c') });
  assert.equal(falta.veredicto, 'MASTER_SIN_ESCRIBIR');
  assert.deepEqual(falta.faltan, ['c']);
  // Un valor de más en el código pesa más que uno de menos: es el que la regla 27 prohíbe.
  assert.equal(veredicto({ ...base, C: D, D: S('a', 'x'), M: S('a', 'b') }).veredicto, 'CODIGO_FUERA_DEL_MASTER');
});

test('SCRUM-1500 · lo que no se pudo mirar NUNCA sale «coincide»: campo inventado, código vacío, ancla o cierre que no aparecen', () => {
  const C = S('a', 'b');
  const casos = [
    [{ ...base, existe: false, C: null, D: S(), M: null }, 'NO_EXISTE'],
    [{ ...base, C, D: S(), M: S('a', 'b') }, 'CIEGO'],
    [{ ...base, C, D: S('a', 'b'), M: null, masterMotivo: 'el ancla casa 0 veces' }, 'CIEGO'],
    [{ ...base, C, D: S('a', 'b'), M: S('a', 'b'), cierreRoto: 'x.ts (no encontrado: Y)' }, 'CIEGO'],
  ];
  for (const [entrada, esperado] of casos) assert.equal(veredicto(entrada).veredicto, esperado);
  // Y el control de que la lista de arriba no pasa por vacía: los mismos conjuntos, sin el defecto.
  assert.equal(veredicto({ ...base, C, D: S('a', 'b'), M: S('a', 'b') }).veredicto, 'COINCIDE_CON_EL_MASTER');
});

test('SCRUM-1500 · si el máster no trae lista, se dice: «no lo fija» o «estado sin máquina», nunca un verde', () => {
  const C = S('a', 'b');
  const sinMaster = { existe: true, C, D: S('a', 'b'), M: null, masterDeclarado: false, masterMotivo: null };
  assert.equal(veredicto({ ...sinMaster, campo: 'Expense.category' }).veredicto, 'EL_MASTER_NO_LO_FIJA');
  for (const campo of ['TeamMember.status', 'ParteTrabajo.estado', 'BotSession.state', 'Merchant.connectStatus']) {
    assert.equal(esEstado(campo), true, campo);
    assert.equal(veredicto({ ...sinMaster, campo }).veredicto, 'ESTADO_SIN_MAQUINA_EN_EL_MASTER', campo);
  }
  assert.equal(esEstado('Quote.estadoCivilDelCliente'), false);
});

test('SCRUM-1500 · las listas del máster se leen como están escritas: flechas, barras, glosas y comillas', () => {
  assert.deepEqual([...valoresDeLista('new → seen → converted(quoteId) | discarded(reason)')].sort(), ['converted', 'discarded', 'new', 'seen']);
  assert.deepEqual([...valoresDeLista("'none'|'pending'|'active'|'restricted'")].sort(), ['active', 'none', 'pending', 'restricted']);
  assert.deepEqual([...valoresDeLista('NINGUNA | QUINCENAL | MENSUAL')].sort(), ['MENSUAL', 'NINGUNA', 'QUINCENAL']);
});

test('SCRUM-1500 · el ancla del máster tiene que casar UNA vez: con cero o con dos no hay lista, hay motivo', () => {
  const master = ['**Cosa:** `a → b`.', 'otra línea', '**Doble:** `x | y`', '**Doble:** `x | z`'];
  const una = valoresDelMaster(master, { ancla: /^\*\*Cosa:\*\*/, lista: /^\*\*Cosa:\*\* `([^`]+)`/ });
  assert.deepEqual([...una.valores].sort(), ['a', 'b']);
  assert.equal(una.linea, 1);
  const cero = valoresDelMaster(master, { ancla: /^\*\*NoEsta:\*\*/, lista: /`([^`]+)`/ });
  assert.equal(cero.valores, null);
  assert.match(cero.motivo, /casa 0 veces/);
  const dos = valoresDelMaster(master, { ancla: /^\*\*Doble:\*\*/, lista: /`([^`]+)`/ });
  assert.equal(dos.valores, null);
  assert.match(dos.motivo, /casa 2 veces/);
});

// ───────────────────────── SCRUM-1500b · el instrumento, sobre el árbol ─────────────────────────

const ARBOL = cotejar();
const texto = (ruta) => require('node:fs').readFileSync(ruta, 'utf8');
const MASTER = ARBOL.ciego ? '' : texto(ARBOL.poblacion.master);
const ESQUEMA = ARBOL.ciego ? '' : texto(require('node:path').join(ARBOL.poblacion.master, '..', '..', 'prisma', 'schema.prisma'));
const nombrados = (j) => [...new Set(j.hallazgos.map((h) => h.campo))].sort();
const clases = (j) => [...new Set(j.hallazgos.map((h) => h.clase))].sort();
const fila = (r, id) => r.filas.find((f) => f.id === id && !f.control);

// SCRUM-1535 · EL PARADO PLANTADO: el caso que vivió en el árbol hasta que se quitó `facturado`.
const PARADO = 'ParteTrabajo.estado';
const EXCEPCION_PLANTADA = {
  campo: PARADO, veredicto: 'CODIGO_FUERA_DEL_MASTER',
  D: ['borrador', 'facturado', 'firmado'], M: ['borrador', 'firmado'], leidas: [],
  motivo: 'plantada por el test: el código declara un estado que el máster no tiene',
  retira: 'nadie: sólo existe en este test (SCRUM-1535)', consta: 'SCRUM-1535', desde: '2026-10-13',
};
/** Una copia de la pasada en la que el código (y su comentario) vuelven a declarar `facturado`. El
 *  veredicto NO se escribe a mano: lo saca `veredicto()` del propio instrumento. */
function conElParado(r) {
  const copia = structuredClone(r);
  const f = fila(copia, PARADO);
  const D = [...EXCEPCION_PLANTADA.D];
  const v = veredicto({ existe: true, C: new Set(D), D: new Set(D), M: new Set(f.M), masterDeclarado: true, masterMotivo: null, campo: PARADO });
  Object.assign(f, { C: D, D, cierre: D, sobran: [], faltan: [] }, v);
  return copia;
}

/** El máster con UNA línea cambiada: a la lista del campo se le quita su último valor. */
function masterSinElUltimoValor(id) {
  const spec = CAMPOS.find((c) => c.campo === id).master;
  const lineas = MASTER.split(/\r?\n/);
  const n = fila(ARBOL, id).lineaMaster - 1;
  const m = spec.lista.exec(lineas[n]);
  const desde = lineas[n].indexOf(m[1], m.index);
  const corte = Math.max(m[1].lastIndexOf('|'), m[1].lastIndexOf('→'));
  assert.ok(corte > 0, `la lista de ${id} en el máster tiene un solo valor: no hay qué quitar`);
  const nueva = lineas[n].slice(0, desde) + m[1].slice(0, corte) + lineas[n].slice(desde + m[1].length);
  assert.notEqual(nueva, lineas[n], 'la mutación del máster no se aplicó');
  lineas[n] = nueva;
  return lineas.join('\n');
}

test('SCRUM-1500b · EL ÁRBOL: ningún comentario de la tabla se sale del máster, y el instrumento dice qué miró y qué no', (t) => {
  assert.equal(ARBOL.ciego, undefined, `el instrumento no arrancó: ${ARBOL.ciego}`);
  const j = juzgar(ARBOL);
  t.diagnostic(pintaJuicio(ARBOL, j));
  const p = ARBOL.poblacion;
  // El suelo: los 19 que midió SCRUM-1500. Añadir un campo a la tabla no lo mueve; quitar uno sí, y
  // entonces se baja AQUÍ, en el mismo PR y diciendo por qué.
  assert.ok(p.campos >= 19, `la tabla tiene ${p.campos} campos y SCRUM-1500 midió 19: se ha perdido alguno`);
  assert.ok(p.ficheros > 0 && p.sinParsear === 0, `leí ${p.ficheros} ficheros de src/ y ${p.sinParsear} no se dejaron parsear`);
  assert.equal(j.fiable, true);
  assert.deepEqual(j.hallazgos, [], `\n${pintaJuicio(ARBOL, j)}\n`);
  // Cada campo cae en un cajón y sólo en uno: lo que no se nombra tampoco se pierde.
  assert.equal(j.coinciden.length + j.sinCotejar.length + j.esperan.length, p.campos);
  // EL POSITIVO: hay comentarios que SÍ coinciden con el máster, y no se nombran. Un instrumento
  // que avisara de todo también pasaría los casos «CAE».
  assert.ok(j.coinciden.length > 0, 'ningún campo coincide con el máster: el positivo no existe');
  assert.ok(j.coinciden.includes('Albaran.estado'));
});

test('SCRUM-1500b · CAE: un comentario que coincide con el CÓDIGO y no con el MÁSTER sale nombrado, uno por uno', (t) => {
  const j0 = juzgar(ARBOL);
  const coinciden = ARBOL.filas.filter((f) => !f.control && f.veredicto === 'COINCIDE_CON_EL_MASTER');
  const porLinea = new Map();
  // SCRUM-1535 · por línea Y lista: `TeamMember.status` y `ParteTrabajo.estado` viven en la misma línea
  // del máster, cada uno con la suya, y mover una no mueve la otra.
  const listaDe = (f) => `${f.lineaMaster} (${f.M.join('|')})`;
  for (const f of coinciden) porLinea.set(listaDe(f), [...(porLinea.get(listaDe(f)) || []), f.id]);
  assert.ok(porLinea.size > 0, 'no hay ninguna línea del máster que mover');
  t.diagnostic(`listas del máster movidas, una cada vez: ${porLinea.size} (${[...porLinea.keys()].join(', ')}), que sujetan ${coinciden.length} comentarios`);
  for (const [linea, ids] of porLinea) {
    const r = cotejar({ textoMaster: masterSinElUltimoValor(ids[0]) });
    const j = juzgar(r);
    const esperados = [...new Set(coinciden.filter((f) => ids.includes(f.id)).map((f) => f.campo))].sort();
    assert.deepEqual(nombrados(j), esperados, `al mover la línea ${linea} del máster`);
    assert.deepEqual(clases(j), ['CODIGO_FUERA_DEL_MASTER']);
    for (const id of new Set(ids)) {
      // El comentario SIGUE coincidiendo con el código: el censo viejo lo daría por bueno. Es el defecto.
      assert.equal(fila(r, id).viejo, 'coincide', `${id}: el caso fabricado ya no es «comentario = código»`);
      assert.deepEqual(fila(r, id).C, fila(r, id).D);
    }
    // Y sólo cae el suyo: los demás que coinciden siguen sin nombrarse.
    assert.equal(j.coinciden.length, j0.coinciden.length - esperados.length);
  }
});

test('SCRUM-1500b · EL PARADO no es un agujero: sin su excepción cae, y sólo él (SCRUM-1529c: eran tres)', () => {
  // SCRUM-1535 · en el árbol ya no hay ninguno, y el código no declara `facturado`.
  assert.deepEqual(PARADOS, [], 'PARADOS no se ensancha a mano: una entrada nueva pide su decisión, por número');
  assert.deepEqual(fila(ARBOL, PARADO).D, ['borrador', 'firmado'], 'ESTADOS_PARTE ha vuelto a salirse de la Parte L');
  const plantado = conElParado(ARBOL);
  const sin = juzgar(plantado, []);
  assert.deepEqual(
    sin.hallazgos.map((h) => `${h.campo} · ${h.clase}`).sort(),
    ['ParteTrabajo.estado · CODIGO_FUERA_DEL_MASTER'],
  );
  assert.deepEqual(fila(plantado, PARADO).sobran, ['facturado']);
  // Este instrumento sólo ve escrituras con literal, así que no puede afirmar «nadie lo escribe». Lo
  // que sí sujeta: una escritura literal de `facturado` en src/ no puede aparecer sin que se vea aquí.
  assert.ok(!fila(ARBOL, PARADO).escritos.includes('facturado'), 'hay una escritura literal de `facturado` en src/: la Parte L no lo tiene');
  const con = juzgar(plantado, [EXCEPCION_PLANTADA]);
  assert.deepEqual(con.hallazgos, []);
  assert.deepEqual(con.esperan.map((e) => e.campo), [PARADO]);
  for (const e of [EXCEPCION_PLANTADA, ...PARADOS]) {
    for (const k of ['motivo', 'retira', 'consta', 'desde']) assert.ok(String(e[k] || '').trim().length > 0, `${e.campo}: la excepción no dice «${k}»`);
    assert.match(e.desde, /^\d{4}-\d{2}-\d{2}$/);
    // Es un puente: dice qué ticket la retira, y dónde consta la decisión que la permitió.
    assert.match(e.retira, /SCRUM-\d+/, `${e.campo}: la excepción no dice qué ticket la retira`);
    assert.match(e.consta, /SCRUM-\d+/);
  }
  // «Sigue montada», por AST y en esta pasada: sus valores salen de un cierre o de una escritura de src/.
  for (const e of con.esperan) assert.ok(e.montadaEn.length > 0, `${e.campo}: no encuentro dónde sigue montado`);
});

test('SCRUM-1529c · LOS QUE DEJARON DE ESTAR PARADOS ahora se cotejan: coinciden, y si el máster pierde un valor caen (SCRUM-1535: ya son los tres)', () => {
  for (const id of ['QuoteRequest.status', 'TeamMember.status', PARADO]) {
    assert.equal(fila(ARBOL, id).veredicto, 'COINCIDE_CON_EL_MASTER', id);
    assert.ok(fila(ARBOL, id).lineaMaster > 0, `${id}: no tiene línea en el máster`);
    // Sin excepción que lo tape: quitarle a su lista del máster el último valor lo nombra, a él solo.
    const j = juzgar(cotejar({ textoMaster: masterSinElUltimoValor(id) }));
    assert.deepEqual(j.hallazgos.map((h) => `${h.campo} · ${h.clase}`), [`${id} · CODIGO_FUERA_DEL_MASTER`]);
  }
  // `ParteTrabajo.estado` comparte línea del máster con `TeamMember.status` y cada uno lee SU lista, no la del otro.
  assert.equal(fila(ARBOL, 'ParteTrabajo.estado').lineaMaster, fila(ARBOL, 'TeamMember.status').lineaMaster);
  assert.deepEqual(fila(ARBOL, 'TeamMember.status').M, ['active', 'invited', 'suspended']);
  assert.deepEqual(fila(ARBOL, 'ParteTrabajo.estado').M, ['borrador', 'firmado']);
});

test('SCRUM-1500b · la excepción cubre lo que se decidió y nada más: si cambia, cae', () => {
  const EXCEPCIONES = [EXCEPCION_PLANTADA];
  const copia = () => conElParado(ARBOL);
  const tras = (toca, parados = EXCEPCIONES) => { const r = copia(); toca(r); return juzgar(r, parados); };
  const P = PARADO;
  // El control de la copia: sin tocar nada, la copia juzga igual que el original.
  assert.deepEqual(tras(() => {}).hallazgos, []);
  // ① el código gana un estado más: la excepción no lo ampara.
  const masEstados = tras((r) => { fila(r, P).D = ['anulado', 'borrador', 'facturado', 'firmado']; });
  assert.deepEqual(masEstados.hallazgos.map((h) => `${h.campo} · ${h.clase}`), [`${P} · EXCEPCION_QUE_YA_NO_DESCRIBE`]);
  assert.match(masEstados.hallazgos[0].texto, /anulado/);
  // ② el máster cambia su lista: por ejemplo, alguien le mete `facturado` contra la decisión ②.
  const otroMaster = tras((r) => { fila(r, P).M = ['borrador', 'facturado', 'firmado']; });
  assert.deepEqual(clases(otroMaster), ['EXCEPCION_QUE_YA_NO_DESCRIBE']);
  // …y de verdad, no sólo sobre la copia: con `facturado` escrito en la lista del máster, cae.
  const conFacturado = MASTER.replace('**ParteTrabajo.estado:** `borrador | firmado`', '**ParteTrabajo.estado:** `borrador | firmado | facturado`');
  assert.notEqual(conFacturado, MASTER, 'la mutación del máster no se aplicó');
  assert.deepEqual(juzgar(conElParado(cotejar({ textoMaster: conFacturado })), EXCEPCIONES).hallazgos.map((h) => `${h.campo} · ${h.clase}`), [`${P} · EXCEPCION_SOBRANTE`]);
  // ②bis sigue parado, pero por OTRA cosa que la que se decidió.
  const otroVeredicto = tras((r) => { Object.assign(fila(r, P), { veredicto: 'MASTER_SIN_ESCRIBIR' }); });
  assert.deepEqual(otroVeredicto.hallazgos.map((h) => `${h.campo} · ${h.clase}`), [`${P} · EXCEPCION_QUE_YA_NO_DESCRIBE`]);
  // ③ el campo deja de estar parado (lo que hizo SCRUM-1535): la excepción sobra, y se dice.
  const resuelto = tras((r) => { Object.assign(fila(r, P), { veredicto: 'COINCIDE_CON_EL_MASTER' }); });
  assert.deepEqual(resuelto.hallazgos.map((h) => `${h.campo} · ${h.clase}`), [`${P} · EXCEPCION_SOBRANTE`]);
  // ④ ya no queda en src/ ni el cierre ni una escritura: sólo el @default.
  const desmontado = tras((r) => { Object.assign(fila(r, P), { cierre: [], sitios: [] }); });
  assert.deepEqual(desmontado.hallazgos.map((h) => `${h.campo} · ${h.clase}`), [`${P} · EXCEPCION_QUE_YA_NO_DESCRIBE`]);
  // ⑤ una excepción de un campo que no está en la tabla, y una a la que le falta quién la retira.
  const huerfana = juzgar(copia(), [...EXCEPCIONES, { ...EXCEPCION_PLANTADA, campo: 'Modelo.queNoEsta' }]);
  assert.deepEqual(huerfana.hallazgos.map((h) => `${h.campo} · ${h.clase}`), ['Modelo.queNoEsta · EXCEPCION_HUERFANA']);
  const sinPapeles = juzgar(copia(), [{ ...EXCEPCION_PLANTADA, retira: ' ' }]);
  assert.deepEqual(sinPapeles.hallazgos.map((h) => `${h.campo} · ${h.clase}`), [`${P} · EXCEPCION_SIN_PAPELES`]);
  // ⑤bis una excepción puesta a un campo que hoy coincide (la que se borró el 13-oct): sobra, y se dice.
  const vieja = juzgar(copia(), [...EXCEPCIONES, { ...EXCEPCION_PLANTADA, campo: 'QuoteRequest.status' }]);
  assert.deepEqual(vieja.hallazgos.map((h) => `${h.campo} · ${h.clase}`), ['QuoteRequest.status · EXCEPCION_SOBRANTE']);
  // ⑥ un control que deja de salir como tiene que salir: el instrumento ya no es fiable.
  const controlRoto = tras((r) => { r.filas.find((f) => f.control).veredicto = 'COINCIDE_CON_EL_MASTER'; });
  assert.equal(controlRoto.fiable, false);
  assert.deepEqual(clases(controlRoto), ['CONTROL_ROTO']);
});

test('SCRUM-1500b · «el máster no lo fija» lo declara la tabla, y no se cree a ciegas: una línea nueva que junte los valores cae', () => {
  // Un parado SIN ancla en el máster (lo que era el parte hasta SCRUM-1529c): una máquina escrita en
  // el máster sin tocar la tabla ni la excepción cae. Hoy ningún parado real está sin ancla, así que
  // el caso se fabrica con la tabla y la excepción de entonces; el mecanismo es el del árbol.
  const sinAncla = CAMPOS.map((c) => (c.campo === 'ParteTrabajo.estado' ? { ...c, master: null } : c));
  const deEntonces = [{ ...EXCEPCION_PLANTADA, D: ['borrador', 'firmado'], veredicto: 'ESTADO_SIN_MAQUINA_EN_EL_MASTER', M: null, leidas: ['Estado de COBRO del albarán — VOCABULARIO DERIVADO', 'SCRUM-170 (FACT-2c) · facturación PARCIAL por cantidad servida', '**ParteTrabajo.estado:**', '**Albaran (NO fiscal)'] }];
  // El control: con las líneas de hoy ya leídas, esa excepción de entonces no nombra a nadie…
  assert.deepEqual(juzgar(cotejar({ campos: sinAncla }), deEntonces).hallazgos, []);
  // …y con una línea NUEVA que junta sus valores, cae.
  const conMaquina = juzgar(cotejar({ campos: sinAncla, textoMaster: `${MASTER}\n**Parte de trabajo:** \`borrador → firmado → facturado\`.\n` }), deEntonces);
  assert.deepEqual(conMaquina.hallazgos.map((h) => `${h.campo} · ${h.clase}`), ['ParteTrabajo.estado · EXCEPCION_QUE_YA_NO_DESCRIBE']);
  assert.match(conMaquina.hallazgos[0].texto, /puede ser su máquina/);
  // Y una lista para un campo que no es un estado.
  const conLista = juzgar(cotejar({ textoMaster: `${MASTER}\nEl tipo de sesión es \`magic_link | session\`.\n` }));
  assert.deepEqual(conLista.hallazgos.map((h) => `${h.campo} · ${h.clase}`), ['AuthSession.type · POSIBLE_LISTA_EN_EL_MASTER']);
  // El control: una línea añadida que no junta los valores de nadie no nombra a nadie.
  assert.deepEqual(juzgar(cotejar({ textoMaster: `${MASTER}\nUna línea cualquiera, con \`magic_link\` solo.\n` })).hallazgos, []);
});

test('SCRUM-1500b · el comentario se localiza por modelo y campo: mover las líneas del esquema no cambia ningún veredicto', () => {
  const foto = (r) => r.filas.map((f) => `${f.campo} → ${f.veredicto} · C ${(f.C || []).join('|')} · D ${f.D.join('|')} · M ${(f.M || []).join('|')}`);
  const movido = cotejar({ textoEsquema: `// uno\n// dos\n\n${ESQUEMA}` });
  assert.deepEqual(foto(movido), foto(ARBOL));
  assert.deepEqual(juzgar(movido).hallazgos, []);
  // Y se movieron de verdad: cada comentario está tres líneas más abajo.
  for (const f of ARBOL.filas.filter((x) => !x.control)) assert.equal(fila(movido, f.id) && movido.filas[ARBOL.filas.indexOf(f)].linea, f.linea + 3, f.campo);
  // Un campo que desaparece del esquema no se queda en silencio.
  const sinCampo = juzgar(cotejar({ textoEsquema: ESQUEMA.replace(/^(\s+)connectStatus(\s)/m, '$1connectEstadoNuevo$2') }));
  assert.deepEqual(sinCampo.hallazgos.map((h) => `${h.campo} · ${h.clase}`), ['Merchant.connectStatus · NO_EXISTE']);
  // Un comentario que deja de enumerar tampoco: o lo dice la tabla (`sinLista`), o cae.
  const sinLista = ESQUEMA.replace('// none|pending|active|restricted', '// lo escribe el webhook de Connect');
  assert.notEqual(sinLista, ESQUEMA, 'la sustitución del comentario no se aplicó');
  assert.deepEqual(juzgar(cotejar({ textoEsquema: sinLista })).hallazgos.map((h) => `${h.campo} · ${h.clase}`), ['Merchant.connectStatus · COMENTARIO_CAMBIO_DE_FORMA']);
  const declarado = CAMPOS.map((c) => (c.campo === 'Merchant.connectStatus' ? { ...c, sinLista: true } : c));
  assert.deepEqual(juzgar(cotejar({ textoEsquema: sinLista, campos: declarado })).hallazgos, []);
  // …y la otra mitad: declararlo sin que sea verdad también cae.
  assert.deepEqual(clases(juzgar(cotejar({ campos: declarado }))), ['COMENTARIO_CAMBIO_DE_FORMA']);
});
