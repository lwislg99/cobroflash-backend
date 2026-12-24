// SCRUM-1444k · LOS DOS SITIOS QUE QUEDABAN SIN LA REVISIÓN: el correo al técnico cuando el jefe aprueba su
// presupuesto, y la fila «Presupuesto» del paquete de disputa, que lee el banco junto al PDF firmado (`#12.1`).
// Sin revisión no cambia nada. La base y el correo están doblados: no sale nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const D = '../dist/modules/';
const PRESUPUESTOS = `${D}system/app/routes/quotesAdmin.routes.js`;
const FACTURAS = `${D}system/app/routes/invoicesAdmin.routes.js`;
const AVISOS = `${D}messaging/domain/merchantNotifications.js`;

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: 'quoteId: numeroQueImprimeElPapel(quote), // A1.2', a: 'quoteId: quote.quoteNumber ?? quote.id, // A1.2', cae: 'SCRUM-1444k · el correo al técnico lleva el número con su revisión' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: 'id: true, quoteNumber: true, revision: true, status: true, total: true, currency: true, teamMemberId: true,', a: 'id: true, quoteNumber: true, status: true, total: true, currency: true, teamMemberId: true,', cae: 'SCRUM-1444k · el correo al técnico lleva el número con su revisión' },
  { fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts', de: "esc(quote ? numeroQueImprimeElPapel(quote) : '—')", a: "esc(quote?.quoteNumber ?? quote?.id ?? '—')", cae: 'SCRUM-1444k · el paquete de disputa dice el número del PDF firmado' },
];

const elegir = (fila, select) => (select ? Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, fila[k]])) : { ...fila });
const presupuesto = (extra) => ({
  id: 900, merchantId: MERCHANT, customerId: CLIENTE, quoteNumber: 12, revision: 0, status: 'pending_approval', total: '121.00',
  currency: 'EUR', teamMemberId: 4, customer: { name: 'Ana' }, acceptedAt: null, evidence: null, decisionChannel: null, ...extra,
});

async function pedir(modulo, metodo, camino, id, base) {
  inyectarBase(base, [PRESUPUESTOS, FACTURAS, AVISOS]);
  const correos = [];
  moduloDeDist(AVISOS).sendTechQuoteApprovedEmail = async (p) => { correos.push(p); return { enviado: true }; };
  const capa = moduloDeDist(modulo).default.stack.find((l) => l.route?.path === camino && l.route.methods[metodo]);
  assert.ok(capa, `🔴 CIEGO: no existe ${metodo} ${camino}`);
  let estado = 200; let cuerpo;
  const res = { status(n) { estado = n; return res; }, json(j) { cuerpo = j; return res; }, send(t) { cuerpo = t; return res; }, setHeader() { return res; }, type() { return res; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: String(id) }, query: {}, body: {}, headers: {} }), res);
  await new Promise((r) => setImmediate(r));
  assert.equal(estado, 200, `🔴 CIEGO: contestó ${estado} ${JSON.stringify(cuerpo)}`);
  return { cuerpo, correos };
}

async function numeroDelCorreo(extra) {
  const q = presupuesto(extra);
  const { correos } = await pedir(PRESUPUESTOS, 'post', '/:id/approve', 900, {
    'quote.findFirst': ({ select }) => elegir(q, select), 'quote.update': () => q,
    'teamMember.findUnique': () => ({ email: 'tecnico@example.com', name: 'Leo' }),
  });
  assert.equal(correos.length, 1, '🔴 CIEGO: no se avisó al técnico');
  return String(correos[0].quoteId);
}

async function filaDelBanco(quote) {
  const { cuerpo } = await pedir(FACTURAS, 'get', '/:id/dispute-package', 70, {
    'invoice.findFirst': () => ({
      id: 70, merchantId: MERCHANT, number: 'F-2026-0001', currency: 'EUR', total: '121.00', status: 'paid', type: 'F1', createdAt: new Date(0), quoteId: quote?.id ?? null,
      chargeId: null, charge: null, quote, customer: { id: CLIENTE, name: 'Ana', phone: null, email: null },
      merchant: { name: 'Taller', legalName: null, taxId: null, address: null, timezone: 'Europe/Madrid' },
    }),
    'whatsAppMessage.findMany': () => [],
  });
  const fila = /<tr[^>]*><th[^>]*>Presupuesto<\/th><td[^>]*>(.*?)<\/td><\/tr>/.exec(String(cuerpo));
  assert.ok(fila, '🔴 CIEGO: la hoja no trae la fila «Presupuesto»');
  return fila[1];
}

test('SCRUM-1444k · control: sin revisión, los dos salen como siempre', async () => {
  assert.equal(await numeroDelCorreo({}), '12');
  assert.equal(await numeroDelCorreo({ quoteNumber: null }), '900');
  assert.equal(await filaDelBanco(presupuesto({})), '#12 · 121,00\u00a0€');
  assert.equal(await filaDelBanco(presupuesto({ quoteNumber: null })), '#900 · 121,00\u00a0€');
  assert.equal(await filaDelBanco(null), '#— · —');
});

test('SCRUM-1444k · el correo al técnico lleva el número con su revisión', async () => {
  assert.equal(await numeroDelCorreo({ revision: 1 }), '12.1');
});

test('SCRUM-1444k · el paquete de disputa dice el número del PDF firmado', async () => {
  assert.equal(await filaDelBanco(presupuesto({ revision: 1 })), '#12.1 · 121,00\u00a0€');
});
