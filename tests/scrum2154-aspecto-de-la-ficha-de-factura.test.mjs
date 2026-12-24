// tests/scrum2154-aspecto-de-la-ficha-de-factura.test.mjs — SCRUM-2154 ⑤
//
// El aspecto nuevo de la ficha de FACTURA es sólo suyo y no esconde ninguna acción:
//   · la vista pinta `.detail-page--factura` y ninguna otra ficha la pinta;
//   · todas las reglas del bloque cuelgan de una clase que sólo escribe esta vista: el presupuesto no cambia;
//   · lo único que la hoja oculta es el número repetido, que ya está en el título.
// Cómo se ve, en sus estados y anchos: `node scripts/capturas-2154-factura.mjs <carpeta>`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = path.join(RAIZ, 'public/dashboard/js');
const VISTA = 'invoiceDetailView.js';
const PROPIAS = ['detail-page--factura', 'factura-lateral', 'factura-resumen', 'factura-conceptos', 'factura-observaciones', 'factura-importe', 'factura-distintivos'];

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "'detail-page detail-page--factura'", a: "'detail-page'", cae: 'SCRUM-2154 · sólo la ficha de factura escribe las clases del aspecto nuevo' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--factura .detail-next { border-top-color', a: '.detail-next { border-top-color', cae: 'SCRUM-2154 · cada regla del bloque cuelga de la ficha de factura' },
  { fichero: 'public/dashboard/css/styles.css', de: '.detail-page--factura .detail-situacion { font-size: 15px;', a: '.detail-page--factura .detail-situacion { display: none; font-size: 15px;', cae: 'SCRUM-2154 · la hoja sólo oculta el número repetido' },
];

function reglasDelBloque() {
  const hoja = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8');
  const a = hoja.indexOf('/* ── SCRUM-2154 ⑤');
  const b = hoja.indexOf('/* fin de SCRUM-2154 ⑤ */');
  assert.ok(a > 0 && b > a, '🔴 CIEGO: no encuentro el bloque de SCRUM-2154 en styles.css');
  let css = '';
  for (let i = a; i < b;) {
    if (hoja.startsWith('/*', i)) i = hoja.indexOf('*/', i + 2) + 2;
    else css += hoja[i++];
  }
  const reglas = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), cuerpo: m[2].trim() }));
  assert.ok(reglas.length >= 40, `🔴 CIEGO: sólo veo ${reglas.length} reglas en el bloque`);
  return reglas;
}

test('SCRUM-2154 · sólo la ficha de factura escribe las clases del aspecto nuevo', () => {
  const ficheros = fs.readdirSync(JS).filter((f) => f.endsWith('.js'));
  assert.ok(ficheros.length > 50, `🔴 CIEGO: sólo ${ficheros.length} ficheros`);
  for (const clase of PROPIAS) {
    const re = new RegExp(`(?<![\\w-])${clase}(?![\\w-])`);
    const escriben = ficheros.filter((f) => re.test(fs.readFileSync(path.join(JS, f), 'utf8')));
    assert.deepEqual(escriben, [VISTA], `🔴 «${clase}» la escriben ${JSON.stringify(escriben)}`);
  }
});

test('SCRUM-2154 · cada regla del bloque cuelga de la ficha de factura', () => {
  const sueltas = reglasDelBloque().map((r) => r.selector)
    .filter((s) => !PROPIAS.some((c) => s.startsWith(`.${c}`)));
  assert.deepEqual(sueltas, [], '🔴 una regla sin ancla cambiaría también el presupuesto, el gasto o el parte');
});

test('SCRUM-2154 · la hoja sólo oculta el número repetido', () => {
  const ocultan = reglasDelBloque().filter((r) => /display:\s*none|visibility:\s*hidden|opacity:\s*0/.test(r.cuerpo)).map((r) => r.selector);
  assert.deepEqual(ocultan, ['.detail-page--factura .j1-fac-numero'], '🔴 el aspecto no puede esconder nada más: ni un dato ni una acción');
});
