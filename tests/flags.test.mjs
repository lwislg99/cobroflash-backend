import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isFlagEnabled, FLAG_DEFAULTS } from '../dist/core/flags.js';

// La tabla P es cerrada: estos son exactamente los 13 flags del master.
// SCRUM-71 añadió VOICE_ALBARAN_ENABLED con aprobación explícita del fundador (regla 5: la
// lista es cerrada, así que crecer exige cambio de máster). Que este test se pusiera rojo al
// añadirlo es el mecanismo funcionando: la tabla no puede crecer en silencio.
// SCRUM-244 (RGPD-1) añadió MERCHANT_DELETE_ENABLED con la misma aprobación explícita («② El flag:
// MERCHANT_DELETE_ENABLED, por defecto OFF», fundador 10-ago-2026) y su fila en la Parte P. Y otra
// vez el rojo llegó solo: el flag entró y esta lista lo cazó antes que ninguna persona.
// SCRUM-1915 añadió OUTBOUND_TO_CUSTOMERS_ENABLED (el botón de emergencia de envíos) con su fila P firmada
// por delegación (SCRUM-1656 c.23102, uso nº26) sobre el GO del fundador del 2-dic-2026. Default ON: es
// el único flag cuyo OFF es el lado SEGURO (apagar = no sale nada hacia los clientes).
test('tabla P: exactamente los 14 flags del master con sus defaults', () => {
  assert.deepEqual(Object.keys(FLAG_DEFAULTS).sort(), [
    'BIZUM_AUTO_ENABLED',
    'BIZUM_MANUAL_ENABLED',
    'BOT_AI_ENABLED',
    'BOT_INBOUND_ENABLED',
    'INVOICING_ES_ENABLED',
    'MAINTENANCE_ENABLED',
    'MERCHANT_DELETE_ENABLED',
    'OUTBOUND_TO_CUSTOMERS_ENABLED',
    'PAYMENTS_CONNECT_ENABLED',
    'PUBLIC_PROFILE_ENABLED',
    'SIF_ENABLED',
    'VOICE_ALBARAN_ENABLED',
    'VOICE_QUOTE_ENABLED',
    'WHATSAPP_TEMPLATES_ENABLED',
  ]);
  // ON por defecto: el canal WhatsApp y, SCRUM-1915, el permiso de enviar a clientes (su OFF corta).
  assert.equal(FLAG_DEFAULTS.WHATSAPP_TEMPLATES_ENABLED, true);
  assert.equal(FLAG_DEFAULTS.OUTBOUND_TO_CUSTOMERS_ENABLED, true);
  assert.equal(FLAG_DEFAULTS.INVOICING_ES_ENABLED, false);
  assert.equal(FLAG_DEFAULTS.SIF_ENABLED, false);
  // Éste borra datos y es irreversible: encendido por defecto sería el peor default del sistema.
  assert.equal(FLAG_DEFAULTS.MERCHANT_DELETE_ENABLED, false);
});

test('default de la tabla cuando no hay env ni overrides', () => {
  delete process.env.VOICE_QUOTE_ENABLED;
  assert.equal(isFlagEnabled('VOICE_QUOTE_ENABLED'), false);
  delete process.env.WHATSAPP_TEMPLATES_ENABLED;
  assert.equal(isFlagEnabled('WHATSAPP_TEMPLATES_ENABLED'), true);
});

test('env override: true/1 encienden, false/0 apagan', () => {
  process.env.VOICE_QUOTE_ENABLED = 'true';
  assert.equal(isFlagEnabled('VOICE_QUOTE_ENABLED'), true);
  process.env.VOICE_QUOTE_ENABLED = '0';
  assert.equal(isFlagEnabled('VOICE_QUOTE_ENABLED'), false);
  process.env.WHATSAPP_TEMPLATES_ENABLED = 'false';
  assert.equal(isFlagEnabled('WHATSAPP_TEMPLATES_ENABLED'), false);
  delete process.env.VOICE_QUOTE_ENABLED;
  delete process.env.WHATSAPP_TEMPLATES_ENABLED;
});

test('precedencia: merchant gana a env', () => {
  process.env.BIZUM_MANUAL_ENABLED = 'true';
  assert.equal(
    isFlagEnabled('BIZUM_MANUAL_ENABLED', { merchant: { id: 7, flags: { BIZUM_MANUAL_ENABLED: false } } }),
    false,
  );
  assert.equal(
    isFlagEnabled('BIZUM_MANUAL_ENABLED', { merchant: { id: 7, flags: {} } }),
    true, // sin override del merchant, manda el env
  );
  delete process.env.BIZUM_MANUAL_ENABLED;
});

test('país: INVOICING_ES_ENABLED y SIF_ENABLED jamás se encienden fuera de ES', () => {
  process.env.INVOICING_ES_ENABLED = 'true';
  process.env.SIF_ENABLED = 'true';
  const mx = { merchant: { id: 2, country: 'MX' } };
  assert.equal(isFlagEnabled('INVOICING_ES_ENABLED', mx), false);
  assert.equal(isFlagEnabled('SIF_ENABLED', mx), false);
  // Incluso con override de merchant a true: el scope de país manda.
  assert.equal(
    isFlagEnabled('INVOICING_ES_ENABLED', { merchant: { id: 2, country: 'mx', flags: { INVOICING_ES_ENABLED: true } } }),
    false,
  );
  // Para ES sí aplica el env.
  assert.equal(isFlagEnabled('INVOICING_ES_ENABLED', { merchant: { id: 3, country: 'ES' } }), true);
  delete process.env.INVOICING_ES_ENABLED;
  delete process.env.SIF_ENABLED;
});

test('default OFF de INVOICING_ES_ENABLED para merchant ES sin env (estado pre-SIF)', () => {
  delete process.env.INVOICING_ES_ENABLED;
  assert.equal(isFlagEnabled('INVOICING_ES_ENABLED', { merchant: { id: 5, country: 'ES' } }), false);
});
