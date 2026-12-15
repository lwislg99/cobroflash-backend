// SCRUM-1947 (J2) · EL BANCO J DEL IMPORTADOR: papeles SINTÉTICOS de la sesión J, contra el motor REAL.
//
// Javier hace de profesor de la IA del importador (SCRUM-1947, decisión c.23437: los papeles los fabrica una
// sesión J, 100 % sintéticos). Luis (c.23447) pidió subcarpeta propia `fixtures/banco-ia-importador/j/` y que
// el instrumento de S (`tests/_banco-ia-importador.mjs`) se LEA y no se modifique. Este lector:
//   ① carga los holdouts de `j/` y los mide con `medirJuego` del instrumento, tal cual lo exporta;
//   ② les pasa una cinta VACÍA (`{ columnas: [] }`): estos casos no tienen grabación de Qwen, así que las
//      cifras de la cinta no significan nada y NO se anclan; se anclan las de 0 ediciones;
//   ③ ancla propia `j/ancla-j.json`: ROJO si un caso BAJA de su ancla (regresión del motor) o si el sha256
//      de un holdout no es el anclado (un byte cambiado y el banco ya no mide lo mismo). NUNCA rojo porque
//      un caso nuevo no se acierte: la primera ancla es lo medido el día que entra. Si un caso SUBE, se
//      dice en el TAP y se re-ancla con su línea en `historial`;
//   ④ control POSITIVO sembrado: J0 (cabeceras canónicas, filas limpias) tiene que dar `puntos0 === total`.
//      Si no, o si J0 falta, el instrumento no está midiendo: CIEGO, y el test sale rojo.
// Lo que el motor no acierta NO se arregla aquí: se mide y va al registro `docs/master/SCRUM-1947.md`.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { medirJuego, CAMPOS, nifEsValido, VARIANTES, sha256 } from './_banco-ia-importador.mjs';

const DIR_J = new URL('./fixtures/banco-ia-importador/j/', import.meta.url);
const CASOS = [
  { id: 'J0', fichero: 'holdout-j0.mjs', control: true },
  { id: 'J1', fichero: 'holdout-j1.mjs' },
  { id: 'J2', fichero: 'holdout-j2.mjs' },
  { id: 'J3', fichero: 'holdout-j3.mjs' },
  { id: 'J4', fichero: 'holdout-j4.mjs' },
  { id: 'J5', fichero: 'holdout-j5.mjs' },
  { id: 'J6', fichero: 'holdout-j6.mjs' },
];
const CINTA_VACIA = { columnas: [] };
const ANCLADAS = ['puntos0', 'total', 'sobrantes0', 'perdidasEnSilencio0'];

async function cargar(caso) {
  const url = new URL(caso.fichero, DIR_J);
  if (!existsSync(url)) return null;
  const bytesMjs = readFileSync(url);
  const mod = await import(url.href);
  return { ...caso, fichero: `j/${caso.fichero}`, texto: bytesMjs.toString('utf8'), shaMedido: sha256(bytesMjs),
    bytes: Buffer.from(mod.H_CSV, 'utf8'), esperado: mod.H_ESPERADO };
}

let medicion = null;
function medirTodo() {
  medicion ??= (async () => {
    const juegos = [];
    for (const c of CASOS) juegos.push(await cargar(c));
    const res = {};
    for (const j of juegos.filter(Boolean)) {
      res[j.id] = { sha256: j.shaMedido };
      for (const v of VARIANTES) res[j.id][v] = await medirJuego(j, v, CINTA_VACIA);
    }
    return { juegos, res };
  })();
  return medicion;
}

/** Lo que baja respecto del ancla: puntos que se pierden, sobrantes o filas perdidas en silencio que suben. */
function regresiones(res, ancla) {
  const out = [];
  for (const [id, a] of Object.entries(ancla.juegos)) {
    const m = res[id];
    if (!m) { out.push(`${id}: anclado y sin medir (¿se borró su holdout?)`); continue; }
    if (m.sha256 !== a.sha256) out.push(`${id}: sha256 ${m.sha256} ≠ anclado ${a.sha256}`);
    for (const v of VARIANTES) {
      const c = m[v].cifras, b = a[v];
      if (c.total !== b.total) out.push(`${id}/${v}: total ${c.total} ≠ anclado ${b.total}`);
      if (c.puntos0 < b.puntos0) out.push(`${id}/${v}: puntos0 ${c.puntos0} < anclado ${b.puntos0}`);
      if (c.sobrantes0 > b.sobrantes0) out.push(`${id}/${v}: sobrantes0 ${c.sobrantes0} > anclado ${b.sobrantes0}`);
      if (c.perdidasEnSilencio0 > b.perdidasEnSilencio0) out.push(`${id}/${v}: perdidasEnSilencio0 ${c.perdidasEnSilencio0} > anclado ${b.perdidasEnSilencio0}`);
    }
  }
  for (const id of Object.keys(res)) if (!ancla.juegos[id]) out.push(`${id}: medido y sin ancla (un caso nuevo entra con su medida de hoy en ancla-j.json)`);
  return out;
}
const cargarAnclaJ = () => JSON.parse(readFileSync(new URL('ancla-j.json', DIR_J), 'utf8'));

test('SCRUM-1947 · los papeles del banco J son sintéticos y tienen la forma de holdout5d', async (t) => {
  const { juegos } = await medirTodo();
  const presentes = juegos.filter(Boolean);
  assert.equal(presentes.length, CASOS.length, `faltan holdouts en j/: ${CASOS.filter((c, i) => !juegos[i]).map((c) => c.fichero).join(', ')}`);
  let filas = 0;
  for (const j of presentes) {
    assert.ok(j.texto.includes('Datos 100% SINTÉTICOS'), `${j.fichero}: la cabecera no declara la procedencia sintética`);
    assert.ok(Array.isArray(j.esperado) && j.esperado.length > 0, `${j.fichero}: H_ESPERADO vacío`);
    for (const e of j.esperado) {
      assert.deepEqual(Object.keys(e).sort(), [...CAMPOS].sort(), `${j.fichero} «${e.name}»: no lleva exactamente los campos de CAMPOS`);
      if (e.email != null) assert.match(e.email, /@example\.[a-z]+$/, `${j.fichero} «${e.name}»: correo fuera de @example.*`);
      if (e.mobile != null) assert.match(e.mobile, /^\+34[67]\d{8}$/, `${j.fichero} «${e.name}»: móvil fuera de +34 6xx/7xx`);
      if (e.phone != null) assert.match(e.phone, /^\+34[89]\d{8}$/, `${j.fichero} «${e.name}»: fijo fuera de +34 8xx/9xx`);
      if (e.taxId != null) assert.ok(nifEsValido(e.taxId), `${j.fichero} «${e.name}»: NIF/NIE/CIF ${e.taxId} con el control MAL`);
    }
    filas += j.esperado.length;
  }
  t.diagnostic(`población · ${presentes.length} casos (1 control + ${presentes.length - 1} feos) · ${filas} filas esperadas · ${filas * CAMPOS.length} puntos por variante`);
});

test('SCRUM-1947 · control positivo J0: con cabeceras canónicas el motor acierta todo (si no, CIEGO)', async () => {
  const { res } = await medirTodo();
  const control = CASOS.find((c) => c.control);
  assert.ok(res[control.id], `CIEGO: falta el control positivo ${control.fichero}; sin él, un banco que no mide sale igual que uno que acierta`);
  for (const v of VARIANTES) {
    const c = res[control.id][v].cifras;
    assert.ok(c.total > 0, `CIEGO: ${control.id}/${v} con total 0`);
    assert.equal(c.puntos0, c.total, `CIEGO: ${control.id}/${v} da ${c.puntos0}/${c.total} con un fichero limpio: el instrumento no está midiendo`);
    assert.equal(c.sobrantes0, 0, `CIEGO: ${control.id}/${v} con ${c.sobrantes0} sobrantes`);
  }
});

test('SCRUM-1947 · ningún caso del banco J baja de su ancla, y cada holdout es el anclado (sha256)', async (t) => {
  const { res } = await medirTodo();
  const ancla = cargarAnclaJ();
  let puntos = 0, total = 0;
  for (const [id, m] of Object.entries(res)) {
    for (const v of VARIANTES) {
      const c = m[v].cifras, causas = m[v].detalle.causas0;
      puntos += c.puntos0; total += c.total;
      t.diagnostic(`${id}/${v} · puntos0 ${c.puntos0}/${c.total} · sobrantes0 ${c.sobrantes0} · perdidasEnSilencio0 ${c.perdidasEnSilencio0} · causas0 ${JSON.stringify(causas.causas)}`);
      assert.equal(causas.perdidos, c.total - c.puntos0, `${id}/${v}: las causas no suman los puntos perdidos`);
      const a = ancla.juegos[id]?.[v];
      if (a && c.puntos0 > a.puntos0) t.diagnostic(`${id}/${v} SUBE de ${a.puntos0} a ${c.puntos0}: re-anclar con su línea en historial`);
    }
  }
  t.diagnostic(`banco J · ${Object.keys(res).length} casos × ${VARIANTES.length} variantes · puntos0 ${puntos} de ${total}`);
  assert.deepEqual(regresiones(res, ancla), []);
});

test('SCRUM-1947 · rojo-primero permanente: la comparación caza un ancla inventada', async () => {
  const { res } = await medirTodo();
  // Un ancla EXACTA construida con lo medido ahora: no depende de que `ancla-j.json` esté al día.
  const exacta = { juegos: Object.fromEntries(Object.entries(res).map(([id, m]) => [id, { sha256: m.sha256,
    ...Object.fromEntries(VARIANTES.map((v) => [v, Object.fromEntries(ANCLADAS.map((k) => [k, m[v].cifras[k]]))])) }])) };
  assert.deepEqual(regresiones(res, exacta), [], 'control cero: contra lo medido no puede haber regresiones');
  const subir = structuredClone(exacta);
  for (const a of Object.values(subir.juegos)) for (const v of VARIANTES) a[v].puntos0 += 1;
  assert.equal(regresiones(res, subir).length, Object.keys(exacta.juegos).length * VARIANTES.length, 'un ancla con 1 punto más por caso y variante tiene que dar una regresión por cada uno');
  const otroSha = structuredClone(exacta);
  const primero = Object.keys(otroSha.juegos)[0];
  otroSha.juegos[primero].sha256 = '0'.repeat(64);
  assert.equal(regresiones(res, otroSha).length, 1, 'un sha256 distinto tiene que dar exactamente una regresión');
  const sinUno = structuredClone(exacta);
  delete sinUno.juegos[primero];
  assert.equal(regresiones(res, sinUno).length, 1, 'un caso medido sin ancla tiene que dar exactamente una regresión');
});
