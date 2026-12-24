// tests/scrum1444e-nombre-del-pdf-de-una-revision.test.mjs — SCRUM-1444
//
// EL FICHERO DE UNA REVISIÓN SE LLAMABA COMO EL DE SU ORIGINAL. El papel dice `#12.1` por dentro y el
// cliente lo recibía (y lo guardaba) como `presupuesto-12.pdf`, el mismo nombre que el del original.
// Tres sitios: el adjunto del correo por Resend, el del respaldo (SMTP / outbox) y el PDF de la página.
//
// Por el camino real de `dist/`, con la base, Resend y el generador de PDF doblados. No sale nada.
// NO dice nada del nombre que ve el PROFESIONAL (`quotesAdmin.routes.ts`), que sigue sin la revisión.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dobleDeLaBase } from './_envio-doblado.mjs';
import { temporal } from './_temporal.mjs';

// Sin clave ni SMTP al cargar: el correo va al outbox. El caso de Resend pone la suya en `config`.
process.env.RESEND_API_KEY = '';
process.env.SMTP_URL = '';
// `storage/` cuelga del directorio de trabajo AL CARGAR `dist/`: se carga desde un temporal y se vuelve.
delete process.env.RAILWAY_VOLUME_MOUNT_PATH;
const DIR = temporal('yaqu-1444e-');
const ANTES = process.cwd();

/** Lo que el meta-guard muta. `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/messaging/domain/email.service.ts',
    de: 'const nombreDelPdf = `presupuesto-${numeroQueImprimeElPapel(quote)}.pdf`;',
    a: 'const nombreDelPdf = `presupuesto-${quote.quoteNumber ?? quote.id}.pdf`;',
    cae: 'correo por Resend: la revisión 12.1 va como presupuesto-12.1.pdf',
  },
  {
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: 'filename="presupuesto-${numeroQueImprimeElPapel(quote)}.pdf"',
    a: 'filename="presupuesto-${quote.quoteNumber ?? quote.id}.pdf"',
    cae: 'página: la revisión 12.1 se descarga como presupuesto-12.1.pdf',
  },
];

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(import.meta.url);
const rutaDe = (r) => requiere.resolve(path.join(RAIZ, r));
const doblar = (r, exports) => { const f = rutaDe(r); requiere.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let quote = null; // el presupuesto que hay en la base en cada caso
const base = dobleDeLaBase({
  'quote.findUnique': () => quote,
  'merchant.findUnique': () => ({ country: 'ES', flags: null }),
  'emailMessage.create': (a) => ({ id: 1, createdAt: new Date(), ...a.data }),
});
doblar('dist/core/db/prisma.js', { prisma: base });
doblar('dist/lib/pdf.js', { generateQuotePdf: async () => ({ outPath: path.join(RAIZ, 'no-se-lee.pdf') }) });

const axios = requiere('axios'); // la instancia CJS: la misma que carga dist
const enviados = [];
axios.post = async (url, cuerpo) => {
  if (!String(url).includes('api.resend.com')) throw new Error(`🔴 el banco no esperaba un POST a ${url}`);
  enviados.push(cuerpo);
  return { data: { id: `re_${enviados.length}` } };
};

process.chdir(DIR);
const { config } = requiere(rutaDe('dist/core/config/env.js'));
requiere(rutaDe('dist/core/storage/dirs.js')); // crea sus carpetas en el temporal
const { sendQuoteEmail } = requiere(rutaDe('dist/modules/messaging/domain/email.service.js'));
const { quoteDecisionLandingRouter } = requiere(rutaDe('dist/modules/system/app/routes/quoteDecisionLanding.routes.js'));

process.chdir(ANTES);

const TOKEN = 'abcdef0123456789abcdef0123456789';
const ID = 981444;
const merchant = { id: 77, name: 'Electricidad', legalName: null, country: 'ES', flags: null, timezone: 'Europe/Madrid' };
const presupuesto = (cambios = {}) => ({
  id: ID, quoteNumber: 12, revision: 0, currency: 'EUR', total: 121, status: 'sent', decisionToken: TOKEN,
  createdAt: new Date('2026-09-20T10:00:00Z'), validUntil: new Date('2099-01-01T00:00:00Z'), paymentTerms: 'FULL',
  merchantId: 77, customerId: null, merchant, customer: { name: 'Cliente', email: 'cliente@ejemplo.invalid' },
  lines: [{ concept: 'Cuadro', qty: 1, price: 100, tax: 0.21 }], tiers: null, ...cambios,
});

/** Manda el correo con su PDF en disco y devuelve el nombre del adjunto. */
async function adjunto(q, { resend }) {
  quote = q;
  enviados.length = 0;
  const pdf = path.join(DIR, 'storage', 'invoices', `QUOTE-${ID}.pdf`);
  const eml = path.join(DIR, 'storage', 'outbox', `quote-${ID}.eml`);
  const antes = config.RESEND_API_KEY;
  config.RESEND_API_KEY = resend ? 're_test_1444e_no_sale' : '';
  fs.writeFileSync(pdf, '%PDF-1.4\n%laboratorio 1444e\n');
  try {
    const r = await sendQuoteEmail({ quoteId: ID, prisma: base });
    assert.ok(r.ok);
    if (resend) {
      assert.equal(enviados.length, 1, '🔴 CIEGO: el doble de Resend no ha recibido el correo');
      return enviados[0].attachments?.[0]?.filename;
    }
    assert.equal(r.smtp, false, '🔴 CIEGO: el correo no ha ido al outbox');
    return /Content-Disposition: attachment; filename="?([^"\r\n]+)"?/.exec(fs.readFileSync(eml, 'utf8'))?.[1];
  } finally {
    config.RESEND_API_KEY = antes;
    fs.rmSync(pdf, { force: true });
    fs.rmSync(eml, { force: true });
  }
}

/** El `Content-Disposition` de la ruta pública del PDF. */
async function descarga(q) {
  quote = q;
  const capa = quoteDecisionLandingRouter.stack.find((l) => l.route?.methods?.get && l.route.path === '/quote/:token/pdf');
  assert.ok(capa, '🔴 CIEGO: no encuentro GET /quote/:token/pdf');
  const cabeceras = {};
  let servido = false;
  const res = {
    setHeader(k, v) { cabeceras[k] = v; return res; },
    status() { return res; },
    json(b) { throw new Error(`🔴 la ruta contestó ${JSON.stringify(b)}`); },
    sendFile() { servido = true; return res; },
  };
  await capa.route.stack.at(-1).handle({ params: { token: TOKEN }, query: {}, headers: {} }, res);
  assert.ok(servido, '🔴 CIEGO: la ruta no ha servido el fichero');
  return cabeceras['Content-Disposition'];
}

test('SCRUM-1444e · correo por Resend: la revisión 12.1 va como presupuesto-12.1.pdf', async () => {
  assert.equal(await adjunto(presupuesto({ revision: 1 }), { resend: true }), 'presupuesto-12.1.pdf');
});

test('SCRUM-1444e · correo por el respaldo: la revisión 12.1 va como presupuesto-12.1.pdf', async () => {
  assert.equal(await adjunto(presupuesto({ revision: 1 }), { resend: false }), 'presupuesto-12.1.pdf');
});

test('SCRUM-1444e · página: la revisión 12.1 se descarga como presupuesto-12.1.pdf', async () => {
  assert.equal(await descarga(presupuesto({ revision: 1 })), 'inline; filename="presupuesto-12.1.pdf"');
});

test('SCRUM-1444e · control: sin revisión, los tres siguen en presupuesto-12.pdf', async () => {
  assert.equal(await adjunto(presupuesto(), { resend: true }), 'presupuesto-12.pdf');
  assert.equal(await adjunto(presupuesto(), { resend: false }), 'presupuesto-12.pdf');
  assert.equal(await descarga(presupuesto()), 'inline; filename="presupuesto-12.pdf"');
});

test('SCRUM-1444e · control: sin número, el id, como en el papel', async () => {
  assert.equal(await adjunto(presupuesto({ quoteNumber: null, revision: 1 }), { resend: true }), `presupuesto-${ID}.pdf`);
  assert.equal(await descarga(presupuesto({ quoteNumber: null, revision: 1 })), `inline; filename="presupuesto-${ID}.pdf"`);
});
