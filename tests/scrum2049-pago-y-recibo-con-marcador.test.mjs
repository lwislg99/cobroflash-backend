// tests/scrum2049-pago-y-recibo-con-marcador.test.mjs — SCRUM-2049 (D5, S1)
//
// Las plantillas `payment_request_es` y `payment_confirmation_invoice_es` llevan en Meta la URL
// `https://yaqu.app/<ruta>/%7B%7B1%7D%7D{{1}}` (leída por el MCP oficial el 13-dic-2026): un marcador
// escrito a mano delante del bueno. El cliente abre `/pay/invoice/%7B%7B1%7D%7D<token>`, la ruta
// buscaba el token EN CRUDO y contestaba 404. El presupuesto y la firma ya lo limpian con `parseToken`
// (SCRUM-95 y SCRUM-1632c); faltaban estas dos.
//
// Por HTTP contra `dist/app.js` entero, con la URL LITERAL tal como sale de Meta. La base está doblada
// y busca POR CLAVE: sin la clave exacta no hay cobro.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { montarAppReal, bancoDePrisma } from './_banco-camino-real.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/billing/app/routes/payInvoice.routes.ts',
    de: 'const token = parseToken(req.params.token);',
    a: 'const token = req.params.token;',
    cae: '/pay/invoice/ con el marcador de Meta delante abre el cobro (antes: 404)',
  },
  {
    fichero: 'src/modules/billing/app/routes/receipt.routes.ts',
    de: 'const token = parseToken(req.params.token);',
    a: 'const token = req.params.token;',
    cae: '/recibo/ con el marcador de Meta delante abre el cobro (antes: 404)',
  },
];

const app = await montarAppReal();
after(() => app.cerrar());

const TOKEN = '0123456789abcdef0123456789abcdef'; // la forma real: 32 hex (`ensureChargeReceiptToken`)
const MARCADOR = '%7B%7B1%7D%7D'; // `{{1}}`, como viaja en la URL
const CONCEPTO = 'Bajante 2049';

let claves;
function programar() {
  claves = [];
  const ch = {
    id: 20495, receiptToken: TOKEN, status: 'pending', amount: 250, currency: 'EUR', concept: CONCEPTO,
    payMethods: null, createdAt: new Date(), paidAt: null, merchantId: 42,
    customer: { id: 3, name: 'Ana', email: null }, events: [], reconciliations: [],
    merchant: {
      id: 42, name: 'Fontanería Ruiz', legalName: 'Fontanería Ruiz SL', email: 'ruiz@ejemplo.test',
      country: 'ES', logoUrl: null, iban: 'ES9121000418450200051332', clabe: null, bizumPhone: null,
      whatsappPhone: null, connectStatus: 'none', stripeAccountId: null, flags: null,
    },
  };
  bancoDePrisma().programar({
    charge: {
      findUnique: async (a) => {
        const w = a?.where ?? {};
        if ('receiptToken' in w) {
          claves.push(w.receiptToken);
          if (w.receiptToken === undefined) return ch; // sin clave, lo peor que podría hacer la base
          return w.receiptToken === TOKEN ? ch : null;
        }
        return w.id === ch.id ? ch : null;
      },
      update: async () => { throw new Error('esta página no escribe en el cobro'); },
    },
    invoice: { findFirst: async () => null, findUnique: async () => null },
    quote: { findFirst: async () => null },
    event: { create: async () => ({ id: 1 }) },
  });
}

async function abrir(ruta) {
  programar();
  return app.pedir(ruta);
}

async function conElMarcador(ruta) {
  const r = await abrir(`${ruta}${MARCADOR}${TOKEN}`);
  assert.equal(r.status, 200, 'el enlace del WhatsApp tiene que abrir');
  assert.ok(r.texto.includes(CONCEPTO), 'y es la página de ESTE cobro');
  assert.ok(r.texto.includes(`/pay/bank/${TOKEN}`), 'CIEGO: la página no trae el botón de pago que se mira abajo');
  assert.ok(!/%7B%7B|\{\{1\}\}/i.test(r.texto), 'ningún enlace de la página puede arrastrar el marcador');
}

async function limpio(ruta) {
  const r = await abrir(`${ruta}${TOKEN}`);
  assert.equal(r.status, 200);
  assert.ok(r.texto.includes(CONCEPTO));
  assert.ok(r.texto.includes(`/pay/bank/${TOKEN}`));
}

async function loQueNoEsElToken(ruta) {
  for (const cola of ['f'.repeat(32), `${MARCADOR}${'f'.repeat(32)}`, MARCADOR, 'zzzz', TOKEN.slice(0, 31)]) {
    const r = await abrir(`${ruta}${cola}`);
    assert.equal(r.status, 404, `«${cola}» no puede abrir el cobro`);
    assert.ok(claves.length >= 1, `CIEGO: «${cola}» no llegó a buscar`);
    for (const k of claves) assert.equal(typeof k, 'string', 'la búsqueda tiene que llevar clave');
  }
}

test('/pay/invoice/ con el marcador de Meta delante abre el cobro (antes: 404)', () => conElMarcador('/pay/invoice/'));
test('/recibo/ con el marcador de Meta delante abre el cobro (antes: 404)', () => conElMarcador('/recibo/'));
test('CONTROL · /pay/invoice/ con el enlace limpio abre igual', () => limpio('/pay/invoice/'));
test('CONTROL · /recibo/ con el enlace limpio abre igual', () => limpio('/recibo/'));
test('/pay/invoice/ con otro token, el marcador solo o algo no hex da 404', () => loQueNoEsElToken('/pay/invoice/'));
test('/recibo/ con otro token, el marcador solo o algo no hex da 404', () => loQueNoEsElToken('/recibo/'));
