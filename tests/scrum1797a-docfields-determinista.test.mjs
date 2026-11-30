// tests/scrum1797a-docfields-determinista.test.mjs — SCRUM-1797a · la mitad DETERMINISTA
//
// La mitad contra Postgres vive en `scrum1797a-docfields-en-detalle.test.mjs` (gateada por
// LIBRO_PG_URL). Ésta llama a `getQuoteDetailAdmin` con `prisma` de doble, sin puerto, como
// SCRUM-1187 (`scrum1187-detalle-con-textos-doc`) y SCRUM-888d, y es la que lleva la mutación del
// catálogo: el meta-guard corre SIN banco, y una mutación sobre un caso gateado sale CIEGA (el caso
// no llega a correr en su pasada limpia). Lo cazó el meta-guard parte 1 en el CI de #3513.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = pathToFileURL(path.join(RAIZ, 'dist')).href + '/';
const moduloPrisma = await import(DIST + 'core/db/prisma.js');
const { getQuoteDetailAdmin } = await import(DIST + 'modules/system/quoteAdmin.js');

// Mutaciones del catálogo (meta-guard): la proyección del detalle deja de traer `docFields`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/quoteAdmin.ts',
    de: '    docFields: quote.docFields ?? null,',
    a: '',
    cae: 'el detalle devuelve la elección docFields (doble de prisma)',
  },
];

const MERCHANT = 7;
const OTRO_MERCHANT = 8;
const ELECCION = { nombre: true, telefono: false, nif: true, email: false, razonSocial: true };

const presupuesto = (id, docFields) => ({
  id, merchantId: MERCHANT, customerId: 3, status: 'sent', total: '121.00',
  currency: 'EUR', lines: [{ concept: 'Revisión caldera', qty: 1, price: 100, tax: 0.21 }],
  quoteNumber: id, revision: 0, teamMemberId: null, discountGlobalAmount: null,
  docHeaderText: null, docFooterText: null, docFields,
  createdAt: new Date('2026-11-28T10:00:00Z'), updatedAt: new Date('2026-11-28T10:00:00Z'),
  internalNotes: null, tiers: null, selectedTierId: null, signatureUrl: null, pdfUrl: null,
  chargeId: null, decisionToken: 'tok' + id, paymentTerms: 'FULL_UPFRONT', customBillingPlan: null, tags: null,
  customer: { id: 3, name: 'Cliente', phone: '34000000001', email: null, notes: null },
  merchant: { id: MERCHANT, name: 'QA 1797a', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null },
  charge: null,
  Invoice: [],
});

/** Doble de prisma que sólo devuelve el presupuesto si la consulta lo pide para SU merchant. */
function instalarDoble(quote) {
  const consultas = [];
  moduloPrisma.prisma.quote = {
    findFirst: async (args) => {
      consultas.push(args);
      const w = args?.where ?? {};
      return w.id === quote.id && w.merchantId === quote.merchantId ? quote : null;
    },
    findMany: async () => [quote],
    findUnique: async () => ({ decisionToken: quote.decisionToken }),
    update: async () => { throw new Error('el detalle no debería escribir con token ya puesto'); },
  };
  return consultas;
}

/** El detalle tal y como sale por el cable: pasado por JSON, igual que `res.json`. */
async function detalleDe(quote, merchantId = MERCHANT) {
  instalarDoble(quote);
  return JSON.parse(JSON.stringify(await getQuoteDetailAdmin(quote.id, merchantId)));
}

test('SCRUM-1797a · 🔴 el detalle devuelve la elección docFields (doble de prisma)', async () => {
  const con = await detalleDe(presupuesto(701, ELECCION));
  // SUELO: es el presupuesto pedido. Sin esto, un objeto de otra cosa pasaría.
  assert.equal(con.id, 701, '🔴 CIEGO: el detalle no es el del presupuesto pedido');
  assert.equal(con.lines?.[0]?.concept, 'Revisión caldera', '🔴 CIEGO: el detalle ya no trae las líneas');
  assert.deepEqual(con.docFields, ELECCION,
    `🔴 el detalle no trae docFields: «Duplicar» saldría con todas las casillas marcadas (${JSON.stringify(con.docFields)})`);
});

test('SCRUM-1797a · control: sin elección guardada la clave sale con null (forma estable)', async () => {
  const sin = await detalleDe(presupuesto(702, null));
  assert.equal(sin.id, 702, '🔴 CIEGO: el detalle no es el del presupuesto pedido');
  assert.equal(Object.prototype.hasOwnProperty.call(sin, 'docFields'), true,
    '🔴 sin docFields la clave desaparece: la pantalla no distingue «sin elección» de «no me lo han mandado»');
  assert.equal(sin.docFields, null, '🔴 un presupuesto sin elección tiene que devolver null');
});

test('SCRUM-1797a · regla 2: la consulta filtra por el merchant, y un id ajeno no devuelve su elección', async () => {
  const consultas = instalarDoble(presupuesto(703, ELECCION));
  await assert.rejects(getQuoteDetailAdmin(703, OTRO_MERCHANT), /quote_not_found/,
    '🔴 otro merchant ha recibido el detalle (y con él la elección) de un presupuesto ajeno');
  assert.equal(consultas.at(-1)?.where?.merchantId, OTRO_MERCHANT,
    '🔴 la consulta del detalle ya no filtra por merchantId');
});
