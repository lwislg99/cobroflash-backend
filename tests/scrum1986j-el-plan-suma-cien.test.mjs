// tests/scrum1986j-el-plan-suma-cien.test.mjs — SCRUM-1986 (j)
//
// UN PLAN DE COBRO SE GUARDA SI SUS TRAMOS SUMAN 100, TAL COMO SE ESCRIBIERON. Se redondeaba cada tramo al
// entero ANTES de sumar, y fallaba en los dos sentidos: valían planes que no sumaban 100 y no valía
// 33,33 + 33,33 + 33,34, que sí suma.
//
// Se mira en los cuatro sitios que juzgan un plan al guardarlo: el servidor, por sus dos puertas (crear y
// cambiar), y la pantalla, por las suyas (el editor del presupuesto y «Plan de cobro» de la ficha).
// Y un plan guardado ANTES con la regla vieja se sigue leyendo y repartiendo igual.
//
// 🔴 LO QUE NO PRUEBA: un navegador ni Postgres. Se midió aparte: `docs/master/SCRUM-1986.md`, tramo 1986j.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import {
  validateCustomBillingPlan, validarEdicionPlan, resolveBillingPlan, distributeStageAmounts,
} from '../dist/modules/quotes/domain/billingPlan.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que el meta-guard muta (scripts/meta-guard-mutaciones.mjs, `aplicarUna`). `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El servidor vuelve a redondear cada tramo.
    fichero: 'src/modules/quotes/domain/billingPlan.ts',
    de: '    suma += pct;',
    a: '    suma += Math.round(pct * 100) / 100;',
    cae: 'SCRUM-1986j · servidor: crear y cambiar aceptan lo que suma 100 y nada más',
  },
  {
    // Sin margen para el ruido de la coma flotante.
    fichero: 'src/modules/quotes/domain/billingPlan.ts',
    de: 'Math.abs(suma - 1) > 1e-9',
    a: 'suma !== 1',
    cae: 'SCRUM-1986j · servidor: crear y cambiar aceptan lo que suma 100 y nada más',
  },
  {
    // Un margen tan ancho que deja pasar una centésima.
    fichero: 'src/modules/quotes/domain/billingPlan.ts',
    de: 'Math.abs(suma - 1) > 1e-9',
    a: 'Math.abs(suma - 1) > 1e-3',
    cae: 'SCRUM-1986j · servidor: crear y cambiar aceptan lo que suma 100 y nada más',
  },
  {
    // La ficha vuelve a redondear cada tramo.
    fichero: 'public/dashboard/js/api.js',
    de: '    suma += pct;',
    a: '    suma += Math.round(pct * 100) / 100;',
    cae: 'SCRUM-1986j · ficha: «Guardar plan» se enciende solo con lo que suma 100, y dice cuánto suma',
  },
  {
    // El rótulo del editor da por bueno lo que «Generar» rechaza.
    fichero: 'public/dashboard/js/quotesView.js',
    de: 'const ok = Math.abs(total - 100) < 1e-7;',
    a: 'const ok = Math.round(total) === 100;',
    cae: 'SCRUM-1986j · editor: el rótulo y «Generar» dicen lo mismo que el servidor',
  },
  {
    // La suma vuelve a salir con punto en la ficha.
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "const suman = String(est.sumaPct).replace('.', ',');",
    a: 'const suman = est.sumaPct;',
    cae: 'SCRUM-1986j · ficha: «Guardar plan» se enciende solo con lo que suma 100, y dice cuánto suma',
  },
  {
    // «Condiciones de pago» vuelve a redondear al entero.
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: 'fmtNumeroEs(Math.round(s.percent * 10000) / 100)',
    a: 'fmtNumeroEs(Math.round(s.percent * 100))',
    cae: 'SCRUM-1986j · ficha: «Condiciones de pago» dice el porcentaje con sus decimales, y el entero como siempre',
  },
];

/** En puntos, como se teclean. `suma` = lo que tiene que leer la persona, con coma. */
const VALEN = [
  [30, 70], [100], [33.33, 33.33, 33.34], [12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5],
  [33.334, 33.333, 33.333], [7, 28, 65], [10, 20, 70], [0.4, 99.6], Array(10).fill(10), [58.1, 41.9],
];
const NO_VALEN = [
  { t: [50.4, 50.4, 0.4], suma: 101.2 }, { t: [49.5, 49.5], suma: 99 }, { t: Array(10).fill(9.5), suma: 95 },
  { t: [33.33, 33.33, 33.33], suma: 99.99 }, { t: [50.004, 50.004], suma: 100.008 }, { t: [50.002, 50.002], suma: 100.004 }, { t: [100.4], suma: 100.4 },
  { t: [30, 100], suma: 130 },
];
const NO_POSITIVOS = [[0, 100], [-20, 120], [100, 0]];
const plan = (t) => t.map((p, i) => ({ label: `T${i + 1}`, percentage: p / 100 }));
const NO_SUMA = 'Los tramos deben sumar exactamente el 100 %.';

test('SUELO · hay sumas de 100 que en coma flotante no dan 1 justo', () => {
  assert.ok(VALEN.some((t) => plan(t).reduce((s, x) => s + x.percentage, 0) !== 1), 'sin ninguna, el margen no se mide');
});

test('SCRUM-1986j · servidor: crear y cambiar aceptan lo que suma 100 y nada más', () => {
  const VIEJO = plan([40, 60]);
  for (const t of VALEN) {
    assert.deepEqual(validateCustomBillingPlan(plan(t)), { ok: true }, `🔴 no deja guardar ${t.join(' + ')}, que suma 100`);
    assert.deepEqual(validarEdicionPlan(VIEJO, plan(t), 0), { ok: true }, `🔴 no deja cambiar a ${t.join(' + ')}`);
  }
  for (const { t, suma } of NO_VALEN) {
    assert.deepEqual(validateCustomBillingPlan(plan(t)), { ok: false, error: NO_SUMA }, `🔴 guarda ${t.join(' + ')} = ${suma} %`);
    assert.deepEqual(validarEdicionPlan(VIEJO, plan(t), 0), { ok: false, error: 'plan_invalido', message: NO_SUMA }, `🔴 cambia a ${suma} %`);
  }
  for (const t of NO_POSITIVOS) assert.match(validateCustomBillingPlan(plan(t)).error, /mayor que 0/, `🔴 guarda ${t.join(' + ')}`);
});

test('SCRUM-1986j · ningún plan que se acepta reparte un tramo negativo, y todos cuadran con el total', () => {
  for (const t of VALEN) {
    const importes = distributeStageAmounts('1210.00', resolveBillingPlan({ customBillingPlan: plan(t) }));
    assert.ok(importes.every((i) => i > 0), `🔴 ${t.join(' + ')} → ${importes.join(' / ')}`);
    assert.equal(Math.round(importes.reduce((s, i) => s + i, 0) * 100), 121000);
  }
});

test('SCRUM-1986j · un plan YA guardado que no suma 100 se lee y se reparte como hasta ahora', () => {
  const guardado = { customBillingPlan: plan([50.4, 49.5]), paymentTerms: null };
  assert.deepEqual(resolveBillingPlan(guardado), [{ index: 0, percentage: 0.504, label: 'T1' }, { index: 1, percentage: 0.495, label: 'T2' }]);
  assert.deepEqual(distributeStageAmounts('1210.00', resolveBillingPlan(guardado)), [609.84, 600.16]);
});

// ── La pantalla, ejecutada en el banco del panel ─────────────────────────────────────────────

const respirar = async (n = 60) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const texto = (n) => String(n.textContent || '');
const conComa = (n) => String(n).replace('.', ',');
const responder = (cuerpo) => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '', blob: async () => ({}) });
const CLIENTE = { id: 3, name: 'Cliente 1986j', phone: '34000198601', mobile: null, email: null, notes: null };
const DETALLE = (t) => ({
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1,
  status: 'accepted', total: '1210.00', currency: 'EUR', payToken: 'tok1',
  lines: [{ concept: 'Reforma', qty: 1, price: 1000, tax: 0.21 }],
  createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z', customer: CLIENTE,
  merchant: { id: 7, name: 'QA 1986j', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null },
  charge: null, invoices: [], decision: { paymentTerms: null },
  billingPlan: t.map((p, i) => ({ label: `T${i + 1}`, percent: p / 100 })), nextStage: null, hasCustomPlan: true,
  asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false,
  albaranOrigen: { elegible: false, jobId: null, motivo: 'sin_trabajo' },
});

function panel(detalle) {
  const envios = [];
  const fetch = async (url, o = {}) => {
    const u = String(url);
    if (String(o.method || 'GET').toUpperCase() !== 'GET') { envios.push({ u, cuerpo: JSON.parse(String(o.body || '{}')) }); return responder({ ok: true, id: 99, number: 99, status: 'draft' }); }
    if (/\/admin\/customers/.test(u)) return responder([CLIENTE]);
    if (/\/admin\/merchant$/.test(u)) return responder({ id: 7, defaultCurrency: 'EUR', clausulasPresupuesto: [] });
    if (/\/admin\/quotes\/\d+$/.test(u)) return responder(detalle);
    return responder([]);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  b.ctx.appMerchantId = 7;
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.showToast = () => {};
  b.ctx.renderAppView = () => {};
  return { b, envios };
}

/** «Plan de cobro» de la ficha con esos tramos tecleados: qué dice, si deja guardar y qué manda. */
async function enLaFicha(t) {
  const k = panel(DETALLE(t.map((_, i) => (i === 0 ? 100 : 0))));
  const v = await pintarVista(k.b, 'renderQuoteDetailView', 1);
  assert.equal(v.error, null, `SUELO: la ficha no monta: ${v.error && v.error.message}`);
  const guardar = todos(v.contenedor).find((n) => n.tagName === 'BUTTON' && n.textContent === 'Guardar plan');
  assert.ok(guardar, 'SUELO: la ficha no pinta «Plan de cobro»');
  const cajas = todos(guardar._padre._padre).filter((n) => n.tagName === 'INPUT' && n.type === 'number');
  assert.equal(cajas.length, t.length, 'SUELO: no salen los tramos');
  t.forEach((p, i) => { cajas[i].value = String(p); cajas[i].disparar('input'); });
  const rotulo = todos(v.contenedor).map(texto).find((x) => /^Suman /.test(x));
  if (!guardar.disabled) { guardar.disparar('click'); await respirar(); }
  return { rotulo, apagado: Boolean(guardar.disabled) && k.envios.length === 0, mandado: k.envios.map((e) => e.cuerpo.customBillingPlan) };
}

/** El editor del presupuesto abierto con esos tramos, y «Generar» pulsado. */
async function enElEditor(t) {
  const k = panel(null);
  const v = await pintarVista(k.b, 'renderQuotesView', {
    customerId: CLIENTE.id, paymentTerms: 'CUSTOM', customStages: t.map((p, i) => ({ label: `T${i + 1}`, pct: p })),
    lines: [{ concept: 'Reforma', qty: 1, price: 1000, tax: 0.21 }],
  });
  assert.equal(v.error, null, `SUELO: el editor no monta: ${v.error && v.error.message}`);
  await respirar();
  const nodos = todos(v.contenedor);
  const cliente = nodos.find((x) => x.tagName === 'SELECT' && x.name === 'customer_id');
  assert.ok(cliente, 'SUELO: el editor no tiene el selector de cliente');
  cliente.value = String(CLIENTE.id);
  cliente.disparar('change');
  await respirar();
  const rotulo = nodos.map(texto).find((x) => /^Suman /.test(x));
  const generar = todos(v.contenedor).find((x) => x.tagName === 'BUTTON' && /^Generar/.test(texto(x)));
  assert.ok(generar, 'SUELO: el editor no tiene «Generar»');
  generar.disparar('click');
  await respirar(120);
  return { rotulo, textos: todos(v.contenedor).map(texto), mandado: k.envios.filter((e) => /\/quote\/create/.test(e.u)).map((e) => e.cuerpo.customBillingPlan) };
}
const llega = (mandado, t) => {
  assert.equal(mandado.length, 1, `🔴 ${t.join(' + ')} suma 100 y no deja guardarlo`);
  assert.deepEqual(mandado[0].map((x) => x.percentage), t.map((p) => p / 100));
};

test('SCRUM-1986j · ficha: «Guardar plan» se enciende solo con lo que suma 100, y dice cuánto suma', async () => {
  for (const t of VALEN) {
    const f = await enLaFicha(t);
    assert.equal(f.rotulo, 'Suman 100 % ✓');
    llega(f.mandado, t);
  }
  for (const { t, suma } of NO_VALEN) {
    const f = await enLaFicha(t);
    assert.equal(f.rotulo, `Suman ${conComa(suma)} % — ${NO_SUMA}`);
    assert.ok(f.apagado, `🔴 deja guardar un plan que suma ${suma} %`);
  }
  for (const t of NO_POSITIVOS) assert.ok((await enLaFicha(t)).apagado, `🔴 deja guardar ${t.join(' + ')}`);
});

test('SCRUM-1986j · editor: el rótulo y «Generar» dicen lo mismo que el servidor', async () => {
  for (const t of VALEN) {
    const e = await enElEditor(t);
    assert.equal(e.rotulo, 'Suman 100 % ✓');
    llega(e.mandado, t);
  }
  for (const { t, suma } of NO_VALEN) {
    const e = await enElEditor(t);
    assert.equal(e.rotulo, `Suman ${conComa(suma)} % — deben sumar 100 %`);
    assert.deepEqual(e.mandado, [], `🔴 crea el presupuesto con un plan que suma ${suma} %`);
  }
  for (const t of NO_POSITIVOS) assert.deepEqual((await enElEditor(t)).mandado, [], `🔴 crea el presupuesto con ${t.join(' + ')}`);
});

test('SCRUM-1986j · ficha: «Condiciones de pago» dice el porcentaje con sus decimales, y el entero como siempre', async () => {
  for (const [t, dice] of [
    [[33.33, 33.33, 33.34], 'T1 33,33% · T2 33,33% · T3 33,34%'], [[12.5, 87.5], 'T1 12,5% · T2 87,5%'],
    [[50, 50], 'T1 50% · T2 50%'], [[7, 28, 65], 'T1 7% · T2 28% · T3 65%'],
  ]) {
    const v = await pintarVista(panel(DETALLE(t)).b, 'renderQuoteDetailView', 1);
    assert.equal(v.error, null, `SUELO: la ficha no monta: ${v.error && v.error.message}`);
    const textos = todos(v.contenedor).filter((n) => n.tagName === 'DD').map(texto);
    assert.ok(textos.includes(dice), `🔴 no dice «${dice}»: ${JSON.stringify(textos)}`);
  }
});

test('SCRUM-1986j · editor: la vista previa dice los porcentajes con coma', async () => {
  const e = await enElEditor([12.5, 87.5]);
  assert.ok(e.textos.includes('T1 12,5% · T2 87,5%'), '🔴 la vista previa no dice «T1 12,5% · T2 87,5%»');
});

test('SCRUM-1986j · la pantalla y el servidor aceptan los mismos planes, al centésimo', () => {
  const api = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/api.js'), 'utf8');
  const pieza = api.slice(api.indexOf('function planTramosEstado'), api.indexOf('window.planTramosEstado'));
  const planTramosEstado = new Function(`${pieza}; return planTramosEstado;`)();
  let si = 0;
  for (let a = 1; a < 100; a += 0.37) for (const d of [-1, -0.5, -0.01, 0, 0.01, 0.5, 1]) {
    const p = plan([Number(a.toFixed(2)), Number((100 - a + d).toFixed(2))]);
    const servidor = validateCustomBillingPlan(p).ok;
    assert.equal(planTramosEstado(p, 0).ok, servidor, JSON.stringify(p));
    if (servidor) si++;
  }
  assert.equal(si, 268, 'SUELO: se acepta justo la pareja que suma 100 de cada vuelta');
});
