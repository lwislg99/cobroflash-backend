// tests/scrum2061b-qa-contador-sin-cero.test.mjs — SCRUM-2061 (punto 7, SCRUM-2061b)
//
// La demo de QA autónomo (`public/consultoria/qa-autonomo/`) decía «0 pruebas por dispositivo» a quien leía la
// página sin ejecutar el guion (el robot que audita la web, un buscador, la vista previa de un enlace): el HTML
// traía un «0» de relleno que solo `qa.js` sustituía por la cifra de verdad. En una herramienta de calidad, un
// contador a cero parece un dato sin rellenar.
//
//   ① el contador del HTML (`#ini-total`) ya trae la cifra real: el número de pruebas de la lista `PRUEBAS` de
//     `qa.js`, que es de donde la saca el guion. Ni «0» ni vacío mientras la lista tenga pruebas.
//   ② el guion la reescribe desde esos mismos datos y, si la lista se quedara vacía, oculta la frase entera
//     (`#ini-total-txt`) en vez de pintar «0 pruebas por dispositivo».
//
// Lee los ficheros; no ejecuta la página (eso es el banco de docs/master/SCRUM-2061.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const HTML = 'public/consultoria/qa-autonomo/index.html';
const JS = 'public/consultoria/qa-autonomo/qa.js';

// Las del meta-guard (`scripts/meta-guard-mutaciones.mjs`).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // vuelve el «0» de relleno al HTML
    fichero: 'public/consultoria/qa-autonomo/index.html',
    de: '<span id="ini-total">16</span>',
    a: '<span id="ini-total">0</span>',
    cae: 'SCRUM-2061b · ① el contador del HTML trae la cifra real de PRUEBAS, ni 0 ni vacío',
  },
  {
    // el guion deja de ocultar la frase cuando no hay pruebas
    fichero: 'public/consultoria/qa-autonomo/qa.js',
    de: "$('ini-total-txt').hidden = !total;",
    a: '',
    cae: 'SCRUM-2061b · ② el guion reescribe el contador desde PRUEBAS y oculta la frase si no hay ninguna',
  },
];

/** Cuántas pruebas tiene la lista `PRUEBAS` de qa.js (cada una es un objeto con su `id`). null si no la encuentra. */
export function cuentaPruebas(js) {
  const m = /var PRUEBAS = \[([\s\S]*?)\n {2}\];/.exec(js);
  if (!m) return null;
  return (m[1].match(/\{\s*id:\s*'[^']+'/g) || []).length;
}
/** El texto del contador del HTML, o null si no está. */
export function textoContador(html) {
  const m = /<span\b[^>]*\bid="ini-total"[^>]*>([^<]*)<\/span>/.exec(html);
  return m ? m[1].trim() : null;
}

test('SCRUM-2061b · control positivo: los lectores encuentran lo que buscan, y cazan el «0»', () => {
  assert.equal(cuentaPruebas("  var PRUEBAS = [\n    { id: 'a', t: 'x' },\n    { id: 'b', t: 'y' }\n  ];\n"), 2);
  assert.equal(cuentaPruebas('var OTRA = [];'), null, 'sin la lista no hay cuenta (no se lee como 0)');
  assert.equal(textoContador('<span id="ini-total">0</span>'), '0');
  assert.equal(textoContador('<p>nada</p>'), null);
});

test('SCRUM-2061b · ① el contador del HTML trae la cifra real de PRUEBAS, ni 0 ni vacío', () => {
  const n = cuentaPruebas(leer(JS));
  assert.ok(n !== null, `no encuentro la lista PRUEBAS en ${JS}: NO PUDE MIRAR, no es «0 pruebas»`);
  assert.ok(n > 0, 'la lista PRUEBAS está vacía: entonces la frase tiene que ir oculta en el HTML, no con un número');
  const t = textoContador(leer(HTML));
  assert.ok(t !== null, `no encuentro #ini-total en ${HTML}`);
  assert.notEqual(t, '', '#ini-total está vacío');
  assert.notEqual(t, '0', '#ini-total dice «0» con la demo llena de pruebas');
  assert.equal(t, String(n), `#ini-total dice «${t}» y la lista PRUEBAS tiene ${n}`);
});

test('SCRUM-2061b · ② el guion reescribe el contador desde PRUEBAS y oculta la frase si no hay ninguna', () => {
  const js = leer(JS);
  assert.match(js, /var total = PRUEBAS\.length;\s*(?:\/\/[^\n]*\n\s*)*\$\('ini-total'\)\.textContent = String\(total\);/,
    'el contador sale de PRUEBAS.length');
  assert.ok(js.includes("$('ini-total-txt').hidden = !total;"), 'sin pruebas, la frase se oculta');
  assert.match(leer(HTML), /<span\b[^>]*\bid="ini-total-txt"[^>]*>[^<]*<span\b[^>]*\bid="ini-total"[^>]*>/, 'la frase que se oculta envuelve al contador');
});
