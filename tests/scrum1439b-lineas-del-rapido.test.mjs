// tests/scrum1439b-lineas-del-rapido.test.mjs — SCRUM-1439
//
// En «Un precio» la columna decía «Precio» a secas, y en el móvil la cantidad y el precio no cabían en su campo:
// con 100 se leía «10» y con 1.850,50 «1850,5». Ahora dice «Precio sin IVA», y en el móvil el concepto va a todo
// el ancho y debajo cantidad y precio, cada campo con su rótulo. Lo que cabe lo mide el navegador:
// `scripts/capturas-1439b-lineas-del-rapido.mjs`. Aquí se atan los rótulos y las reglas que lo sostienen.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { parsearReglas } from './_censo-anillo-foco.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSS = 'public/dashboard/css/styles.css';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/homeView.js', de: '<span>${esc(QQ_IVA_TEXTOS.precio)}</span>', a: '<span>Precio</span>',
    cae: 'SCRUM-1439 · la columna y cada línea dicen «Precio sin IVA»' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'for="qq-price-${i}"', a: 'for="qq-qty-${i}"',
    cae: 'SCRUM-1439 · la columna y cada línea dicen «Precio sin IVA»' },
  { fichero: 'public/dashboard/css/styles.css', de: '  .qq-line-row > .qq-autocomplete-wrapper { grid-column: 1 / -1; }\n', a: '',
    cae: 'SCRUM-1439 · en móvil el concepto va solo en su fila y los rótulos de cada campo se ven' },
];

const limpio = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const conClase = (nodos, c) => nodos.filter((n) => String(n.className || '').split(/\s+/).includes(c));

function abrir(lineas) {
  const { ctx } = cargarDashboard(RAIZ, { datos: () => [] });
  Object.assign(ctx, { appMerchantId: 46, renderAppView() {}, showToast() {} });
  ctx.openQuickQuoteModal();
  vm.runInContext('qqState', ctx).products = lineas;
  ctx.renderQqLines();
  const nodos = todos(ctx.document.body);
  const filas = conClase(nodos, 'qq-line-row');
  assert.equal(filas.length, lineas.length, '🔴 CIEGO: no veo las líneas');
  return { cabecera: conClase(nodos, 'qq-lines-head')[0], filas };
}

const LINEAS = [1, 12, 100].map((qty) => ({ concept: 'ZZ', qty, price: '1850.50' }));

test('SCRUM-1439 · la columna y cada línea dicen «Precio sin IVA»', () => {
  for (const lineas of [LINEAS.slice(0, 1), LINEAS]) {
    const { cabecera, filas } = abrir(lineas);
    const columnas = todos(cabecera).filter((n) => n !== cabecera).map((n) => limpio(n.textContent)).filter(Boolean);
    assert.deepEqual(columnas, ['Concepto / servicio', 'Cant.', 'Precio sin IVA']);
    filas.forEach((fila, i) => {
      const dentro = todos(fila);
      const rotulos = dentro.filter((n) => n.tagName === 'LABEL').map((l) => {
        const id = l.getAttribute('for');
        const campo = dentro.find((n) => n.tagName === 'INPUT' && n.getAttribute('id') === id);
        return [limpio(l.textContent), campo ? campo.className : `🔴 sin campo: ${id}`];
      });
      assert.deepEqual(rotulos, [['Concepto / servicio', 'qq-concept'], ['Cant.', 'qq-qty'], ['Precio sin IVA', 'qq-price']], `🔴 línea ${i + 1}`);
    });
  }
});

test('SCRUM-1439 · en móvil el concepto va solo en su fila y los rótulos de cada campo se ven', () => {
  const reglas = parsearReglas(fs.readFileSync(path.join(RAIZ, CSS), 'utf8'));
  const de = (sel, media) => reglas.filter((r) => r.selectores.includes(sel) && (r.medias || []).join(' ') === media);
  const valor = (sel, media, prop) => { const r = de(sel, media).filter((x) => x.decls.has(prop)).pop(); return r && r.decls.get(prop); };
  const MOVIL = '@media (max-width: 639px)';
  const ANCHO = '@media (min-width: 640px)';
  assert.ok(valor('.qq-line-row', '', 'grid-template-columns'), '🔴 CIEGO: no veo la rejilla de base');
  assert.equal(valor('.qq-lines-head', MOVIL, 'display'), 'none', '🔴 la cabecera de columnas ya no nombra nada en móvil');
  assert.equal(valor('.qq-line-row > .qq-autocomplete-wrapper', MOVIL, 'grid-column'), '1 / -1');
  // Escondido a la vista solo donde la cabecera se ve; nunca con `display: none`, que se lo quita al lector de pantalla.
  assert.ok(valor('.qq-line-row .qq-line-label', ANCHO, 'clip-path'), '🔴 en ancho se vería el rótulo dos veces');
  for (const media of ['', MOVIL, ANCHO]) assert.notEqual(valor('.qq-line-row .qq-line-label', media, 'display'), 'none');
});
