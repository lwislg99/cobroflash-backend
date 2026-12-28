// SCRUM-1999 · LAS FOTOS EN EL PDF DEL PRESUPUESTO, lado servidor (diseño c.24849, sí y textos c.24850).
//
//   ① LA MARCA: `docFields.fotos` pasa el esquema (antes se caía en silencio) y solo cuenta si es `true`.
//   ② LA HOJA: con fotos, hoja aparte al final con «Fotos», dos por fila y su pie; sin ellas, el papel de hoy.
//   ③ QUÉ VALE: WebP, bytes rotos o más de 5 MB entre todas → no valen.
//   ④ LA LECTURA: solo con la marca, por merchant + 'quote' + ESE presupuesto, en orden de subida.
//   ⑤ LAS RUTAS, corridas con un doble de la base: 409 con la frase firmada; aceptado = 409 y nada escrito.
//   ⑥ EL CORREO: si la marca existe (puesta o quitada) rehace el PDF; sin ella, lo de siempre.
//   ⑦ LA REVISIÓN nace sin la marca y sin tocar la versión anterior.
//   ⑧ LA FACTURA pinta exactamente lo mismo que antes de este cambio (regla 40).
//
// Lo que NO mide: el peso con fotos de un móvil de verdad (condición 4 de c.24850) ni la casilla (S2).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lineasDePdf } from './_texto-del-pdf.mjs';
import { soloCodigo } from './_solo-codigo.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { png, imagenes as IMAGENES } from './_imagenes-de-prueba.mjs';
import { tablaDeReservas } from './_reserva-de-envio.mjs'; // SCRUM-2202

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(RAIZ, 'dist', p)).href);
const leerFuente = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');

const FRASE = 'No se han podido añadir las fotos al PDF: alguna tiene un formato que no vale o pesan demasiado entre todas. Quítalas y súbelas otra vez.';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/core/validation/schemas.ts',
    de: '    usarRazonSocial: z.boolean(), fotos: z.boolean(),',
    a: '    usarRazonSocial: z.boolean(),',
    cae: 'SCRUM-1999 ① la marca pasa el esquema y solo cuenta si es true',
  },
  {
    fichero: 'src/modules/invoicing/infra/pdf/hojaDeFotos.ts',
    de: '  if (legibles.length === 0) return;\n\n  doc.addPage();',
    a: '  if (legibles.length === 0) return;',
    cae: 'SCRUM-1999 ② con fotos, hoja aparte al final; sin fotos, el papel de hoy',
  },
  {
    fichero: 'src/modules/quotes/domain/fotosEnElPdf.ts',
    de: '  if (total > FOTOS_DEL_PDF_MAX_BYTES) return false;',
    a: '',
    cae: 'SCRUM-1999 ③ WebP, bytes rotos o más de 5 MB no valen',
  },
  {
    fichero: 'src/modules/quotes/domain/fotosEnElPdf.ts',
    de: '  return fotos.every((f) => imagenLegible(f.data));',
    a: '  return true;',
    cae: 'SCRUM-1999 ③ WebP, bytes rotos o más de 5 MB no valen',
  },
  {
    fichero: 'src/modules/invoicing/infra/pdf/hojaDeFotos.ts',
    de: '.filter((f) => imagenLegible(f.data));',
    a: '.filter((f) => f.data);',
    cae: 'SCRUM-1999 ③ la foto que no se puede leer se queda fuera y el papel sale',
  },
  {
    fichero: 'src/modules/quotes/domain/fotosEnElPdf.ts',
    de: '  if (!pideFotosEnElPdf(quote.docFields)) return [];',
    a: '',
    cae: 'SCRUM-1999 ④ solo se leen con la marca, y solo las de ESE presupuesto y ese negocio',
  },
  {
    fichero: 'src/modules/quotes/app/routes/fotosDelPresupuesto.routes.ts',
    de: "      where: { id: quote.id, merchantId: req.merchantId, status: { not: 'accepted' }, acceptedAt: null },",
    a: '      where: { id: quote.id, merchantId: req.merchantId },',
    cae: 'SCRUM-1999 ⑤ si el cliente acepta mientras tanto, la marca no se escribe',
  },
  {
    fichero: 'src/modules/messaging/domain/email.service.ts',
    de: '  if (seHaTocadoLaMarcaDeFotos(quote.docFields)) {',
    a: '  if (false) {',
    cae: 'SCRUM-1999 ⑥ el correo rehace el PDF si la marca se ha tocado, y nunca adjunta el viejo',
  },
  {
    fichero: 'src/modules/quotes/domain/revision.ts',
    de: "  if ('docFields' in nueva) nueva.docFields = sinLaMarcaDeFotos(nueva.docFields);",
    a: '',
    cae: 'SCRUM-1999 ⑦ la revisión nace sin la marca y no toca la anterior',
  },
];

// ── Fotos INVENTADAS ────────────────────────────────────────────────────────────────
/** La cabecera de un JPEG (lo que pdfkit lee) y relleno hasta `bytes`. */
const jpeg = (bytes = 200) => Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 30, 0, 40, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]), Buffer.alloc(Math.max(0, bytes - 21)),
]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([20, 0, 0, 0]), Buffer.from('WEBPVP8 '), Buffer.alloc(40)]);

// ── Lectores del PDF ─────────────────────────────────────────────────────────────────────────────
function flujos(buf) {
  const s = buf.toString('latin1'); const out = []; let i = 0;
  for (;;) {
    const a = s.indexOf('stream', i); if (a < 0) break;
    let ini = a + 6; if (s[ini] === '\r') ini++; if (s[ini] === '\n') ini++;
    const b = s.indexOf('endstream', ini); if (b < 0) break;
    const crudo = Buffer.from(s.slice(ini, b), 'latin1');
    try { out.push(zlib.inflateSync(crudo).toString('latin1')); } catch { out.push(crudo.toString('latin1')); }
    i = b + 9;
  }
  return out;
}
const huellaDeLoPintado = (buf) => crypto.createHash('sha256').update(flujos(buf).join('\n--\n'), 'latin1').digest('hex');
const paginas = (buf) => (buf.toString('latin1').match(/\/Type \/Page\b(?!s)/g) || []).length;
const imagenes = (buf) => (buf.toString('latin1').match(/\/Subtype \/Image\b/g) || []).length;
const textos = (buf) => { const l = lineasDePdf(buf); assert.ok(l.ok, `🔴 CIEGO: ${l.motivo}`); return l.lineas.map((x) => x.texto); };
const recoger = (r) => { const b = fs.readFileSync(r.outPath); fs.rmSync(r.outPath, { force: true }); return b; };

const { generateQuotePdf, generateInvoicePdf } = await imp('modules/invoicing/infra/pdf/pdf.service.js');
const { paramsDePresupuestoParaPdf } = await imp('modules/quotes/domain/presupuestoParaPdf.js');
const opcional = async (p) => { try { return await imp(p); } catch { return {}; } };
const dominio = await opcional('modules/quotes/domain/fotosEnElPdf.js');

const MERCHANT = { id: 7, name: 'Fontanería Ejemplo', legalName: 'Fontanería Ejemplo SL', taxId: 'B00000000', address: 'Calle Inventada 1', country: 'ES', timezone: 'Europe/Madrid', flags: null };
const CLIENTE = { id: 3, name: 'Cliente Ejemplo', email: 'cliente@ejemplo.invalid' };
const fila = (o = {}) => ({
  id: 919990001, merchantId: 7, customerId: 3, quoteNumber: 12, revision: 0, status: 'draft', currency: 'EUR', total: 121,
  lines: [{ concept: 'Sustitución de grifo', qty: 1, price: 100, tax: 0.21 }], docFields: null,
  createdAt: new Date('2026-12-01T10:00:00Z'), validUntil: null, decisionToken: 'tok1999', ...o,
});
const pdfDe = async (quote, fotos) => recoger(await generateQuotePdf(paramsDePresupuestoParaPdf({ quote, merchant: MERCHANT, customer: CLIENTE, fotos })));

test('SCRUM-1999 ① la marca pasa el esquema y solo cuenta si es true', async () => {
  const esquemas = await imp('core/validation/schemas.js');
  const conDocFields = Object.values(esquemas).find((s) => s?.shape?.docFields);
  assert.ok(conDocFields, 'SUELO: ningún esquema exportado declara docFields');
  const r = conDocFields.shape.docFields.safeParse({ name: true, fotos: true, inventada: true });
  assert.ok(r.success);
  assert.deepEqual(r.data, { name: true, fotos: true }, '🔴 la marca se cae en silencio');
  assert.equal(conDocFields.shape.docFields.safeParse({ fotos: 'si' }).success, false);
  assert.equal(dominio.pideFotosEnElPdf({ fotos: true }), true);
  for (const v of [null, undefined, {}, { fotos: false }, { fotos: 'true' }, []]) assert.equal(dominio.pideFotosEnElPdf(v), false, JSON.stringify(v));
});

test('SCRUM-1999 ② con fotos, hoja aparte al final; sin fotos, el papel de hoy', async () => {
  const sin = await pdfDe(fila(), []);
  const sinCampo = recoger(await generateQuotePdf((({ fotos, ...p }) => p)(paramsDePresupuestoParaPdf({ quote: fila(), merchant: MERCHANT, customer: CLIENTE, fotos: [] }))));
  assert.equal(huellaDeLoPintado(sin), huellaDeLoPintado(sinCampo));
  assert.equal(imagenes(sin), 0);
  assert.ok(!textos(sin).includes('Fotos'), '🔴 título de fotos sin fotos');

  const con = await pdfDe(fila(), [{ data: jpeg(), texto: 'Antes de la obra' }, { data: png(), texto: null }, { data: png({ alfa: true }), texto: '  ' }]);
  assert.equal(paginas(con), paginas(sin) + 1, '🔴 las fotos no van en una hoja aparte');
  assert.equal(imagenes(con), 4, 'tres fotos y la máscara de la que lleva transparencia');
  const t = textos(con);
  assert.ok(t.includes('Fotos') && t.includes('Antes de la obra'), JSON.stringify(t.slice(-6)));
  assert.deepEqual(flujos(con).filter((f) => /BT/.test(f)).slice(0, paginas(sin)), flujos(sin).filter((f) => /BT/.test(f)), '🔴 el presupuesto en sí ha cambiado');

  const diez = await pdfDe(fila(), Array.from({ length: 10 }, (_, i) => ({ data: jpeg(), texto: `Foto ${i + 1} ${'muy larga '.repeat(48)}` })));
  assert.equal(imagenes(diez), 10, '🔴 falta alguna de las diez');
  assert.equal(paginas(diez), paginas(sin) + 2, '🔴 los pies largos abren hojas de más');
});

test('SCRUM-1999 ③ WebP, bytes rotos o más de 5 MB no valen', () => {
  const vale = (...b) => dominio.fotosValenParaElPdf(b.map((data) => ({ data })));
  assert.equal(vale(), true);
  assert.equal(vale(jpeg(), png(), png({ alfa: true }), new Uint8Array(png())), true);
  assert.equal(vale(jpeg(), WEBP), false, '🔴 una WebP vale');
  assert.equal(vale(Buffer.from([0xff, 0xd8, 1, 2])), false);
  assert.equal(vale(Buffer.alloc(0)), false);
  assert.equal(vale(null), false);
  for (const [nombre, foto] of Object.entries(IMAGENES.ilegibles)) assert.equal(vale(foto), false, `🔴 vale una que no se puede leer: ${nombre}`);
  for (const [nombre, foto] of Object.entries(IMAGENES.sanas)) assert.equal(vale(foto), true, `🔴 no vale una sana: ${nombre}`);
  const MB = 1024 * 1024;
  assert.equal(vale(jpeg(3 * MB), jpeg(2 * MB)), true, 'justo 5 MB cabe');
  assert.equal(vale(jpeg(3 * MB), jpeg(2 * MB + 1)), false, '🔴 más de 5 MB vale');
});

test('SCRUM-1999 ③ la foto que no se puede leer se queda fuera y el papel sale', async () => {
  for (const mala of [WEBP, ...Object.values(IMAGENES.ilegibles)]) {
    const b = await pdfDe(fila(), [{ data: mala, texto: null }, { data: jpeg(), texto: 'La buena' }]);
    assert.equal(imagenes(b), 1);
    assert.ok(textos(b).includes('La buena'));
  }
});

test('SCRUM-1999 ④ solo se leen con la marca, y solo las de ESE presupuesto y ese negocio', async () => {
  const pedidas = [];
  const db = { attachment: { findMany: async (a) => { pedidas.push(a); return [{ data: jpeg(), texto: 'x' }]; } } };
  assert.deepEqual(await dominio.fotosParaElPdf(db, fila()), []);
  assert.deepEqual(await dominio.fotosParaElPdf(db, fila({ docFields: { fotos: false } })), []);
  assert.equal(pedidas.length, 0, '🔴 lee las fotos sin la marca');
  assert.equal((await dominio.fotosParaElPdf(db, fila({ docFields: { fotos: true } }))).length, 1);
  assert.deepEqual(pedidas[0].where, { merchantId: 7, entityType: 'quote', entityId: 919990001 });
  assert.deepEqual(pedidas[0].orderBy, { createdAt: 'asc' });
});

// ── ⑤ Las rutas, corridas ────────────────────────────────────────────────────────────────────────
const { prisma } = await imp('core/db/prisma.js');
const rutas = (await imp('modules/quotes/app/routes/fotosDelPresupuesto.routes.js')).default.default;
async function pedir(metodo, ruta, { quote, fotos = [], body = {}, params = {}, aceptadoMientras = false }) {
  const capa = rutas.stack.find((c) => c.route?.path === ruta && c.route.methods[metodo]);
  assert.ok(capa, `🔴 no existe ${metodo.toUpperCase()} ${ruta}`);
  const escrito = [];
  const cambios = {
    quote: {
      findFirst: async () => quote, findUnique: async () => quote,
      updateMany: async (a) => {
        const exigeAbierto = a.where.status?.not === 'accepted' && a.where.acceptedAt === null;
        if (aceptadoMientras && exigeAbierto) return { count: 0 };
        escrito.push(a); return { count: 1 };
      },
    },
    attachment: {
      findMany: async () => fotos, deleteMany: async (a) => { escrito.push(a); return { count: 1 }; },
      create: async (a) => { escrito.push(a); return { id: 5 }; }, update: async () => ({}),
    },
  };
  const antes = {};
  for (const m of Object.keys(cambios)) { antes[m] = Object.getOwnPropertyDescriptor(prisma, m); Object.defineProperty(prisma, m, { value: cambios[m], configurable: true, writable: true }); }
  const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  const req = reqDeSesion({ rol: 'admin', merchantId: 7, userId: 1, params: { id: '11', ...params }, body });
  try { await capa.route.stack.at(-1).handle(req, res, (e) => { throw e; }); } finally {
    for (const m of Object.keys(antes)) { if (antes[m]) Object.defineProperty(prisma, m, antes[m]); else delete prisma[m]; }
  }
  return { code: res.code, body: res.body, escrito };
}
const Q = (o = {}) => ({ id: 11, status: 'draft', docFields: null, ...o });
const MARCA = '/:id/fotos/en-el-pdf';

test('SCRUM-1999 ⑤ poner y quitar la marca conserva lo demás de docFields', async () => {
  const pon = await pedir('put', MARCA, { quote: Q({ docFields: { taxId: false } }), fotos: [{ data: jpeg() }], body: { fotos: true } });
  assert.equal(pon.code, 200, JSON.stringify(pon.body));
  assert.deepEqual(pon.escrito[0].data, { docFields: { taxId: false, fotos: true } });
  const quita = await pedir('put', MARCA, { quote: Q({ docFields: { fotos: true } }), fotos: [{ data: WEBP }], body: { fotos: false } });
  assert.equal(quita.code, 200, '🔴 con fotos que no valen no se puede quitar la marca');
  assert.deepEqual(quita.escrito[0].data, { docFields: { fotos: false } });
  for (const fotos of [undefined, 'true', 1, null]) assert.equal((await pedir('put', MARCA, { quote: Q(), body: { fotos } })).code, 400);
});

test('SCRUM-1999 ⑤ si las fotos no valen, 409 con la frase firmada y nada escrito', async () => {
  const marca = await pedir('put', MARCA, { quote: Q(), fotos: [{ data: WEBP }], body: { fotos: true } });
  assert.deepEqual([marca.code, marca.body.message, marca.escrito.length], [409, FRASE, 0]);
  const cuerpo = { mime: 'image/webp', data: WEBP.toString('base64') };
  const sube = await pedir('post', '/:id/fotos', { quote: Q({ docFields: { fotos: true } }), body: cuerpo });
  assert.deepEqual([sube.code, sube.body.message, sube.escrito.length], [409, FRASE, 0], '🔴 con la marca puesta entra una foto que no saldría en el PDF');
  assert.equal((await pedir('post', '/:id/fotos', { quote: Q(), body: cuerpo })).code, 201, 'control: sin la marca, la WebP entra como hoy');
  const linea = leerFuente('src/modules/quotes/domain/fotosEnElPdf.ts').split('\n').find((l) => l.includes(FRASE));
  assert.match(linea ?? '', /APROBADO .*SCRUM-1999 comentario 24850/);
});

test('SCRUM-1999 ⑤ aceptado: ni la marca ni las fotos', async () => {
  const quote = Q({ status: 'accepted', docFields: { fotos: true } });
  for (const [m, r, o] of [['put', MARCA, { body: { fotos: false } }], ['post', '/:id/fotos', { body: { mime: 'image/jpeg', data: 'AAAA' } }], ['delete', '/:id/fotos/:fotoId', { params: { fotoId: '5' } }]]) {
    const x = await pedir(m, r, { quote, ...o });
    assert.deepEqual([x.code, x.escrito.length], [409, 0], `🔴 ${m} cambia un presupuesto aceptado`);
  }
});

test('SCRUM-1999 ⑤ si el cliente acepta mientras tanto, la marca no se escribe', async () => {
  const x = await pedir('put', MARCA, { quote: Q(), body: { fotos: true }, aceptadoMientras: true });
  assert.deepEqual([x.code, x.escrito.length], [409, 0]);
});

test('SCRUM-1999 ⑤ GET dice si la marca está puesta y si las fotos valen, sin mandar los bytes', async () => {
  const x = await pedir('get', '/:id/fotos', { quote: Q({ docFields: { fotos: true } }), fotos: [{ id: 1, url: '/u', mime: 'image/webp', texto: null, createdAt: null, data: WEBP }] });
  assert.equal(x.code, 200);
  assert.deepEqual([x.body.editable, x.body.enElPdf, x.body.valenParaElPdf], [true, true, false]);
  assert.ok(!('data' in x.body.fotos[0]), '🔴 la lista manda los bytes de las fotos');
});

test('SCRUM-1999 ⑥ el correo rehace el PDF si la marca se ha tocado, y nunca adjunta el viejo', async () => {
  const { sendQuoteEmail } = await imp('modules/messaging/domain/email.service.js');
  const { invoicesDir, outboxDir } = await imp('core/storage/dirs.js');
  const { config } = await imp('core/config/env.js');
  const antes = { r: config.RESEND_API_KEY, s: config.SMTP_URL, n: config.NODE_ENV };
  Object.assign(config, { RESEND_API_KEY: '', SMTP_URL: '', NODE_ENV: 'test' }); // al outbox: no sale ningún correo
  const esElViejo = (b) => textos(b).includes('EL PAPEL VIEJO');
  const adjunto = async (docFields, { rompe = false } = {}) => {
    const quote = fila({ docFields, merchant: MERCHANT, customer: CLIENTE, decisionTokenExpiresAt: null });
    const db = { ...tablaDeReservas(), // SCRUM-2202
      quote: { findUnique: async () => quote, findFirst: async () => quote, update: async () => quote },
      merchant: { findUnique: async () => MERCHANT }, customer: { findFirst: async () => CLIENTE, findUnique: async () => CLIENTE },
      attachment: { findMany: async () => { if (rompe) throw new Error('sin base'); return [{ data: jpeg(), texto: 'Foto del correo' }]; } },
    };
    const disco = path.join(invoicesDir, `QUOTE-${quote.id}.pdf`);
    const eml = path.join(outboxDir, `quote-${quote.id}.eml`);
    // El de disco lo deja el propio generador, como en la vida real: otro texto de cabecera.
    await generateQuotePdf(paramsDePresupuestoParaPdf({ quote: fila({ docHeaderText: 'EL PAPEL VIEJO' }), merchant: MERCHANT, customer: CLIENTE, fotos: [] }));
    try {
      const r = await sendQuoteEmail({ quoteId: quote.id, prisma: db });
      assert.ok(r?.eml, `CIEGO: el correo no fue al outbox: ${JSON.stringify(r)}`);
      const s = fs.readFileSync(eml, 'latin1').replace(/\r\n/g, '\n');
      const i = s.search(/Content-Type: application\/pdf/i);
      if (i < 0) return null;
      const cuerpo = s.slice(s.indexOf('\n\n', i) + 2);
      return Buffer.from(cuerpo.slice(0, cuerpo.indexOf('\n--')).replace(/\s/g, ''), 'base64');
    } finally { fs.rmSync(disco, { force: true }); fs.rmSync(eml, { force: true }); }
  };
  try {
    assert.ok(esElViejo(await adjunto(null)), 'control: sin la marca, el correo hace lo de siempre');
    const con = await adjunto({ fotos: true });
    assert.ok(textos(con).includes('Foto del correo'), '🔴 el correo no lleva las fotos');
    const quitada = await adjunto({ fotos: false });
    assert.ok(!esElViejo(quitada), '🔴 al quitar la marca el correo adjunta el papel viejo');
    assert.equal(imagenes(quitada), 0);
    assert.equal(await adjunto({ fotos: true }, { rompe: true }), null, '🔴 si no se puede rehacer, adjunta el viejo');
  } finally { Object.assign(config, { RESEND_API_KEY: antes.r, SMTP_URL: antes.s, NODE_ENV: antes.n }); }
});

test('SCRUM-1999 ⑦ la revisión nace sin la marca y no toca la anterior', async () => {
  const { nuevaRevisionDe } = await imp('modules/quotes/domain/revision.js');
  const de = (docFields) => { const a = { id: 1, merchantId: 7, quoteNumber: 12, revision: 0, docFields }; const n = nuevaRevisionDe(a, 1); return [n.docFields, a.docFields]; };
  assert.deepEqual(de({ taxId: false, fotos: true }), [{ taxId: false }, { taxId: false, fotos: true }]);
  assert.deepEqual(de({ taxId: false })[0], { taxId: false });
  assert.equal(de(null)[0], null);
  assert.ok(!('docFields' in nuevaRevisionDe({ id: 1, merchantId: 7, quoteNumber: 12, revision: 0 }, 1)), 'lo que no se leyó no se inventa');
});

// Medida sobre el código de `main` (72a703e39) ANTES de este cambio, con esta misma función.
const HUELLA_FACTURA = '96cdc9e3ba177e189a88c027abc834422c16d28a880c8b4ae8ce221c9ea69c4e';
test('SCRUM-1999 ⑧ la factura pinta exactamente lo mismo que antes', async () => {
  const b = recoger(await generateInvoicePdf({
    number: 'F-2026-0001', invoiceId: 919990002, merchantId: 7, merchant: MERCHANT, customer: { name: 'Cliente Ejemplo', taxId: '00000000T' },
    customerAddress: 'Calle Falsa 123', currency: 'EUR', total: '121', qrData: '', vfHash: null, type: 'F1', watermark: null,
    createdAt: new Date('2026-11-05T10:00:00.000Z'), lines: [{ concept: 'Sustitución de grifo', qty: 1, price: 100, tax: 0.21 }],
    taxName: 'IVA', zona: 'Europe/Madrid', merchantCriterioCaja: null, docFooterText: 'Pago a 30 días.',
    dueDate: new Date('2026-12-05T22:59:59.000Z'), payMethods: ['card', 'transfer'],
  }));
  assert.ok(textos(b).length > 10, 'SUELO: la factura se lee');
  assert.equal(huellaDeLoPintado(b), HUELLA_FACTURA);
  // Y el cuerpo de su generador no nombra la hoja de fotos.
  const src = soloCodigo(leerFuente('src/modules/invoicing/infra/pdf/pdf.service.ts'));
  const i = src.indexOf('export async function generateInvoicePdf'); const f = src.indexOf('\nexport ', i + 10);
  assert.ok(i > 0 && f > i, 'SUELO: no encuentro generateInvoicePdf');
  assert.ok(!/[fF]otos/.test(src.slice(i, f)), '🔴 la factura nombra las fotos');
});
