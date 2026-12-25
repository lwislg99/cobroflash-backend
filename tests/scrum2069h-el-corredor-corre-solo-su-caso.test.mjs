// tests/scrum2069h-el-corredor-corre-solo-su-caso.test.mjs — SCRUM-2069h
//
// El meta-guard corre, por cada mutación, sólo el caso que tiene que caer. Aquí se comprueba que ese filtro no
// puede dar un veredicto que no dé el fichero entero: una limpia sin casos no vale, el caso que necesita a otro va
// entero, y lo que no cae filtrado se repite entero antes de juzgarlo.
//
// Lo que NO puede decir: que un caso no caiga sólo por correr solo Y con la mutación puesta. Eso se midió aparte,
// mutación por mutación (`docs/master/SCRUM-2069.md`, tramo 2069h).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  avisoDeColaterales, casoNombrado, correrMutada, guardsCaros, limpiaDelCasoVale, losQueCayeronAdemas,
  modoEntero, patronDelCaso, planDeFiltros, probarFiltro, saleACuenta,
} from '../scripts/meta-guard-mutaciones.mjs';
import { temporal } from './_temporal.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '    && solo?.pasados?.length === 1 && solo.pasados[0] === nombre;',
    a: '    ;',
    cae: 'SCRUM-2069h · una limpia filtrada con CERO casos no vale de base' },
  { fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '    if (solo.cortada || solo.movidos?.length || cayo(solo, cae)) return { ...solo, soloSuCaso: true };',
    a: '    return { ...solo, soloSuCaso: true };',
    cae: 'SCRUM-2069h · lo que no cae filtrado se repite con el fichero entero' },
  { fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '  ficha.vale = limpiaDelCasoVale(solo, ficha.nombre) && solo.duracionMs < limpia.duracionMs * 0.9;',
    a: '  ficha.vale = true;',
    cae: 'SCRUM-2069h · el caso que necesita a otro va con el fichero entero' },
  { fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: "    ...(opciones.soloEste ? { testNamePatterns: [patronDelCaso(opciones.soloEste)] } : {}),",
    a: '',
    cae: 'SCRUM-2069h · con node:test de verdad, el filtro corre ESE caso y ninguno más' },
  { fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '  if (tras?.soloSuCaso) return { colaterales: null, colateralesNombres: null };',
    a: '',
    cae: 'SCRUM-2069h · los que caen además, con el filtro, no se dan por cero' },
  { fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: "  return !['', '0'].includes(String(env.META_ENTERO ?? '').trim());",
    a: '  return false;',
    cae: 'SCRUM-2069h · META_ENTERO apaga el filtro' },
];

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const META = pathToFileURL(path.join(RAIZ, 'scripts', 'meta-guard-mutaciones.mjs')).href;

const pasada = (d = {}) => ({ pasados: [], caidos: [], saltados: [], movidos: [], cortada: null, duracionMs: 1000, ...d });
/** Una limpia entera de 10 s con dos casos: `lento` (9 s) y `rapido`. */
const limpiaEntera = () => pasada({
  pasados: ['lento', 'rapido'], duracionMs: 10000, tiempos: [{ nombre: 'lento', ms: 9000 }, { nombre: 'rapido', ms: 100 }],
});
const muts = (cae, n) => Array.from({ length: n }, () => ({ cae }));
/** Un `correr()` de mentira que apunta con qué se le llamó. */
const corredor = (filtrada, entera) => {
  const llamadas = [];
  const corre = async (_g, _p, o) => { llamadas.push(o?.soloEste ?? 'ENTERO'); return o?.soloEste ? filtrada : entera; };
  return { corre, llamadas };
};
const conFiltro = (vale) => ({ ...limpiaEntera(), filtros: new Map([['rapido', { nombre: 'rapido', veces: 3, vale }]]) });

test('SCRUM-2069h · una limpia filtrada con CERO casos no vale de base', () => {
  assert.equal(limpiaDelCasoVale(pasada({ pasados: ['rapido'] }), 'rapido'), true, 'CONTROL: verde y ese caso, vale');
  assert.equal(limpiaDelCasoVale(pasada(), 'rapido'), false, '🔴 cero casos ejecutados se ha dado por verde');
  assert.equal(limpiaDelCasoVale(pasada({ pasados: ['/x/g.test.mjs'] }), 'rapido'), false,
    '🔴 el fichero «pasado» sin ningún caso se ha dado por verde');
  assert.equal(limpiaDelCasoVale(pasada({ pasados: ['rapido', 'lento'] }), 'rapido'), false, '🔴 corrió algo más que ese caso');
});

test('SCRUM-2069h · una limpia filtrada roja, saltada, cortada o con el árbol moviéndose no vale', () => {
  for (const malo of [{ caidos: ['x'] }, { saltados: [{ nombre: 'x' }] }, { cortada: {} }, { movidos: ['x'] }]) {
    assert.equal(limpiaDelCasoVale(pasada({ pasados: ['rapido'], ...malo }), 'rapido'), false, `🔴 ${JSON.stringify(malo)}`);
  }
});

test('SCRUM-2069h · lo que no cae filtrado se repite con el fichero entero', async () => {
  const entera = pasada({ caidos: ['rapido'], pasados: ['lento'] });
  const c = corredor(pasada({ pasados: ['rapido'] }), entera);
  const r = await correrMutada('g', null, conFiltro(true), 'rapido', c.corre);
  assert.deepEqual(c.llamadas, ['rapido', 'ENTERO'], '🔴 un MUDO saldría de una pasada en la que sólo corrió un caso');
  assert.equal(r, entera, '🔴 juzga la entera, no la filtrada');
});

test('SCRUM-2069h · lo que cae filtrado no se repite; sin filtro que valga, sólo la entera', async () => {
  const c = corredor(pasada({ caidos: ['rapido'] }), pasada());
  assert.equal((await correrMutada('g', null, conFiltro(true), 'rapido', c.corre)).soloSuCaso, true);
  assert.deepEqual(c.llamadas, ['rapido']);
  for (const limpia of [conFiltro(false), conFiltro(null), limpiaEntera()]) {
    const d = corredor(pasada({ caidos: ['rapido'] }), pasada());
    await correrMutada('g', null, limpia, 'rapido', d.corre);
    assert.deepEqual(d.llamadas, ['ENTERO']);
  }
});

test('SCRUM-2069h · el caso que necesita a otro va con el fichero entero', async () => {
  // Solo, cae sin mutar nada: con esa base, cualquier mutación saldría VIVA.
  const c = corredor(pasada({ caidos: ['rapido'] }), pasada());
  const limpia = conFiltro(null);
  await probarFiltro('g', limpia, 'rapido', c.corre);
  assert.equal(limpia.filtros.get('rapido').vale, false, '🔴 una base roja se ha dado por buena');
  await correrMutada('g', null, limpia, 'rapido', c.corre);
  assert.deepEqual(c.llamadas, ['rapido', 'ENTERO']);
});

test('SCRUM-2069h · la limpia de un caso se corre una vez, y si no ahorra tampoco se usa', async () => {
  const c = corredor(pasada({ pasados: ['rapido'], duracionMs: 800 }), pasada());
  const limpia = conFiltro(null);
  await probarFiltro('g', limpia, 'rapido', c.corre);
  await probarFiltro('g', limpia, 'rapido', c.corre);
  assert.deepEqual(c.llamadas, ['rapido']);
  assert.equal(limpia.filtros.get('rapido').vale, true, 'CONTROL: verde y barata, vale');
  const cara = conFiltro(null);
  await probarFiltro('g', cara, 'rapido', corredor(pasada({ pasados: ['rapido'], duracionMs: 9900 }), pasada()).corre);
  assert.equal(cara.filtros.get('rapido').vale, false);
});

test('SCRUM-2069h · el filtro se intenta sólo donde sale a cuenta', () => {
  const plan = (d) => [...planDeFiltros({ guard: 'g.test.mjs', limpia: limpiaEntera(), mutaciones: muts('rapido', 3), ...d }).keys()];
  assert.deepEqual(plan(), ['rapido']);
  assert.deepEqual(plan({ mutaciones: muts('lento', 3) }), [], 'el caso que se lleva casi todo el tiempo no ahorra');
  assert.deepEqual(plan({ limpia: { ...limpiaEntera(), duracionMs: 1500 } }), [], 'un guard corto corre entero');
  assert.deepEqual(plan({ guard: 'scripts/guard-x.mjs' }), [], 'un guard de navegador no tiene casos que filtrar');
  assert.deepEqual(plan({ limpia: { ...limpiaEntera(), cortada: {} } }), []);
  assert.equal(saleACuenta({ enteraMs: 10000, soloMs: 4000, veces: 1 }), true);
  assert.equal(saleACuenta({ enteraMs: 10000, soloMs: 6000, veces: 1 }), false, 'su limpia cuesta más de lo que ahorra');
});

test('SCRUM-2069h · un `cae` que casa con dos casos, o con ninguno en verde, no se filtra', () => {
  assert.equal(casoNombrado(pasada({ pasados: ['uno', 'dos'] }), 'un'), 'uno');
  assert.equal(casoNombrado(pasada({ pasados: ['uno', 'uno bis'] }), 'uno'), null);
  assert.equal(casoNombrado(pasada({ pasados: ['uno'], caidos: ['uno bis'] }), 'uno'), null);
  assert.equal(casoNombrado(pasada({ caidos: ['uno'] }), 'uno'), null);
  assert.equal(casoNombrado(pasada({ pasados: ['dos'] }), 'uno'), null);
});

test('SCRUM-2069h · META_ENTERO apaga el filtro', () => {
  assert.equal(modoEntero({}), false);
  assert.equal(modoEntero({ META_ENTERO: '' }), false);
  assert.equal(modoEntero({ META_ENTERO: '0' }), false);
  for (const v of ['1', 'si', 'true', 'cualquiera']) assert.equal(modoEntero({ META_ENTERO: v }), true, `🔴 META_ENTERO=${v}`);
  const d = { guard: 'g.test.mjs', limpia: limpiaEntera(), mutaciones: muts('rapido', 3) };
  assert.equal(planDeFiltros(d).size, 1, 'CONTROL: sin la variable, se filtra');
  assert.equal(planDeFiltros({ ...d, env: { META_ENTERO: '1' } }).size, 0);
});

test('SCRUM-2069h · los que caen además, con el filtro, no se dan por cero', () => {
  assert.deepEqual(losQueCayeronAdemas({ caidos: ['a', 'b'] }, 'a'), { colaterales: 1, colateralesNombres: ['b'] });
  assert.deepEqual(losQueCayeronAdemas({ caidos: ['a'], soloSuCaso: true }, 'a'), { colaterales: null, colateralesNombres: null });
  assert.deepEqual(avisoDeColaterales({ colaterales: 0, vivas: 5 }), []);
  assert.match(avisoDeColaterales({ colaterales: 0, vivas: 5, sinMirarElResto: 5 }).join('\n'), /En 5 de las 5 vivas.*NO SE MIDIÓ/);
  const [cuenta, sinMedir] = avisoDeColaterales({ colaterales: 2, vivas: 5, sinMirarElResto: 3 });
  assert.match(cuenta, /^ℹ 2 test\(s\).* en las 2 vivas que corrieron el fichero entero/);
  assert.match(sinMedir, /En 3 de las 5 vivas/);
});

test('SCRUM-2069h · la línea del coste dice las pasadas que hizo de verdad', () => {
  const linea = (d) => guardsCaros([{ guard: 'g', mutaciones: 5, inicioS: 0, ...d }], 100)[1];
  assert.match(linea({ pasadas: 8 }), /5 mutaciones en 8 pasadas, ~12\.5 s/);
  assert.match(linea({}), /5 mutaciones \+ la limpia, ~16\.7 s/);
});

// ── Y con node:test de verdad: `correr()` en un proceso aparte, como scrum1339s (un `run()` anidado no corre nada).
const RARO = 'raro · (a|b) [c]* {2} «x» "y" \\d /z/ $1 ^ ¿? 🔴 cuesta 3.5 €';
const COBAYA = `import test from 'node:test';
import assert from 'node:assert/strict';
let preparado = false;
test('prepara', () => { preparado = true; });
test('necesita a otro', () => { assert.ok(preparado); });
test(${JSON.stringify(RARO)}, () => {});
test(${JSON.stringify(`${RARO} bis`)}, () => {});
test(${JSON.stringify(RARO.replace('3.5', '345'))}, () => {});
`;

test('SCRUM-2069h · con node:test de verdad, el filtro corre ESE caso y ninguno más', () => {
  const dir = temporal('scrum2069h-');
  const cobaya = path.join(dir, 'cobaya.test.mjs');
  fs.writeFileSync(cobaya, COBAYA);
  const sonda = path.join(dir, 'sonda.mjs');
  fs.writeFileSync(sonda, `import fs from 'node:fs';
const { correr, limpiaDelCasoVale } = await import(${JSON.stringify(META)});
const [cobaya, salida] = process.argv.slice(2);
const res = { entera: await correr(cobaya) };
for (const n of ${JSON.stringify(['prepara', 'necesita a otro', RARO, 'no existe'])}) {
  const r = await correr(cobaya, null, { soloEste: n });
  res[n] = { pasados: r.pasados, caidos: r.caidos, vale: limpiaDelCasoVale(r, n) };
}
fs.writeFileSync(salida, JSON.stringify(res));
`);
  const salida = path.join(dir, 'salida.json');
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(NODE_TEST|NODE_OPTIONS|FORCE_COLOR)/.test(k)));
  const p = spawnSync(process.execPath, [sonda, cobaya, salida], { cwd: RAIZ, env, encoding: 'utf8', timeout: 120000 });
  assert.equal(p.status, 0, `NO PUDE MIRAR: la sonda salió ${p.status}: ${String(p.stderr).slice(0, 400)}`);
  const r = JSON.parse(fs.readFileSync(salida, 'utf8'));
  assert.equal(r.entera.pasados.length, 5, 'CONTROL: entera, los cinco pasan');
  assert.equal(r.entera.tiempos.length, 5, 'CONTROL: y de los cinco se sabe lo que tardaron');
  assert.deepEqual(r.prepara, { pasados: ['prepara'], caidos: [], vale: true });
  assert.deepEqual(r[RARO], { pasados: [RARO], caidos: [], vale: true }, '🔴 el nombre con signos no casa sólo consigo mismo');
  assert.deepEqual(r['necesita a otro'], { pasados: [], caidos: ['necesita a otro'], vale: false });
  assert.equal(r['no existe'].vale, false, `🔴 cero casos se da por verde: ${JSON.stringify(r['no existe'])}`);
  assert.ok(!r['no existe'].pasados.includes('no existe'));
  assert.ok(patronDelCaso(RARO).test(RARO) && !patronDelCaso(RARO).test(`${RARO} bis`));
});
