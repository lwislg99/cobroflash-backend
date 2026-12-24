// tests/scrum1444h-numero-con-revision-en-el-primer-envio.test.mjs — SCRUM-1444h
//
// EL PRIMER MENSAJE QUE RECIBE EL CLIENTE LLAMABA «12» A LA REVISIÓN 12.1, igual que sus apuntes en la ficha (WhatsApp y
// correo) y la cita del calendario. Ahora llevan el número del papel.
// 🔴 Y SIN REVISIÓN NO CAMBIA NI UN BYTE: el caso «control» compara el envío ENTERO con lo que salía antes del cambio
// (el literal se comprobó en verde sobre el código viejo).
// WhatsApp, el correo y la base están doblados: no sale nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { telefonoDePrueba } from '../scripts/_telefonos-prueba.mjs';

const D = '../dist/modules/';
const ENVIO = `${D}quotes/domain/sendQuote.service.js`;
const RUTAS = `${D}system/app/routes/quotesAdmin.routes.js`;
const TRABAJOS = `${D}jobs/app/routes/jobs.routes.js`;
const CORREO = `${D}messaging/domain/email.service.js`;
const WHATSAPP = '../dist/integrations/whatsapp.js';
const RECARGAR = [RUTAS, TRABAJOS, CORREO, `${D}system/customerEvents.service.js`, `${D}quotes/domain/quoteToken.service.js`];

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/quotes/domain/sendQuote.service.ts', de: 'const displayNum = numeroQueImprimeElPapel(quote);', a: 'const displayNum = quote.quoteNumber ?? quote.id;', cae: 'SCRUM-1444h · el primer WhatsApp de una revisión' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: 'title: `Presupuesto #${numeroQueImprimeElPapel(quote)} enviado por email`,', a: 'title: `Presupuesto #${quote.quoteNumber ?? quote.id} enviado por email`,', cae: 'SCRUM-1444h · el apunte del correo' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'Presupuesto ${s.quote.numeroVisible ?? `#${s.quote.number}`}', a: 'Presupuesto #${s.quote.number}', cae: 'SCRUM-1444h · la cita del calendario' },
];

const elegir = (fila, select) => (select ? Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, fila[k]])) : { ...fila });

/** Corre `fn` con ese presupuesto. Devuelve lo que se pidió mandar por WhatsApp y lo apuntado en la ficha. */
async function con(extra, fn) {
  const customer = { id: CLIENTE, merchantId: MERCHANT, name: 'Ana', phone: telefonoDePrueba(14442), mobile: null, email: 'ana@example.com', waOptOut: false };
  const merchant = { id: MERCHANT, name: 'Taller', legalName: null, logoUrl: null, flags: null, country: 'ES', timezone: 'Europe/Madrid', defaultCurrency: 'EUR' };
  const q = {
    id: 900, merchantId: MERCHANT, customerId: CLIENTE, quoteNumber: 12, revision: 0, status: 'sent', total: '121.00', currency: 'EUR',
    decisionToken: 'tok1444h', jobId: 5, lines: [], paymentTerms: null, chargeId: null, teamMemberId: null, customer, merchant, ...extra,
  };
  const job = {
    id: 5, merchantId: MERCHANT, customerId: CLIENTE, quoteId: 900, titulo: null, status: 'scheduled', operarioId: null,
    scheduledAt: new Date('2026-12-28T09:00:00Z'), createdAt: new Date(0), totalAceptado: '121.00', totalCobrado: '0', notas: null,
  };
  const eventos = [];
  inyectarBase({
    'quote.findUnique': ({ select }) => elegir(q, select), 'quote.findFirst': ({ select } = {}) => elegir(q, select),
    'quote.findMany': ({ select } = {}) => [elegir(q, select)], 'quote.count': () => 1,
    'customer.findFirst': (a) => (a?.where?.waOptOut === true ? null : customer), 'customer.findUnique': () => customer,
    'customer.findMany': (a) => (a?.where?.waOptOut === true ? [] : [customer]),
    'merchant.findUnique': () => merchant, 'job.findFirst': () => job, 'job.findUnique': () => job,
    'customerEvent.create': ({ data }) => { eventos.push(data); return { id: 1 }; },
  }, RECARGAR);
  const wa = moduloDeDist(WHATSAPP);
  const pedidos = [];
  wa.sendWhatsAppWindowFirst = async (p) => { pedidos.push(p); return { ok: true }; };
  const correo = moduloDeDist(CORREO);
  const correos = [];
  correo.sendQuoteEmail = async (p) => { correos.push(p.quoteId); return { ok: true }; };
  const antes = { log: console.log, error: console.error, warn: console.warn };
  const ruido = [];
  console.log = () => {}; console.error = console.warn = (...a) => ruido.push(a.join(' '));
  let respuesta;
  try { respuesta = await fn(); await new Promise((r) => setImmediate(r)); } finally { Object.assign(console, antes); }
  return { respuesta, pedidos, correos, eventos, ruido };
}

const enviar = () => moduloDeDist(ENVIO).sendQuoteWhatsAppToCustomer(900, MERCHANT);
async function ruta(modulo, metodo, camino, id) {
  const capa = moduloDeDist(modulo).default.stack.find((l) => l.route?.path === camino && l.route.methods[metodo]);
  assert.ok(capa, `🔴 CIEGO: no existe ${metodo} ${camino}`);
  let estado = 200; let cuerpo;
  const res = { status(n) { estado = n; return res; }, json(j) { cuerpo = j; return res; }, send(t) { cuerpo = t; return res; }, setHeader() { return res; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: String(id) }, query: {}, body: {}, headers: {}, teamMemberId: null }), res);
  return { estado, cuerpo };
}
const porCorreo = () => ruta(RUTAS, 'post', '/:id/send-email', 900);
const cita = () => ruta(TRABAJOS, 'get', '/:id/ics', 5);

/** El envío ENTERO, como texto, con el número que se diga. Es lo que salía antes de SCRUM-1444h. */
const envioCon = (numero) => {
  const enlace = `${moduloDeDist('../dist/core/config/env.js').BASE_URL}/pay/quote/tok1444h`;
  return JSON.stringify({
    to: telefonoDePrueba(14442), merchantId: MERCHANT, customerId: CLIENTE,
    windowText: `Hola Ana 👋\nTaller te ha preparado tu presupuesto:\n📄 *Presupuesto #${numero}* · *121,00\u00a0€*\nÁbrelo, revísalo y fírmalo desde aquí 👇\n${enlace}`,
    windowCta: { bodyText: `Hola Ana 👋\n*Taller* te ha preparado tu presupuesto:\n📄 *Presupuesto #${numero}* · *121,00\u00a0€*`, buttonText: 'Ver y firmar', url: enlace },
    template: {
      templateName: 'quote_decision_es', languageCode: 'es',
      components: [
        { type: 'body', parameters: ['Ana', 'Taller', numero, '121,00\u00a0€'].map((text) => ({ type: 'text', text })) },
        { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: 'tok1444h' }] },
      ],
    },
    sinPlantilla: false,
    log: { customerId: CLIENTE, relatedType: 'quote', relatedId: 900 },
  });
};

test('SCRUM-1444h · 🔴 control: sin revisión, el primer WhatsApp es el de siempre, byte a byte', async () => {
  for (const [extra, numero] of [[{}, '12'], [{ quoteNumber: null }, '900']]) {
    const r = await con(extra, enviar);
    assert.equal(r.pedidos.length, 1, `🔴 CIEGO: no se pidió ningún envío: ${JSON.stringify(r.respuesta)} ${r.ruido.join(' | ')}`);
    assert.equal(JSON.stringify(r.pedidos[0]), envioCon(numero));
    assert.deepEqual(r.eventos.map((e) => e.title), [`Presupuesto #${numero} enviado por WhatsApp`]);
  }
});

test('SCRUM-1444h · el primer WhatsApp de una revisión lleva 12.1 en el texto, en la plantilla y en su apunte', async () => {
  const r = await con({ revision: 1 }, enviar);
  assert.equal(JSON.stringify(r.pedidos[0]), envioCon('12.1'));
  assert.deepEqual(r.eventos.map((e) => e.title), ['Presupuesto #12.1 enviado por WhatsApp']);
});

test('SCRUM-1444h · control: sin revisión, el apunte del correo y la cita son los de siempre', async () => {
  const c = await con({}, porCorreo);
  assert.deepEqual([c.respuesta.estado, c.correos], [200, [900]], c.ruido.join(' | '));
  assert.deepEqual(c.eventos.map((e) => e.title), ['Presupuesto #12 enviado por email']);
  for (const [extra, numero] of [[{}, '12'], [{ quoteNumber: null }, '900']]) {
    const k = await con(extra, cita);
    assert.equal(k.respuesta.estado, 200, k.ruido.join(' | '));
    assert.match(k.respuesta.cuerpo, new RegExp(`SUMMARY:Trabajo: Ana · Presupuesto #${numero}\r\n`));
  }
});

test('SCRUM-1444h · el apunte del correo de una revisión lleva 12.1', async () => {
  const r = await con({ revision: 1 }, porCorreo);
  assert.deepEqual(r.eventos.map((e) => e.title), ['Presupuesto #12.1 enviado por email']);
});

test('SCRUM-1444h · la cita del calendario de una revisión lleva 12.1', async () => {
  const r = await con({ revision: 1 }, cita);
  assert.match(r.respuesta.cuerpo, /SUMMARY:Trabajo: Ana · Presupuesto #12\.1\r\n/);
});
