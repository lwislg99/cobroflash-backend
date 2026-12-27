// SCRUM-1444l · LA RESPUESTA AL PROFESIONAL TRAS «APROBAR Y ENVIAR» (mantenimiento) dice el mismo número que el
// presupuesto que recibe el cliente, con su revisión. Sin revisión, el mensaje es byte a byte el de siempre.
// Se corre el camino real de `dist/` con la base doblada y WhatsApp en dry-run: no sale nada.
process.env.WHATSAPP_DRY_RUN = '1';
delete process.env.OUTBOUND_TO_CUSTOMERS_ENABLED;
delete process.env.MAINTENANCE_ENABLED;
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/domain/maintenance.service.ts', de: 'Presupuesto #${numeroQueImprimeElPapel(draft)} enviado', a: 'Presupuesto #${draft.quoteNumber ?? draft.id} enviado', cae: 'SCRUM-1444l · con revisión, el profesional lee el número que recibe el cliente' },
  { fichero: 'src/modules/maintenance/domain/maintenance.service.ts', de: 'Presupuesto #${numeroQueImprimeElPapel(draft)} enviado', a: 'Presupuesto #${draft.quoteNumber}.${draft.revision} enviado', cae: 'SCRUM-1444l · control: sin revisión, el mensaje es el de siempre' },
  { fichero: 'src/modules/maintenance/domain/maintenance.service.ts', de: 'Presupuesto #${numeroQueImprimeElPapel(draft)} enviado', a: 'Presupuesto #${numeroQueImprimeElPapel({ ...draft, id: 0 })} enviado', cae: 'SCRUM-1444l · control: sin número, sale el id como siempre' },
];

const MANT = '../dist/modules/maintenance/domain/maintenance.service.js';
const TEL_PRO = '34000001441'; // rango imposible (SCRUM-262)
const TEL_CLIENTE = '34000001442';

/** Pulsa «Aprobar y enviar» y devuelve lo que habría salido hacia cada teléfono. */
async function aprobar(extra) {
  const merchant = {
    id: MERCHANT, name: 'Taller 1444', legalName: null, country: 'ES', timezone: 'Europe/Madrid', trade: 'fontanero', whatsappPhone: TEL_PRO,
    flags: { MAINTENANCE_ENABLED: true, OUTBOUND_TO_CUSTOMERS_ENABLED: true },
  };
  const customer = { id: CLIENTE, merchantId: MERCHANT, name: 'Ana', phone: TEL_CLIENTE, mobile: null, waOptOut: false };
  const plan = { id: 7, merchantId: MERCHANT, customerId: CLIENTE, intervalMonths: 12, active: true, rejectedStreak: 0 };
  const borrador = {
    id: 991, merchantId: MERCHANT, customerId: CLIENTE, quoteNumber: 12, revision: 0, seriesYear: 2026, status: 'draft', origin: 'maintenance',
    total: '150.00', currency: 'EUR', decisionToken: 'f'.repeat(32), merchant, customer, ...extra,
  };
  inyectarBase({
    'merchant.findUnique': () => merchant, 'maintenancePlan.findUnique': () => plan,
    'customer.findUnique': () => customer, 'customer.findFirst': () => customer,
    'quote.findFirst': () => borrador, 'quote.findUnique': () => borrador,
    'whatsAppMessage.create': () => ({ id: 1 }), 'whatsAppMessage.findFirst': () => ({ id: 1 }), // ventana abierta: el texto del cliente se ve entero
    'customerEvent.create': () => ({ id: 1 }),
  }, [MANT, '../dist/core/envios/puertaDeEnvio.js', '../dist/modules/system/customerEvents.service.js', '../dist/modules/messaging/domain/whatsappLog.service.js']);
  globalThis.__waDryRunOutbox = [];
  assert.equal(await moduloDeDist(MANT).handleMaintenanceButton(TEL_PRO, 'ok', 7, 991), true);
  const a = (tel) => globalThis.__waDryRunOutbox.filter((m) => m.to === tel);
  assert.equal(a(TEL_PRO).length, 1, '🔴 CIEGO: no se contestó al profesional');
  assert.equal(a(TEL_CLIENTE).length, 1, '🔴 CIEGO: no salió el presupuesto al cliente');
  return { pro: a(TEL_PRO)[0].text, cliente: a(TEL_CLIENTE)[0].bodyText };
}

test('SCRUM-1444l · control: sin revisión, el mensaje es el de siempre', async () => {
  const { pro, cliente } = await aprobar({});
  assert.equal(pro, '✅ Presupuesto #12 enviado al cliente. Próxima revisión: en 12 meses.');
  assert.match(cliente, /Presupuesto #12\*/);
});

test('SCRUM-1444l · control: sin número, sale el id como siempre', async () => {
  const { pro } = await aprobar({ quoteNumber: null });
  assert.equal(pro, '✅ Presupuesto #991 enviado al cliente. Próxima revisión: en 12 meses.');
});

test('SCRUM-1444l · con revisión, el profesional lee el número que recibe el cliente', async () => {
  const { pro, cliente } = await aprobar({ revision: 1 });
  assert.match(cliente, /Presupuesto #12\.1\*/, '🔴 CIEGO: al cliente no le llega «12.1»');
  assert.equal(pro, '✅ Presupuesto #12.1 enviado al cliente. Próxima revisión: en 12 meses.');
});
