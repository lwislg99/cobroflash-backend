// SCRUM-2094 (S5) · EL EXAMEN AMPLIADO DEL IMPORTADOR: 13 casos sintéticos visibles de clientes, productos y proveedores.
//
// Mide con `tests/_banco-importador-ampliado.mjs`. Las reglas son las del banco J (SCRUM-1947):
//   · ROJO si un caso BAJA de su ancla, o si cambia un byte del caso o de su libro. Un caso que hoy no se acierta entra
//     con su cifra: el examen mide, no obliga. Si SUBE, se dice en el TAP y se re-ancla con su línea en `historial`.
//   · los tres casos limpios (uno por tipo) tienen que salir ENTEROS. Si no, el examen está CIEGO.
// Los casos ciegos no están aquí: los pasa `scripts/banco-ciego-h7.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { nifEsValido } from './_banco-ia-importador.mjs';
import { CAMPOS_DE, CASOS_VISIBLES, DIR_AMPLIADO, corrigeCatalogo, notaDe, pasaCaso, traeCaso } from './_banco-importador-ampliado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // El corrector da el punto aunque el dato no sea el bueno.
    fichero: 'tests/_banco-importador-ampliado.mjs',
    de: 'if (a === b) { ok++; continue; }',
    a: 'if (a === b || true) { ok++; continue; }',
    cae: 'SCRUM-2094 · el corrector: respuesta perfecta, vacía, un error sembrado y un sobrante',
  },
  { // Un caso largo vuelve a pesar más que los demás, o uno sin nadie deja de contar.
    fichero: 'tests/_banco-importador-ampliado.mjs',
    de: '(total === 0 ? Number(sobrantes === 0) : ok / total)',
    a: '(total === 0 ? 1 : ok / total)',
    cae: 'SCRUM-2094 · el corrector: respuesta perfecta, vacía, un error sembrado y un sobrante',
  },
  { // No pasar por el motor: sin datos que corregir, ningún caso limpio sale entero.
    fichero: 'tests/_banco-importador-ampliado.mjs',
    de: "const datosDe = (plan) => plan.filas.filter((f) => f.estado === 'importar')",
    a: "const datosDe = (plan) => plan.filas.filter((f) => f.estado === 'nada')",
    cae: 'SCRUM-2094 · control positivo: los casos limpios salen enteros (si no, CIEGO)',
  },
];

const CIFRAS = ['ok', 'total', 'sobrantes', 'silencio', 'inventados'];
const ancla = JSON.parse(readFileSync(new URL('ancla.json', DIR_AMPLIADO), 'utf8'));
// El caso limpio de clientes ya existía (J0, SCRUM-1947): se lee de su sitio, no se copia.
const j0 = await import(new URL('../j/holdout-j0.mjs', DIR_AMPLIADO).href);
const J0 = { id: 'J0', tipo: 'clientes', esperado: j0.H_ESPERADO, bytes: Buffer.from(j0.H_CSV, 'utf8') };

let medido = null;
const todo = () => (medido ??= (async () => {
  const casos = [];
  for (const id of CASOS_VISIBLES) { const c = await traeCaso(DIR_AMPLIADO, id); casos.push({ ...c, ...(await pasaCaso(c)) }); }
  return casos;
})());

/** Lo que ha empeorado o cambiado respecto del ancla. */
function peor(casos, anclados) {
  const out = [];
  for (const id of Object.keys(anclados)) if (!casos.some((c) => c.id === id)) out.push(`${id}: anclado y sin medir`);
  for (const c of casos) {
    const a = anclados[c.id];
    if (!a) { out.push(`${c.id}: medido y sin ancla`); continue; }
    for (const k of ['sha256', 'shaFichero']) if (c[k] !== a[k]) out.push(`${c.id}: ${k} ${c[k]} ≠ anclado ${a[k]}`);
    if (c.cifras.total !== a.total) out.push(`${c.id}: total ${c.cifras.total} ≠ anclado ${a.total}`);
    if (c.cifras.ok < a.ok) out.push(`${c.id}: ${c.cifras.ok} puntos < anclado ${a.ok}`);
    for (const k of ['sobrantes', 'silencio', 'inventados']) if (c.cifras[k] > a[k]) out.push(`${c.id}: ${k} ${c.cifras[k]} > anclado ${a[k]}`);
  }
  return out;
}

test('SCRUM-2094 · los casos son sintéticos, llevan su porqué y su respuesta con la forma de la ficha', async (t) => {
  const casos = await todo();
  const enDisco = readdirSync(DIR_AMPLIADO).filter((f) => f.endsWith('.mjs')).map((f) => f.replace('.mjs', '')).sort();
  assert.deepEqual([...CASOS_VISIBLES].sort(), enDisco, 'la lista de casos no es la de la carpeta');
  for (const c of casos) {
    assert.match(c.cabecera, /Datos 100% SINTÉTICOS/, `${c.id}: la cabecera no declara que es sintético`);
    assert.ok(Array.isArray(c.porque) && c.porque.length > 0 && c.porque.every((p) => p.length > 20), `${c.id}: falta el porqué`);
    for (const e of c.esperado) {
      const de = `${c.id} «${e.name}»`;
      assert.deepEqual(Object.keys(e).sort(), [...CAMPOS_DE[c.tipo]].sort(), `${de}: no lleva exactamente los campos de la ficha`);
      if (e.email != null) assert.match(e.email, /@example\.[a-z]+$/, `${de}: correo fuera de @example.*`);
      if (e.taxId != null) assert.ok(nifEsValido(e.taxId), `${de}: ${e.taxId} tiene el control MAL`);
    }
  }
  const de = (tipo) => casos.filter((c) => c.tipo === tipo).length;
  t.diagnostic(`población · ${casos.length} casos: ${de('clientes')} de clientes, ${de('productos')} de productos, ${de('proveedores')} de proveedores`);
});

test('SCRUM-2094 · el corrector: respuesta perfecta, vacía, un error sembrado y un sobrante', async () => {
  const casos = (await todo()).filter((c) => c.tipo !== 'clientes'); // el de clientes es el del banco, con sus propios tests
  assert.ok(casos.length > 0);
  for (const c of casos) {
    const total = c.esperado.length * CAMPOS_DE[c.tipo].length;
    const corrige = (datos) => { const { fallos: _f, ...n } = corrigeCatalogo(c.tipo, c.esperado, datos); return n; };
    assert.deepEqual(corrige(c.esperado), { ok: total, total, sobrantes: 0, inventados: 0 }, `${c.id}: la perfecta`);
    assert.deepEqual(corrige([]), { ok: 0, total, sobrantes: 0, inventados: 0 }, `${c.id}: la vacía`);
    const campo = c.tipo === 'productos' ? 'price' : 'phone';
    const conUno = (v) => c.esperado.map((e, i) => (i === 0 ? { ...e, [campo]: v } : e));
    assert.deepEqual(corrige(conUno(campo === 'price' ? 0.01 : '999999999')), { ok: total - 1, total, sobrantes: 0, inventados: 1 }, `${c.id}: un ${campo} mal es un punto menos, y es inventado`);
    const deMas = { ...c.esperado[0], name: 'Zzz Nadie' };
    assert.deepEqual(corrige([...c.esperado, deMas]), { ok: total, total, sobrantes: 1, inventados: 0 }, `${c.id}: una fila de más`);
  }
  assert.equal(notaDe({ ok: 12, total: 48, sobrantes: 0 }), 0.25);
  assert.equal(notaDe({ ok: 0, total: 0, sobrantes: 0 }), 1, 'no importar a nadie cuando no hay nadie es acertar');
  assert.equal(notaDe({ ok: 0, total: 0, sobrantes: 2 }), 0, 'y sacar a alguien de ahí, fallar');
});

test('SCRUM-2094 · control positivo: los casos limpios salen enteros (si no, CIEGO)', async () => {
  const limpios = [...(await todo()).filter((c) => c.control), { ...J0, ...(await pasaCaso(J0)) }];
  assert.deepEqual(limpios.map((c) => c.tipo).sort(), ['clientes', 'productos', 'proveedores'], 'falta el caso limpio de algún tipo');
  for (const c of limpios) assert.ok(c.cifras.total > 0 && c.cifras.entero, `CIEGO: ${c.id} es un fichero limpio y saca ${c.cifras.ok}/${c.cifras.total}: ${c.fallos.join(' · ')}`);
});

test('SCRUM-2094 · ningún caso baja de su ancla, y cada caso y su libro son los anclados', async (t) => {
  const casos = await todo();
  for (const c of casos) {
    const { cifras: n } = c;
    t.diagnostic(`${c.id} · ${n.ok}/${n.total} · con una corrección ${n.ok1}/${n.total} · sobrantes ${n.sobrantes} · inventados ${n.inventados}${n.entero ? ' · ENTERO' : ''}`);
    if (n.ok > (ancla.casos[c.id]?.ok ?? Infinity)) t.diagnostic(`${c.id} SUBE de ${ancla.casos[c.id].ok} a ${n.ok}: re-anclar con su línea en historial`);
  }
  assert.deepEqual(peor(casos, ancla.casos), []);
});

test('SCRUM-2094 · la comparación con el ancla caza un punto de menos, un byte cambiado y un caso sin anclar', async () => {
  const casos = await todo();
  const exacta = Object.fromEntries(casos.map((c) => [c.id, { sha256: c.sha256, shaFichero: c.shaFichero, ...Object.fromEntries(CIFRAS.map((k) => [k, c.cifras[k]])) }]));
  assert.deepEqual(peor(casos, exacta), [], 'contra lo medido no puede haber nada peor');
  const con = (id, cambio) => ({ ...exacta, [id]: { ...exacta[id], ...cambio } });
  const uno = casos[0].id;
  assert.equal(peor(casos, con(uno, { ok: exacta[uno].ok + 1 })).length, 1);
  assert.equal(peor(casos, con(uno, { shaFichero: '0'.repeat(64) })).length, 1);
  const { [uno]: _quitado, ...sinUno } = exacta;
  assert.equal(peor(casos, sinUno).length, 1);
});
