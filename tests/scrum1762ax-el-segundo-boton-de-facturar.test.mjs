// SCRUM-1762ax · En la ficha del presupuesto hay dos botones para la misma factura: el de «Siguiente paso» pulsa el de la sección Facturas.
// Mientras se envía, los dos se ven bloqueados; si falla, los dos vuelven. Lo que se manda, y cuándo, no cambia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (elDeArriba) seguirEnMarcha('factura-presupuesto:' + quote.id, elDeArriba, 'Generando…');", a: '', cae: 'SCRUM-1762ax ① · mientras se envía, los dos botones se ven bloqueados; si falla, vuelven los dos' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (elDeArriba) seguirEnMarcha('factura-presupuesto:' + quote.id, elDeArriba, 'Generando…');", a: "if (elDeArriba) elDeArriba.disabled = true;", cae: 'SCRUM-1762ax ① · mientras se envía, los dos botones se ven bloqueados; si falla, vuelven los dos' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "seguirEnMarcha('factura-presupuesto:' + quote.id, btnCollect, 'Generando…');", a: '', cae: 'SCRUM-1762ax ② · la ficha repintada con el envío en marcha nace con los dos bloqueados' },
];

const espera = (ms = 15) => new Promise((ok) => setTimeout(ok, ms));
const resp = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const texto = (n) => String((n && n.textContent) || '').trim();
const PRESUPUESTO = { id: 1, number: 12, quoteNumber: 12, revision: 0, numeroConRevision: '12', revisiones: [], vigenteId: 1, status: 'accepted', total: '100', currency: 'EUR', payToken: 't',
  lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0 }], createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z', customer: { id: 3, name: 'Ana', phone: '34000000001' },
  merchant: { id: 7, name: 'QA', defaultCurrency: 'EUR' }, charge: null, invoices: [], decision: { paymentTerms: 'FULL_UPFRONT' }, billingPlan: [], nextStage: null, hasCustomPlan: false, asignados: [], albaranOrigen: { elegible: false } };

async function ficha(contesta, confirma = true) {
  const p = { mandado: [] };
  let llega;
  p.llega = async () => { llega(); await espera(); };
  const fetch = async (url, o = {}) => {
    const u = String(url).replace(/^.*\/admin/, '/admin');
    if (!o.method || o.method === 'GET') return resp(200, /quotes\/1$/.test(u) ? PRESUPUESTO : []);
    p.mandado.push([o.method, u, o.body ?? null]);
    await new Promise((ok) => { llega = ok; });
    return contesta();
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  Object.assign(banco.ctx, { appModoEmision: 'fiscal', appUserRole: 'admin', renderAppView: () => {}, preguntarAntesDeFacturar: async () => confirma });
  p.pintar = async () => {
    const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
    assert.equal(r.error, null, `🔴 CIEGO: la ficha no monta (${r.error && r.error.message})`);
    p.donde = r.contenedor;
  };
  p.dos = () => {
    const n = todos(p.donde);
    const los = [n.find((x) => x.getAttribute && x.getAttribute('data-accion') === 'btnCobrar'), n.find((x) => x.id === 'btn-generate-invoice')];
    assert.ok(los[0] && los[1], '🔴 CIEGO: no están los dos botones');
    return los;
  };
  p.ven = () => p.dos().map((b) => [texto(b), !!b.disabled]);
  await p.pintar();
  return p;
}
const LIBRES = [['Generar factura', false], ['Generar factura (100%)', false]];
const BLOQUEADOS = [['Generando…', true], ['Generando…', true]];
const PETICION = [['POST', '/admin/quotes/1/invoice', null]];
const FALLOS = [() => resp(500, { error: 'x' }), () => { throw new TypeError('Failed to fetch'); }, () => resp(409, { error: 'version_superada', message: 'x' })];

test('SCRUM-1762ax ① · mientras se envía, los dos botones se ven bloqueados; si falla, vuelven los dos', async () => {
  for (const contesta of FALLOS) for (const cual of [0, 1]) {
    const p = await ficha(contesta);
    assert.deepEqual(p.ven(), LIBRES);
    p.dos()[cual].click();
    await espera();
    assert.deepEqual(p.ven(), BLOQUEADOS, '🔴 uno de los dos se ve encendido durante el envío');
    await p.llega();
    assert.deepEqual(p.ven(), LIBRES, '🔴 tras el fallo, uno de los dos se queda bloqueado');
    assert.deepEqual(p.mandado, PETICION);
  }
});

test('SCRUM-1762ax ② · la ficha repintada con el envío en marcha nace con los dos bloqueados', async () => {
  const p = await ficha(FALLOS[0]);
  p.dos()[0].click();
  await espera();
  await p.pintar();
  assert.deepEqual(p.ven(), BLOQUEADOS);
  await p.llega();
  assert.deepEqual(p.ven(), LIBRES);
  assert.deepEqual(p.mandado, PETICION);
});

test('SCRUM-1762ax ③ · CONTROL: sin confirmar no se bloquea ninguno ni se manda nada; confirmada, una petición', async () => {
  const no = await ficha(FALLOS[0], false);
  no.dos()[0].click();
  await espera();
  assert.deepEqual([no.ven(), no.mandado], [LIBRES, []]);
  const si = await ficha(() => resp(200, { ok: true }));
  si.dos()[0].click();
  await espera();
  await si.llega();
  assert.deepEqual(si.mandado, PETICION);
});
