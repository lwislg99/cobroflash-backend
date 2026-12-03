// tests/scrum1916-numero-de-whatsapp-en-detalle.test.mjs — SCRUM-1916 (Hotfix del piloto, carril S1; hija de 1907b)
//
// La confirmación de envío por WhatsApp (SCRUM-1907b, S2) tiene que decir A QUÉ NÚMERO sale. El detalle
// del presupuesto —que también lee la hoja de «creado» del presupuesto rápido— no lo servía: daba
// `phone` y el booleano de SCRUM-1166, pero no el número al que va el envío. Y el envío escribe al
// MÓVIL si lo hay y, si no, al fijo (`canalDeWhatsApp`). Enseñar `phone` con móvil sería enseñar un
// número al que NO va el WhatsApp.
//
// La cura sirve `customer.numeroDeWhatsApp` calculado con LA MISMA función que el envío
// (`canalDeWhatsApp`), no con una copia: si dos criterios divergen, vuelve el número equivocado en
// pantalla. Es el principio de SCRUM-1166: el criterio vive en el servidor y el móvil a secas no viaja.
import test from 'node:test';
import assert from 'node:assert/strict';

const moduloPrisma = await import('../dist/core/db/prisma.js');
const { getQuoteDetailAdmin } = await import('../dist/modules/system/quoteAdmin.js');
const { canalDeWhatsApp } = await import('../dist/core/contacto/canalDeWhatsApp.js');

// Lo que me tumba (meta-guard, SCRUM-1387). Medida a mano el 2-dic-2026: muere (caen el 1 y el 3).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Una COPIA del criterio en vez de la función del envío (y con el orden al revés): el fijo gana al móvil.
    fichero: 'src/modules/system/quoteAdmin.ts',
    de: 'numeroDeWhatsApp: canalDeWhatsApp(quote.customer) || null,',
    a: 'numeroDeWhatsApp: (quote.customer as any).phone || (quote.customer as any).mobile || null,',
    cae: '🔴 SCRUM-1916 · fijo + móvil → el MÓVIL, que es adonde sale el WhatsApp',
  },
];

const MERCHANT = 7;
const MOVIL = '612345678';
const FIJO = '912345678';

function presupuesto(customer) {
  return {
    id: 41, merchantId: MERCHANT, quoteNumber: null, revision: 0, status: 'SENT',
    signatureUrl: null, total: 100, createdAt: new Date('2026-12-02T10:00:00Z'),
    updatedAt: new Date('2026-12-02T10:00:00Z'), currency: 'EUR', lines: [], tiers: null,
    discountGlobalAmount: null,
    merchant: { id: MERCHANT, name: 'Fontanería Demo' },
    customer: { id: 5, name: 'Cliente', email: null, notes: null, phone: null, mobile: null, ...customer },
    charge: null, Invoice: [],
  };
}

/** Sustituye el delegado `quote` (como `scrum1166`): el detalle se calcula sin base. */
function doblar(quote) {
  moduloPrisma.prisma.quote = {
    findFirst: async (args) => (args.where.merchantId === quote.merchantId && args.where.id === quote.id ? quote : null),
    findUnique: async () => ({ decisionToken: 'tok' }),
    findMany: async () => { throw new Error('no debería buscar hermanas: quoteNumber es null'); },
    update: async () => { throw new Error('el detalle no escribe'); },
  };
}
const original = moduloPrisma.prisma.quote;
test.after(() => { moduloPrisma.prisma.quote = original; });

const detalle = async (customer) => { doblar(presupuesto(customer)); return (await getQuoteDetailAdmin(41, MERCHANT)).customer; };

test('🔴 SCRUM-1916 · fijo + móvil → el MÓVIL, que es adonde sale el WhatsApp', async () => {
  const c = await detalle({ phone: FIJO, mobile: MOVIL });
  const alMovil = canalDeWhatsApp({ mobile: MOVIL });
  assert.ok(alMovil && alMovil !== canalDeWhatsApp({ phone: FIJO }), 'SUELO: móvil y fijo normalizan a números distintos');
  assert.equal(c.numeroDeWhatsApp, alMovil, `🔴 el detalle sirve ${JSON.stringify(c.numeroDeWhatsApp)}, y el envío va a ${alMovil}`);
  assert.equal(c.numeroDeWhatsApp, canalDeWhatsApp({ phone: FIJO, mobile: MOVIL }), 'el MISMO valor que da la función del envío');
});

test('🔴 SCRUM-1916 · solo fijo → el FIJO', async () => {
  const c = await detalle({ phone: FIJO });
  const alFijo = canalDeWhatsApp({ phone: FIJO });
  assert.ok(alFijo, 'SUELO: el fijo normaliza a un número');
  assert.equal(c.numeroDeWhatsApp, alFijo, `🔴 el detalle sirve ${JSON.stringify(c.numeroDeWhatsApp)}`);
});

test('🔴 SCRUM-1916 · ninguno (o en blanco) → null, nunca la cadena vacía', async () => {
  const sinNada = await detalle({});
  assert.equal('numeroDeWhatsApp' in sinNada, true, '🔴 el campo no viaja: ausente no es «no tiene»');
  assert.equal(sinNada.numeroDeWhatsApp, null);
  assert.equal((await detalle({ phone: '  ', mobile: '' })).numeroDeWhatsApp, null, 'números en blanco');
});

test('SCRUM-1916 · ADITIVO: `phone`, `tieneNumeroDeContacto` siguen igual, y el `mobile` a secas sigue sin viajar (SCRUM-1166)', async () => {
  const c = await detalle({ phone: FIJO, mobile: MOVIL });
  assert.equal(c.phone, FIJO);
  assert.equal(c.tieneNumeroDeContacto, true);
  assert.equal('mobile' in c, false, 'el criterio vive en el servidor: el front recibe el número YA elegido, no los dos');
});
