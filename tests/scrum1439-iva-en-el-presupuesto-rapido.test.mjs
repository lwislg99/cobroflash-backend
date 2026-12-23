// tests/scrum1439-iva-en-el-presupuesto-rapido.test.mjs — SCRUM-1439 con SCRUM-1433
//
// El presupuesto rápido mandaba `tax: 0` sin que nadie lo eligiera ni lo viera. Decisión del fundador (c.24221):
// lo tecleado es el precio SIN IVA, y base, IVA y total se ven antes de enviar, en los dos modos. Aquí se mide
// el camino entero: lo que enseña el modal REAL, lo que manda, lo que calcula el servidor con ESO, y lo que lee
// el cliente en la página REAL. Las tres cifras tienen que ser la misma.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, aceptarConfirmacionesDeEnvio, todos } from './_banco-vistas.mjs';
import { prisma } from '../dist/core/db/prisma.js';
import { quoteDecisionLandingRouter } from '../dist/modules/system/app/routes/quoteDecisionLanding.routes.js';
import { calcTotal } from '../dist/core/utils/utils.js';
import { CreateQuoteSchema } from '../dist/core/validation/schemas.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/homeView.js', de: 'price: Number(lv.price), tax: qqTax() }', a: 'price: Number(lv.price), tax: 0 }',
    cae: 'SCRUM-1439 · «3 opciones»: cada precio enseña su cuenta, y es la que se guarda y la que lee el cliente' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'price: Number(l.price), tax: qqTax() }', a: 'price: Number(l.price), tax: 0 }',
    cae: 'SCRUM-1439 · «Un precio»: lo que se ve es lo que se guarda y lo que lee el cliente, a todos los tipos' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'quoteDescuentos.totalesConDescuento(lineas, null)', a: 'quoteDescuentos.totalesConDescuento(lineas.map((l) => ({ ...l, tax: 0 })), null)',
    cae: 'SCRUM-1439 · sin precio no hay cuenta, y una línea sin concepto no suma: no se envía' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'window.tiposDeIva.montar(21)', a: 'window.tiposDeIva.montar(0)',
    cae: 'SCRUM-1439 · nace al 21 %, con los tipos del presupuesto normal, y al 10 % sale su aviso' },
];

const limpio = (s) => String(s || '').replace(/[\s\u00a0\u202f]+/g, ' ').trim();
const euros = (n) => `${n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;
const respuesta = (status, cuerpo) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo), blob: async () => ({}) });
const vueltas = async (n = 60) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

function abrir() {
  const creados = [];
  const banco = cargarDashboard(RAIZ, { red: { fetch: async (url, o = {}) => {
    if (String(o.method || 'GET').toUpperCase() === 'GET') return respuesta(200, []);
    if (/\/quote\/create$/.test(String(url))) { creados.push(JSON.parse(o.body)); return respuesta(200, { id: 501, status: 'draft' }); }
    return respuesta(200, { ok: true, sent: true });
  } } });
  aceptarConfirmacionesDeEnvio(banco.ctx);
  const { ctx } = banco;
  Object.assign(ctx, { appMerchantId: 46, renderAppView() {}, showToast() {} });
  ctx.openQuickQuoteModal();
  const $ = (id) => ctx.document.getElementById(id);
  assert.ok($('qq-send'), '🔴 CIEGO: el modal no se pintó');
  const estado = vm.runInContext('qqState', ctx);
  estado.customerName = 'Cliente de pruebas';
  estado.customerId = 83;
  const ver = (id) => limpio($(id) && $(id).textContent);
  return {
    ctx, $, estado, creados, ver,
    iva(t) { $('qq-iva').value = String(t); $('qq-iva').disparar('change'); },
    lineas(l) { estado.products = l; ctx.updateQqTotal(); },
    opciones(precios) { ctx.setQqMode('tiers'); estado.tiers.concept = 'Baño'; estado.tiers.levels.forEach((lv, i) => { lv.price = precios[i]; }); ctx.updateQqTotal(); },
    async enviar() { await ctx.submitQuickQuote(); await vueltas(); assert.equal(creados.length, 1, `🔴 no se creó UN presupuesto: ${creados.length} · ${ver('qq-alert')}`); return creados[0]; },
  };
}

/** La página donde el cliente acepta, con el presupuesto que habría guardado el servidor con ESE cuerpo. */
async function paginaDelCliente(cuerpo) {
  const valido = CreateQuoteSchema.safeParse(cuerpo);
  assert.ok(valido.success, `🔴 el servidor rechaza lo que manda el rápido: ${JSON.stringify(valido.error && valido.error.issues)}`);
  const tiers = valido.data.tiers ? valido.data.tiers.map((t) => ({ ...t, total: calcTotal(t.lines) })) : null;
  const lines = tiers ? tiers.find((t) => t.id === 'better').lines : valido.data.lines;
  const quote = {
    id: 9, quoteNumber: 1, currency: 'EUR', total: calcTotal(lines), status: 'sent', createdAt: new Date('2026-09-20T10:00:00Z'), validUntil: null,
    paymentTerms: 'FULL_UPFRONT', customBillingPlan: null, discountGlobalAmount: null, acceptedAt: null, rejectedAt: null, customer: { name: 'Cliente' }, lines, tiers,
    merchant: { id: 77, email: 'obra@ejemplo.es', flags: null, name: 'Electricidad', legalName: null, logoUrl: null, address: null, country: 'ES', brandColor: null, brandAccentColor: null, whatsappPhone: null, timezone: 'Europe/Madrid' },
  };
  const { findUnique, count } = prisma.quote;
  prisma.quote.findUnique = async () => quote;
  prisma.quote.count = async () => 0;
  const capa = quoteDecisionLandingRouter.stack.find((l) => l.route?.path?.includes?.('/quote/:token'));
  let html = '';
  const res = { setHeader() { return res; }, status() { return res; }, send(b) { html = String(b); return res; }, redirect() { return res; } };
  try { await capa.route.stack[0].handle({ params: { token: 'abcdef0123456789abcdef0123456789' }, query: {}, headers: {} }, res); } finally { Object.assign(prisma.quote, { findUnique, count }); }
  const tarjetas = html.split('<div class="tier-card').slice(1).map((t) => t.split('Elegir este plan')[0]);
  return { total: quote.total, tiers, html: limpio(html), tarjetas: tarjetas.map((t) => limpio(t.replace(/<style[\s\S]*?<\/style>/g, ''))) };
}
const fila = (html, rotulo) => { const m = html.match(new RegExp(`<div class="totals-row"[^>]*><span[^>]*>${rotulo.replace(/[()]/g, '\\$&')}</span><span[^>]*>([^<]*)</span>`)); return m && limpio(m[1]); };

// Fuera de esta muestra, y declarado: en la página SIN opciones, 1.850,50 € al 21 % (388,605 €) dice 388,60 de IVA y la
// pantalla 388,61. Es el céntimo del «punto 4» de SCRUM-888, que `scrum888d` fija byte a byte. El total sí es el mismo.
const LINEAS = [
  [{ concept: 'A', qty: 1, price: '33.33' }],
  [{ concept: 'A', qty: 3, price: '9.99' }, { concept: 'B', qty: 1, price: '0.05' }],
  [{ concept: 'A', qty: 1, price: '9999.99' }],
];

test('SCRUM-1439 · nace al 21 %, con los tipos del presupuesto normal, y al 10 % sale su aviso', () => {
  const m = abrir();
  assert.equal(m.$('qq-iva').value, '21');
  const opciones = todos(m.$('qq-iva')).filter((n) => n.tagName === 'OPTION').map((o) => Number(o.value));
  assert.deepEqual(opciones, [...m.ctx.tiposDeIva.TIPOS_ES]);
  const aviso = () => todos(m.ctx.document.body).filter((n) => String(n.id || '').startsWith('aviso-iva-10') && !n.hidden);
  assert.equal(aviso().length, 0);
  m.iva(10);
  assert.equal(aviso().length, 1, '🔴 el 10 % no enseña el aviso firmado que enseña el presupuesto normal');
});

test('SCRUM-1439 · «Un precio»: lo que se ve es lo que se guarda y lo que lee el cliente, a todos los tipos', async () => {
  for (const t of [21, 10, 4, 0]) for (const lineas of LINEAS) {
    const m = abrir();
    m.iva(t);
    m.lineas(lineas.map((l) => ({ ...l })));
    const visto = { base: m.ver('qq-total-base'), iva: m.ver('qq-total-iva'), total: m.ver('qq-total-amount') };
    const cuerpo = await m.enviar();
    assert.ok(cuerpo.lines.every((l) => l.tax === t / 100), `🔴 al ${t} % viaja ${JSON.stringify(cuerpo.lines.map((l) => l.tax))}`);
    const p = await paginaDelCliente(cuerpo);
    const donde = `${t} % · ${JSON.stringify(lineas)}`;
    assert.equal(visto.total, euros(p.total), `🔴 ${donde}: el total de la pantalla no es el guardado`);
    if (t > 0) {
      assert.equal(visto.base, fila(p.html, 'Base imponible'), `🔴 ${donde}: la base`);
      assert.equal(visto.iva, fila(p.html, `IVA (${t}%)`), `🔴 ${donde}: el IVA`);
    } else {
      assert.equal(visto.iva, '0,00 €');
      assert.equal(visto.base, visto.total);
    }
    assert.ok(p.html.includes(euros(p.total)));
  }
});

test('SCRUM-1439 · «3 opciones»: cada precio enseña su cuenta, y es la que se guarda y la que lee el cliente', async () => {
  for (const t of [21, 10, 4, 0]) {
    const m = abrir();
    m.iva(t);
    m.opciones(['33.33', '100', '1850.50']); // 1850,50: el medio céntimo
    const cuentas = [0, 1, 2].map((i) => m.ver(`qq-tier-cuenta-${i}`));
    if (t === 21) assert.equal(cuentas[1], '100,00 € + 21,00 € de IVA = 121,00 €');
    const cuerpo = await m.enviar();
    const p = await paginaDelCliente(cuerpo);
    p.tiers.forEach((tier, i) => {
      const [, base, iva, total] = cuentas[i].match(/^(.*) \+ (.*) de IVA = (.*)$/) || [];
      assert.equal(total, euros(tier.total), `🔴 ${t} % · opción ${i}: el total de la pantalla no es el guardado (${cuentas[i]})`);
      assert.ok(p.tarjetas[i].includes(euros(tier.total)), `🔴 ${t} % · opción ${i}: el cliente lee otro total`);
      if (t > 0) {
        assert.equal(base, fila(p.tarjetas[i], 'Base imponible'), `🔴 ${t} % · opción ${i}: la base`);
        assert.equal(iva, fila(p.tarjetas[i], `IVA (${t}%)`), `🔴 ${t} % · opción ${i}: el IVA`);
      }
    });
  }
});

test('SCRUM-1439 · sin precio no hay cuenta, y una línea sin concepto no suma: no se envía', async () => {
  const m = abrir();
  m.opciones(['', '100', '']);
  assert.deepEqual([0, 1, 2].map((i) => m.ver(`qq-tier-cuenta-${i}`) !== ''), [false, true, false]);
  const u = abrir();
  u.lineas([{ concept: 'A', qty: 1, price: '100' }, { concept: '', qty: 1, price: '50' }]);
  assert.equal(u.ver('qq-total-amount'), '121,00 €');
  const cuerpo = await u.enviar();
  assert.equal(calcTotal(cuerpo.lines), 121);
});

test('SCRUM-1433 · en la tarjeta, lo que hay encima del total suma el total, también con descuento de línea', async () => {
  const cuerpo = (extra) => ({ merchant_id: 46, customer_id: 83, currency: 'EUR', paymentTerms: 'FULL_UPFRONT',
    tiers: ['good', 'better', 'best'].map((id) => ({ id, label: id, lines: [{ concept: 'Cuadro', qty: 1, price: 100, ...extra }] })) });
  const conIva = await paginaDelCliente(cuerpo({ tax: 0.21 }));
  assert.equal(fila(conIva.tarjetas[0], 'Base imponible'), '100,00 €');
  assert.equal(fila(conIva.tarjetas[0], 'IVA (21%)'), '21,00 €');
  assert.ok(conIva.tarjetas[0].includes('121,00 €'));
  const conDto = await paginaDelCliente(cuerpo({ tax: 0.21, dto: 10 }));
  assert.equal(fila(conDto.tarjetas[0], 'Suma de líneas'), '100,00 €');
  assert.equal(fila(conDto.tarjetas[0], 'Base imponible'), '90,00 €');
  assert.equal(fila(conDto.tarjetas[0], 'IVA (21%)'), '18,90 €');
  assert.ok(conDto.tarjetas[0].includes('108,90 €'));
});

test('SCRUM-1439 · los rápidos ya guardados al 0 % se ven igual: sin desglose y con su total', async () => {
  const p = await paginaDelCliente({ merchant_id: 46, customer_id: 83, currency: 'EUR', paymentTerms: 'FULL_UPFRONT',
    tiers: ['good', 'better', 'best'].map((id) => ({ id, label: id, lines: [{ concept: 'Cuadro', qty: 1, price: 100, tax: 0 }] })) });
  assert.equal(p.tarjetas.length, 3);
  for (const t of p.tarjetas) {
    assert.ok(!t.includes('totals-row') && !t.includes('IVA'), `🔴 cambia una tarjeta vieja: ${t}`);
    assert.match(t, /<div class="tier-total"[^>]*>100,00 €<\/div>/);
  }
});
