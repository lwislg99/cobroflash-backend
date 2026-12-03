// tests/scrum1923-telefono-de-reloj.test.mjs — SCRUM-1923 · un teléfono de prueba hecho con el reloj
// tiene SIEMPRE 11 cifras.
//
// El rojo de `scrum50-bot-albaranes` en el run de main 47118891305 (3-dic-2026, 13:53:20Z) no fue carga
// ni carrera: el teléfono del cliente era `34600` + el resto de `Date.now()` entre un millón, SIN
// rellenar. 13:53:20Z es el segundo de época 1796306000, múltiplo de 1000: el resto salió de dos cifras,
// el número quedó en 7, `normalizePhone` (8-15 cifras) lo dio por vacío y el webhook calló. El mismo
// patrón estaba en 21 ficheros de `tests/`. La salida vive en `tests/_telefono-por-reloj.mjs`.
//
//   ① la función: para TODO resto posible del reloj, 11 cifras, en el rango de prueba de SCRUM-262, y
//      `normalizePhone` lo deja igual. Y el control: con el instante del rojo, la fórmula vieja da ''.
//   ② el guard: ningún fichero de `tests/` construye un número con un resto del reloj a pelo
//      (comentarios fuera, A23 ②). Con su población, su suelo y su control positivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { telefonoPorReloj, BLOQUE_DE_RELOJ } from './_telefono-por-reloj.mjs';
import { esTelefonoDePrueba } from '../scripts/_telefonos-prueba.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { normalizePhone } = await import('../dist/core/utils/utils.js');

/** El instante del rojo: 2026-12-03T13:53:20.042Z (el ms es ilustrativo; cualquiera < 100 da lo mismo). */
const INSTANTE_DEL_ROJO = 1796306000042;

test('SCRUM-1923 · ① control: con el instante del rojo, la fórmula vieja da un número que normalizePhone tira', () => {
  assert.equal(INSTANTE_DEL_ROJO % 1000, 42);
  assert.equal(new Date(INSTANTE_DEL_ROJO).toISOString(), '2026-12-03T13:53:20.042Z');
  // La fórmula vieja se COMPONE: escrita como plantilla, la cazaría el guard ② de este mismo fichero.
  const viejo = '34600' + String(INSTANTE_DEL_ROJO % 1000000);
  assert.equal(viejo, '3460042', 'la fórmula vieja, en el instante del rojo');
  assert.equal(normalizePhone(viejo), '', '🔴 CIEGO: normalizePhone ya acepta 7 cifras; este control no prueba nada');
  const nuevo = telefonoPorReloj(0, INSTANTE_DEL_ROJO);
  assert.equal(nuevo, '34090000042');
  assert.equal(normalizePhone(nuevo), nuevo);
});

test('SCRUM-1923 · ① para TODO resto del reloj y todo carril: 11 cifras, rango de prueba, normalizePhone no lo toca', () => {
  let vistos = 0;
  const unicos = new Set();
  for (let carril = 0; carril <= 9; carril++) {
    // Exhaustivo en el carril 0 (el millón de restos); en los demás, los bordes que el defecto mordía.
    const restos = carril === 0
      ? { length: 1_000_000, at: (i) => i }
      : { length: 2_000, at: (i) => (i < 1_000 ? i : 999_000 + (i - 1_000)) };
    for (let i = 0; i < restos.length; i++) {
      const n = 1796306000000 + restos.at(i);
      const t = telefonoPorReloj(carril, n);
      if (t.length !== 11 || !esTelefonoDePrueba(t) || normalizePhone(t) !== t) {
        assert.fail(`🔴 carril ${carril}, n ${n} → «${t}» (normalizePhone «${normalizePhone(t)}»)`);
      }
      unicos.add(t);
      vistos++;
    }
  }
  assert.equal(vistos, 1_000_000 + 9 * 2_000, '🔴 NO PUDE MIRAR: no recorrí los restos que dije');
  assert.equal(unicos.size, vistos, '🔴 dos restos distintos dan el mismo teléfono');
  assert.equal(telefonoPorReloj(9, 999_999), '340' + String(BLOQUE_DE_RELOJ + 9_999_999), 'el último del bloque');
  assert.equal(telefonoPorReloj(9, 999_999), '34099999999');
  assert.throws(() => telefonoPorReloj(10, 1), /carril/);
  assert.throws(() => telefonoPorReloj(0, -1), /entero/);
});

// Las mutaciones, para el meta-guard: la vuelta a la fórmula del rojo y un guard que no mira nada.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'tests/_telefono-por-reloj.mjs',
    de: '  return telefonoDePrueba(BLOQUE_DE_RELOJ + carril * 1_000_000 + (n % 1_000_000));',
    a: "  return '34600' + (n % 1_000_000);",
    cae: 'SCRUM-1923 · ① para TODO resto del reloj',
  },
  {
    fichero: 'tests/scrum1923-telefono-de-reloj.test.mjs',
    de: '  return hallados;\n}',
    a: '  return [];\n}',
    cae: 'SCRUM-1923 · ② control positivo',
  },
];

// ── ② el guard ────────────────────────────────────────────────────────────────────────────────

/** Una plantilla que empieza por cifras y mete un RESTO (`%`) en un hueco: el número cambia de largo con el reloj. */
const NUMERO_CON_RESTO = /`\d+(?:\$\{[^}`]*\})*\$\{[^}`]*%[^}`]*\}/;

/** Quita comentarios `//` de fin de línea y bloques `/* … *\/`, por líneas (A23 ②③). No entiende cadenas
 *  con `//` dentro: aquí sólo hace falta que una plantilla de código siga y un comentario se vaya. */
function sinComentarios(texto) {
  const sinBloques = texto.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  return sinBloques.split(/\r?\n/).map((l) => l.replace(/(^|[^:'"`\\])\/\/.*$/, '$1'));
}

export function censar(ficheros) {
  const hallados = [];
  for (const f of ficheros) {
    sinComentarios(fs.readFileSync(f, 'utf8')).forEach((l, i) => {
      if (NUMERO_CON_RESTO.test(l)) hallados.push(`${path.relative(RAIZ, f).split(path.sep).join('/')}:${i + 1}: ${l.trim().slice(0, 120)}`);
    });
  }
  return hallados;
}

const ficherosDeTests = () => fs.readdirSync(path.join(RAIZ, 'tests'))
  .filter((f) => f.endsWith('.mjs'))
  .map((f) => path.join(RAIZ, 'tests', f));

test('SCRUM-1923 · ② ningún fichero de tests/ fabrica un número con un resto del reloj sin rellenar', (t) => {
  const ficheros = ficherosDeTests();
  assert.ok(ficheros.length >= 1500, `🔴 NO PUDE MIRAR: sólo ${ficheros.length} ficheros en tests/`);
  assert.ok(ficheros.some((f) => f.endsWith('scrum50-bot-albaranes.test.mjs')), '🔴 CIEGO: no veo el fichero del rojo');
  const hallados = censar(ficheros);
  t.diagnostic(`SCRUM-1923 · población: ${ficheros.length} ficheros .mjs de tests/ · hallados ${hallados.length}`);
  assert.deepEqual(hallados, [],
    '🔴 un número de prueba hecho con un RESTO del reloj cambia de largo con la hora (SCRUM-1923):\n  '
    + hallados.join('\n  ')
    + '\n  Usa telefonoPorReloj(carril, stamp) de tests/_telefono-por-reloj.mjs: 11 cifras siempre, en el rango de prueba.');
});

test('SCRUM-1923 · ② control positivo: el guard caza la forma del rojo; y no caza la buena ni un comentario', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `yaqu-1923-${process.pid}-`));
  try {
    const malo = path.join(dir, 'malo.test.mjs');
    const bueno = path.join(dir, 'bueno.test.mjs');
    // Se COMPONEN por piezas y con comillas simples: escrita entera (o dentro de una plantilla), la forma
    // prohibida haría caer el guard sobre este mismo fichero, que vive en tests/ (medido: así cayó).
    const B = '`';
    const hueco = (dentro) => '$' + '{' + dentro + '}';
    fs.writeFileSync(malo, [
      'const phone = ' + B + '34600' + hueco('stamp % 1000000') + B + ';',
      'x({ phone: ' + B + '3460' + hueco("tag === 'A' ? 5 : 6") + hueco('stamp % 1000000') + B + ' });',
      '',
    ].join('\n'));
    fs.writeFileSync(bueno, [
      'const phone = telefonoPorReloj(0, stamp);',
      '// antes: ' + B + '34600' + hueco('stamp % 1000000') + B,
      'const correo = ' + B + 'qa-' + hueco('stamp') + '@test.local' + B + ';',
      'const numero = ' + B + '2026-QA-' + hueco('stamp % 1000') + B + ';',
      '',
    ].join('\n'));
    assert.equal(censar([malo]).length, 2, `🔴 el guard no caza la forma del rojo: ${JSON.stringify(censar([malo]))}`);
    assert.deepEqual(censar([bueno]), [], '🔴 el guard grita sobre lo legítimo');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
