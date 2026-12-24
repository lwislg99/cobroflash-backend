// tests/scrum1439c-total-a-la-vista.test.mjs — SCRUM-1439 · en el móvil, base, IVA y total se ven sin bajar
//
// Con cliente nuevo sale el teléfono y el «TOTAL» del presupuesto rápido quedaba tapado por «Enviar por WhatsApp».
//
// Es un guard sobre el FUENTE de `styles.css`: no dibuja nada. La medida de verdad, con navegador y en cinco ventanas,
// es `scripts/capturas-1439c-total-a-la-vista.mjs`. Esto impide que alguien quite la regla sin enterarse.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: 'position: sticky; bottom: 0; z-index: 1;\n    display: flex; flex-flow: row wrap;', a: 'display: flex; flex-flow: row wrap;',
    cae: 'SCRUM-1439c · la cuenta se queda pegada encima de los botones' },
  { fichero: 'public/dashboard/css/styles.css', de: 'min-height: 0; overflow-y: auto; padding-bottom: 0;', a: 'min-height: 0; padding-bottom: 0;',
    cae: 'SCRUM-1439c · se desplaza el cuerpo, y no la hoja con el pie dentro' },
  { fichero: 'public/dashboard/css/styles.css', de: '.qq-totales:not([hidden]) {', a: '.qq-totales {',
    cae: 'SCRUM-1439c · en «3 opciones» la cuenta única sigue oculta' },
];

const MEDIA = '@media (max-width: 639px) and (min-height: 560px) {';
/** Las reglas de ese bloque: selector → declaraciones. */
function reglas() {
  const desde = css.indexOf(MEDIA);
  assert.ok(desde >= 0, '🔴 CIEGO: no encuentro el bloque de móvil de la cuenta');
  let i = desde + MEDIA.length, hondo = 1;
  while (hondo && i < css.length) { if (css[i] === '{') hondo++; if (css[i] === '}') hondo--; i++; }
  const mapa = {};
  for (const [, sel, cuerpo] of css.slice(desde + MEDIA.length, i - 1).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    mapa[sel.trim()] = Object.fromEntries(cuerpo.split(';').filter((d) => d.includes(':')).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]));
  }
  return mapa;
}
const cuenta = () => Object.entries(reglas()).find(([s]) => /^\.qq-totales(:not\(\[hidden\]\))?$/.test(s));

test('SCRUM-1439c · la cuenta se queda pegada encima de los botones', () => {
  const [, d] = cuenta();
  assert.equal(d.position, 'sticky');
  assert.equal(d.bottom, '0');
  assert.equal(d.background, '#fff', '🔴 sin fondo opaco, lo que pasa por detrás se lee encima de las cifras');
});

test('SCRUM-1439c · se desplaza el cuerpo, y no la hoja con el pie dentro', () => {
  const r = reglas();
  assert.equal(r['.qq-modal'].overflow, 'hidden');
  const cuerpo = r['.qq-modal > .qq-modal-body'];
  assert.deepEqual([cuerpo['overflow-y'], cuerpo['min-height']], ['auto', '0'], '🔴 sin esto no se puede bajar a las condiciones de pago');
});

test('SCRUM-1439c · en «3 opciones» la cuenta única sigue oculta', () => {
  assert.equal(cuenta()[0], '.qq-totales:not([hidden])', '🔴 un `display` a secas vuelve a enseñar lo que lleva `hidden`');
});
