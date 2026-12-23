// tests/scrum2155s-correo-en-la-ficha.test.mjs — SCRUM-2155 y SCRUM-1558 b, la mitad de SERVIDOR (S1)
//
// La ficha del presupuesto no sabía si el presupuesto había salido por correo, ni si ese correo
// rebotó. `sendQuoteEmail` deja una fila en `email_messages` por cada intento; aquí se prueba que
// `GET /admin/quotes/:id` la resume en `correoEnviado` y `ultimoCorreo`.
//
// Por la app REAL (sesión, permisos y ruta) con la base doblada. El doble FILTRA y ORDENA según lo
// que la consulta pide: si la consulta dejara de filtrar por empresa, la fila ajena entraría.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { bancoDePrisma, montarAppReal, sesionesDe } from './_banco-camino-real.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin la empresa en el filtro, entra el correo de otra (regla 2).
    fichero: 'src/modules/quotes/domain/correoDelPresupuesto.ts',
    de: "where: { merchantId, relatedType: 'quote', relatedId: quoteId },",
    a: "where: { relatedType: 'quote', relatedId: quoteId },",
    cae: 'el correo de otra empresa no cuenta',
  },
  {
    // El más antiguo en vez del más reciente.
    fichero: 'src/modules/quotes/domain/correoDelPresupuesto.ts',
    de: "orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],",
    a: "orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],",
    cae: 'rebotado y después otro que salió',
  },
];

const EMPRESA = 7;
const OTRA_EMPRESA = 8;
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
  merchant: { id: EMPRESA, name: 'QA 2155s', defaultCurrency: 'EUR' },
  charge: null, Invoice: [],
};

let fila = 0;
const correo = (status, dia, extra = {}) => ({
  id: ++fila, merchantId: EMPRESA, relatedType: 'quote', relatedId: PRESUPUESTO, kind: 'presupuesto',
  toEmail: 'cliente@ejemplo.test', error: status === 'rebotado' ? '550 no such user cliente@ejemplo.test' : null,
  status, createdAt: new Date(`2026-12-${dia}T09:00:00.000Z`), ...extra,
});

/** `findMany` de verdad en lo que esta consulta usa: igualdades del `where`, `orderBy`, `select`. */
function buscarCorreos(filas, consultas) {
  return async ({ where = {}, orderBy = [], select } = {}) => {
    consultas.push(where);
    const orden = [orderBy].flat().flatMap((o) => Object.entries(o));
    return filas
      .filter((f) => Object.entries(where).every(([k, v]) => f[k] === v))
      .sort((a, b) => {
        for (const [k, sentido] of orden) {
          const d = Number(a[k]) - Number(b[k]);
          if (d !== 0) return sentido === 'desc' ? -d : d;
        }
        return 0;
      })
      .map((f) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, f[k]])) : f));
  };
}

let app;
before(async () => { app = await montarAppReal(); });
after(async () => { await app?.cerrar(); });

async function ficha(filas) {
  const consultas = [];
  const suyo = async (a) => (a?.where?.id === PRESUPUESTO && (a.where.merchantId ?? EMPRESA) === EMPRESA ? presupuesto : null);
  bancoDePrisma().programar({
    authSession: sesiones.tabla,
    merchant: { findUnique: async () => sesiones.merchant },
    quote: { findFirst: suyo, findUnique: suyo, findMany: async () => [presupuesto] },
    emailMessage: { findMany: buscarCorreos(filas, consultas) },
  });
  const r = await app.pedir(`/admin/quotes/${PRESUPUESTO}`, { token: sesiones.PROPIETARIO });
  assert.equal(r.status, 200, `🔴 CIEGO: la ficha contesta ${r.status}: ${r.texto.slice(0, 200)}`);
  assert.equal(r.json.id, PRESUPUESTO, '🔴 CIEGO: no es la ficha pedida.');
  return { correoEnviado: r.json.correoEnviado, ultimoCorreo: r.json.ultimoCorreo, texto: r.texto, consultas };
}

test('SCRUM-2155 · sin correos: no enviado, y el último es null (no ausente)', async () => {
  const f = await ficha([]);
  assert.equal(f.correoEnviado, false);
  assert.equal(f.ultimoCorreo, null);
});

test('SCRUM-2155 · enviado: consta el envío, su estado y su fecha', async () => {
  const f = await ficha([correo('aceptado_sin_confirmacion', '10')]);
  assert.equal(f.correoEnviado, true);
  assert.deepEqual(f.ultimoCorreo, { status: 'aceptado_sin_confirmacion', at: '2026-12-10T09:00:00.000Z' });
});

test('SCRUM-1558 b · rebotado: no cuenta como enviado, y no viaja ni la dirección ni el motivo', async () => {
  const rebote = correo('rebotado', '10');
  assert.ok(rebote.error.includes('550 no such user'), '🔴 CIEGO: la fila no lleva motivo que callar.');
  const f = await ficha([rebote]);
  assert.equal(f.correoEnviado, false, '🔴 un correo rebotado no llegó.');
  assert.deepEqual(f.ultimoCorreo, { status: 'rebotado', at: '2026-12-10T09:00:00.000Z' },
    '🔴 el último correo lleva algo más (o menos) que estado y fecha.');
  assert.ok(!f.texto.includes('550 no such user'), '🔴 el motivo del proveedor ha salido a la pantalla.');
});

test('SCRUM-1558 b · rebotado y después otro que salió: manda el más reciente', async () => {
  const f = await ficha([correo('rebotado', '10'), correo('entregado', '12')]);
  assert.equal(f.correoEnviado, true);
  assert.deepEqual(f.ultimoCorreo, { status: 'entregado', at: '2026-12-12T09:00:00.000Z' });
});

test('SCRUM-1558 b · salió y el último rebotó: consta el envío y también el rebote', async () => {
  const f = await ficha([correo('entregado', '10'), correo('rebotado', '12')]);
  assert.equal(f.correoEnviado, true);
  assert.deepEqual(f.ultimoCorreo, { status: 'rebotado', at: '2026-12-12T09:00:00.000Z' });
});

test('SCRUM-2155 · el correo de otra empresa no cuenta, ni el de otro documento', async () => {
  const f = await ficha([
    correo('entregado', '10', { merchantId: OTRA_EMPRESA }),
    correo('entregado', '11', { relatedId: PRESUPUESTO + 1 }),
    correo('entregado', '12', { relatedType: 'invoice' }),
  ]);
  assert.ok(f.consultas.length > 0, '🔴 CIEGO: la ficha no ha consultado los correos.');
  assert.equal(f.correoEnviado, false, '🔴 ha contado un correo que no es de este presupuesto.');
  assert.equal(f.ultimoCorreo, null);
});
