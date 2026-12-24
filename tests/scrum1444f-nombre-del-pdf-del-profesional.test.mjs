// tests/scrum1444f-nombre-del-pdf-del-profesional.test.mjs — SCRUM-1444
//
// EL PDF QUE ABRE EL PROFESIONAL SE LLAMABA IGUAL EN LA REVISIÓN QUE EN SU ORIGINAL. Es el cuarto sitio de
// 1444e: `GET /admin/quotes/:id/pdf`. Por el manejador real de `dist/`, con la base y el PDF doblados.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dobleDeLaBase } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { temporal } from './_temporal.mjs';

/** Lo que el meta-guard muta. `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'filename="presupuesto-${numeroQueImprimeElPapel(quote)}.pdf"',
    a: 'filename="presupuesto-${quote.quoteNumber ?? quote.id}.pdf"',
    cae: 'panel: la revisión 12.1 se abre como presupuesto-12.1.pdf',
  },
];

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(import.meta.url);
const rutaDe = (r) => requiere.resolve(path.join(RAIZ, r));
const doblar = (r, exports) => { const f = rutaDe(r); requiere.cache[f] = { id: f, filename: f, loaded: true, exports }; };

const ID = 981445;
let quote = null; // el presupuesto que hay en la base en cada caso
doblar('dist/core/db/prisma.js', { prisma: dobleDeLaBase({
  'quote.findFirst': () => quote,
  'quote.update': () => quote,
}) });
doblar('dist/lib/pdf.js', { generateQuotePdf: async () => ({ outPath: path.join(RAIZ, 'no-se-lee.pdf'), publicUrlPath: '/no-se-lee.pdf' }) });

// `storage/` cuelga del directorio de trabajo AL CARGAR `dist/`: se carga desde un temporal y se vuelve.
delete process.env.RAILWAY_VOLUME_MOUNT_PATH;
const ANTES = process.cwd();
process.chdir(temporal('yaqu-1444f-'));
const modulo = requiere(rutaDe('dist/modules/system/app/routes/quotesAdmin.routes.js'));
process.chdir(ANTES);
const router = Object.values(modulo).find((v) => Array.isArray(v?.stack));

const presupuesto = (cambios = {}) => ({
  id: ID, quoteNumber: 12, revision: 0, currency: 'EUR', total: 121, status: 'sent', merchantId: 7, customerId: null,
  createdAt: new Date('2026-09-20T10:00:00Z'), validUntil: new Date('2099-01-01T00:00:00Z'), paymentTerms: 'FULL',
  merchant: { id: 7, name: 'Electricidad', country: 'ES', flags: null, timezone: 'Europe/Madrid' },
  customer: { name: 'Cliente' }, lines: [{ concept: 'Cuadro', qty: 1, price: 100, tax: 0.21 }], tiers: null, ...cambios,
});

/** El `Content-Disposition` del PDF del panel. */
async function abrir(q) {
  quote = q;
  const capa = router?.stack.find((l) => l.route?.methods?.get && l.route.path === '/:id/pdf');
  assert.ok(capa, '🔴 CIEGO: no encuentro GET /:id/pdf');
  const cabeceras = {};
  let servido = false;
  const res = {
    setHeader(k, v) { cabeceras[k] = v; return res; },
    status() { return res; },
    json(b) { throw new Error(`🔴 la ruta contestó ${JSON.stringify(b)}`); },
    sendFile() { servido = true; return res; },
  };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: 7, params: { id: String(ID) } }), res);
  assert.ok(servido, '🔴 CIEGO: la ruta no ha servido el fichero');
  return cabeceras['Content-Disposition'];
}

test('SCRUM-1444f · panel: la revisión 12.1 se abre como presupuesto-12.1.pdf', async () => {
  assert.equal(await abrir(presupuesto({ revision: 1 })), 'inline; filename="presupuesto-12.1.pdf"');
});

test('SCRUM-1444f · control: sin revisión sigue en presupuesto-12.pdf', async () => {
  assert.equal(await abrir(presupuesto()), 'inline; filename="presupuesto-12.pdf"');
});

test('SCRUM-1444f · control: sin número, el id, como en el papel', async () => {
  assert.equal(await abrir(presupuesto({ quoteNumber: null, revision: 1 })), `inline; filename="presupuesto-${ID}.pdf"`);
});
