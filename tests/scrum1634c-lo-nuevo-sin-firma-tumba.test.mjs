// tests/scrum1634c-lo-nuevo-sin-firma-tumba.test.mjs — SCRUM-1634c
//
// Un texto visible NUEVO, sin marca y sin firma, tumba. «Nuevo» es que el punto de partida de la rama no lo tenía
// en ningún fichero: mover, copiar o reindentar no cae. Lo viejo no cae: se cuenta y se imprime.
// Qué se mira y qué no, en la cabecera de `_textos-sin-firma.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { baseDeLaRama } from './_base-de-la-rama.mjs';
import { aprobacionesDeMicrocopy } from './_microcopy-aprobada.mjs';
import { ficherosDe, firmadorDe, nuevosSinFirma, quitaLosDelServidor, textosDe } from './_textos-sin-firma.mjs';
import { temporal } from './_temporal.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'tests/_textos-sin-firma.mjs',
    de: 'return ahora.filas.filter((q) => !q.marca && ',
    a: 'return ahora.filas.filter((q) => q.marca && ',
    cae: 'un texto nuevo sin firma cae por las cuatro vías',
  },
  {
    fichero: 'tests/_textos-sin-firma.mjs',
    de: 'new Set([...base.cadenas, ',
    a: 'new Set([',
    cae: 'un texto que estaba en una variable, y pasa a otra vía, no cae',
  },
  {
    fichero: 'tests/_textos-sin-firma.mjs',
    de: 'aprobaciones.filter((a) => a.aprobada).flatMap',
    a: 'aprobaciones.flatMap',
    cae: 'una ficha sin firma válida no libra',
  },
];

const js = (...lineas) => new Map([['public/a.js', lineas.join('\n')]]);
const NADA = textosDe(js('const x = 1;'));
const sinFirmas = () => false;
const caen = (ahora, base = NADA, firmado = sinFirmas) => nuevosSinFirma(textosDe(ahora), base, firmado).map((q) => q.t);

const comoSeFirma = (h) => [
  `${h.length} texto(s) nuevo(s) que ve el usuario, sin marca ni firma:`,
  ...h.map((q) => `  · ${q.f}${q.l ? `:${q.l}` : ''} (${q.via})\n      > ${q.t}`),
  '',
  'CÓMO SE FIRMA (regla 39): se le pasa el literal a quien puede aprobarlo, el fundador o el orquestador por',
  'delegación. Con su sí, que es un comentario de Jira, una de estas dos cosas en esta misma rama:',
  '  a) la ficha en `docs/microcopy/`, como dice su README. El texto va en ella tal como sale arriba, con su «> »;',
  '  b) en un .js, la marca en la línea del texto: // APROBADO por <quién>, SCRUM-<n> comentario <id>',
  'Un texto que se separa por una etiqueta (<strong>, <a>) se firma por trozos, los que salen arriba. ⟨·⟩ es un dato.',
  'Si el texto ya estaba, estaba escrito de otra forma: déjalo igual, o fírmalo.',
].join('\n');

test('SCRUM-1634c · 🔴 ningún texto nuevo de `public/` entra sin marca ni firma', (t) => {
  const t0 = Date.now();
  const base = baseDeLaRama(RAIZ);
  assert.ok(base, 'CIEGO: no resuelvo el punto de partida de la rama. En CI hace falta la historia completa y la rama principal.');
  const ahora = textosDe(ficherosDe(RAIZ));
  const antes = textosDe(ficherosDe(RAIZ, base.sha));
  // Un fichero que no se sabe leer no está limpio, y un barrido corto tampoco.
  assert.deepEqual(ahora.noParsean, [], 'CIEGO: hay .js de public/ que no sé leer');
  assert.deepEqual(antes.noParsean, [], `CIEGO: hay .js de public/ que no sé leer en ${base.sha}`);
  for (const [cual, x] of [['el árbol', ahora], ['la base', antes]]) {
    assert.ok(x.ficheros > 100 && x.filas.length > 2000, `CIEGO: en ${cual} solo leo ${x.ficheros} ficheros y ${x.filas.length} textos`);
  }
  const firmado = firmadorDe(aprobacionesDeMicrocopy());
  const nuevos = quitaLosDelServidor(RAIZ, base.sha, nuevosSinFirma(ahora, antes, firmado));
  const viejos = new Set(ahora.filas.filter((q) => !q.marca && !firmado(q.t)).map((q) => q.t)).size - new Set(nuevos.map((q) => q.t)).size;
  t.diagnostic(`base ${base.sha.slice(0, 12)} · ${ahora.ficheros} ficheros · ${ahora.filas.length} textos · `
    + `nuevos sin firma ${nuevos.length} · deuda vieja ${viejos} distintos (no tumba) · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  assert.equal(nuevos.length, 0, comoSeFirma(nuevos));
});

test('SCRUM-1634c · un texto nuevo sin firma cae por las cuatro vías', () => {
  assert.deepEqual(caen(js("const o = { titulo: 'Manda la factura ya' };")), ['Manda la factura ya']);
  assert.deepEqual(caen(js("b.textContent = si ? 'Manda la factura ya' : 'Todavía no';")), ['Manda la factura ya', 'Todavía no']);
  assert.deepEqual(caen(js('c.innerHTML = `<p title="Aviso nuevo">Hola ${n}, te toca</p>`;')), ['Aviso nuevo', 'Hola ⟨·⟩, te toca']);
  assert.deepEqual(caen(new Map([['public/a.html', '<h1>Cobra hoy</h1><!-- nota -->']])), ['Cobra hoy']);
  // La subcadena no libra: «Manda la factura» no es «Manda la factura ya».
  assert.deepEqual(caen(js("x({ a: 'Manda la factura ya' });"), textosDe(js("x({ a: 'Manda la factura' });"))), ['Manda la factura ya']);
});

test('SCRUM-1634c · mover o copiar código no cae', () => {
  const antes = textosDe(js("const o = { titulo: 'Manda la factura ya' };"));
  assert.deepEqual(caen(new Map([['public/otra/b.js', "\n\n  z.textContent = 'Manda la factura ya';"]]), antes), []);
  assert.deepEqual(caen(new Map([['public/b.html', '<p>\n  Manda la\n  factura ya</p>']]), antes), []);
});

test('SCRUM-1634c · un texto que estaba en una variable, y pasa a otra vía, no cae', () => {
  // El caso de los PR 3849 y 3952: main ya lo tenía, en un sitio que este censo no juzga.
  assert.deepEqual(caen(js("const o = { titulo: 'Nada con estos filtros' };"), textosDe(js("const h = '<b>' + (f ? 'Nada con estos filtros' : t);"))), []);
});

test('SCRUM-1634c · la marca al lado libra, y la firma de una ficha también', () => {
  assert.deepEqual(caen(js("const o = { titulo: 'Manda la factura ya' }; // APROBADO por el orquestador, SCRUM-1 comentario 2")), []);
  const firmado = firmadorDe([{ aprobada: true, literales: ['Manda la factura ya', 'Hola {nombre}, te toca'] }]);
  assert.deepEqual(caen(js('c.innerHTML = `<p>Hola ${n}, te toca</p><p>Manda la factura ya</p>`;'), NADA, firmado), []);
  assert.deepEqual(caen(js('c.innerHTML = `<p>Hola ${n}, no te toca</p>`;'), NADA, firmado), ['Hola ⟨·⟩, no te toca']);
});

test('SCRUM-1634c · una ficha sin firma válida no libra', () => {
  const firmado = firmadorDe([{ aprobada: false, literales: ['Manda la factura ya'] }]);
  assert.deepEqual(caen(js("const o = { titulo: 'Manda la factura ya' };"), NADA, firmado), ['Manda la factura ya']);
});

test('SCRUM-1634c · la base se lee del commit, no del disco, y lo que viene del servidor no es nuevo', () => {
  const dir = temporal('scrum1634c-');
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const escribe = (rel, c) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), c); };
  git('init', '-q', '-b', 'tronco');
  escribe('public/ñ/a.js', "x({ a: 'Texto de siempre' });\n");
  escribe('public/b.html', '<p>Otro de siempre</p>');
  escribe('public/vendor/c.js', "x({ a: 'De un tercero' });");
  escribe('src/m.ts', "export const m = 'Manda la factura ya'; // y aquí solo se nombra 'Cobra hoy'\n");
  git('add', '-A');
  git('-c', 'user.name=t', '-c', 'user.email=t@t.invalid', 'commit', '-q', '-m', 'base');
  const sha = git('rev-parse', 'HEAD');
  assert.deepEqual([...ficherosDe(dir, sha)].sort(), [...ficherosDe(dir)].sort());
  escribe('public/b.html', '<p>Manda la factura ya</p><p>Cobra hoy</p>');
  const h = nuevosSinFirma(textosDe(ficherosDe(dir)), textosDe(ficherosDe(dir, sha)), sinFirmas);
  assert.deepEqual(h.map((q) => q.t), ['Manda la factura ya', 'Cobra hoy']);
  assert.deepEqual(quitaLosDelServidor(dir, sha, h).map((q) => q.t), ['Cobra hoy'], 'un comentario no es tener el texto');
  assert.throws(() => ficherosDe(dir, 'f'.repeat(40)), 'un commit que no existe es CIEGO, no una base vacía');
});
