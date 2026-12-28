// tests/scrum2202c-parte-y-llave-del-albaran.test.mjs — SCRUM-2202c
// El parte que no llegó se puede reenviar, y sale uno. El enlace de firma del albarán se pone una vez.
// Con procesos distintos y Postgres: `docs/master/evidencias/SCRUM-2202/parte-y-llave-del-albaran.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dobleDeLaBase, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { tablaDeReservas, casa } from './_reserva-de-envio.mjs';

const requiere = createRequire(import.meta.url);

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts', de: "(f.status !== 'failed' || f.waMessageId)", a: "f.status !== 'failed'", cae: 'avisan de que no llegó mientras se cierra' },
  { fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts', de: "(f.status !== 'failed' || f.waMessageId)", a: 'true', cae: 'un intento anterior que no salió no es este envío' },
  { fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts', de: 'f.id > id && ', a: '', cae: 'el aviso del envío de antes no es del de ahora' },
  { fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts', de: "data: { status: 'sent', waMessageId } });", a: "data: { status: 'sent' } });", cae: 'sin la fila del envío, el aviso' },
  { fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts', de: '      if (!fila) throw e;', a: '      throw e;', cae: 'la fila del envío que llega tarde' },
  { fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts', de: 'return consta ? { ok: true } : noSalio();', a: 'return { ok: true };', cae: 'avisan de que no llegó mientras se cierra' },
  { fichero: 'src/modules/jobs/domain/albaranWhatsApp.service.ts', de: 'where: { id, merchantId, firmaToken: null }, data', a: 'where: { id, merchantId }, data', cae: 'todos los enlaces de firma enviados abren' },
  { fichero: 'src/modules/jobs/domain/albaranWhatsApp.service.ts', de: 'if (escrito.count === 1) return token;', a: 'if (escrito.count >= 0) return token;', cae: 'todos los enlaces de firma enviados abren' },
  { fichero: 'src/modules/jobs/domain/albaranWhatsApp.service.ts', de: 'albaran.firmaToken || await', a: 'await', cae: 'la llave de firma que ya existe no se toca' },
];

const TELEFONO = '34000002202';
const E = {};
function reiniciar() {
  Object.assign(E, {
    tabla: tablaDeReservas({ emailMessage: { findMany: async () => [] } }), ventana: false, salidas: [], n: 0,
    apunta: (fila) => { E.tabla.filas.push(fila); }, // cómo queda la fila del envío
    cliente: { id: CLIENTE, merchantId: MERCHANT, name: 'Clienta', phone: TELEFONO, mobile: null },
    albaran: { id: 3, estado: 'emitido', jobId: 9, merchantId: MERCHANT, numero: 'ALB-1', firmaToken: null, customerName: 'Clienta', version: 1 },
  });
}
reiniciar();
const copia = (x) => structuredClone(x);
const resto = dobleDeLaBase({
  'merchant.findUnique': () => ({ id: MERCHANT, name: 'Taller', legalName: null, flags: null, country: 'ES' }),
  'job.findFirst': () => ({ id: 9, customerId: CLIENTE, titulo: 'Caldera' }),
  'customer.findFirst': () => copia(E.cliente),
  'albaran.findUnique': () => copia(E.albaran),
  'albaran.findFirst': ({ where }) => (casa(E.albaran, where) ? copia(E.albaran) : null),
  'albaran.update': ({ data }) => copia(Object.assign(E.albaran, data)),
  'albaran.updateMany': ({ where, data }) => { if (!casa(E.albaran, where)) return { count: 0 }; Object.assign(E.albaran, data); return { count: 1 }; },
});
const base = new Proxy({}, { get: (_t, p) => (p in E.tabla && p !== 'filas' ? E.tabla[p] : resto[p]) });
const fPrisma = requiere.resolve('../dist/core/db/prisma.js');
requiere.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma: base } };

const wa = requiere('../dist/integrations/whatsapp.js');
let siguiente = 10_000;
const fila = (mas) => ({ id: siguiente++, createdAt: new Date(), merchantId: MERCHANT, relatedType: 'parte', relatedId: 5, toPhone: TELEFONO, type: 'service', status: 'sent', ...mas });
/** El proveedor lo acepta. La fila la deja quien manda, sin que nadie la espere. */
const manda = async () => {
  const waMessageId = `wamid.${E.n += 1}`;
  E.salidas.push(waMessageId);
  E.apunta(fila({ waMessageId }));
  return { ok: true, data: { messages: [{ id: waMessageId }] } };
};
wa.uploadWhatsAppMedia = async () => 'media';
wa.sendWhatsAppTemplate = manda;
wa.sendWhatsAppDocument = manda;
/** El aviso del proveedor: encuentra la fila por su identificador, o no la encuentra. */
const avisanDeQueNoLlego = (waMessageId) => {
  const f = E.tabla.filas.find((x) => x.waMessageId === waMessageId);
  if (f) f.status = 'failed';
  return !!f;
};

const { sendParteFirmadoWhatsApp, envioDelParteParaVer } = requiere('../dist/modules/jobs/domain/parteWhatsApp.service.js');
const { sendAlbaranParaFirmarWhatsApp } = requiere('../dist/modules/jobs/domain/albaranWhatsApp.service.js');
const PARTE = { id: 5, merchantId: MERCHANT, jobId: 9, customerId: CLIENTE, numero: 'PT-1', obra: null, firmadoAt: new Date() };
const enviar = () => sendParteFirmadoWhatsApp({ merchantId: MERCHANT, parte: PARTE, pdf: async () => Buffer.from('%PDF-') });
const constaEnviado = async () => !!(await envioDelParteParaVer(MERCHANT, PARTE, 'Europe/Madrid')).enviado;
const callado = (fn) => async () => {
  const antes = [console.error, console.log, console.warn];
  console.error = console.log = console.warn = () => {};
  try { await fn(); } finally { [console.error, console.log, console.warn] = antes; }
};
const bien = (f) => { E.tabla.filas.push(f); };

test('SCRUM-2202c · 🔴 si avisan de que no llegó mientras se cierra, no consta como enviado y se reenvía, uno', callado(async () => {
  reiniciar();
  E.apunta = (f) => bien({ ...f, status: 'failed' });
  assert.equal((await enviar()).ok, false, 'dice que no salió');
  assert.equal(await constaEnviado(), false);
  assert.deepEqual(E.tabla.filas.map((f) => f.status), ['failed'], 'la reserva no se queda');
  E.apunta = bien;
  const r = await Promise.all([enviar(), enviar(), enviar()]);
  assert.ok(r.some((x) => x.ok), 'CIEGO: nadie ha podido reenviar');
  assert.equal(E.salidas.length, 2, '🔴 el reenvío no ha salido una vez');
  assert.deepEqual([(await enviar()).ok, E.salidas.length, await constaEnviado()], [true, 2, true]);
}));

test('SCRUM-2202c · 🔴 sin la fila del envío, el aviso de que no llegó encuentra la constancia y se reenvía', callado(async () => {
  reiniciar();
  E.apunta = () => {};
  assert.equal((await enviar()).ok, true);
  assert.deepEqual([await constaEnviado(), (await enviar()).ok, E.salidas.length], [true, true, 1], 'si llegó, no sale otro');
  assert.ok(avisanDeQueNoLlego(E.salidas[0]), '🔴 el aviso no encuentra a quién apuntárselo');
  assert.equal(await constaEnviado(), false);
  E.apunta = bien;
  await enviar();
  await enviar();
  assert.equal(E.salidas.length, 2);
}));

test('SCRUM-2202c · 🔴 la fila del envío que llega tarde se queda como constancia, y no sale otro', callado(async () => {
  for (const status of ['sent', 'failed']) {
    reiniciar();
    let tarde;
    E.apunta = (f) => { tarde = { ...f, status }; };
    const { update } = E.tabla.whatsAppMessage;
    E.tabla.whatsAppMessage.update = async (a) => {
      if (!a.data.waMessageId || !tarde) return update(a);
      bien(tarde); // justo antes que la reserva: el identificador ya es suyo
      throw new Error('P2002');
    };
    assert.equal((await enviar()).ok, status === 'sent');
    assert.deepEqual(E.tabla.filas.map((f) => f.status), [status]);
    assert.equal(await constaEnviado(), status === 'sent');
  }
}));

test('SCRUM-2202c · un intento anterior que no salió no es este envío', callado(async () => {
  reiniciar();
  // El documento se rechaza y deja su fila; la plantilla sale y la suya tarda.
  E.apunta = (f) => { bien(fila({ status: 'failed', waMessageId: null })); setTimeout(() => bien(f), 150); };
  assert.equal((await enviar()).ok, true, '🔴 da por perdido lo que sí ha salido');
  assert.deepEqual(E.tabla.filas.map((f) => f.status), ['failed', 'sent']);
}));

test('SCRUM-2202c · el aviso del envío de antes no es del de ahora', callado(async () => {
  reiniciar();
  bien({ ...fila({ status: 'failed', waMessageId: 'wamid.de-antes' }), id: 0 });
  E.apunta = (f) => { setTimeout(() => bien(f), 150); };
  assert.equal((await enviar()).ok, true, '🔴 da por perdido el de ahora');
  assert.deepEqual([(await enviar()).ok, E.salidas.length], [true, 1]);
}));

test('SCRUM-2202c · 🔴 todos los enlaces de firma enviados abren', callado(async () => {
  for (const cambia of [() => { E.cliente.mobile = '34000002203'; }, () => { E.albaran.version += 1; }]) {
    reiniciar();
    const enlaces = [];
    wa.sendWhatsAppWindowFirst = async (p) => { enlaces.push(p.windowCta.url.split('/').pop()); return { ok: true }; };
    // Cada envío lee lo suyo; ninguno escribe hasta que los dos han leído.
    let suelta;
    const leidos = new Promise((r) => { suelta = r; });
    const { $transaction } = E.tabla;
    E.tabla.$transaction = async (f) => { await leidos; return $transaction(f); };
    const uno = sendAlbaranParaFirmarWhatsApp(3);
    await new Promise((r) => setTimeout(r, 30));
    cambia();
    const dos = sendAlbaranParaFirmarWhatsApp(3);
    await new Promise((r) => setTimeout(r, 30));
    suelta();
    assert.deepEqual([(await uno).ok, (await dos).ok], [true, true]);
    assert.equal(enlaces.length, 2, 'CIEGO: no han salido los dos');
    assert.deepEqual([...new Set(enlaces)], [E.albaran.firmaToken]);
    assert.ok(E.albaran.enviadoParaFirmaAt, 'y queda marcado como enviado');
  }
}));

test('SCRUM-2202c · 🔴 la llave de firma que ya existe no se toca', callado(async () => {
  reiniciar();
  E.albaran.firmaToken = 'la-de-antes';
  let enlace;
  wa.sendWhatsAppWindowFirst = async (p) => { enlace = p.windowCta.url.split('/').pop(); return { ok: true }; };
  const { updateMany } = resto.albaran;
  let escribe = 0;
  resto.albaran.updateMany = (a) => { escribe += 1; return updateMany(a); };
  try { await sendAlbaranParaFirmarWhatsApp(3); } finally { resto.albaran.updateMany = updateMany; }
  assert.deepEqual([enlace, E.albaran.firmaToken, escribe], ['la-de-antes', 'la-de-antes', 0]);
}));
