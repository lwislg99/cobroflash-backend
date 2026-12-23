// SCRUM-2150 (pantalla) · EL INICIO SUMA Y NOMBRA LO ACEPTADO SIN FACTURAR.
//
// El servidor ya manda `acceptedUninvoicedAmount` (tests/scrum2150-aceptado-sin-facturar.test.mjs fija la
// cifra). Aquí se fija lo que se VE en «Tienes en juego»: que entra en el total, que se dice con el texto
// firmado, y que `null` (dos monedas) no se pinta como si no hubiera nada pendiente.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const normal = (s) => String(s || '').replace(/[\s\xa0]+/g, ' ').trim();

/** Pinta el héroe de verdad y devuelve lo que se lee en él. */
function heroe(data) {
  const { ctx, mk } = cargarDashboard(RAIZ);
  const el = mk('div'); el.id = 'home-hero';
  ctx.document.body.appendChild(el);
  ctx.renderHero(data);
  const html = String(el.innerHTML || '');
  const de = (c) => { const m = new RegExp(`${c}">([^<]*)<`).exec(html); return m ? normal(m[1]) : null; };
  return { total: de('home-hero-amount'), sub: de('home-hero-sub'), boton: de('id="hero-go-(?:invoices|quotes)'), html };
}
const NADA = { pendingAmount: 0, pendingCount: 0, awaitingAmount: 0, quotesAwaiting: 0, acceptedUninvoicedAmount: 0 };

test('SCRUM-2150 · 🔴 lo aceptado sin facturar entra en «Tienes en juego», y el Inicio dice de qué está hecha la cifra', () => {
  // Las cifras de +qa/46 (c.24260).
  const h = heroe({ ...NADA, pendingAmount: 18.15, pendingCount: 6, acceptedUninvoicedAmount: 1556.06 });
  assert.equal(h.total, '1.574,21 €');
  assert.equal(h.sub, '18,15 € en facturas por cobrar (6) · 1.556,06 € aceptado sin facturar');
  const tres = heroe({ pendingAmount: 10, pendingCount: 1, awaitingAmount: 5, quotesAwaiting: 2, acceptedUninvoicedAmount: 7.5 });
  assert.equal(tres.total, '22,50 €');
  assert.equal(tres.sub, '10,00 € en facturas por cobrar (1) · 7,50 € aceptado sin facturar · 5,00 € esperando el sí (2 presupuestos)');
});

test('SCRUM-2150 · 🔴 si solo hay algo aceptado sin facturar, el Inicio no dice «Todo cobrado»', () => {
  const h = heroe({ ...NADA, acceptedUninvoicedAmount: 1556.06 });
  assert.equal(h.total, '1.556,06 €');
  assert.equal(h.sub, '1.556,06 € aceptado sin facturar');
  assert.equal(h.boton, 'Ver presupuestos →');
  assert.doesNotMatch(h.html, /Todo cobrado/);
  assert.doesNotMatch(h.html, /Nada pendiente/);
});

test('SCRUM-2150 · la parte que vale cero no se pinta, y sin nada pendiente todo sigue como estaba', () => {
  assert.equal(heroe({ ...NADA, pendingAmount: 18.15, pendingCount: 6 }).sub, '18,15 € en facturas por cobrar (6)');
  const h = heroe(NADA);
  assert.equal(h.total, '0,00 €');
  assert.match(h.html, /Todo cobrado/);
  assert.match(h.html, /Nada pendiente/);
});

test('SCRUM-2150 · 🔴 `null` es «no se sabe» (dos monedas), no cero: ni se nombra, ni se dice «Todo cobrado»', () => {
  const h = heroe({ ...NADA, pendingAmount: 18.15, pendingCount: 6, acceptedUninvoicedAmount: null });
  assert.equal(h.total, '18,15 €');
  assert.equal(h.sub, '18,15 € en facturas por cobrar (6)');
  assert.equal(heroe({ ...NADA, acceptedUninvoicedAmount: null }).html, '', '🔴 sin saberlo, el Inicio afirma algo del dinero');
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/homeView.js',
    de: 'const inPlay = pendingAmt + acceptedAmt + awaitingAmt;',
    a: 'const inPlay = pendingAmt + awaitingAmt;',
    cae: 'SCRUM-2150 · 🔴 lo aceptado sin facturar entra en «Tienes en juego», y el Inicio dice de qué está hecha la cifra',
  },
  {
    fichero: 'public/dashboard/js/homeView.js',
    de: 'if (acceptedAmt > 0) parts.push(`${fmtMoney(acceptedAmt)} aceptado sin facturar`);',
    a: '',
    cae: 'SCRUM-2150 · 🔴 si solo hay algo aceptado sin facturar, el Inicio no dice «Todo cobrado»',
  },
  {
    fichero: 'public/dashboard/js/homeView.js',
    de: 'if (data.acceptedUninvoicedAmount === null && inPlay === 0) { el.innerHTML = ""; return; }',
    a: '',
    cae: 'SCRUM-2150 · 🔴 `null` es «no se sabe» (dos monedas), no cero: ni se nombra, ni se dice «Todo cobrado»',
  },
];
