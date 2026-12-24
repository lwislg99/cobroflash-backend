// SCRUM-1637c · la ficha del parte no lleva `style="…"`: cada declaración vive en styles.css con el MISMO valor.
//
// La política CSP estricta no pinta un estilo en línea metido por `innerHTML`. Que no quede ninguno lo cuenta el
// trinquete de SCRUM-1773; aquí se fija la otra mitad: que lo que estaba en línea sigue pintándose igual. La igualdad
// en pantalla (píxeles y estilos calculados) la mide `docs/master/evidencias/SCRUM-1637/banco-parte-sin-estilos.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const JS = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/parteDetailView.js'), 'utf8');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.parte-bloque th.parte-col-unds' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.parte-bloque td.parte-sin-lineas { padding: 6px 0;', a: '.parte-bloque td.parte-sin-lineas { padding: 7px 0;', cae: 'SCRUM-1637c ①' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '<ul class="parte-propuesta-lista">\' +\n        suyas', a: '<ul>\' +\n        suyas', cae: 'SCRUM-1637c ②' },
];

// Lo que decía el `style="…"` de cada sitio, medido en origin/main d3c56dfb6 antes de quitarlo.
const REGLAS = [
  ['.parte-no-dictado', 'display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin-top:4px;min-width:0;max-width:100%'],
  ['.parte-no-dictado-texto', 'flex:1 1 12em;min-width:0;font-size:12px;color:var(--ink);overflow-wrap:anywhere;word-break:break-word'],
  ['.parte-bloque .parte-lineas', 'width:100%;border-collapse:collapse;font-size:14px'],
  ['.parte-bloque td.parte-sin-lineas', 'padding:6px 0;color:var(--muted)'],
  ['fieldset.parte-tipo', 'border:0;padding:0;margin:0 0 14px'],
  ['.parte-salida-trabajo', 'margin:12px 0'],
  ['.parte-salida-trabajo > .btn', 'width:100%'],
  ['.parte-falta-cantidad', 'font-size:12px;color:var(--muted);font-style:normal'],
  ['.parte-propuesta-vacia', 'font-size:14px;color:var(--muted)'],
  ['.parte-propuesta-titulo', 'margin:12px 0 4px;font-size:13px;color:var(--muted)'],
  ['.parte-propuesta-lista', 'list-style:none;margin:0;padding:0'],
  ['.parte-propuesta-linea', 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)'],
  ['.parte-propuesta-linea input[data-propuesta-unds]', 'width:72px'],
  ['.parte-propuesta-linea .parte-linea-desc', 'flex:1;min-width:160px;font-size:14px'],
  ['.parte-propuesta-linea > .parte-tipo', 'flex-basis:100%;margin:0'],
  ['[data-parte-dictado] [data-propuesta-confirmar]', 'width:100%;margin-top:10px'],
];
const normal = (d) => d.split(';').map((x) => x.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';');
const reglasDe = (selector) => [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === selector).map((m) => normal(m[2]));

test('SCRUM-1637c ① · cada estilo que iba en línea está en styles.css con el mismo valor', () => {
  for (const [selector, declaraciones] of REGLAS) {
    assert.deepEqual(reglasDe(selector), [declaraciones], `🔴 ${selector} no dice lo que decía su style en línea`);
  }
});

test('SCRUM-1637c ② · la vista pone cada clase tantas veces como tenía estilo', () => {
  const veces = {
    'parte-no-dictado': 1, 'parte-no-dictado-texto': 1, 'parte-lineas': 1, 'parte-sin-lineas': 1, 'parte-salida-trabajo': 1,
    'parte-falta-cantidad': 1, 'parte-propuesta-vacia': 1, 'parte-propuesta-titulo': 2, 'parte-propuesta-lista': 2, 'parte-propuesta-linea': 1,
  };
  for (const [clase, n] of Object.entries(veces)) {
    assert.equal(JS.split(`class="${clase}"`).length - 1, n, `🔴 class="${clase}" no está ${n} vez/veces en la vista`);
  }
});
