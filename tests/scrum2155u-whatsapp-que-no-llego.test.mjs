// tests/scrum2155u-whatsapp-que-no-llego.test.mjs — SCRUM-2155
//
// Un WhatsApp fallido dejaba el paso «Enviada» hecho. Y la ficha solo recibía el ÚLTIMO WhatsApp: si uno
// llegó y el reenvío falló, no podía saberlo. De las filas del registro a lo que se lee: la ruta REAL, por
// la app entera, y la vista REAL pintando su respuesta.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bancoDePrisma, montarAppReal, sesionesDe } from './_banco-camino-real.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/quotes/domain/whatsappDelPresupuesto.ts', de: "where: { merchantId, relatedType: 'quote', relatedId: quoteId,", a: "where: { relatedType: 'quote', relatedId: quoteId,",
    cae: 'SCRUM-2155 · el WhatsApp de otra empresa no cuenta, ni el de otro documento' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "|| waSt === 'failed';", a: ';',
    cae: 'SCRUM-2155 · solo consta un WhatsApp fallido: «Enviada» no se da por hecha' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'quote.whatsappEnviado === true || ', a: '',
    cae: 'SCRUM-2155 · WhatsApp entregado y después un reenvío fallido: «Enviada» sigue hecha' },
];

const EMPRESA = 7;
const PRESUPUESTO = 701;
const sesiones = sesionesDe(EMPRESA, { id: 5, merchantId: EMPRESA, name: 'Técnico', role: 'tecnico', status: 'active' });
const presupuesto = {
  id: PRESUPUESTO, merchantId: EMPRESA, customerId: 3, status: 'sent', total: '121.00', currency: 'EUR',
  lines: [{ concept: 'Revisión caldera', qty: 1, price: 100, tax: 0.21 }],
  quoteNumber: 12, revision: 0, teamMemberId: null, discountGlobalAmount: null,
  createdAt: new Date('2026-12-01T10:00:00Z'), updatedAt: new Date('2026-12-01T10:00:00Z'),
  tiers: null, signatureUrl: null, pdfUrl: null, chargeId: null, decisionToken: 'tok701',
  paymentTerms: 'FULL_UPFRONT', customBillingPlan: null, tags: null,
  customer: { id: 3, name: 'Cliente', phone: null, email: 'cliente@ejemplo.test', notes: null },
  merchant: { id: EMPRESA, name: 'QA 2155u', defaultCurrency: 'EUR' },
  charge: null, Invoice: [],
};

let fila = 0;
const intento = (status, dia, extra = {}) => {
  const cuando = new Date(`2026-12-${dia}T09:00:00.000Z`);
  return { id: ++fila, merchantId: EMPRESA, relatedType: 'quote', relatedId: PRESUPUESTO, status, templateName: null, createdAt: cuando, updatedAt: cuando, ...extra };
};

/** Lo que estas consultas usan de Prisma: igualdades e `in` del `where`, y `orderBy`. */
function buscar(filas, consultas = []) {
  return async ({ where = {}, orderBy = [] } = {}) => {
    consultas.push(where);
    const orden = [orderBy].flat().flatMap((o) => Object.entries(o));
    return filas
      .filter((f) => Object.entries(where).every(([k, v]) => (v && Array.isArray(v.in) ? v.in.includes(f[k]) : f[k] === v)))
      .sort((a, b) => {
        for (const [k, sentido] of orden) {
          const d = Number(a[k]) - Number(b[k]);
          if (d !== 0) return sentido === 'desc' ? -d : d;
        }
        return 0;
      });
  };
}

let app;
before(async () => { app = await montarAppReal(); });
after(async () => { await app?.cerrar(); });

async function ficha({ whatsapp = [], correo = [] }) {
  const consultas = [];
  const suyo = async (a) => (a?.where?.id === PRESUPUESTO && (a.where.merchantId ?? EMPRESA) === EMPRESA ? presupuesto : null);
  const buscarWa = buscar(whatsapp, consultas);
  bancoDePrisma().programar({
    authSession: sesiones.tabla,
    merchant: { findUnique: async () => sesiones.merchant },
    quote: { findFirst: suyo, findUnique: suyo, findMany: async () => [presupuesto] },
    emailMessage: { findMany: buscar(correo) },
    whatsAppMessage: { findMany: buscarWa, findFirst: async (a) => (await buscarWa(a))[0] ?? null },
  });
  const r = await app.pedir(`/admin/quotes/${PRESUPUESTO}`, { token: sesiones.PROPIETARIO });
  assert.equal(r.status, 200, `🔴 CIEGO: la ficha contesta ${r.status}: ${r.texto.slice(0, 200)}`);
  assert.ok(consultas.length > 0, '🔴 CIEGO: la ficha no ha consultado los WhatsApp.');

  const banco = cargarDashboard(RAIZ, { datos: (u) => (/\/admin\/quotes\/701$/.test(String(u)) ? r.json : []) });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.renderAppView = () => {};
  const v = await pintarVista(banco, 'renderQuoteDetailView', PRESUPUESTO);
  assert.equal(v.error, null, `🔴 la ficha revienta: ${v.error && v.error.message}`);
  const pasos = todos(v.contenedor).filter((n) => n.dataset && n.dataset.paso).map((n) => n.dataset.paso);
  assert.ok(pasos.length >= 3, '🔴 CIEGO: no veo los pasos.');
  return { salio: r.json.whatsappEnviado, ultimo: r.json.waDelivery && r.json.waDelivery.status, enviada: pasos[1], decidida: pasos[2] };
}

test('SCRUM-2155 · sin WhatsApp ni correo: no consta, y la ficha queda como estaba', async () => {
  assert.deepEqual(await ficha({}), { salio: false, ultimo: null, enviada: 'done', decidida: 'current' });
});

test('SCRUM-2155 · enviado, entregado o leído: consta que salió', async () => {
  for (const estado of ['sent', 'delivered', 'read']) {
    assert.deepEqual(await ficha({ whatsapp: [intento(estado, '10')] }), { salio: true, ultimo: estado, enviada: 'done', decidida: 'current' }, estado);
  }
});

test('SCRUM-2155 · solo consta un WhatsApp fallido: «Enviada» no se da por hecha', async () => {
  assert.deepEqual(await ficha({ whatsapp: [intento('failed', '10')] }), { salio: false, ultimo: 'failed', enviada: 'current', decidida: 'pending' });
});

test('SCRUM-2155 · WhatsApp entregado y después un reenvío fallido: «Enviada» sigue hecha', async () => {
  assert.deepEqual(await ficha({ whatsapp: [intento('delivered', '10'), intento('failed', '12')] }), { salio: true, ultimo: 'failed', enviada: 'done', decidida: 'current' });
});

test('SCRUM-2155 · entregado, reenvío fallido y además el correo rebotado: «Enviada» sigue hecha', async () => {
  const f = await ficha({ whatsapp: [intento('delivered', '10'), intento('failed', '12')], correo: [intento('rebotado', '13')] });
  assert.deepEqual([f.salio, f.enviada], [true, 'done']);
});

test('SCRUM-2155 · WhatsApp fallido, pero el correo llegó: «Enviada» sigue hecha', async () => {
  const f = await ficha({ whatsapp: [intento('failed', '10')], correo: [intento('entregado', '11')] });
  assert.deepEqual([f.salio, f.enviada], [false, 'done']);
});

test('SCRUM-2155 · WhatsApp fallido y correo rebotado: no le ha llegado nada', async () => {
  const f = await ficha({ whatsapp: [intento('failed', '10')], correo: [intento('rebotado', '11')] });
  assert.deepEqual([f.salio, f.enviada], [false, 'current']);
});

test('SCRUM-2155 · el WhatsApp de otra empresa no cuenta, ni el de otro documento', async () => {
  const f = await ficha({ whatsapp: [
    intento('delivered', '10', { merchantId: 8 }),
    intento('delivered', '11', { relatedId: PRESUPUESTO + 1 }),
    intento('delivered', '12', { relatedType: 'invoice' }),
    intento('failed', '13'),
  ] });
  assert.deepEqual([f.salio, f.enviada], [false, 'current'], '🔴 ha contado un WhatsApp que no es de este presupuesto.');
});
