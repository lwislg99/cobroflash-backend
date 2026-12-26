// tests/scrum1999h-etiquetas-a-44.test.mjs — SCRUM-1999h · el campo de etiquetas de la ficha del presupuesto, a 44 px
//
// LA VÍCTIMA: el profesional que en el móvil no acierta a tocar el campo: medía 34 px. En escritorio no cambia.
// Los PÍXELES los mide en navegador `scrum1864` ①. Aquí se vigila que la regla exista, que sea solo del móvil y que la
// ficha pinte el campo donde la regla lo busca.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { parsearReglas } from './_censo-anillo-foco.mjs';
import { datosDelCenso, ARGUMENTOS_DEL_CENSO } from '../scripts/_datos-del-censo.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const SELECTOR = '.presupuesto-ficha .detail-section > .input';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Vuelve a 34 en el móvil.
    fichero: 'public/dashboard/css/styles.css',
    de: '@media (max-width: 768px) { .presupuesto-ficha .detail-section > .input { min-height: 44px; } }',
    a: '',
    cae: 'SCRUM-1999h · ① 🔴 el campo de etiquetas mide 44 px en el móvil, y el escritorio no cambia',
  },
  { // También en escritorio.
    fichero: 'public/dashboard/css/styles.css',
    de: '@media (max-width: 768px) { .presupuesto-ficha .detail-section > .input { min-height: 44px; } }',
    a: '.presupuesto-ficha .detail-section > .input { min-height: 44px; }',
    cae: 'SCRUM-1999h · ① 🔴 el campo de etiquetas mide 44 px en el móvil, y el escritorio no cambia',
  },
  { // El campo pierde la clase que nombra la regla.
    fichero: 'public/dashboard/js/etiquetasDelDocumento.js',
    de: "campo.className = 'input';",
    a: "campo.className = '';",
    cae: 'SCRUM-1999h · ② 🔴 la ficha pinta el campo de etiquetas donde la regla lo busca',
  },
];

test('SCRUM-1999h · ① 🔴 el campo de etiquetas mide 44 px en el móvil, y el escritorio no cambia', () => {
  const reglas = parsearReglas(fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8'))
    .filter((r) => r.decls.has('min-height') && r.selectores.some((s) => s.trim() === SELECTOR));
  assert.deepEqual(reglas.map((r) => [r.decls.get('min-height'), r.medias.map((m) => /\(.*\)/.exec(m)?.[0])]), [['44px', ['(max-width: 768px)']]]);
});

test('SCRUM-1999h · ② 🔴 la ficha pinta el campo de etiquetas donde la regla lo busca', async () => {
  const r = await pintarVista(cargarDashboard(RAIZ, { datos: datosDelCenso().datos }), 'renderQuoteDetailView', ...ARGUMENTOS_DEL_CENSO.renderQuoteDetailView);
  assert.equal(r.error, null, `🔴 CIEGO: la ficha revienta: ${r.error && r.error.message}`);
  const clases = (n) => String(n.className || '').split(/\s+/);
  const ficha = todos(r.contenedor).find((n) => clases(n).includes('presupuesto-ficha'));
  assert.ok(ficha, '🔴 la ficha ya no lleva `.presupuesto-ficha`');
  const seccion = todos(ficha).find((n) => clases(n).includes('detail-section') && [...n.children].some((h) => h.tagName === 'H3' && /Etiquetas/.test(h.textContent)));
  assert.ok(seccion, '🔴 CIEGO: no encuentro la sección «Etiquetas»');
  assert.equal([...seccion.children].filter((n) => n.tagName === 'INPUT' && clases(n).includes('input')).length, 1);
});
