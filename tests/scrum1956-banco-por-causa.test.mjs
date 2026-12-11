// SCRUM-1956 (S3) · EL BANCO DEL IMPORTADOR, DESGLOSADO POR CAUSA.
//
// El banco de SCRUM-1949 dice CUÁNTOS puntos pierde el importador (H–H4, 520 por variante). Este
// fichero ata el POR QUÉ: `desglosa` (en `tests/_banco-ia-importador.mjs`) reparte cada punto perdido
// en UNA causa, y aquí se exige:
//   ① el cuadre, sobre la población ENTERA (6 juegos × 2 variantes × 2 medidas = 24 desgloses): la suma
//      de las causas es exactamente `total − ok`, y su `ok` es el del corrector y el del ancla;
//   ② un ROJO por causa: un fichero sintético, pasado por el motor REAL de `dist/`, en el que se sabe
//      qué se ha roto, y el desglose tiene que nombrar ESA causa con ESOS puntos (y no otra).
// Sin Gemini ni red: el cerebro es el «ninguno» o el «falso» con las cintas grabadas. Datos 100 %
// sintéticos; nada de la base. La TABLA de causas se imprime con `t.diagnostic` (y está en el
// registro, docs/master/SCRUM-1956.md); no se ancla: lo que se ancla son los puntos (scrum1949).

import test from 'node:test';
import assert from 'node:assert/strict';
import { medirBanco, desglosa, corrige, cargarAncla, CAMPOS, JUEGOS, VARIANTES } from './_banco-ia-importador.mjs';
import { leerFichero, analizar, planConMapeo } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // El desglose deja de contar los aciertos como aciertos: sobran puntos perdidos y no cuadra.
    fichero: 'tests/_banco-ia-importador.mjs',
    de: 'if (a === b) { ok++; continue; }',
    a: 'if (a === b) { ok++; }',
    cae: 'SCRUM-1956 · ① cuadre: en los 24 desgloses, Σ causas = total − ok, y ok es el del corrector y el del ancla',
  },
  { // Un campo de más se clasifica como «valor distinto».
    fichero: 'tests/_banco-ia-importador.mjs',
    de: "if (b == null) { suma('campo:sobrante', 1); continue; }",
    a: "if (b == null) { suma('campo:valor_distinto', 1); continue; }",
    cae: 'SCRUM-1956 · ② campo:sobrante — el motor trae un correo que el esperado no tiene',
  },
  { // El valor que se esperaba en OTRO campo deja de reconocerse.
    fichero: 'tests/_banco-ia-importador.mjs',
    de: "suma(deOtro ? 'campo:en_otro_campo' : 'campo:valor_distinto', 1);",
    a: "suma('campo:valor_distinto', 1);",
    cae: 'SCRUM-1956 · ② campo:en_otro_campo — dirección y ciudad cruzadas',
  },
  { // La fila que el corrector le dio a otro se cuenta como «no está en el fichero».
    fichero: 'tests/_banco-ia-importador.mjs',
    de: 'if (!fp && filaDelEsperado(tabla, esp, new Set()) != null)',
    a: 'if (false)',
    cae: 'SCRUM-1956 · ② fila:su_fila_la_tomo_otro — «Ana Ríos» y «Juan Ríos» casan los dos con la fila «Ríos»',
  },
];

const RE_CAUSA = /^(fila:(rechazada|ignorada):[a-z_]+|fila:importada_sin_emparejar|fila:su_fila_la_tomo_otro|fila:no_esta_en_el_fichero|campo:columna_[a-z_]+|campo:no_esta_en_la_fila|campo:en_otro_campo|campo:valor_distinto|campo:sobrante|cinta:mapeo_no_valido)$/;

const banco = await medirBanco();
const ancla = cargarAncla();

test('SCRUM-1956 · ① cuadre: en los 24 desgloses, Σ causas = total − ok, y ok es el del corrector y el del ancla', (t) => {
  const vistos = [];
  const tabla = {};
  for (const v of VARIANTES) for (const j of JUEGOS) {
    const r = banco.res[v][j.id];
    for (const [medida, d, puntos, clave] of [['0', r.detalle.causas0, r.cifras.puntos0, 'puntos0'], ['cinta', r.detalle.causasCinta, r.cifras.puntosCinta, 'puntosCinta']]) {
      const id = `${v}/${j.id}/${medida}`;
      vistos.push(id);
      assert.equal(d.total, r.cifras.total, `${id}: total`);
      assert.equal(d.ok, puntos, `${id}: el desglose cuenta ${d.ok} aciertos y el corrector ${puntos}`);
      assert.equal(d.ok, ancla.juegos[j.id][v][clave], `${id}: el desglose no mide lo anclado`);
      const suma = Object.values(d.causas).reduce((s, n) => s + n, 0);
      assert.equal(suma, d.total - d.ok, `${id}: Σ causas ${suma} ≠ perdidos ${d.total - d.ok} (${JSON.stringify(d.causas)})`);
      assert.equal(d.perdidos, suma, `${id}: perdidos`);
      for (const [c, n] of Object.entries(d.causas)) {
        assert.match(c, RE_CAUSA, `${id}: causa fuera del catálogo «${c}»`);
        assert.ok(Number.isInteger(n) && n > 0, `${id}: ${c} = ${n}`);
        if (c.startsWith('fila:')) assert.equal(n % CAMPOS.length, 0, `${id}: una causa de fila vale clientes enteros (${c} = ${n})`);
        const k = `${v}/${medida}`; tabla[k] ??= {}; tabla[k][c] = (tabla[k][c] ?? 0) + n;
      }
    }
  }
  assert.equal(vistos.length, 24, 'población: 6 juegos × 2 variantes × 2 medidas');
  // Suelo: la población pierde puntos (si ninguna perdiera, el cuadre se cumpliría sobre el vacío).
  const perdidosTalCual = Object.values(tabla['talCual/0']).reduce((s, n) => s + n, 0);
  assert.ok(perdidosTalCual > 0, 'talCual sin ediciones tiene que perder puntos');
  for (const [k, causas] of Object.entries(tabla)) {
    const total = Object.values(causas).reduce((s, n) => s + n, 0);
    t.diagnostic(`${k} · ${total} puntos perdidos de 520 · ${Object.entries(causas).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(' · ')}`);
  }
});

// ── ② Un rojo por causa, con el motor real sobre un fichero sintético ──
const CABECERA = 'Nombre,Móvil,Email,NIF,Dirección,CP,Ciudad';
const ANA = 'Ana Gómez Ruiz,612345678,ana@example.com,12345678Z,Calle Mayor 1,28001,Madrid';
const LUIS = 'Luis Pardo Sanz,622334455,luis@example.com,11111111H,Calle Real 2,41001,Sevilla';

async function plan(lineas, mapeo = null) {
  const tabla = await leerFichero(Buffer.from([CABECERA, ...lineas].join('\n'), 'utf8'));
  const p = await analizar(tabla, { cerebro: crearCerebro() });
  return { tabla, plan: mapeo ? planConMapeo(tabla, mapeo(p.mapeo)) : p, base: p };
}
const clientes = (p) => p.filas.filter((f) => f.estado === 'importar').map((f) => ({ ...f.cliente }));
/** El desglose de `esperado` contra `plan`, con su cuadre y su `ok` contra el corrector. */
function mide(esperado, { tabla, plan: p }) {
  const d = desglosa(esperado, tabla, p);
  assert.equal(d.ok, corrige(esperado, clientes(p)).ok, 'el ok del desglose es el del corrector');
  assert.equal(d.perdidos, d.total - d.ok, 'cuadre');
  return d.causas;
}

test('SCRUM-1956 · ② control negativo: el esperado que es lo que importa el motor no pierde nada', async () => {
  const m = await plan([ANA, LUIS]);
  assert.equal(clientes(m.plan).length, 2, 'el motor importa las dos filas sintéticas');
  assert.deepEqual(mide(clientes(m.plan), m), {});
});

// SCRUM-1956 (S1, la cura del motor): este caso usaba el NIF con la letra mal, que tumbaba la fila. El
// motor curado ya no rechaza filas por el NIF (invalida el campo), así que la fila rechazada es ahora la
// que solo trae el nombre, y el NIF malo pasa a ser una causa de CAMPO (caso siguiente).
test('SCRUM-1956 · ② fila:rechazada:<motivo> — una fila con solo el nombre', async () => {
  const m = await plan([ANA, LUIS, 'Eva Martín Gil,,,,,,']);
  const eva = { name: 'Eva Martín Gil', mobile: null, phone: null, email: null, taxId: null, billingAddress: null, billingPostalCode: null, billingCity: null };
  assert.deepEqual(mide([...clientes(m.plan), eva], m), { 'fila:rechazada:solo_nombre': 8 });
});

test('SCRUM-1956 · ② campo:columna_nif — el NIF con la letra mal se descarta y la fila entra', async () => {
  // SCRUM-262: el teléfono de Eva va en el rango imposible (`0…`, el motor lo cuenta como fijo).
  const m = await plan([ANA, LUIS, 'Eva Martín Gil,000445566,eva@example.com,12345678A,Calle Sol 3,46001,Valencia']);
  const [ana, luis] = clientes(m.plan);
  const eva = { name: 'Eva Martín Gil', mobile: null, phone: '+34000445566', email: 'eva@example.com', taxId: '12345678A', billingAddress: 'Calle Sol 3', billingPostalCode: '46001', billingCity: 'Valencia' };
  assert.equal(clientes(m.plan).length, 3, 'CONTROL: la fila de Eva entra');
  assert.deepEqual(mide([ana, luis, eva], m), { 'campo:columna_nif': 1 });
});

test('SCRUM-1956 · ② fila:ignorada:<motivo> — la fila repetida', async () => {
  const m = await plan([ANA, LUIS, ANA]);
  const [ana] = clientes(m.plan);
  assert.deepEqual(mide([...clientes(m.plan), { ...ana }], m), { 'fila:ignorada:duplicada_en_el_fichero': 8 });
});

test('SCRUM-1956 · ② fila:importada_sin_emparejar — se importa con un nombre que no casa', async () => {
  const m = await plan([ANA, LUIS]);
  const [ana, luis] = clientes(m.plan);
  assert.deepEqual(mide([{ ...ana, name: 'Anabel Fernández' }, luis], m), { 'fila:importada_sin_emparejar': 8 });
});

// SCRUM-1956d: este caso era «Comunidad de Propietarios» quedándose la fila «Ríos» por SUBCADENA, el
// defecto del corrector que 1956d arregla (scrum1956d-corrector-exacto). La causa sigue existiendo cuando
// DOS esperados casan de verdad, por palabras enteras, con la misma fila: «Ana Ríos» va antes y se la queda.
test('SCRUM-1956 · ② fila:su_fila_la_tomo_otro — «Ana Ríos» y «Juan Ríos» casan los dos con la fila «Ríos»', async () => {
  const m = await plan([ANA, 'Ríos,644556677,rios@example.com,00000000T,Calle Luna 4,33001,Oviedo']);
  const [ana, rios] = clientes(m.plan);
  const anaRios = { name: 'Ana Ríos', mobile: null, phone: null, email: null, taxId: null, billingAddress: null, billingPostalCode: null, billingCity: null };
  const causas = mide([ana, anaRios, { ...rios, name: 'Juan Ríos' }], m);
  assert.equal(causas['fila:su_fila_la_tomo_otro'], 8, JSON.stringify(causas));
  assert.equal(causas['fila:no_esta_en_el_fichero'], undefined, 'su fila SÍ está en el fichero');
});

test('SCRUM-1956 · ② fila:no_esta_en_el_fichero — un esperado que el fichero no trae', async () => {
  const m = await plan([ANA, LUIS]);
  const inventado = { name: 'Inventado Total', mobile: null, phone: null, email: null, taxId: null, billingAddress: null, billingPostalCode: null, billingCity: null };
  assert.deepEqual(mide([...clientes(m.plan), inventado], m), { 'fila:no_esta_en_el_fichero': 8 });
});

test('SCRUM-1956 · ② campo:columna_<rol> — la columna del correo en «ignorar»', async () => {
  const esperado = clientes((await plan([ANA, LUIS])).plan);
  const m = await plan([ANA, LUIS], (mp) => ({ ...mp, columnas: mp.columnas.map((r) => (r === 'correo' ? 'ignorar' : r)) }));
  assert.ok(m.base.mapeo.columnas.includes('correo'), 'el motor reconoce la columna del correo');
  assert.deepEqual(mide(esperado, m), { 'campo:columna_ignorar': 2 });
});

test('SCRUM-1956 · ② campo:no_esta_en_la_fila — un fijo que el fichero no trae', async () => {
  const m = await plan([ANA, LUIS]);
  const [ana, luis] = clientes(m.plan);
  assert.equal(ana.phone, null);
  assert.deepEqual(mide([{ ...ana, phone: '+34000222333' }, luis], m), { 'campo:no_esta_en_la_fila': 1 });
});

test('SCRUM-1956 · ② campo:en_otro_campo — dirección y ciudad cruzadas', async () => {
  const m = await plan([ANA, LUIS]);
  const [ana, luis] = clientes(m.plan);
  assert.deepEqual(mide([{ ...ana, billingAddress: ana.billingCity, billingCity: ana.billingAddress }, luis], m), { 'campo:en_otro_campo': 2 });
});

test('SCRUM-1956 · ② campo:valor_distinto — otro código postal', async () => {
  const m = await plan([ANA, LUIS]);
  const [ana, luis] = clientes(m.plan);
  assert.deepEqual(mide([{ ...ana, billingPostalCode: '28002' }, luis], m), { 'campo:valor_distinto': 1 });
});

test('SCRUM-1956 · ② campo:sobrante — el motor trae un correo que el esperado no tiene', async () => {
  const m = await plan([ANA, LUIS]);
  const [ana, luis] = clientes(m.plan);
  assert.deepEqual(mide([{ ...ana, email: null }, luis], m), { 'campo:sobrante': 1 });
});
