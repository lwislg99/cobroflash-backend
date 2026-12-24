// tests/scrum1961-avisos-al-pro-con-envios-apagados.test.mjs — SCRUM-1961
//
// Fila P de `OUTBOUND_TO_CUSTOMERS_ENABLED`: «OFF corta TODO envío a cliente final … no corta avisos al merchant». Tres
// avisos que van al teléfono del PROFESIONAL (`merchant.whatsappPhone`) se cortaban con el OFF, por no declarar la
// exención que lee la puerta de `whatsapp.ts` (`exentoDeLaPuerta`, SCRUM-1953):
//   ① la propuesta de mantenimiento, con sus botones;
//   ② la respuesta a esos botones;
//   ③ «presupuesto pendiente de tu aprobación».
//
// Se corre el camino real de `dist/` con la base doblada y WhatsApp en dry-run: los guards se pasan TODOS y no sale nada.
// El control de que la puerta sigue cerrada para el cliente es el mismo botón «Aprobar y enviar»: al cliente no le llega.
process.env.WHATSAPP_DRY_RUN = '1';
delete process.env.OUTBOUND_TO_CUSTOMERS_ENABLED;
delete process.env.MAINTENANCE_ENABLED;
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/maintenance/domain/maintenance.service.ts',
    de: "        exentoDeLaPuerta: 'aviso-al-merchant', // SCRUM-1961: va al teléfono del merchant, no a un cliente\n",
    a: '',
    cae: 'con los envíos apagados, la propuesta de mantenimiento le llega al profesional',
  },
  {
    fichero: 'src/modules/maintenance/domain/maintenance.service.ts',
    de: "sendWhatsAppText({ to: proPhone, text, merchantId: plan.merchantId, exentoDeLaPuerta: 'aviso-al-merchant' })",
    a: 'sendWhatsAppText({ to: proPhone, text, merchantId: plan.merchantId })',
    cae: 'con los envíos apagados, la respuesta a los botones le llega al profesional',
  },
  {
    fichero: 'src/modules/quotes/app/routes/quotes.routes.ts',
    de: "          exentoDeLaPuerta: 'aviso-al-merchant', // SCRUM-1961: va al teléfono del merchant, no a un cliente\n",
    a: '',
    cae: 'con los envíos apagados, «pendiente de tu aprobación» le llega al profesional',
  },
];

const MANT = '../dist/modules/maintenance/domain/maintenance.service.js';
const RUTAS_QUOTES = '../dist/modules/quotes/app/routes/quotes.routes.js';
const PUERTA = '../dist/core/envios/puertaDeEnvio.js';
const EVENTOS = '../dist/modules/system/customerEvents.service.js';
const LOG_WA = '../dist/modules/messaging/domain/whatsappLog.service.js';
const TEL_PRO = '34000001961'; // rango imposible (SCRUM-262)
const TEL_CLIENTE = '34000001962';
const A_MEDIODIA = new Date('2026-12-10T11:00:00Z'); // 12:00 en Madrid: dentro de la franja
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function sembrar({ envios }) {
  const cortados = [];
  const merchant = {
    id: MERCHANT, name: 'Taller 1961', legalName: null, country: 'ES', timezone: 'Europe/Madrid', trade: 'fontanero',
    whatsappPhone: TEL_PRO, approvalThreshold: '100.00', nextQuoteNumber: 1, quoteSeriesYear: 2026,
    flags: { MAINTENANCE_ENABLED: true, OUTBOUND_TO_CUSTOMERS_ENABLED: envios },
  };
  const customer = { id: CLIENTE, merchantId: MERCHANT, name: 'Cliente 1961', phone: TEL_CLIENTE, mobile: null, waOptOut: false };
  const plan = { id: 7, merchantId: MERCHANT, customerId: CLIENTE, quoteId: null, title: 'Revisión de termo', intervalMonths: 12,
    nextDueAt: new Date('2026-12-01T00:00:00Z'), active: true, lastProposedAt: null, rejectedStreak: 0 };
  const borrador = { id: 991, merchantId: MERCHANT, customerId: CLIENTE, quoteNumber: 1, seriesYear: 2026, status: 'draft', origin: 'maintenance',
    total: '150.00', currency: 'EUR', decisionToken: 'f'.repeat(32), merchant, customer };
  inyectarBase({
    'authSession.findUnique': () => ({ type: 'session', expiresAt: new Date(Date.now() + 3600e3), teamMemberId: 9, teamMember: { id: 9, status: 'active' } }),
    'merchant.findUnique': () => merchant,
    'maintenancePlan.findMany': () => [plan],
    'maintenancePlan.findUnique': () => plan,
    'customer.findUnique': () => customer,
    'customer.findFirst': () => customer,
    'quote.findFirst': () => borrador,
    'quote.findUnique': () => borrador,
    'quote.create': ({ data }) => ({ id: 1961, ...data }),
    'whatsAppMessage.create': ({ data }) => { if (data.status === 'failed') cortados.push(data); return { id: 1 }; },
    'customerEvent.create': () => ({ id: 1 }),
  }, [MANT, RUTAS_QUOTES, PUERTA, EVENTOS, LOG_WA]);
  globalThis.__waDryRunOutbox = [];
  return { cortados, a: (tel) => globalThis.__waDryRunOutbox.filter((m) => m.to === tel) };
}

async function crearPresupuestoPorAprobar() {
  const capa = moduloDeDist(RUTAS_QUOTES).default.stack.find((l) => l.route?.path === '/create' && l.route.methods.post);
  assert.ok(capa, 'CIEGO: no encuentro POST /quote/create');
  const salida = {};
  const res = { status(s) { salida.status = s; return res; }, json(j) { salida.data = j; return res; }, setHeader() { return res; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, headers: { cookie: 'pf_session=tok1961' },
    body: { merchant_id: MERCHANT, customer_id: CLIENTE, currency: 'eur', lines: [{ concept: 'Cuadro', qty: 1, price: 1000, tax: 0.21 }] } }), res);
  await esperar(50); // el aviso no se espera en la ruta
  assert.equal(salida.data?.status, 'pending_approval', `CIEGO: el presupuesto no quedó por aprobar (${JSON.stringify(salida)})`);
}

test('con los envíos apagados, la propuesta de mantenimiento le llega al profesional', async () => {
  const b = sembrar({ envios: false });
  const r = await moduloDeDist(MANT).runMaintenanceProposals(A_MEDIODIA);
  assert.equal(r.proposed, 1, `CIEGO: el ciclo no propuso (${JSON.stringify(r)})`);
  assert.equal(b.a(TEL_PRO).length, 1, `🔴 el aviso al profesional se cortó: ${JSON.stringify(b.cortados)}`);
  assert.equal(b.a(TEL_CLIENTE).length, 0);
});

test('con los envíos apagados, la respuesta a los botones le llega al profesional', async () => {
  for (const accion of ['later', 'cancel']) {
    const b = sembrar({ envios: false });
    assert.equal(await moduloDeDist(MANT).handleMaintenanceButton(TEL_PRO, accion, 7, 991), true);
    assert.equal(b.a(TEL_PRO).length, 1, `🔴 ${accion}: la respuesta al profesional se cortó: ${JSON.stringify(b.cortados)}`);
  }
});

test('con los envíos apagados, «pendiente de tu aprobación» le llega al profesional', async () => {
  const b = sembrar({ envios: false });
  await crearPresupuestoPorAprobar();
  assert.equal(b.a(TEL_PRO).length, 1, `🔴 el aviso al profesional se cortó: ${JSON.stringify(b.cortados)}`);
  assert.match(JSON.stringify(b.a(TEL_PRO)[0]), /pendiente de tu aprobación/);
});

test('con los envíos apagados, al CLIENTE no le llega nada: «Aprobar y enviar» sigue cortado', async () => {
  const apagado = sembrar({ envios: false });
  await moduloDeDist(MANT).handleMaintenanceButton(TEL_PRO, 'ok', 7, 991);
  assert.equal(apagado.a(TEL_CLIENTE).length, 0, '🔴 con el OFF le ha salido un WhatsApp al cliente');
  assert.ok(apagado.cortados.some((f) => f.toPhone === TEL_CLIENTE && f.error === 'envios_apagados'),
    `CIEGO: no consta que lo cortara la puerta: ${JSON.stringify(apagado.cortados)}`);
  // Control: con los envíos encendidos, el mismo camino SÍ le llega al cliente.
  const encendido = sembrar({ envios: true });
  await moduloDeDist(MANT).handleMaintenanceButton(TEL_PRO, 'ok', 7, 991);
  assert.equal(encendido.a(TEL_CLIENTE).length, 1, 'CIEGO: con los envíos encendidos tampoco sale, y el «no sale» no dice nada');
});
