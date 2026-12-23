// tests/scrum2163-importe-de-la-proxima-factura.test.mjs — SCRUM-2163, la mitad del servidor
//
// La hoja «Generar factura» dice «Repasa el importe antes de seguir». El importe que enseña tiene que
// ser, al céntimo, el de la factura que se crea. Aquí se lee la ficha, se EMITE por la ruta de verdad
// sobre el banco con estado, y se compara con la fila escrita: no con otra llamada a la misma función.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reqDeSesion } from './_arnes-de-router.mjs';
// El banco ANTES que `dist/`: deja el doble de la base, el PDF y el correo.
const { banco, prisma, reiniciar, requiere, rutaDe, asentar, M_PT, CLIENTE } = await import('./_banco-emision-con-estado.mjs');
const { getQuoteDetailAdmin } = requiere(rutaDe('dist/modules/system/quoteAdmin.js'));
const router = requiere(rutaDe('dist/modules/system/app/routes/quotesAdmin.routes.js')).default;
const { calcTotal } = requiere(rutaDe('dist/core/utils/utils.js'));

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/quotes/domain/importeDeLaProximaFactura.ts',
    de: 'if (facturas > 0) return null;',
    a: 'if (facturas > 99) return null;',
    cae: 'SCRUM-2163 · sin próxima factura el importe es null, no un cero',
  },
  {
    fichero: 'src/modules/quotes/domain/importeDeLaProximaFactura.ts',
    de: "if (quote.status !== 'accepted' || tieneDescuentoGlobalConVariosIva(quote)) return null;",
    a: 'if (tieneDescuentoGlobalConVariosIva(quote)) return null;',
    cae: 'SCRUM-2163 · sin próxima factura el importe es null, no un cero',
  },
  {
    fichero: 'src/modules/system/quoteAdmin.ts',
    de: 'importeProximaFactura: importeDeLaProximaFactura(quote, (quote.Invoice || []).length, planView.nextStage),',
    a: 'importeProximaFactura: Number(quote.total),',
    cae: 'SCRUM-2163 · sin tramos, con el total guardado desfasado',
  },
];

// El banco no sabe las relaciones del presupuesto: se las pone este fichero, desde sus mismas tablas.
const leerQuote = prisma.quote.findFirst;
prisma.quote.findFirst = async (a) => {
  const { include, ...resto } = a ?? {};
  const q = await leerQuote(resto);
  if (!q || !include) return q;
  return {
    ...q,
    merchant: { ...banco.tablas.merchant.find((m) => m.id === q.merchantId) },
    customer: { ...banco.tablas.customer.find((c) => c.id === q.customerId) },
    charge: null,
    Invoice: banco.tablas.invoice.filter((i) => i.quoteId === q.id).map((i) => ({ ...i })),
  };
};

const L = (price, tax = 0.21, extra = {}) => ({ concept: 'Obra', qty: 1, price, tax, ...extra });
const MITADES = [{ label: 'Anticipo', percentage: 0.5 }, { label: 'Resto', percentage: 0.5 }];

function guardar(campos) {
  reiniciar();
  Object.assign(banco.tablas.customer.find((c) => c.id === CLIENTE), { merchantId: M_PT });
  const q = {
    id: 2163, merchantId: M_PT, customerId: CLIENTE, quoteNumber: null, revision: 0, status: 'accepted', currency: 'EUR',
    discountGlobalAmount: null, paymentTerms: 'MANUAL', customBillingPlan: null, decisionToken: 'tok2163',
    signatureUrl: null, payMethods: null, tiers: null, tags: null, docHeaderText: null, docFooterText: null,
    createdAt: new Date('2026-12-01T10:00:00Z'), updatedAt: new Date('2026-12-01T10:00:00Z'), ...campos,
  };
  q.total ??= calcTotal(q.lines, q.discountGlobalAmount).toFixed(2);
  banco.tablas.quote.push(q);
  return q;
}
const anunciado = async () => (await getQuoteDetailAdmin(2163, M_PT)).importeProximaFactura;

/** POST a la ruta de verdad (su último manejador). Devuelve el código y la fila de factura escrita. */
async function emitir(ruta) {
  const capa = router.stack.find((c) => c.route?.path === ruta && c.route.methods.post);
  assert.ok(capa, `🔴 CIEGO: no encuentro POST ${ruta}`);
  const antes = banco.tablas.invoice.length;
  const res = { code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({
    rol: 'admin', merchantId: M_PT, params: { id: '2163' }, body: {}, query: {}, headers: {}, get: () => undefined,
  }), res);
  await asentar();
  return { code: res.code, body: res.body, factura: banco.tablas.invoice[antes] ?? null };
}
async function anunciaLoQueEmite(ruta) {
  const importe = await anunciado();
  const { code, body, factura } = await emitir(ruta);
  assert.equal(code, 201, `🔴 CIEGO: no se ha emitido (${code} ${JSON.stringify(body)})`);
  assert.equal(importe, Number(factura.total), `🔴 la hoja anuncia ${importe} y la factura sale por ${factura.total}`);
  return importe;
}

test('SCRUM-2163 · sin tramos, con el total guardado desfasado: anuncia el de la factura', async () => {
  guardar({ lines: [L(100)], total: '150.00' });
  assert.equal(await anunciaLoQueEmite('/:id/invoice-manual'), 121);
});

test('SCRUM-2163 · sin tramos, el medio céntimo: el presupuesto dice 2.239,11 y la factura 2.239,10', async () => {
  const q = guardar({ lines: [L(1850.5)] });
  assert.equal(q.total, '2239.11', '🔴 CIEGO: el presupuesto ya no se separa de su factura en este caso.');
  assert.equal(await anunciaLoQueEmite('/:id/invoice-manual'), 2239.1);
});

test('SCRUM-2163 · 50/50 que no reparte exacto: cada tramo anuncia el suyo', async () => {
  guardar({ lines: [L(1002.5), L(33.33, 0.10)], customBillingPlan: MITADES, paymentTerms: null });
  await anunciaLoQueEmite('/:id/invoice');
  await anunciaLoQueEmite('/:id/invoice');
  assert.equal(await anunciado(), null, '🔴 con todos los tramos facturados no hay próxima factura.');
});

test('SCRUM-2163 · con descuento de línea y descuento global', async () => {
  guardar({ lines: [L(24.95, 0.21, { qty: 8, dto: 15 }), L(120)], discountGlobalAmount: '10.00' });
  await anunciaLoQueEmite('/:id/invoice-manual');
  guardar({ lines: [L(24.95, 0.21, { qty: 8, dto: 15 }), L(120)], discountGlobalAmount: '10.00', customBillingPlan: MITADES });
  await anunciaLoQueEmite('/:id/invoice');
});

test('SCRUM-2163 · sin próxima factura el importe es null, no un cero', async () => {
  guardar({ lines: [L(100)] });
  assert.equal(await anunciado(), 121, '🔴 CIEGO: el caso bueno no anuncia nada.');
  await emitir('/:id/invoice-manual');
  assert.equal(await anunciado(), null, '🔴 ya facturado: no hay otra.');
  guardar({ lines: [L(100)], status: 'sent' });
  assert.equal(await anunciado(), null, '🔴 sin aceptar no se factura.');
  guardar({ lines: [] , total: '50.00' });
  assert.equal(await anunciado(), null, '🔴 sin líneas la ruta contesta 409.');
  guardar({ lines: [L(100), L(100, 0.10)], discountGlobalAmount: '10.00' });
  assert.equal(await anunciado(), null, '🔴 descuento global con varios IVA: la ruta contesta 409.');
  assert.equal((await emitir('/:id/invoice-manual')).code, 409, '🔴 CIEGO: ese caso ahora sí se emite.');
});
