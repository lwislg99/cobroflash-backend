// SCRUM-1637h · las tarjetas de «Resumen» del Inicio caben siempre: un importe largo no empuja la suya fuera de la pantalla.
//
// En una rejilla, la columna mide como mínimo su contenido más ancho, y el importe no se parte. La medida en pantalla (320 a
// 1920, importes de dos a ocho cifras) está en docs/master/SCRUM-1637.md; aquí se fija lo que la sostiene.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '#kpi-grid > .kpi-card' });
const JS = leerFuente(path.join(RAIZ, 'public/dashboard/js/homeView.js'), { ancla: 'function renderKpis' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '#kpi-grid { display: flex; flex-wrap: wrap; }', a: '#kpi-grid { display: flex; }', cae: 'SCRUM-1637h ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '  #kpi-grid > .kpi-card { flex: 1 1 calc(50% - 7px); }', a: '  #kpi-grid > .kpi-card { flex: 1 1 calc(50% - 7px); min-width: 0; }', cae: 'SCRUM-1637h ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '#kpi-grid .kpi-value { white-space: nowrap; }', a: '', cae: 'SCRUM-1637h ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '  #kpi-grid > .kpi-card { flex: 1 1 calc(50% - 7px); }', a: '  #kpi-grid > .kpi-card { flex: 1 1 50%; }', cae: 'SCRUM-1637h ②' },
  { fichero: 'public/dashboard/js/homeView.js', de: '<div class="kpi-grid" id="kpi-grid">', a: '<div class="kpi-grid" id="kpi-resumen">', cae: 'SCRUM-1637h ③' },
];

const reglas = (selector) => [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim().endsWith(selector)).map((m) => m[2].trim());

test('SCRUM-1637h ① · la tarjeta que no cabe baja de renglón y su importe no se parte ni se encoge', () => {
  assert.deepEqual(reglas('#kpi-grid'), ['display: flex; flex-wrap: wrap;'], '🔴 en rejilla o en una sola fila, el importe más ancho saca su tarjeta de la pantalla');
  assert.ok(reglas('#kpi-grid .kpi-value').includes('white-space: nowrap;'), '🔴 el signo menos se queda solo en un renglón');
  const tarjeta = reglas('#kpi-grid > .kpi-card');
  assert.equal(tarjeta.length, 3, `🔴 CIEGO: se esperaban tres reglas y hay ${tarjeta.length}`);
  assert.deepEqual(tarjeta.filter((d) => /min-width|max-width|overflow/.test(d)), [], '🔴 con un tope de ancho, el importe se sale de su tarjeta');
});

test('SCRUM-1637h ② · en el móvil van de dos en dos: media fila menos medio hueco', () => {
  const hueco = Number((reglas('\n.kpi-grid')[0] || reglas('.kpi-grid')[0]).match(/gap: (\d+)px/)[1]);
  assert.ok(reglas('#kpi-grid > .kpi-card').includes(`flex: 1 1 calc(50% - ${hueco / 2}px);`), '🔴 con el hueco no caben dos y todas ocupan la fila entera');
});

test('SCRUM-1637h ③ · el Inicio sigue pintando esa caja y esas tarjetas', () => {
  assert.ok(JS.includes('id="kpi-grid"') && /class="kpi-card"/.test(JS) && /class="kpi-value"/.test(JS), '🔴 la hoja viste una caja que el Inicio ya no pone');
});
