// tests/scrum2202b-lo-que-se-compara.test.mjs — SCRUM-2202 · un envío cada vez: con qué se compara
//
// La clave de un envío dice lo que el papel y el mensaje ENSEÑAN, y nada más. No se comprueba contra una lista
// escrita aquí: se cambian UNA A UNA todas las columnas de la base (salen de Prisma), se pinta el PDF de verdad y
// se manda por el servicio de verdad, antes y después. Si algo que se ve cambia, la clave cambia; si no se ve, no.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { dobleDeLaBase } from './_envio-doblado.mjs';
import { firmaDePrueba, png } from './_imagenes-de-prueba.mjs';
import { posicionesAlPintar } from './_posiciones-del-pdf.mjs';
import { tablaDeReservas } from './_reserva-de-envio.mjs';
import { temporal } from './_temporal.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/quotes/domain/contenidoQueSeEnvia.ts', de: 'direccionObra: (p) => resolverDireccionObra({\n    modo: p.direccionObra?.modo, personalizada: p.direccionObra?.personalizada ?? null, cliente: p.direccionObra?.cliente ?? null,\n  }),', a: 'direccionObra: (p) => p.direccionObra,', cae: 'enviar no cambia la clave' },
  { fichero: 'src/modules/quotes/domain/contenidoQueSeEnvia.ts', de: '    DEL_ENLACE.map((campo) => quote[campo] ?? null),\n', a: '    quote.updatedAt,\n', cae: 'lo que no se ve no hace otro envío' },
  { fichero: 'src/modules/quotes/domain/contenidoQueSeEnvia.ts', de: 'docFooterText: (p) => p.docFooterText,', a: 'docFooterText: () => null,', cae: 'todo lo que enseña el presupuesto' },
  { fichero: 'src/modules/quotes/domain/contenidoQueSeEnvia.ts', de: 'whatsappPhone: true, logoUrl: true', a: "...({} as { whatsappPhone: true }), logoUrl: true", cae: 'todo lo que enseña el presupuesto' },
  { fichero: 'src/modules/quotes/domain/contenidoQueSeEnvia.ts', de: "customBillingPlan: 'enlace'", a: "customBillingPlan: 'no_se_ve'", cae: 'lo que se ve al abrir el enlace' },
  { fichero: 'src/modules/jobs/domain/contenidoDelAlbaran.ts', de: 'notas: (f) => f.albaran.notas,', a: 'notas: () => null,', cae: 'todo lo que enseña el albarán firmado' },
  { fichero: 'src/modules/jobs/domain/contenidoDelAlbaran.ts', de: 'customer: (f) => f.cliente?.taxId,', a: 'customer: () => null,', cae: 'todo lo que enseña el albarán firmado' },
  { fichero: 'src/modules/jobs/domain/contenidoDelAlbaran.ts', de: 'evidencia: (f) => [', a: 'evidencia: (f) => [f.albaran.evidenciaFirma, ', cae: 'lo que no se ve no hace otro envío' },
  { fichero: 'src/modules/jobs/domain/albaranWhatsApp.service.ts', de: 'contenido: [albaran.version, albaran.numero, nombreCliente, businessName]', a: 'contenido: [albaran.version, albaran.numero, nombreCliente]', cae: 'todo lo que dice el mensaje' },
  { fichero: 'src/modules/messaging/domain/email.service.ts', de: 'papel, await', a: 'await', cae: 'el correo que salió sin adjunto' },
  { fichero: 'src/modules/messaging/domain/email.service.ts', de: 'pdfGuardado && huellaDelPapel(pdfGuardado)', a: '!!pdfGuardado', cae: 'el correo con otro papel vuelve a salir' },
  { fichero: 'src/modules/messaging/domain/email.service.ts', de: "seHaTocadoLaMarcaDeFotos(quote.docFields) ? 'se rehace' : ", a: '', cae: 'el correo que rehace su papel sale una vez' },
  { fichero: 'src/modules/messaging/domain/email.service.ts', de: "const sinFecha = pdf.toString('latin1').replace(/\\(.:\\d{14}.\\)|\\[<[^>]*> <[^>]*>\\]/g, '');", a: "const sinFecha = pdf.toString('latin1');", cae: 'volver a pintar el mismo papel no es otro correo' },
  { fichero: 'src/modules/quotes/domain/contenidoQueSeEnvia.ts', de: "internalNotes: 'no_se_ve'", a: "internalNotes: 'enlace'", cae: 'lo que pasa entre dos envíos' },
  { fichero: 'src/modules/messaging/domain/unEnvioCadaVez.ts', de: "enviar(() => { como = 'sin_respuesta'; })", a: 'enviar(() => {})', cae: 'si algo falla cuando ya podía haber salido' },
  { fichero: 'src/modules/messaging/domain/unEnvioCadaVez.ts', de: "let como: ComoAcabo = 'no_salio';", a: "let como: ComoAcabo = 'sin_respuesta';", cae: 'si falla la preparación, se puede repetir' },
];

process.chdir(temporal('yaqu-2202b-'));
const VOLUMEN = temporal('yaqu-2202b-vol-');
process.env.RAILWAY_VOLUME_MOUNT_PATH = VOLUMEN;
const requiere = createRequire(import.meta.url);
const deDist = (r) => requiere.resolve(`../dist/${r}`);
const { Prisma } = requiere('@prisma/client');
const PDFDocument = requiere('pdfkit');

const imagen = (w) => `data:image/png;base64,${png({ w }).toString('base64')}`;
const FECHA = new Date('2026-12-01T10:00:00Z');

/** Las filas de un negocio recién creado: todo lo que se ve, puesto; las llaves, vacías. */
function filas(firmado = false) {
  const enBlanco = (modelo) => Object.fromEntries(columnas(modelo).map((c) => [c.name, null]));
  const firma = { signatureUrl: firmaDePrueba('Clienta'), acceptedAt: FECHA };
  return {
    merchant: { ...enBlanco('Merchant'), id: 42, name: 'Taller', legalName: 'Taller, S.L.', taxId: 'B00000000', address: 'C/ Uno 1', whatsappPhone: '34000000042',
      logoUrl: imagen(40), logoTamano: 150, country: 'ES', timezone: 'Europe/Madrid', createdAt: FECHA, updatedAt: FECHA,
      logoTamanoHistorial: [{ desde: '2026-01-01T00:00:00.000Z', tamano: 150 }], clausulasPresupuesto: [{ id: 'g', titulo: 'Garantía', texto: 'Dos años' }] },
    customer: { ...enBlanco('Customer'), id: 55, merchantId: 42, name: 'Clienta', legalName: 'Clienta, S.A.', taxId: 'A00000000', phone: '34000000055', email: 'c@example.invalid',
      billingAddress: 'C/ Dos 2', billingCity: 'Cádiz', billingPostalCode: '11001', billingProvince: 'Cádiz', billingCountry: 'España', createdAt: FECHA, updatedAt: FECHA },
    quote: { ...enBlanco('Quote'), id: 7, merchantId: 42, customerId: 55, quoteNumber: 12, revision: 0, status: 'draft', total: '121.00', currency: 'EUR',
      lines: [{ concept: 'Caldera', qty: 1, price: 100, tax: 0.21 }], docHeaderText: 'Cabecera', docFooterText: 'Pie', discountGlobalAmount: '5.00', shippingAddressMode: 'facturacion',
      createdAt: FECHA, updatedAt: FECHA, ...(firmado ? { ...firma, evidenciaFirma: { canal: 'remoto', firmadoAt: FECHA.toISOString(), firmante: 'Clienta', contentHash: 'a'.repeat(64), ip: '127.0.0.1', ua: 'x' } } : {}) },
    job: { ...enBlanco('Job'), id: 9, merchantId: 42, customerId: 55, quoteId: 7, titulo: 'Cambio de caldera', direccion: 'C/ Tres 3', status: 'en_curso', createdAt: FECHA, updatedAt: FECHA },
    albaran: { ...enBlanco('Albaran'), id: 3, merchantId: 42, jobId: 9, numero: 'ALB-2026-003', fecha: FECHA, modoValoracion: 'VALORADO', version: 1, notas: 'Sin incidencias', docHeaderText: 'Cabecera',
      lineas: [{ concepto: 'Tubo', cantidad: 2, unidad: 'ud', precioUnitario: 10, tipoIva: 21 }], lugarEntrega: 'C/ Cuatro 4', fechaEntrega: FECHA, ocultarPreciosEnDocumento: false,
      estado: firmado ? 'firmado' : 'emitido', createdAt: FECHA, updatedAt: FECHA,
      ...(firmado ? { signatureUrl: firma.signatureUrl, firmadoAt: FECHA, firmadoPorNombre: 'Clienta', firmadoPorCalidad: 'el_propio_cliente',
        evidenciaFirma: { v: 2, canal: 'remoto', firmadoAt: FECHA.toISOString(), firmante: 'Clienta', contentHash: 'b'.repeat(64), ip: '127.0.0.1', ua: 'x', tokenId: 't', papelConIva: true, papelConRevision: true } } : {}) },
  };
}
const columnas = (modelo) => Prisma.dmmf.datamodel.models.find((m) => m.name === modelo).fields.filter((c) => c.kind === 'scalar');

/** Otro valor para esa columna: el suyo si hace falta que se entienda, y si no, uno de su tipo. */
const PROPIOS = {
  logoUrl: [imagen(80)], signatureUrl: [`data:image/png;base64,${png({ w: 90, alfa: true }).toString('base64')}`], country: ['MX'], timezone: ['Pacific/Kiritimati'], currency: ['USD'], modoValoracion: ['SIN_VALORAR'],
  firmadoPorCalidad: [null], decisionToken: ['a'.repeat(32)], portalToken: ['b'.repeat(32)], firmaToken: ['c'.repeat(32)],
  shippingAddressMode: ['personalizada', 'no_mostrar'], ivaModo: ['no_incluido'], logoTamano: [80], logoTamanoHistorial: [[{ desde: '2026-01-01T00:00:00.000Z', tamano: 60 }]], docFields: [{ phone: false, taxId: false }],
  lines: [[{ concept: 'Otra', qty: 3, price: 7, tax: 0.1 }]], lineas: [[{ concepto: 'Otra', cantidad: 9, unidad: 'm', precioUnitario: 3, tipoIva: 10 }]],
  tiers: [[{ id: 'a', label: 'Básica', lines: [{ concept: 'Caldera', qty: 1, price: 100, tax: 0.21 }], total: 121 }, { id: 'b', label: 'Buena', lines: [{ concept: 'Mejor', qty: 1, price: 200, tax: 0.21 }], total: 242 }]],
  clausulasPresupuesto: [[{ id: 'g', titulo: 'Garantía', texto: 'Tres años' }], []], clausulasExcluidas: [['g']], customBillingPlan: [[{ label: 'P', percentage: 100 }]],
  evidenciaFirma: ({ evidenciaFirma: e }) => (e ? [{ ...e, ip: '127.0.0.9' }, { ...e, ua: 'otro' }, { ...e, tokenId: 'otro' }, { ...e, contentHash: 'c'.repeat(64) }, { ...e, firmante: 'Otra' }, { ...e, canal: 'in_situ' }, { ...e, papelConIva: false },
    ...(e.v ? [{ ...e, v: 1 }, { ...e, v: 3, contenidoCongelado: { obra: 'o', referenciaTrabajo: 'r', cliente: 'c', emisor: 'e', emisorNif: 'n' } }] : [])] : []),
};
function otros(columna, fila) {
  const suyos = PROPIOS[columna.name];
  if (suyos) return typeof suyos === 'function' ? suyos(fila) : suyos;
  const antes = fila[columna.name];
  if (columna.isList || columna.type === 'Json') return [{ otra: true }];
  if (columna.type === 'String') return [`${antes ?? ''} otra cosa`];
  if (columna.type === 'Boolean') return [!antes];
  if (columna.type === 'DateTime') return [new Date((antes ?? FECHA).getTime() + 40 * 86_400_000)];
  if (columna.type === 'Decimal') return ['77.77'];
  return [(antes ?? 0) + 7];
}

const E = {};
function reiniciar(f = filas()) {
  const correos = [];
  Object.assign(E, { filas: f, mensajes: [], contesta: () => ({ ok: true }), correos, tabla: tablaDeReservas({ emailMessage: { findMany: async () => correos } }) });
}
const elige = (fila, { select, include } = {}) => {
  const de = (k) => ({ ...(E.filas[k] ?? fila[k]) });
  if (select) return Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, fila[k]]));
  return structuredClone({ ...fila, ...Object.fromEntries(Object.keys(include ?? {}).map((k) => [k, de(k)])) });
};
/** Como Prisma: quien escribe mueve también `updatedAt`. */
const escribe = (modelo, { where, data }) => {
  const fila = E.filas[modelo];
  if (where.portalToken === null && fila.portalToken !== null) return { count: 0 };
  Object.assign(fila, data, { updatedAt: new Date(fila.updatedAt.getTime() + 1) });
  return { count: 1, ...fila };
};
const resto = dobleDeLaBase(Object.fromEntries(['merchant', 'customer', 'quote', 'job', 'albaran'].flatMap((m) => [
  [`${m}.findUnique`, (a) => elige(E.filas[m], a)], [`${m}.findFirst`, (a) => elige(E.filas[m], a)],
  [`${m}.update`, (a) => escribe(m, a)], [`${m}.updateMany`, (a) => escribe(m, a)],
])));
const base = new Proxy({}, { get: (_t, p) => (p in E.tabla && p !== 'filas' ? E.tabla[p] : resto[p]) });
const fPrisma = deDist('core/db/prisma.js');
requiere.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma: base } };

/** Lo que lee el cliente, sin las llaves de los enlaces, que son de cada envío. */
const sinLlaves = (x) => JSON.stringify(x).replace(/[0-9a-f]{32}/g, '·');
const apunta = async (m) => { E.mensajes.push(sinLlaves(m)); return E.contesta(); };
const wa = requiere('../dist/integrations/whatsapp.js');
wa.sendWhatsAppWindowFirst = (p) => apunta([p.to, p.windowText, p.windowCta, p.template]);
wa.sendWhatsAppTemplate = (p) => apunta([p.to, p.components]);
wa.uploadWhatsAppMedia = async () => (E.sinPreparar ? Promise.reject(new Error('no se ha podido preparar')) : 'media');
requiere('axios').post = async (_u, c) => { E.adjunto = c.attachments?.[0]?.content; const r = await apunta([c.to, c.subject, c.html]); if (!r.ok) throw r; return { data: { id: 'c1' } }; };
requiere('../dist/core/config/env.js').config.RESEND_API_KEY = 'laboratorio-2202';
const servicio = requiere('../dist/modules/jobs/domain/albaran.service.js');
const pintaAlbaran = servicio.ensureAlbaranPdf;

const { sendQuoteWhatsAppToCustomer } = requiere('../dist/modules/quotes/domain/sendQuote.service.js');
const { sendQuoteEmail } = requiere('../dist/modules/messaging/domain/email.service.js');
const { sendAlbaranFirmadoWhatsApp, sendAlbaranParaFirmarWhatsApp } = requiere('../dist/modules/jobs/domain/albaranWhatsApp.service.js');
const { paramsDePresupuestoParaPdf } = requiere('../dist/modules/quotes/domain/presupuestoParaPdf.js');
const { generateQuotePdf } = requiere('../dist/modules/invoicing/infra/pdf/pdf.service.js');

const papelDelPresupuesto = () => generateQuotePdf(paramsDePresupuestoParaPdf({ ...E.filas, fotos: [] }));
const VIAS = {
  presupuesto: { manda: () => sendQuoteWhatsAppToCustomer(7, 42), papel: papelDelPresupuesto, modelos: { quote: 'Quote', merchant: 'Merchant', customer: 'Customer' }, escenas: [false, true] },
  correo: { manda: () => sendQuoteEmail({ quoteId: 7, prisma: base }), papel: papelDelPresupuesto, modelos: { quote: 'Quote', merchant: 'Merchant', customer: 'Customer' }, escenas: [false, true] },
  paraFirmar: { manda: () => sendAlbaranParaFirmarWhatsApp(3), papel: async () => {}, modelos: { albaran: 'Albaran', job: 'Job', merchant: 'Merchant', customer: 'Customer' }, escenas: [false] },
  firmado: { manda: () => sendAlbaranFirmadoWhatsApp(3), papel: () => pintaAlbaran(3, true), modelos: { albaran: 'Albaran', job: 'Job', merchant: 'Merchant', customer: 'Customer', quote: 'Quote' }, escenas: [true] },
};
const callado = (fn) => async () => {
  const antes = [console.error, console.log, console.warn];
  console.error = console.log = console.warn = () => {};
  try { await fn(); } finally { [console.error, console.log, console.warn] = antes; }
};
const clave = () => E.tabla.filas.at(-1)?.error;

/** El papel y el mensaje, tal como se ven, y la clave con que se compara. `null` si con esas filas no sale nada. */
async function retrato(via, f) {
  reiniciar(f);
  // Qué dibujo es, además de cuánto ocupa: el logo y la firma caben siempre en su hueco.
  const dibujos = [];
  const { image } = PDFDocument.prototype;
  PDFDocument.prototype.image = function (src, ...a) { dibujos.push(createHash('sha256').update(src.data ?? src).digest('hex')); return image.call(this, src, ...a); };
  const { textos, imagenes } = await posicionesAlPintar(() => via.papel()).catch(() => ({ textos: ['no se pinta'], imagenes: [] }))
    .finally(() => { PDFDocument.prototype.image = image; });
  const papel = JSON.stringify([textos.map((t) => t.texto ?? t), imagenes.map((i) => [i.ancho, i.alto]), dibujos]);
  await via.manda().catch(() => {});
  return E.mensajes.length === 1 && clave() ? { papel, mensaje: E.mensajes[0], clave: clave() } : null;
}
let medidas;
/** Todas las columnas, una a una, en las cuatro vías. Se mide una vez y la leen varios casos. */
async function medirTodo() {
  if (medidas) return medidas;
  medidas = [];
  for (const [nombre, via] of Object.entries(VIAS)) {
    for (const escena of via.escenas) {
      const antes = await retrato(via, filas(escena));
      assert.ok(antes, `CIEGO: ${nombre} no manda ni con las filas de partida`);
      for (const [tabla, modelo] of Object.entries(via.modelos)) {
        for (const columna of columnas(modelo)) {
          if (columna.isId) continue;
          for (const valor of otros(columna, filas(escena)[tabla])) {
            const f = filas(escena);
            f[tabla][columna.name] = valor;
            const despues = await retrato(via, f);
            medidas.push({ via: nombre, que: `${tabla}.${columna.name}`, firmado: escena, sale: !!despues,
              papel: despues?.papel !== antes.papel, mensaje: despues?.mensaje !== antes.mensaje, clave: despues?.clave !== antes.clave });
          }
        }
      }
    }
  }
  return medidas;
}
const nombres = (m) => [...new Set(m.map((x) => `${x.via}: ${x.que}`))].sort();

test('SCRUM-2202 · 🔴 enviar no cambia la clave: partiendo de filas recién creadas, repetir no manda otro', callado(async () => {
  for (const [nombre, via] of Object.entries(VIAS)) {
    reiniciar(filas(via.escenas.at(-1)));
    const copia = structuredClone(E.filas);
    await via.manda();
    const primera = clave();
    assert.ok(primera, `CIEGO: ${nombre} no ha reservado`);
    if (nombre !== 'firmado') assert.notDeepEqual(E.filas, copia, `CIEGO: ${nombre} no ha escrito nada al enviar, y tenía que`);
    await via.manda();
    assert.equal(E.mensajes.length, 1, `🔴 ${nombre}: la repetición ha salido`);
    for (const f of E.tabla.filas) f.createdAt = new Date(0);
    await via.manda();
    assert.equal(clave(), primera, `🔴 ${nombre}: enviar ha cambiado la clave`);
  }
}));

test('SCRUM-2202 · 🔴 todo lo que enseña el presupuesto en el papel cuenta', callado(async () => {
  const m = (await medirTodo()).filter((x) => x.sale && x.papel && ['presupuesto', 'correo'].includes(x.via));
  assert.ok(nombres(m).length >= 60, `CIEGO: sólo ${nombres(m).length} columnas cambian el papel`);
  assert.deepEqual(nombres(m.filter((x) => !x.clave)), []);
}));

test('SCRUM-2202 · 🔴 todo lo que enseña el albarán firmado en el papel cuenta', callado(async () => {
  const m = (await medirTodo()).filter((x) => x.sale && x.papel && x.via === 'firmado');
  assert.ok(nombres(m).length >= 25, `CIEGO: sólo ${nombres(m).length} columnas cambian el papel`);
  assert.deepEqual(nombres(m.filter((x) => !x.clave)), []);
}));

test('SCRUM-2202 · 🔴 todo lo que dice el mensaje cuenta', callado(async () => {
  const m = (await medirTodo()).filter((x) => x.sale && x.mensaje);
  assert.equal(new Set(m.map((x) => x.via)).size, 4, 'CIEGO: alguna vía no enseña nada');
  assert.deepEqual(nombres(m.filter((x) => !x.clave)), []);
}));

test('SCRUM-2202 · 🔴 lo que pasa entre dos envíos y el cliente no ve no manda otro', callado(async () => {
  const { portalUrlDelCliente } = requiere('../dist/modules/system/customerAdmin.js');
  const entretanto = {
    'sale también por correo': () => VIAS.correo.manda(),
    'se abre el portal del cliente desde el panel': () => portalUrlDelCliente(42, 55),
    'una nota en la ficha del cliente': () => escribe('customer', { where: {}, data: { notes: 'Llamar por la tarde' } }),
    'una nota interna en el presupuesto': () => escribe('quote', { where: {}, data: { internalNotes: 'Ojo con el acceso' } }),
  };
  for (const [nombre, via] of Object.entries(VIAS)) {
    for (const [que, pasa] of Object.entries(entretanto)) {
      reiniciar(filas(via.escenas.at(-1)));
      await via.manda();
      const antes = structuredClone(E.filas);
      await pasa();
      if (nombre !== 'correo' || que.startsWith('una nota')) assert.notDeepEqual(E.filas, antes, `CIEGO: «${que}» no ha escrito nada`);
      const van = E.mensajes.length;
      await via.manda();
      assert.equal(E.mensajes.length, van, `🔴 ${nombre}: «${que}» ha hecho salir otro`);
    }
  }
}));

test('SCRUM-2202 · el correo que salió sin adjunto vuelve a salir cuando ya lo hay', callado(async () => {
  reiniciar();
  const pdf = path.join(VOLUMEN, 'invoices', 'QUOTE-7.pdf');
  assert.equal(path.dirname(pdf), requiere('../dist/core/storage/dirs.js').invoicesDir);
  fs.rmSync(pdf, { force: true });
  await VIAS.correo.manda();
  fs.writeFileSync(pdf, '%PDF-');
  await VIAS.correo.manda();
  assert.equal(E.mensajes.length, 2, '🔴 el cliente se queda sin el papel');
  await VIAS.correo.manda();
  assert.equal(E.mensajes.length, 2, '🔴 el segundo ha salido dos veces');
}));

const otroSegundo = () => new Promise((r) => setTimeout(r, 1100)); // la fecha del PDF va en segundos
const papelGuardado = () => fs.readFileSync(path.join(VOLUMEN, 'invoices', 'QUOTE-7.pdf'));

test('SCRUM-2202 · 🔴 volver a pintar el mismo papel no es otro correo', callado(async () => {
  reiniciar();
  await papelDelPresupuesto();
  const antes = papelGuardado();
  await VIAS.correo.manda();
  await otroSegundo();
  await papelDelPresupuesto();
  assert.ok(!papelGuardado().equals(antes), 'CIEGO: el fichero es idéntico, no se prueba nada');
  await VIAS.correo.manda();
  assert.equal(E.mensajes.length, 1);
}));

test('SCRUM-2202 · 🔴 el correo con otro papel vuelve a salir, con el papel nuevo, y una vez', callado(async () => {
  for (const cambia of [{ address: 'C/ Nueva 9' }, { logoUrl: imagen(80) }]) {
    reiniciar();
    await papelDelPresupuesto();
    escribe('merchant', { where: {}, data: cambia });
    await VIAS.correo.manda();
    await VIAS.correo.manda();
    assert.equal(E.mensajes.length, 1, '🔴 dos seguidos han salido dos veces');
    await papelDelPresupuesto();
    await VIAS.correo.manda();
    assert.equal(E.mensajes.length, 2, '🔴 el cliente se queda con el papel de antes');
    assert.equal(E.adjunto, papelGuardado().toString('base64'), '🔴 no lleva el papel nuevo');
    await VIAS.correo.manda();
    assert.equal(E.mensajes.length, 2);
  }
}));

test('SCRUM-2202 · 🔴 el correo que rehace su papel sale una vez', callado(async () => {
  for (const fotos of [true, false]) {
    reiniciar();
    await papelDelPresupuesto();
    escribe('quote', { where: {}, data: { docFields: { fotos, taxId: false } } });
    const antes = papelGuardado();
    await VIAS.correo.manda();
    assert.ok(!papelGuardado().equals(antes), 'CIEGO: el envío no ha rehecho el papel');
    await VIAS.correo.manda();
    assert.equal(E.mensajes.length, 1);
  }
}));

/** No está en el papel ni en el mensaje, y sí cuenta: se ve al abrir el enlace. */
const SOLO_EN_EL_ENLACE = ['quote.customBillingPlan', 'quote.payMethods', 'quote.paymentTerms', 'quote.selectedTierId'];

test('SCRUM-2202 · 🔴 lo que se ve al abrir el enlace del presupuesto también cuenta', callado(async () => {
  const m = (await medirTodo()).filter((x) => SOLO_EN_EL_ENLACE.includes(x.que) && x.via !== 'firmado');
  assert.equal(nombres(m).length, 8, 'CIEGO: no encuentro las cuatro columnas en las dos vías');
  assert.deepEqual(nombres(m.filter((x) => !x.clave)), []);
}));

test('SCRUM-2202 · 🔴 lo que no se ve no hace otro envío: llaves, contadores, fechas de cambio', callado(async () => {
  const todo = await medirTodo();
  const noSeVe = todo.filter((x) => x.sale && !x.papel && !x.mensaje && !SOLO_EN_EL_ENLACE.includes(x.que)
    && !(x.via === 'paraFirmar' && x.que === 'albaran.version')); // la versión resume lo que se ve al abrir su enlace
  assert.ok(nombres(noSeVe).length >= 250, `CIEGO: sólo ${nombres(noSeVe).length}`);
  for (const que of ['quote.updatedAt', 'customer.updatedAt', 'merchant.updatedAt', 'customer.portalToken', 'quote.decisionToken', 'merchant.nextQuoteNumber', 'quote.internalNotes', 'quote.teamMemberId']) {
    assert.ok(noSeVe.some((x) => x.que === que), `CIEGO: no se ha probado ${que}`);
  }
  assert.deepEqual(nombres(noSeVe.filter((x) => x.clave)), []);
}));

test('SCRUM-2202 · 🔴 si algo falla cuando ya podía haber salido, no se sabe: no sale otro', callado(async () => {
  for (const [nombre, via] of Object.entries(VIAS)) {
    if (nombre === 'correo') continue; // el correo recoge sus propios fallos y dice cómo acabó
    reiniciar(filas(via.escenas.at(-1)));
    E.contesta = () => { throw new Error('la base no contesta'); };
    await assert.rejects(via.manda(), undefined, `CIEGO: ${nombre} no ha fallado`);
    E.contesta = () => ({ ok: true });
    for (const f of E.tabla.filas) f.createdAt = new Date(f.createdAt.getTime() - 10_000);
    assert.equal((await via.manda()).ok, false, `🔴 ${nombre}: dice que salió y no se sabe`);
    assert.equal(E.mensajes.length, 1, `🔴 ${nombre}: ha salido otro`);
  }
}));

test('SCRUM-2202 · si falla la preparación, se puede repetir en el momento', callado(async () => {
  reiniciar(filas(true));
  E.sinPreparar = true;
  await assert.rejects(VIAS.firmado.manda());
  E.sinPreparar = false;
  assert.equal((await VIAS.firmado.manda()).ok, true);
  assert.equal(E.mensajes.length, 1);
}));
