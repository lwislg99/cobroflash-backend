// SCRUM-1637j · los esqueletos de carga (`api.js`), Proveedores y Facturas recibidas no meten estilos en línea por
// `innerHTML`: lo que decían vive en styles.css con el MISMO valor. La igualdad en pantalla la mide
// `docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs`; aquí se fija que las reglas y las clases no se separan.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leer = (f) => fs.readFileSync(path.join(RAIZ, 'public/dashboard/js', f), 'utf8');
const VISTAS = { prov: leer('providersView.js'), fr: leer('facturasRecibidasView.js') };
const API = leer('api.js');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.skeleton.skeleton-linea' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.skeleton-linea--b { width: 59%; }', a: '.skeleton-linea--b { width: 60%; }', cae: 'SCRUM-1637j ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.prov-modal > .modal-body { gap: 12px; }', a: '.prov-modal > .modal-body { gap: 14px; }', cae: 'SCRUM-1637j ①' },
  { fichero: 'public/dashboard/js/api.js', de: 'ANCHOS_ESQUELETO_FILA[(r + c) % 4]', a: 'ANCHOS_ESQUELETO_FILA[c % 4]', cae: 'SCRUM-1637j ②' },
  { fichero: 'public/dashboard/js/api.js', de: 'ANCHOS_ESQUELETO_TARJETA[i % 3]', a: 'ANCHOS_ESQUELETO_TARJETA[i % 4]', cae: 'SCRUM-1637j ②' },
  { fichero: 'public/dashboard/js/providersView.js', de: '<div class="prov-botones">', a: '<div style="display:flex">', cae: 'SCRUM-1637j ③' },
  { fichero: 'public/dashboard/js/facturasRecibidasView.js', de: "'data-card-toolbar fr-periodo'", a: "'data-card-toolbar'", cae: 'SCRUM-1637j ③' },
];

// Lo que decía el `style="…"` de cada sitio, leído en origin/main 281639e6c antes de quitarlo.
const REGLAS = [
  ['.skeleton.skeleton-linea', 'display:block;height:12px'],
  ['.skeleton-linea--a', 'width:45%'],
  ['.skeleton-linea--b', 'width:59%'],
  ['.skeleton-linea--c', 'width:73%'],
  ['.skeleton-linea--d', 'width:87%'],
  ['.customers-card.skeleton-tarjeta', 'display:flex;flex-direction:column;gap:10px'],
  ['.skeleton-tarjeta > .skeleton', 'display:block;height:11px'],
  ['.skeleton-tarjeta > .skeleton:first-child', 'height:14px'],
  ['.skeleton-tarjeta--a > .skeleton', 'width:72%'],
  ['.skeleton-tarjeta--a > .skeleton:first-child', 'width:40%'],
  ['.skeleton-tarjeta--b > .skeleton', 'width:90%'],
  ['.skeleton-tarjeta--b > .skeleton:first-child', 'width:58%'],
  ['.skeleton-tarjeta--c > .skeleton', 'width:92%'],
  ['.skeleton-tarjeta--c > .skeleton:first-child', 'width:76%'],
  ['.data-card-header .prov-titulo', 'margin:0;font-size:16px;font-weight:700;color:var(--neutral-900)'],
  ['.data-card-header .prov-nota', 'margin:2px 0 0;color:var(--neutral-400);font-size:12.5px'],
  ['.modal-overlay .modal.prov-modal', 'max-width:520px'],
  ['.prov-modal > .modal-body', 'gap:12px'],
  ['.prov-botones', 'display:flex;gap:8px;justify-content:flex-end;margin-top:10px'],
  ['.table th.prov-col-id', 'width:60px'],
  ['.table th.prov-col-telefono', 'width:160px'],
  ['.table th.prov-col-email', 'width:220px'],
  ['.table th.prov-col-activo', 'width:110px'],
  ['.table th.prov-col-acciones', 'width:210px'],
  ['.fr-periodo > div > label', 'display:block;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);margin-bottom:4px'],
  ['.fr-periodo > div > .input', 'width:auto'],
];
const normal = (d) => d.split(';').map((x) => x.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';');
const HOJA = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), dice: normal(m[2]) }));

// Las dos funciones de api.js, corridas con un contenedor que solo guarda su innerHTML.
function esqueleto(nombre, constante, ...args) {
  const desde = API.indexOf(`const ${constante} =`);
  const hasta = API.indexOf('\n}\n', API.indexOf(`function ${nombre}(`));
  assert.ok(desde > 0 && hasta > desde, `🔴 CIEGO: no encuentro ${nombre} en api.js`);
  const caja = { innerHTML: '' };
  vm.runInNewContext(`${API.slice(desde, hasta + 2)}\n${nombre}(caja, ...args);`, { caja, args });
  return caja.innerHTML;
}

test('SCRUM-1637j ① · cada estilo que iba en línea está en styles.css con el mismo valor', () => {
  for (const [selector, declaraciones] of REGLAS) {
    const dicen = HOJA.filter((r) => r.selector === selector).map((r) => r.dice);
    assert.ok(dicen.includes(declaraciones), `🔴 ${selector} no dice lo que decía su style en línea: ${JSON.stringify(dicen)}`);
  }
});

test('SCRUM-1637j ② · los esqueletos reparten los mismos anchos que antes y no llevan ningún style', () => {
  const filas = esqueleto('uiSkeletonRows', 'ANCHOS_ESQUELETO_FILA', 5, 3);
  const tarjetas = esqueleto('uiSkeletonCards', 'ANCHOS_ESQUELETO_TARJETA', 4);
  assert.doesNotMatch(filas + tarjetas, /style=/);
  assert.equal([...filas.matchAll(/skeleton skeleton-linea skeleton-linea--(\w)/g)].map((m) => m[1]).join(''), 'abcda' + 'bcdab' + 'cdabc');
  assert.equal([...tarjetas.matchAll(/customers-card skeleton-tarjeta skeleton-tarjeta--(\w+)/g)].map((m) => m[1]).join(''), 'abca');
  assert.equal(tarjetas.match(/<span class="skeleton"[^>]*><\/span>/g).length, 8);
});

test('SCRUM-1637j ③ · Proveedores y Facturas recibidas: ningún style en línea y ninguna clase suelta', () => {
  for (const [prefijo, js] of Object.entries(VISTAS)) {
    assert.deepEqual(js.split('\n').filter((l) => l.includes('style="')).map((l) => l.trim()), [], '🔴 la política estricta no lo pinta');
    const clases = new Set(REGLAS.flatMap(([s]) => [...s.matchAll(new RegExp(`\\.(${prefijo}-[\\w-]+)`, 'g'))].map((m) => m[1])));
    assert.ok(clases.size >= 1, `🔴 CIEGO: ninguna clase ${prefijo}- que buscar`);
    assert.deepEqual([...clases].filter((c) => !new RegExp(`["'\\s]${c}["'\\s]`).test(js)), [], '🔴 la hoja viste clases que la vista ya no pone');
  }
});
