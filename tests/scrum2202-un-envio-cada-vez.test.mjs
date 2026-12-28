// tests/scrum2202-un-envio-cada-vez.test.mjs — SCRUM-2202
//
// Un envío cada vez: presupuesto por WhatsApp y por correo, albarán para firmar y albarán firmado.
// Los servicios REALES de `dist/`; la base, en memoria y con estado (`_reserva-de-envio.mjs`), y el
// proveedor, sustituido: no sale nada a la red. La misma prueba contra un Postgres de verdad y con
// procesos distintos está en `docs/master/evidencias/SCRUM-2202/`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dobleDeLaBase, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { tablaDeReservas } from './_reserva-de-envio.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { temporal } from './_temporal.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/messaging/domain/unEnvioCadaVez.ts', de: 'await tx.$executeRaw`SELECT pg_advisory_xact_lock(${UN_ENVIO_LOCK_NS}::int, ${merchantId}::int)`;', a: '', cae: 'siete a la vez: sale uno' },
  { fichero: 'src/modules/messaging/domain/unEnvioCadaVez.ts', de: 'const VENTANA_MS = 2 * 60 * 1000;', a: 'const VENTANA_MS = 60 * 60 * 1000;', cae: 'pasados dos minutos vuelve a salir' },
  { fichero: 'src/modules/messaging/domain/unEnvioCadaVez.ts', de: 'JSON.stringify([e.destino, e.contenido])', a: 'JSON.stringify([e.destino])', cae: 'si el documento ha cambiado, sale' },
  { fichero: 'src/modules/messaging/domain/unEnvioCadaVez.ts', de: 'JSON.stringify([e.destino, e.contenido])', a: 'JSON.stringify([e.contenido])', cae: 'a otro destino, sale' },
  { fichero: 'src/modules/messaging/domain/unEnvioCadaVez.ts', de: "data: { status: como === 'salio' ? 'sent' : 'failed' },", a: "data: { status: 'sent' },", cae: 'si no salió, se puede repetir en el momento' },
  { fichero: 'src/modules/messaging/domain/unEnvioCadaVez.ts', de: "if (como === 'sin_respuesta') return;", a: '', cae: 'si no se sabe, no sale otro' },
  { fichero: 'src/modules/messaging/domain/unEnvioCadaVez.ts', de: 'where: { id, merchantId, error, createdAt },', a: 'where: { id, merchantId },', cae: 'el que acaba tarde no toca la reserva de otro' },
  { fichero: 'src/modules/messaging/domain/unEnvioCadaVez.ts', de: "OR: [{ status: 'failed' }, { createdAt: { lte: caducaron } }]", a: "status: 'nunca'", cae: 'las reservas no se acumulan' },
  { fichero: 'src/modules/messaging/domain/whatsappLog.service.ts', de: "where: sinReservasDeEnvio({ merchantId, type: 'service', createdAt: { gte: monthStart } }),", a: "where: { merchantId, type: 'service', createdAt: { gte: monthStart } },", cae: 'nadie lee la reserva como un envío' },
  { fichero: 'src/modules/jobs/domain/albaranWhatsApp.service.ts', de: "  if (comoAcaboElWhatsApp(result) === 'sin_respuesta') return sinConfirmar();\n", a: '', cae: 'el albarán sin respuesta no dice que ha fallado' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: '    if (enviado?.repetido) return res.json(sendSuccessBody()); // SCRUM-2202: ya salió, y su apunte ya está hecho\n', a: '', cae: 'el historial del cliente lo apunta una vez' },
];

const requiere = createRequire(import.meta.url);
const deDist = (r) => requiere.resolve(`../dist/${r}`);
const PDF = path.join(temporal('yaqu-2202-'), 'a.pdf');
fs.writeFileSync(PDF, '%PDF-1.4\n');

const E = {};
const quote = () => ({
  id: 7, merchantId: MERCHANT, customerId: CLIENTE, status: 'draft', quoteNumber: 12, revision: 0, total: '150.00', currency: 'EUR',
  lines: [{ description: 'Caldera', quantity: 1, unitPrice: 150 }], decisionToken: null, createdAt: new Date('2026-12-01'),
  merchant: { id: MERCHANT, name: 'Taller de prueba', legalName: null, country: 'ES', flags: null },
  customer: { id: CLIENTE, name: 'Cliente de prueba', phone: '34000000001', mobile: null, email: 'cliente@example.invalid' },
});
function reiniciar() {
  Object.assign(E, {
    tabla: tablaDeReservas({ merchant: { findUnique: async () => ({ timezone: null }) } }), quote: quote(), eventos: [], salidas: [], tokens: [], contesta: () => ({ ok: true }), tarda: 20,
    albaran: { id: 3, estado: 'emitido', jobId: 9, merchantId: MERCHANT, numero: 'ALB-2026-003', firmaToken: null, customerName: 'Cliente de prueba', version: 1 },
  });
}
reiniciar();

const resto = dobleDeLaBase({
  'quote.findUnique': () => structuredClone(E.quote),
  'quote.findFirst': () => structuredClone(E.quote),
  'quote.update': ({ data }) => Object.assign(E.quote, data),
  'merchant.findUnique': () => structuredClone(E.quote.merchant),
  'customer.findFirst': () => structuredClone(E.quote.customer),
  'job.findFirst': () => ({ id: 9, customerId: CLIENTE, titulo: 'Cambio de caldera' }),
  'albaran.findUnique': () => structuredClone(E.albaran),
  'albaran.update': ({ data }) => { E.tokens.push(data.firmaToken); return Object.assign(E.albaran, data); },
  'customerEvent.create': ({ data }) => { E.eventos.push(data); return { id: 1 }; },
});
const base = new Proxy({}, { get: (_t, p) => (p in E.tabla && p !== 'filas' ? E.tabla[p] : resto[p]) });
const fPrisma = deDist('core/db/prisma.js');
requiere.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma: base } };

/** El proveedor: apunta la salida, tarda, y contesta lo que diga el caso. */
async function proveedor(a) {
  E.salidas.push(a);
  const n = E.salidas.length;
  await new Promise((r) => setTimeout(r, E.tarda));
  return E.contesta(n);
}
const wa = requiere('../dist/integrations/whatsapp.js');
wa.sendWhatsAppWindowFirst = (p) => proveedor(p.to);
wa.sendWhatsAppTemplate = (p) => proveedor(p.to);
wa.uploadWhatsAppMedia = async () => 'media-1';
requiere('../dist/modules/jobs/domain/albaran.service.js').ensureAlbaranPdf = async () => ({ numero: 'ALB-2026-003', diskPath: PDF });
const axios = requiere('axios');
axios.post = async (_url, cuerpo) => {
  const r = await proveedor(cuerpo.to[0]);
  if (r.ok) return { data: { id: 'correo-1' } };
  throw Object.assign(new Error(r.mensaje), { code: r.code });
};
const { config } = requiere('../dist/core/config/env.js');
config.RESEND_API_KEY = 'laboratorio-2202';

const { sendQuoteWhatsAppToCustomer } = requiere('../dist/modules/quotes/domain/sendQuote.service.js');
const { sendAlbaranFirmadoWhatsApp, sendAlbaranParaFirmarWhatsApp } = requiere('../dist/modules/jobs/domain/albaranWhatsApp.service.js');
const { sendQuoteEmail } = requiere('../dist/modules/messaging/domain/email.service.js');
const { getWhatsAppMetrics, getDeliveryStatus, reservarPlantilla } = requiere('../dist/modules/messaging/domain/whatsappLog.service.js');
const { unEnvioCadaVez } = requiere('../dist/modules/messaging/domain/unEnvioCadaVez.js');
const router = requiere('../dist/modules/system/app/routes/quotesAdmin.routes.js').default;

const SIN_RESPUESTA = { ok: false, desenlace: 'sin_respuesta', code: 'ECONNABORTED', mensaje: 'timeout of 15000ms exceeded' };
const RECHAZADO = { ok: false, desenlace: 'rechazado', code: 'ERR_BAD_REQUEST', mensaje: 'Request failed with status code 422' };

const ENVIOS = {
  presupuesto: { manda: () => sendQuoteWhatsAppToCustomer(7, MERCHANT), cambia: () => { E.quote.lines[0].description = 'Otra caldera'; } },
  correo: { manda: () => sendQuoteEmail({ quoteId: 7, prisma: base }).catch((e) => ({ ok: false, message: e.message })), cambia: () => { E.quote.total = '180.00'; } },
  paraFirmar: { manda: () => sendAlbaranParaFirmarWhatsApp(3), cambia: () => { E.albaran.version = 2; } },
  firmado: { antes: () => { E.albaran.estado = 'firmado'; }, manda: () => sendAlbaranFirmadoWhatsApp(3), cambia: () => { E.albaran.version = 2; } },
};
const callado = (fn) => async () => {
  const antes = [console.error, console.log, console.warn];
  console.error = console.log = console.warn = () => {};
  try { await fn(); } finally { [console.error, console.log, console.warn] = antes; }
};
/** Recorre los cuatro envíos: cada caso empieza de cero y se queja con el nombre del suyo. */
const enLosCuatro = (fn) => callado(async () => {
  let vistos = 0;
  for (const [nombre, envio] of Object.entries(ENVIOS)) {
    reiniciar();
    envio.antes?.();
    await fn(envio, nombre);
    vistos += 1;
  }
  assert.equal(vistos, 4, '🔴 CIEGO: no se han recorrido los cuatro envíos');
});
async function hasta(condicion, que) {
  for (let i = 0; i < 1000; i += 1) { if (condicion()) return; await new Promise((r) => setTimeout(r, 5)); }
  throw new Error(`CIEGO: no ha llegado a pasar «${que}»`);
}
const pasan = (ms) => { for (const f of E.tabla.filas) f.createdAt = new Date(f.createdAt.getTime() - ms); };

test('SCRUM-2202 · dos a la vez: sale uno y los dos contestan que salió', enLosCuatro(async ({ manda }, nombre) => {
  const r = await Promise.all([manda(), manda()]);
  assert.equal(E.salidas.length, 1, `🔴 ${nombre}: han salido ${E.salidas.length}`);
  assert.deepEqual(r.map((x) => x.ok), [true, true], nombre);
}));

test('SCRUM-2202 · siete a la vez: sale uno', enLosCuatro(async ({ manda }, nombre) => {
  const r = await Promise.all(Array.from({ length: 7 }, manda));
  assert.equal(E.salidas.length, 1, `🔴 ${nombre}: han salido ${E.salidas.length}`);
  assert.ok(r.every((x) => x.ok), nombre);
}));

test('SCRUM-2202 · repetir antes de dos minutos no manda; pasados dos minutos vuelve a salir', enLosCuatro(async ({ manda }, nombre) => {
  const primera = await manda();
  pasan(110_000);
  const segunda = await manda();
  assert.equal(E.salidas.length, 1, `🔴 ${nombre}: la repetición ha salido`);
  if (nombre !== 'correo') assert.deepEqual(segunda, primera, `${nombre}: la repetición contesta lo mismo`);
  pasan(11_000);
  assert.equal((await manda()).ok, true);
  assert.equal(E.salidas.length, 2, `🔴 ${nombre}: «Reenviar» ha dejado de funcionar`);
}));

test('SCRUM-2202 · si el documento ha cambiado, sale aunque no hayan pasado dos minutos', enLosCuatro(async ({ manda, cambia }, nombre) => {
  await manda();
  cambia();
  await manda();
  assert.equal(E.salidas.length, 2, `🔴 ${nombre}: el documento cambiado no ha salido`);
  await manda();
  assert.equal(E.salidas.length, 2, `🔴 ${nombre}: el cambiado ha salido dos veces`);
}));

test('SCRUM-2202 · a otro destino, sale', enLosCuatro(async ({ manda }, nombre) => {
  await manda();
  Object.assign(E.quote.customer, { phone: '34000000002', email: 'otro@example.invalid' });
  await manda();
  assert.equal(new Set(E.salidas).size, 2, `🔴 ${nombre}: el número o la dirección corregidos no reciben nada`);
}));

test('SCRUM-2202 · si no salió, se puede repetir en el momento', enLosCuatro(async ({ manda }, nombre) => {
  E.contesta = (n) => (n === 1 ? RECHAZADO : { ok: true });
  assert.equal((await manda()).ok, false, nombre);
  assert.equal((await manda()).ok, true, `🔴 ${nombre}: un fallo claro deja el envío bloqueado`);
  assert.equal(E.salidas.length, 2);
}));

test('SCRUM-2202 · si no se sabe, no sale otro hasta pasados dos minutos', enLosCuatro(async ({ manda }, nombre) => {
  E.contesta = () => SIN_RESPUESTA;
  assert.equal((await manda()).ok, false);
  pasan(10_000);
  assert.equal((await manda()).ok, false, `🔴 ${nombre}: dice que salió y no se sabe`);
  assert.equal(E.salidas.length, 1, `🔴 ${nombre}: ha salido otro sin saber si el primero llegó`);
  pasan(120_000);
  await manda();
  assert.equal(E.salidas.length, 2);
}));

test('SCRUM-2202 · el albarán sin respuesta no dice que ha fallado: usa la frase aprobada del parte', callado(async () => {
  const frase = 'Este envío todavía no está confirmado. Espera unos minutos y vuelve a mirar.';
  for (const tipo of ['paraFirmar', 'firmado']) {
    reiniciar();
    ENVIOS[tipo].antes?.();
    E.contesta = () => SIN_RESPUESTA;
    assert.equal((await ENVIOS[tipo].manda()).message, frase, tipo);
    pasan(10_000);
    assert.equal((await ENVIOS[tipo].manda()).message, frase, `${tipo}: la repetición`);
  }
}));

test('SCRUM-2202 · si el proceso muere a medias, a los dos minutos se puede volver a enviar', enLosCuatro(async ({ manda }, nombre) => {
  E.contesta = () => new Promise(() => {}); // nunca vuelve
  manda();
  await hasta(() => E.salidas.length === 1, 'el primero ha llegado a mandar');
  E.contesta = () => ({ ok: true });
  pasan(121_000);
  assert.equal((await manda()).ok, true, nombre);
  assert.equal(E.salidas.length, 2, `🔴 ${nombre}: la reserva de un proceso muerto bloquea para siempre`);
}));

test('SCRUM-2202 · sin poder reservar no se manda', enLosCuatro(async ({ manda }, nombre) => {
  E.tabla.$transaction = async () => { throw new Error('la base no contesta'); };
  await Promise.resolve(manda()).catch(() => {});
  assert.equal(E.salidas.length, 0, nombre);
}));

test('SCRUM-2202 · el enlace para firmar se guarda una vez: el que ya salió sigue abriendo', callado(async () => {
  reiniciar();
  await Promise.all([1, 2, 3].map(() => sendAlbaranParaFirmarWhatsApp(3)));
  assert.equal(E.tokens.length, 1, `🔴 se han guardado ${E.tokens.length} enlaces y sólo vale el último`);
}));

test('SCRUM-2202 · el historial del cliente lo apunta una vez, por WhatsApp y por correo', callado(async () => {
  for (const ruta of ['/:id/send-whatsapp', '/:id/send-email']) {
    reiniciar();
    const capa = router.stack.find((l) => l.route?.path === ruta && l.route.methods.post);
    assert.ok(capa, `CIEGO: no encuentro ${ruta}`);
    const pedir = async () => {
      const r = {};
      const res = { status() { return res; }, json(b) { Object.assign(r, b); return res; } };
      await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '7' }, body: {}, headers: {} }), res);
      return r;
    };
    const r = await Promise.all([pedir(), pedir()]);
    await hasta(() => E.eventos.length > 0, 'la línea del historial');
    await new Promise((ok) => setTimeout(ok, 50)); // y sitio para una segunda, si la hubiera
    assert.deepEqual(r.map((x) => x.sent), [true, true], ruta);
    assert.deepEqual([E.salidas.length, E.eventos.length], [1, 1], `🔴 ${ruta}: envíos y líneas del historial`);
  }
}));

test('SCRUM-2202 · nadie lee la reserva como un envío: ni métricas, ni tope, ni chip de entrega', callado(async () => {
  reiniciar();
  await sendQuoteWhatsAppToCustomer(7, MERCHANT);
  assert.equal(E.tabla.filas.length, 1, 'CIEGO: no hay reserva que mirar');
  const [f] = E.tabla.filas;
  assert.deepEqual([f.customerId, f.relatedType, f.relatedId, f.toPhone, f.waMessageId], [undefined, undefined, undefined, undefined, undefined]);
  const m = await getWhatsAppMetrics(MERCHANT);
  assert.deepEqual([m.channel.windowToday, m.channel.windowMonth, m.channel.templateToday, m.month.total, m.fairUse.used], [0, 0, 0, 0, 0]);
  assert.equal(await getDeliveryStatus(MERCHANT, 'quote', 7), null);
  assert.equal((await reservarPlantilla(base, { merchantId: MERCHANT, customerId: CLIENTE, toPhone: null, topeComercio: 1, topeCliente: 1 })).ok, true, "la reserva gasta tope");
  // CONTROL: un envío de ventana de verdad sí se cuenta.
  await base.whatsAppMessage.create({ data: { merchantId: MERCHANT, type: 'service', status: 'sent', templateName: null } });
  assert.equal((await getWhatsAppMetrics(MERCHANT)).channel.windowMonth, 1);
}));

test('SCRUM-2202 · las reservas no se acumulan: la que ya no cuenta se vuelve a usar', callado(async () => {
  reiniciar();
  for (let i = 0; i < 5; i += 1) { await sendQuoteWhatsAppToCustomer(7, MERCHANT); pasan(121_000); }
  assert.equal(E.salidas.length, 5);
  assert.equal(E.tabla.filas.length, 1);
}));

test('SCRUM-2202 · el que acaba tarde no toca la reserva de otro', callado(async () => {
  reiniciar();
  const envio = (documentoId) => ({ merchantId: MERCHANT, tipo: 'albaran_firmado', documentoId, destino: '34000000001', contenido: 1 });
  let acaba;
  const lento = unEnvioCadaVez(envio(1), () => new Promise((r) => { acaba = () => r({ como: 'no_salio', resultado: 'lento' }); }), base);
  await hasta(() => acaba, 'el lento está mandando');
  pasan(121_000);
  await unEnvioCadaVez(envio(2), async () => ({ como: 'salio', resultado: 'otro' }), base);
  acaba();
  await lento;
  assert.deepEqual(E.tabla.filas.map((f) => f.status), ['sent'], '🔴 ha soltado la reserva del segundo');
}));
