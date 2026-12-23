// tests/scrum2164-el-recuadro-del-concepto-se-cierra.test.mjs — SCRUM-2164 (puesto S4, 23-dic-2026)
//
// Al escribir un concepto que no está en el catálogo y pasar a Cantidad, el recuadro «Sin resultados» se
// quedaba abierto encima de Cantidad y Precio. CAUSA, medida: salir del campo lo cerraba a los 120 ms, pero la
// búsqueda pendiente (150 ms de espera más lo que tarde la red) seguía viva y lo volvía a abrir.
//
// Aquí la red contesta CUANDO SE LE DICE, así que «antes» y «después» de salir no dependen de la prisa de la
// máquina. En navegador, con ratón, dedo y teclado: `scripts/capturas-recuadro-del-concepto.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Las mutaciones que tienen que tumbarme (SCRUM-745). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/quotesView.js',
    de: 'olvidarBusqueda(); // al salir del campo',
    a: '// al salir del campo',
    cae: 'SCRUM-2164 · 🔴 renderQuotesView: la búsqueda contesta DESPUÉS de salir y el recuadro no se vuelve a abrir',
  },
  {
    fichero: 'public/dashboard/js/quotesView.js',
    de: 'olvidarBusqueda(); // el texto ha cambiado',
    a: '// el texto ha cambiado',
    cae: 'SCRUM-2164 · 🔴 una búsqueda vieja no pinta encima de otra más nueva',
  },
];

const MERCHANT = { id: 1, name: 'Fontanería de Ejemplo', defaultCurrency: 'EUR', country: 'ES' };
const NAV = { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } };
const resp = (data) => ({ ok: true, status: 200, statusText: '200', headers: { get: () => 'application/json' }, json: async () => data, text: async () => JSON.stringify(data) });
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const MARGEN = 260; // más que los 150 ms de la búsqueda y los 120 ms del cierre

async function editor(vista) {
  const pendientes = []; // búsquedas sin contestar: { q, contestar(items) }
  const fetch = async (url) => {
    const u = new URL(String(url), 'https://yaqu.app');
    if (u.pathname === '/admin/merchant') return resp(MERCHANT);
    if (u.pathname === '/admin/products/autocomplete') {
      return new Promise((ok) => pendientes.push({ q: u.searchParams.get('q'), contestar: (items) => ok(resp({ ok: true, items })) }));
    }
    return resp(u.pathname === '/admin/customers' ? [] : { ok: true, items: [] });
  };
  const banco = cargarDashboard(RAIZ, { rol: 'admin', red: { navigator: NAV, fetch } });
  const r = await pintarVista(banco, vista);
  assert.equal(r.error, null, `🔴 SUELO: ${vista} no monta (${r.error && r.error.message})`);
  await esperar(20);
  const concepto = todos(r.contenedor).find((n) => n.tagName === 'INPUT' && String(n._padre?.className || '').includes('quote-line__concept'));
  assert.ok(concepto, '🔴 CIEGO: no encuentro el campo del concepto');
  const disparar = (tipo) => (concepto._oyentes?.[tipo] || []).forEach((fn) => fn.call(concepto, { type: tipo, target: concepto }));
  assert.ok((concepto._oyentes?.blur || []).length > 0, '🔴 CIEGO: nadie escucha la salida del campo');
  const caja = () => todos(banco.ctx.document.body).filter((n) => n.className === 'pf-autocomplete' && n.style.display === 'block');
  return {
    pendientes,
    escribir: (t) => { concepto.value = t; disparar('input'); },
    salir: () => disparar('blur'),
    abiertos: () => caja().length,
    texto: () => caja().map((n) => todos(n).map((h) => `${h.textContent || ''} ${h.innerHTML || ''}`).join(' ')).join(' '),
  };
}

async function tardeNoReabre(vista) {
  const e = await editor(vista);
  e.escribir('Concepto inventado');
  await esperar(MARGEN);
  assert.equal(e.pendientes.length, 1, '🔴 CIEGO: no ha salido ninguna búsqueda');
  assert.equal(e.abiertos(), 1, '🔴 CIEGO: buscando, el recuadro tendría que verse');
  e.salir();
  await esperar(MARGEN);
  assert.equal(e.abiertos(), 0, '🔴 al salir del campo el recuadro no se cierra');
  e.pendientes[0].contestar([]);
  await esperar(MARGEN);
  assert.equal(e.abiertos(), 0, '🔴 la respuesta ha vuelto a abrir el recuadro encima de Cantidad y Precio');
}

test('SCRUM-2164 · 🔴 renderQuotesView: la búsqueda contesta DESPUÉS de salir y el recuadro no se vuelve a abrir', () => tardeNoReabre('renderQuotesView'));

test('SCRUM-2164 · 🔴 renderDocumentoSueltoView: la búsqueda contesta DESPUÉS de salir y el recuadro no se vuelve a abrir', () => tardeNoReabre('renderDocumentoSueltoView'));

test('SCRUM-2164 · 🔴 se sale antes de que la búsqueda empiece: ni se abre ni se pide', async () => {
  const e = await editor('renderQuotesView');
  e.escribir('Concepto inventado');
  e.salir();
  await esperar(MARGEN);
  assert.equal(e.pendientes.length, 0, '🔴 se busca para un campo que ya no se está escribiendo');
  assert.equal(e.abiertos(), 0, '🔴 el recuadro se abre después de haber salido');
});

test('SCRUM-2164 · la búsqueda contesta ANTES de salir: lo dice, y al salir se cierra', async () => {
  const e = await editor('renderQuotesView');
  e.escribir('Concepto inventado');
  await esperar(MARGEN);
  e.pendientes[0].contestar([]);
  await esperar(20);
  assert.match(e.texto(), /Sin resultados/, '🔴 dentro del campo tiene que seguir diciendo que no hay');
  e.salir();
  await esperar(MARGEN);
  assert.equal(e.abiertos(), 0);
});

test('SCRUM-2164 · 🔴 una búsqueda vieja no pinta encima de otra más nueva', async () => {
  const e = await editor('renderQuotesView');
  e.escribir('grifo');
  await esperar(MARGEN);
  e.escribir('grifo termo');
  await esperar(MARGEN);
  assert.deepEqual(e.pendientes.map((p) => p.q), ['grifo', 'grifo termo'], '🔴 CIEGO: no hay dos búsquedas en vuelo');
  e.pendientes[1].contestar([{ id: 2, name: 'Grifo termostático', price: 90, vat: 0.21 }]);
  await esperar(20);
  assert.match(e.texto(), /termostático/, '🔴 CIEGO: la nueva no se pinta');
  e.pendientes[0].contestar([{ id: 1, name: 'Grifo sencillo', price: 45, vat: 0.21 }]);
  await esperar(20);
  assert.match(e.texto(), /termostático/, '🔴 la búsqueda vieja ha borrado lo que enseñaba la nueva');
  assert.doesNotMatch(e.texto(), /sencillo/);
});
