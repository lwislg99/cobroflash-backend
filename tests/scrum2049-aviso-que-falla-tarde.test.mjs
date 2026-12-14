// tests/scrum2049-aviso-que-falla-tarde.test.mjs — SCRUM-2049 (D2)
//
// El aviso al profesional («te han aceptado el presupuesto», «te han pagado») sale primero como texto
// y, si la ventana de 24 h está cerrada, como plantilla `merchant_alert_es`. La plantilla sólo salía
// si Meta rechazaba el texto EN LA RESPUESTA. Meta documenta que el error también puede volver después,
// por el webhook: entonces el texto contaba como enviado y el aviso se perdía.
//
// Módulos reales de `dist/` (aviso, `whatsapp.ts` con sus guards y el estado del webhook), base doblada
// y WhatsApp en dry-run: lo que se cuenta es el buzón. El estado se entrega con `updateWaMessageStatus`
// y el error con la MISMA forma que escribe el webhook (`<código>: <título>`).
process.env.WHATSAPP_DRY_RUN = '1';
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/integrations/whatsappNotifications.ts',
    de: 'apuntarRescate((windowResult as any).data?.messages?.[0]?.id, porPlantilla);',
    a: '',
    cae: 'texto aceptado y fallo 131047 por el webhook: el aviso sale con la plantilla',
  },
  {
    fichero: 'src/modules/messaging/domain/whatsappLog.service.ts',
    de: 'await rescatarSiVentanaCerrada(waMessageId, status, error);',
    a: '',
    cae: 'texto aceptado y fallo 131047 por el webhook: el aviso sale con la plantilla',
  },
  {
    fichero: 'src/modules/messaging/domain/rescateDeAvisos.ts',
    de: '  pendientes.delete(waMessageId);\n  if (p.hasta',
    a: '  if (p.hasta',
    cae: 'el mismo estado entregado dos veces: UNA plantilla',
  },
  {
    fichero: 'src/modules/messaging/domain/rescateDeAvisos.ts',
    de: "|| !(error ?? '').startsWith(VENTANA_CERRADA)",
    a: '',
    cae: 'otro error (131026, número sin WhatsApp): no sale plantilla',
  },
  {
    fichero: 'src/modules/messaging/domain/rescateDeAvisos.ts',
    de: "if (!p || status !== 'failed') return;",
    a: 'if (!p) return;',
    cae: 'enviado y luego fallido: el estado «sent» no gasta el rescate',
  },
];

const MERCHANT = 4242;
const TEL_PRO = '34000002149'; // rango imposible (SCRUM-262)
const VENTANA = '131047: Re-engagement message';

inyectarBase({
  'merchant.findUnique': () => ({ id: MERCHANT, name: 'Taller 2049', legalName: null, country: 'ES', timezone: null, flags: null }),
  'whatsAppMessage.create': () => ({ id: 1 }),
}, ['../dist/modules/messaging/domain/whatsappLog.service.js', '../dist/integrations/whatsappNotifications.js']);
const wa = moduloDeDist('../dist/integrations/whatsapp.js');
const { notifyMerchantAlert } = moduloDeDist('../dist/integrations/whatsappNotifications.js');
const { updateWaMessageStatus } = moduloDeDist('../dist/modules/messaging/domain/whatsappLog.service.js');

/** Manda el aviso por texto y devuelve el buzón y el identificador que Meta le dio. */
async function avisar(extra = {}) {
  const buzon = [];
  globalThis.__waDryRunOutbox = buzon;
  // El identificador no lo devuelve `notifyMerchantAlert`: se lee de lo que contesta el envío real.
  const ids = [];
  const nombre = extra.cta ? 'sendWhatsAppCtaUrl' : 'sendWhatsAppText';
  const original = wa[nombre];
  wa[nombre] = async (p) => { const r = await original(p); ids.push(r.data?.messages?.[0]?.id); return r; };
  try {
    const r = await notifyMerchantAlert({
      merchantId: MERCHANT, merchantPhone: TEL_PRO, customerName: 'Ana', action: 'ha aceptado tu presupuesto',
      detail: '12,10 € · Presupuesto #20', freeText: 'Ana aceptó tu presupuesto #20 por 12,10 €', ...extra,
    });
    assert.deepEqual(r, { ok: true, via: 'text' }, 'precondición: el texto tiene que contar como enviado');
    assert.equal(buzon.length, 1, 'precondición: en el buzón, sólo el texto');
    assert.ok(ids[0], 'CIEGO: no se capturó el identificador del mensaje');
  } finally { wa[nombre] = original; }
  return { buzon, id: ids[0] };
}
const plantillas = (buzon) => buzon.filter((m) => m.kind === 'template');

test('texto aceptado y fallo 131047 por el webhook: el aviso sale con la plantilla', async () => {
  const { buzon, id } = await avisar();
  // El buzón del dry-run no guarda las variables: se leen de la llamada.
  const llamadas = [];
  const original = wa.sendWhatsAppTemplate;
  wa.sendWhatsAppTemplate = async (a) => { llamadas.push(a); return original(a); };
  try { await updateWaMessageStatus(id, 'failed', VENTANA); } finally { wa.sendWhatsAppTemplate = original; }
  const p = plantillas(buzon);
  assert.equal(p.length, 1, 'el aviso se perdió: Meta dijo que no llegó y no salió la plantilla');
  assert.equal(p[0].templateName, 'merchant_alert_es');
  assert.equal(p[0].to, TEL_PRO);
  const cuerpo = llamadas[0].components.find((c) => c.type === 'body').parameters.map((v) => v.text);
  assert.deepEqual(cuerpo, ['Ana', 'ha aceptado tu presupuesto', '12,10 € · Presupuesto #20']);
});

test('con botón-enlace (disputas): también', async () => {
  const { buzon, id } = await avisar({ cta: { text: 'Ver', url: 'https://yaqu.app/dashboard/' } });
  await updateWaMessageStatus(id, 'failed', VENTANA);
  assert.equal(plantillas(buzon).length, 1);
});

test('el mismo estado entregado dos veces: UNA plantilla', async () => {
  const { buzon, id } = await avisar();
  await updateWaMessageStatus(id, 'failed', VENTANA);
  await updateWaMessageStatus(id, 'failed', VENTANA);
  assert.equal(plantillas(buzon).length, 1);
});

test('enviado y luego fallido: el estado «sent» no gasta el rescate', async () => {
  const { buzon, id } = await avisar();
  await updateWaMessageStatus(id, 'sent', null);
  await updateWaMessageStatus(id, 'failed', VENTANA);
  assert.equal(plantillas(buzon).length, 1);
});

test('otro error (131026, número sin WhatsApp): no sale plantilla', async () => {
  const { buzon, id } = await avisar();
  await updateWaMessageStatus(id, 'failed', '131026: Message undeliverable');
  assert.equal(plantillas(buzon).length, 0);
});

test('entregado: no sale plantilla', async () => {
  const { buzon, id } = await avisar();
  await updateWaMessageStatus(id, 'delivered', null);
  assert.equal(plantillas(buzon).length, 0);
});

test('un mensaje que no es un aviso al profesional no dispara nada', async () => {
  const buzon = [];
  globalThis.__waDryRunOutbox = buzon;
  await updateWaMessageStatus('wamid.de-otro', 'failed', VENTANA);
  assert.equal(buzon.length, 0);
});
