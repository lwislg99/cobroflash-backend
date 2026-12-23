// tests/scrum2125b-juzgar-estado-en-la-ficha.test.mjs — SCRUM-2125b
//
// El juicio de `scripts/guard-estado-en-la-ficha.mjs`, sin navegador, sobre medidas SINTÉTICAS con la forma
// de su `MEDIR`; y que las dos tablas de la ficha del cliente son tarjetas en el móvil, en el DOM del banco.
// QUÉ NO MIDE: el ancho. Eso lo mide el guard, en navegador, por `guards:visuales`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { soloCodigo } from './_solo-codigo.mjs';
import { juzgar } from '../scripts/guard-estado-en-la-ficha.mjs';

const VISTA = new URL('../public/dashboard/js/customerDetailView.js', import.meta.url);

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // ① ciego: la tabla puede desbordar su caja y nadie lo dice.
    fichero: 'scripts/guard-estado-en-la-ficha.mjs',
    de: 'if (m.caja.sobra > 0) h.push(',
    a: 'if (false) h.push(',
    cae: 'SCRUM-2125b · ① la tabla que desborda su caja sale como hallazgo',
  },
  { // ③ ciego: «Ver →» puede quedar fuera de la vista y nadie lo dice.
    fichero: 'scripts/guard-estado-en-la-ficha.mjs',
    de: 'if (x.derecha > tope) h.push(',
    a: 'if (false) h.push(',
    cae: 'SCRUM-2125b · ③ la píldora y el botón que acaban fuera de la vista salen como hallazgo',
  },
  { // Facturas vuelve a ser una tabla de 520 px en el móvil.
    fichero: 'public/dashboard/js/customerDetailView.js',
    de: "key === 'quotes' || key === 'invoices' ? 'table table--cards-mobile c360-documentos'",
    a: "key === 'quotes' ? 'table table--cards-mobile c360-documentos'",
    cae: 'SCRUM-2125b · presupuestos y facturas de la ficha son tarjetas en el móvil, con sus cinco celdas nombradas',
  },
];

const medida = ({ sobra = 0, pagina = 390, derecha = 350 } = {}) => ({
  ventana: 390,
  pagina: { scrollWidth: pagina, clientWidth: 390 },
  caja: { derecha: 377, sobra },
  filas: [[{ texto: 'rótulo', izquierda: 161, derecha }, { texto: 'botón', izquierda: 40, derecha: 99 }]],
});
const hallazgos = (m) => juzgar('caso', m, { hallazgos: [], ciegos: [] }).hallazgos;

test('SCRUM-2125b · ① la tabla que desborda su caja sale como hallazgo', () => {
  const h = hallazgos(medida({ sobra: 156 }));
  assert.equal(h.length, 1, JSON.stringify(h));
  assert.ok(h[0].includes('①') && h[0].includes('156'), h[0]);
});

test('SCRUM-2125b · ② la página que desborda sale como hallazgo', () => {
  const h = hallazgos(medida({ pagina: 420 }));
  assert.equal(h.length, 1, JSON.stringify(h));
  assert.ok(h[0].includes('②') && h[0].includes('420'), h[0]);
});

test('SCRUM-2125b · ③ la píldora y el botón que acaban fuera de la vista salen como hallazgo', () => {
  const h = hallazgos(medida({ derecha: 435 }));
  assert.equal(h.length, 1, JSON.stringify(h));
  assert.ok(h[0].includes('③') && h[0].includes('«rótulo»') && h[0].includes('435'), h[0]);
});

test('SCRUM-2125b · una medida limpia no deja hallazgos, y se apunta en la lista que se recibe', () => {
  assert.deepEqual(hallazgos(medida()), []);
  const suyas = { hallazgos: ['previo'], ciegos: [] };
  assert.equal(juzgar('caso', medida({ sobra: 1 }), suyas), suyas);
  assert.equal(suyas.hallazgos.length, 2);
});

test('SCRUM-2125b · presupuestos y facturas de la ficha son tarjetas en el móvil, con sus cinco celdas nombradas', () => {
  const js = soloCodigo(fs.readFileSync(VISTA, 'utf8'));
  const i = js.indexOf('function renderTab(key)');
  assert.ok(i > 0, '🔴 CIEGO: no encuentro renderTab');
  const cuerpo = js.slice(i, js.indexOf('\n  }\n', js.indexOf('invoices.forEach(inv', i)));
  assert.match(cuerpo, /table\.className = key === 'quotes' \|\| key === 'invoices' \? 'table table--cards-mobile c360-documentos' : 'table';/);
  const filas = { quotes: cuerpo.slice(cuerpo.indexOf('quotes.forEach(q'), cuerpo.indexOf("key === 'jobs'")), invoices: cuerpo.slice(cuerpo.indexOf('invoices.forEach(inv')) };
  for (const [tabla, fila] of Object.entries(filas)) {
    const celdas = [...fila.matchAll(/<td class="(cell-[a-z]+)/g)].map((x) => x[1]);
    assert.deepEqual(celdas, ['cell-id', 'cell-date', 'cell-amount', 'cell-status', 'cell-actions'], `🔴 ${tabla}: una celda sin su clase no tiene sitio en la tarjeta`);
    assert.equal((fila.match(/<td[\s>]/g) || []).length, 5, `${tabla}: cinco celdas`);
  }
});
