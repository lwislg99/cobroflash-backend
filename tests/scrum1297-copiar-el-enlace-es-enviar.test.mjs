// tests/scrum1297-copiar-el-enlace-es-enviar.test.mjs — SCRUM-1297
//
// COPIAR EL ENLACE DE UN PRESUPUESTO CUENTA COMO ENTREGARLO (fundador, 27-nov-2026, «4-A», c.22935).
//
// ① servidor: borrador → enviado con UNA línea, y nada más cambia. ② el recordatorio automático NO alcanza a
// quien solo recibió el enlace, y sí cuando se le envía de verdad. ③ pantalla: primero copia, luego avisa.
//
// La base es un doble CON ESTADO y con reloj propio: el `where` se evalúa. Que Postgres serialice dos
// `updateMany` sobre la misma fila no lo prueba este doble; lo que prueba es que la condición está.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { telefonoDePrueba } from '../scripts/_telefonos-prueba.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/quotes/domain/entregaPorEnlace.ts',
    de: "where: { id: quote.id, merchantId: quote.merchantId, status: 'draft' },",
    a: 'where: { id: quote.id, merchantId: quote.merchantId },',
    cae: 'SCRUM-1297 · ① 🔴 dos veces seguidas y dos a la vez: una sola línea, y las dos contestan bien',
  },
  {
    fichero: 'src/modules/quotes/domain/entregaPorEnlace.ts',
    de: "data: { status: 'sent' },",
    a: "data: { status: 'draft' },",
    cae: 'SCRUM-1297 · ① 🔴 borrador: pasa a enviado con UNA línea del mismo tipo que los envíos, canal «enlace»',
  },
  {
    fichero: 'src/modules/quotes/domain/entregaPorEnlace.ts',
    de: "meta: { quoteId: quote.id, canal: 'enlace' },",
    a: "meta: { quoteId: quote.id, canal: 'whatsapp' },",
    cae: 'SCRUM-1297 · ② 🔴 entregado solo por enlace: el recordatorio NO le escribe, ni a las 25 h ni a los 30 días',
  },
  {
    fichero: 'src/modules/quotes/domain/entregaPorEnlace.ts',
    de: "meta: { quoteId: quote.id, canal: 'enlace' },\n      },\n    });",
    a: "meta: { quoteId: quote.id, canal: 'enlace' },\n      },\n    }).catch(() => undefined);",
    cae: 'SCRUM-1297 · ① 🔴 si la línea no se puede escribir, contesta error y el presupuesto sigue en borrador',
  },
  {
    fichero: 'src/modules/quotes/domain/entregaPorEnlace.ts',
    de: "e.canal !== 'enlace' && e.at.getTime() <= corte.getTime()",
    a: "e.canal !== 'enlace'",
    cae: 'SCRUM-1297 · ② 🔴 si después se le envía de verdad, el recordatorio le llega 24 h después del ENVÍO, una vez',
  },
  {
    fichero: 'src/modules/quotes/domain/entregaPorEnlace.ts',
    de: '&& !enviadosDeVerdad.has(e.quoteId)',
    a: '',
    cae: 'SCRUM-1297 · ② 🔴 si después se le envía de verdad, el recordatorio le llega 24 h después del ENVÍO, una vez',
  },
  {
    fichero: 'src/modules/quotes/domain/entregaPorEnlace.ts',
    de: '.filter((e) => ids.has(e.quoteId));',
    a: ';',
    cae: 'SCRUM-1297 · ③ 🔴 la línea de estados dice «Enviada» aunque el WhatsApp fallara antes',
  },
  {
    fichero: 'src/modules/quotes/domain/reminder.service.ts',
    de: 'const porEnlace = await sinRecordatorioPorEnlace(lote, cutoff);',
    a: 'const porEnlace = new Set<number>(); void sinRecordatorioPorEnlace;',
    cae: 'SCRUM-1297 · ② 🔴 entregado solo por enlace: el recordatorio NO le escribe, ni a las 25 h ni a los 30 días',
  },
  {
    fichero: 'src/modules/quotes/domain/reminder.service.ts',
    de: 'const porEnlace = await sinRecordatorioPorEnlace(lote, cutoff);',
    a: 'const porEnlace = await sinRecordatorioPorEnlace(lote, cutoff).catch(() => new Set<number>());',
    cae: 'SCRUM-1297 · ② 🔴 si el historial no se puede leer, no sale ningún recordatorio',
  },
  {
    fichero: 'src/modules/quotes/domain/reminder.service.ts',
    de: 'if (!porEnlace.size || lote.length < LOTE)',
    a: 'if (true)',
    cae: 'SCRUM-1297 · ② 🔴 sesenta entregados por enlace no dejan sin recordatorio al que sí se envió',
  },
  {
    fichero: 'src/modules/quotes/domain/sendQuote.service.ts',
    de: "meta: metaDeEntrega(quote.id, 'whatsapp'),",
    a: '',
    cae: 'SCRUM-1297 · ② 🔴 si después se le envía de verdad, el recordatorio le llega 24 h después del ENVÍO, una vez',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: "meta: metaDeEntrega(quote.id, 'email'),",
    a: '',
    cae: 'SCRUM-1297 · ② 🔴 si después se le envía de verdad, el recordatorio le llega 24 h después del ENVÍO, una vez',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: "if (quote.status === 'pending_approval') return res.status(409).json({ ok: false, error: 'pending_approval' });\n    if (quote.status !== 'draft')",
    a: "if (quote.status !== 'draft')",
    cae: 'SCRUM-1297 · ① 🔴 pendiente de aprobar: 409, el mismo rechazo que enviar, sin escribir',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: "const leer = () => prisma.quote.findFirst({\n      where: { id, merchantId: req.merchantId },\n      select: { id: true, merchantId: true, customerId: true, quoteNumber: true, revision: true, status: true },",
    a: "const leer = () => prisma.quote.findFirst({\n      where: { id },\n      select: { id: true, merchantId: true, customerId: true, quoteNumber: true, revision: true, status: true },",
    cae: 'SCRUM-1297 · ① 🔴 otro negocio recibe 404, y el operario en uno que no es suyo también, sin escribir',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: "if (!(await puedeVerElPresupuesto(quienPideDe(req), id))) return res.status(404).json({ ok: false, error: 'not_found' });\n    const leer =",
    a: 'const leer =',
    cae: 'SCRUM-1297 · ① 🔴 otro negocio recibe 404, y el operario en uno que no es suyo también, sin escribir',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: "if (quote.status !== 'draft') return res.json({ ok: true, status: quote.status });",
    a: "if (quote.status !== 'draft') return res.status(409).json({ ok: false, error: quote.status });",
    cae: 'SCRUM-1297 · ① enviado, aceptado, rechazado y caducado: contesta bien y no escribe nada',
  },
  {
    fichero: 'public/dashboard/js/api.js',
    de: 'await navigator.clipboard.writeText(link);\n        showToast(',
    a: 'if (alCopiar) await alCopiar(); await navigator.clipboard.writeText(link);\n        showToast(',
    cae: 'SCRUM-1297 · ③ 🔴 copia DENTRO del toque, antes de llamar al servidor, y la ficha pasa a enviado',
  },
  {
    fichero: 'public/dashboard/js/api.js',
    de: 'if (alCopiar) await alCopiar();',
    a: '',
    cae: 'SCRUM-1297 · ③ 🔴 copia DENTRO del toque, antes de llamar al servidor, y la ficha pasa a enviado',
  },
  {
    fichero: 'public/dashboard/js/api.js',
    de: "if (window.prompt('Copia el enlace:', link) === null) return;",
    a: "window.prompt('Copia el enlace:', link);",
    cae: 'SCRUM-1297 · ③ 🔴 sin portapapeles: «Cancelar» en el cuadro no es copiar; aceptarlo, sí',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "showToast(TEXTO_ENLACE_SIN_APUNTAR, 'error');",
    a: '',
    cae: 'SCRUM-1297 · ③ 🔴 si el servidor falla: el enlace está copiado, se dice sin código y la ficha sigue en borrador',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: 'r.status !== quote.status && page.parentNode === container',
    a: 'r.status !== quote.status',
    cae: 'SCRUM-1297 · ③ si mientras tanto se abrió otra pantalla, no se pinta encima',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: 'const sent = porEnlace || (',
    a: 'const sent = (',
    cae: 'SCRUM-1297 · ③ 🔴 la línea de estados dice «Enviada» aunque el WhatsApp fallara antes',
  },
];

// ───────────────────────────── la base, con estado y con reloj ─────────────────────────────
const MERCHANT = 4242;
const ID = 1297;
const HORA = 60 * 60 * 1000;
const EMPIEZA = new Date('2026-12-10T11:00:00Z'); // 12:00 en Madrid: dentro de la franja del recordatorio
const LLAVE = 'f'.repeat(32);

const b = { ahora: EMPIEZA, quotes: [], eventos: [], fallaElHistorial: false, fallaLaLinea: false };
const taller = { id: MERCHANT, name: 'Taller de Prueba', legalName: null, logoUrl: null, flags: null, country: 'ES', timezone: 'Europe/Madrid' };
const cliente = { id: 55, name: 'Cliente de Prueba', phone: telefonoDePrueba(1297), mobile: null, email: 'cliente@ejemplo.invalid' };

const presupuesto = (extra = {}) => ({
  id: ID, merchantId: MERCHANT, customerId: 55, quoteNumber: 12, revision: 0, status: 'draft', total: '121.00', currency: 'EUR',
  decisionToken: LLAVE, reminderSentAt: null, updatedAt: b.ahora, teamMemberId: null, merchant: taller, customer: cliente, ...extra,
});
function sembrar(...quotes) {
  Object.assign(b, { ahora: EMPIEZA, eventos: [], fallaElHistorial: false, fallaLaLinea: false });
  b.quotes = (quotes.length ? quotes : [{}]).map(presupuesto);
}
const pasan = (ms) => { b.ahora = new Date(b.ahora.getTime() + ms); };

const casa = (fila, where) => Object.entries(where).every(([k, v]) => {
  if (k === 'AND') {
    return v.every((r) => {
      assert.ok(Array.isArray(r.OR), '🔴 CIEGO: el recorte del operario ha cambiado de forma y este doble no lo imita');
      return r.OR.some((o) => o.teamMemberId != null && o.teamMemberId === fila.teamMemberId);
    });
  }
  if (v === undefined) return true;
  if (v === null || typeof v !== 'object') return fila[k] === v;
  if ('in' in v) return v.in.includes(fila[k]);
  if ('notIn' in v) return !v.notIn.includes(fila[k]);
  if ('lte' in v) return fila[k] <= v.lte;
  throw new Error(`🔴 EL DOBLE NO SABE EVALUAR ${k}: ${JSON.stringify(v)}`);
});
const tocar = (fila, data) => Object.assign(fila, data, { updatedAt: b.ahora });

inyectarBase({
  'quote.findFirst': ({ where }) => { const q = b.quotes.find((x) => casa(x, where)); return q ? { ...q } : null; },
  'quote.findUnique': ({ where }) => { const q = b.quotes.find((x) => casa(x, where)); return q ? { ...q } : null; },
  'quote.findMany': ({ where, take }) => (where.status ? b.quotes.filter((x) => casa(x, where)).slice(0, take).map((q) => ({ ...q })) : []),
  'quote.update': ({ where, data }) => tocar(b.quotes.find((x) => casa(x, where)), data),
  'quote.updateMany': ({ where, data }) => {
    const filas = b.quotes.filter((x) => casa(x, where));
    filas.forEach((q) => tocar(q, data));
    return { count: filas.length };
  },
  'customerEvent.create': ({ data }) => {
    if (b.fallaLaLinea) throw new Error('1297: la línea del historial no se escribe');
    b.eventos.push({ ...data, createdAt: b.ahora });
    return { id: b.eventos.length };
  },
  'customerEvent.findMany': ({ where }) => {
    if (b.fallaElHistorial) throw new Error('1297: el historial no se lee');
    return b.eventos.filter((e) => casa(e, where));
  },
  'merchant.findUnique': () => taller,
  'whatsAppMessage.create': () => ({ id: 1 }),
  'emailMessage.create': () => ({ id: 1 }),
}, ['../dist/modules/system/app/routes/quotesAdmin.routes.js', '../dist/modules/quotes/domain/entregaPorEnlace.js',
  '../dist/modules/quotes/domain/reminder.service.js', '../dist/modules/quotes/domain/quoteToken.service.js',
  '../dist/modules/system/customerEvents.service.js', '../dist/modules/messaging/domain/whatsappLog.service.js',
  '../dist/modules/messaging/domain/email.service.js', '../dist/core/envios/puertaDeEnvio.js',
  '../dist/core/documentos/accesoAlPresupuesto.js', '../dist/core/documentos/accesoALaFactura.js',
  '../dist/modules/maintenance/domain/maintenance.service.js']);

// El doble de la casa no deshace una transacción que falla. Aquí hace falta: se guarda el estado y se repone.
const { prisma } = moduloDeDist('../dist/core/db/prisma.js');
const base = new Proxy(prisma, {
  get: (t, p) => (p !== '$transaction' ? t[p] : async (f) => {
    const antes = b.quotes.map((q) => ({ ...q }));
    try { return await t.$transaction(f); } catch (e) { b.quotes = antes; throw e; }
  }),
});
moduloDeDist('../dist/core/db/prisma.js').prisma = base;

const router = moduloDeDist('../dist/modules/system/app/routes/quotesAdmin.routes.js').default;
const { sendPendingReminders } = moduloDeDist('../dist/modules/quotes/domain/reminder.service.js');
const { seEntregoPorEnlace } = moduloDeDist('../dist/modules/quotes/domain/entregaPorEnlace.js');
const respirar = (ms = 5) => new Promise((r) => setTimeout(r, ms));

async function enSilencio(f) {
  const { log, error, warn } = console;
  console.log = console.error = console.warn = () => {};
  try { return await f(); } finally { Object.assign(console, { log, error, warn }); }
}

async function pedir(ruta, { merchantId = MERCHANT, id = ID, rol = 'admin', teamMemberId = null } = {}) {
  const capa = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods.post);
  assert.ok(capa, `🔴 no existe POST /admin/quotes${ruta}`);
  const r = { status: 200, body: undefined };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.body = j; return res; }, setHeader() { return res; } };
  const req = reqDeSesion({ rol, params: { id: String(id) }, merchantId, teamMemberId, query: {}, body: {}, headers: {} });
  await enSilencio(async () => { for (const c of capa.route.stack) await c.handle(req, res, () => {}); await respirar(); });
  return r;
}
const copiar = (quien) => pedir('/:id/enlace-copiado', quien);
const entregas = () => b.eventos.filter((e) => e.type === 'quote_sent');

// ───────────────────────────── ① servidor ─────────────────────────────
test('SCRUM-1297 · ① 🔴 borrador: pasa a enviado con UNA línea del mismo tipo que los envíos, canal «enlace»', async () => {
  sembrar({ revision: 1 });
  assert.deepEqual(await copiar(), { status: 200, body: { ok: true, status: 'sent' } });
  assert.equal(b.quotes[0].status, 'sent');
  assert.equal(b.eventos.length, 1, '🔴 tiene que quedar UNA línea en el historial');
  const { createdAt, ...linea } = b.eventos[0];
  assert.deepEqual(linea, {
    merchantId: MERCHANT, customerId: 55, type: 'quote_sent',
    title: 'Presupuesto #12.1: enlace copiado para enviárselo al cliente',
    meta: { quoteId: ID, canal: 'enlace' },
  });
  // Uno antiguo sin número: ni una raya ni el id de la tabla.
  sembrar({ quoteNumber: null });
  await copiar();
  assert.equal(b.eventos[0].title, 'Presupuesto: enlace copiado para enviárselo al cliente');
});

test('SCRUM-1297 · ① 🔴 dos veces seguidas y dos a la vez: una sola línea, y las dos contestan bien', async () => {
  sembrar();
  await copiar();
  assert.deepEqual((await copiar()).body, { ok: true, status: 'sent' });
  assert.equal(entregas().length, 1, '🔴 dos veces seguidas dejan dos líneas');
  sembrar();
  const dos = await Promise.all([copiar(), copiar()]);
  assert.deepEqual(dos.map((r) => r.body), [{ ok: true, status: 'sent' }, { ok: true, status: 'sent' }]);
  assert.equal(entregas().length, 1, '🔴 dos a la vez dejan dos líneas');
});

test('SCRUM-1297 · ① 🔴 si la línea no se puede escribir, contesta error y el presupuesto sigue en borrador', async () => {
  sembrar();
  b.fallaLaLinea = true;
  const r = await copiar();
  assert.deepEqual(r, { status: 500, body: { ok: false, error: 'internal_error' } });
  assert.equal(b.quotes[0].status, 'draft', '🔴 enviado sin su línea: el recordatorio le escribiría');
});

test('SCRUM-1297 · ① enviado, aceptado, rechazado y caducado: contesta bien y no escribe nada', async () => {
  for (const status of ['sent', 'accepted', 'rejected', 'expired']) {
    sembrar({ status });
    const antes = JSON.stringify(b.quotes);
    assert.deepEqual(await copiar(), { status: 200, body: { ok: true, status } }, status);
    assert.equal(JSON.stringify(b.quotes), antes, `🔴 ${status}: ha cambiado`);
    assert.deepEqual(b.eventos, [], status);
  }
});

test('SCRUM-1297 · ① 🔴 pendiente de aprobar: 409, el mismo rechazo que enviar, sin escribir', async () => {
  for (const quien of [{}, { rol: 'tecnico', teamMemberId: 31 }]) {
    sembrar({ status: 'pending_approval', teamMemberId: 31 });
    const alCopiar = await copiar(quien);
    assert.deepEqual(alCopiar, { status: 409, body: { ok: false, error: 'pending_approval' } });
    assert.deepEqual(await pedir('/:id/send-email', quien), alCopiar, '🔴 no es el mismo rechazo que el de enviar');
    assert.deepEqual((await pedir('/:id/enlace', quien)).status, 409, '🔴 da el enlace de uno sin aprobar');
    assert.equal(b.quotes[0].status, 'pending_approval');
    assert.deepEqual(b.eventos, []);
  }
});

test('SCRUM-1297 · ① 🔴 otro negocio recibe 404, y el operario en uno que no es suyo también, sin escribir', async () => {
  const nada = { status: 404, body: { ok: false, error: 'not_found' } };
  for (const quien of [{ merchantId: MERCHANT + 1 }, { rol: 'tecnico', teamMemberId: 32 }, { id: 999 }]) {
    sembrar({ teamMemberId: 31 });
    assert.deepEqual(await copiar(quien), nada, JSON.stringify(quien));
    assert.equal(b.quotes[0].status, 'draft');
    assert.deepEqual(b.eventos, []);
  }
  sembrar({ teamMemberId: 31 });
  assert.equal((await copiar({ rol: 'tecnico', teamMemberId: 31 })).status, 200, 'el operario, en el SUYO, sí');
  assert.equal((await copiar({ id: '99999999999' })).status, 400);
});

// ───────────────────────────── ② el recordatorio ─────────────────────────────
/** Una pasada del cron a la hora del banco: cuántos WhatsApp salen. */
async function pasada() {
  globalThis.__waDryRunOutbox = [];
  await enSilencio(async () => { await sendPendingReminders(b.ahora); await respirar(); });
  return globalThis.__waDryRunOutbox.length;
}

test('SCRUM-1297 · ② CONTROL · enviado de siempre, sin línea con canal: el recordatorio le llega, una vez', async () => {
  sembrar({ status: 'sent' });
  b.eventos.push({ merchantId: MERCHANT, customerId: 55, type: 'quote_sent', title: 'Presupuesto #12 enviado por WhatsApp', createdAt: b.ahora });
  pasan(23 * HORA);
  assert.equal(await pasada(), 0, 'antes de 24 h no toca');
  pasan(2 * HORA);
  assert.equal(await pasada(), 1, '🔴 CIEGO: el banco no llega a mandar el recordatorio de siempre');
  assert.equal(await pasada(), 0);
});

test('SCRUM-1297 · ② 🔴 entregado solo por enlace: el recordatorio NO le escribe, ni a las 25 h ni a los 30 días', async () => {
  sembrar();
  await copiar();
  pasan(25 * HORA);
  assert.equal(await pasada(), 0, '🔴 un cliente que solo recibió el enlace recibe ahora un WhatsApp automático');
  pasan(29 * 24 * HORA);
  assert.equal(await pasada(), 0);
  assert.equal(b.quotes[0].reminderSentAt, null, '🔴 no se le ha recordado nada: no puede constar que sí');
});

test('SCRUM-1297 · ② 🔴 si después se le envía de verdad, el recordatorio le llega 24 h después del ENVÍO, una vez', async () => {
  for (const canal of ['whatsapp', 'email']) {
    sembrar();
    await copiar();
    pasan(48 * HORA);
    globalThis.__waDryRunOutbox = [];
    if (canal === 'email') assert.equal((await pedir('/:id/send-email')).body.ok, true, 'CIEGO: el correo no salió');
    else {
      const { sendQuoteWhatsAppToCustomer } = moduloDeDist('../dist/modules/quotes/domain/sendQuote.service.js');
      const r = await enSilencio(async () => { const x = await sendQuoteWhatsAppToCustomer(ID, MERCHANT); await respirar(); return x; });
      assert.equal(r.ok, true, `CIEGO: el WhatsApp no salió: ${JSON.stringify(r)}`);
    }
    assert.deepEqual(entregas().map((e) => e.meta), [{ quoteId: ID, canal: 'enlace' }, { quoteId: ID, canal }]);
    pasan(HORA);
    assert.equal(await pasada(), 0, `🔴 ${canal}: el recordatorio sale una hora después de enviárselo`);
    pasan(24 * HORA);
    assert.equal(await pasada(), 1, `🔴 ${canal}: enviado de verdad y no recupera el recordatorio de siempre`);
    assert.equal(await pasada(), 0, `${canal}: y una sola vez`);
  }
});

test('SCRUM-1297 · ② 🔴 sesenta entregados por enlace no dejan sin recordatorio al que sí se envió', async () => {
  sembrar(...Array.from({ length: 60 }, (_, i) => ({ id: 1 + i })), { id: ID, status: 'sent' });
  for (let i = 1; i <= 60; i += 1) await copiar({ id: i });
  assert.equal(entregas().length, 60);
  pasan(25 * HORA);
  assert.equal(await pasada(), 1, '🔴 los entregados por enlace llenan el lote y el enviado se queda sin recordatorio');
  assert.ok(b.quotes.find((q) => q.id === ID).reminderSentAt);
});

test('SCRUM-1297 · ② 🔴 si el historial no se puede leer, no sale ningún recordatorio', async () => {
  sembrar();
  await copiar();
  pasan(25 * HORA);
  b.fallaElHistorial = true;
  let salieron = 0;
  globalThis.__waDryRunOutbox = [];
  await assert.rejects(enSilencio(() => sendPendingReminders(b.ahora)), /el historial no se lee/, 'y se entera quien lo llama (el cron lo registra)');
  salieron = globalThis.__waDryRunOutbox.length;
  assert.equal(salieron, 0, '🔴 sin poder mirar el historial, ha escrito al cliente');
});

// ───────────────────────────── ③ pantalla ─────────────────────────────
const respuesta = (status, cuerpo) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });
/** Espera a que pase algo, en vez de a que pase un rato: con la máquina cargada, unos milisegundos fijos fallan solos. */
async function hasta(que, f) {
  for (let i = 0; i < 400; i += 1) { const v = f(); if (v) return v; await respirar(); }
  throw new Error(`🔴 no ha pasado en 2 s: ${que}`);
}
const botones = (raiz) => todos(raiz).filter((n) => n.tagName === 'BUTTON');
const paso = (raiz, rotulo) => {
  const etiqueta = todos(raiz).filter((n) => n.textContent === rotulo && n.parentNode && n.parentNode.children[0]).pop();
  const punto = etiqueta && [...etiqueta.parentNode.children].find((n) => n.dataset && n.dataset.paso);
  assert.ok(punto, `🔴 CIEGO: no encuentro el paso «${rotulo}» de la línea de estados`);
  return punto.dataset.paso;
};

/** Abre un borrador, su WhatsApp falla y queda la barra de respaldo. Devuelve el botón de copiar y lo que va pasando. */
async function conLaBarra({ apuntar, sinPortapapeles = false, cuadro = null } = {}) {
  const m = { pasos: [], avisos: [], lecturas: 0, estado: 'draft', enlaceEntregado: false };
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() === 'POST') {
      if (/\/enlace-copiado$/.test(u)) {
        m.pasos.push('servidor');
        if (apuntar) return apuntar(m);
        m.estado = 'sent'; m.enlaceEntregado = true;
        return respuesta(200, { ok: true, status: 'sent' });
      }
      return respuesta(200, { ok: true, sent: false, message: 'No salió.' });
    }
    if (!/\/admin\/quotes\/1$/.test(u)) return respuesta(200, []);
    m.lecturas += 1;
    return respuesta(200, {
      id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: m.estado, archivedAt: null,
      total: '100.00', currency: 'EUR', payToken: 'llave', createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z',
      lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0 }], tiers: null, invoices: [], clausulasExcluidas: [],
      waDelivery: { status: 'failed' }, enlaceEntregado: m.enlaceEntregado,
      customer: { id: 3, name: 'Cliente de Prueba', phone: '34000000002', email: null, notes: null, tieneNumeroDeContacto: true },
    });
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.renderAppView = () => {};
  banco.ctx.appUserRole = 'admin';
  banco.ctx.navigator.clipboard = { writeText: async (t) => { if (sinPortapapeles) throw new Error('NotAllowedError'); m.pasos.push(`copia ${t}`); } };
  banco.ctx.prompt = () => { m.pasos.push('cuadro'); return cuadro; };
  banco.ctx.window.prompt = banco.ctx.prompt;
  banco.ctx.showToast = (msg, tipo) => { m.avisos.push([String(msg), tipo]); };
  const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 SUELO: la ficha revienta: ${r.error && r.error.message}`);
  botones(r.contenedor).find((n) => String(n.textContent).includes('Enviar por WhatsApp')).click();
  (await hasta('la confirmación del envío', () => botones(banco.ctx.document.body).concat(botones(r.contenedor))
    .find((n) => n.getAttribute('data-confirmar-envio-enviar') != null))).click();
  const copia = await hasta('«Copiar enlace» tras el fallo', () => botones(r.contenedor).find((n) => /Copiar enlace/.test(n.textContent)));
  await respirar(20);
  assert.deepEqual(m.pasos, [], '🔴 se ha apuntado o copiado algo antes de pulsar');
  m.lecturas = 0;
  return { m, copia, contenedor: r.contenedor, banco, enlace: `${banco.ctx.location.origin}/pay/quote/llave` };
}

test('SCRUM-1297 · ③ 🔴 copia DENTRO del toque, antes de llamar al servidor, y la ficha pasa a enviado', async () => {
  const { m, copia, contenedor, enlace } = await conLaBarra();
  copia.click();
  assert.deepEqual(m.pasos, [`copia ${enlace}`], '🔴 al volver del clic no ha copiado ya: Safari no le deja copiar después');
  await hasta('la ficha repintada', () => botones(contenedor).some((n) => /Reenviar por WhatsApp/.test(n.textContent)));
  assert.deepEqual(m.pasos, [`copia ${enlace}`, 'servidor']);
  assert.equal(m.lecturas, 1, '🔴 la ficha no se ha vuelto a leer');
  assert.deepEqual(m.avisos, [['✓ Enlace copiado — mándaselo por SMS o desde tu WhatsApp', undefined]]);
});

test('SCRUM-1297 · ③ 🔴 la línea de estados dice «Enviada» aunque el WhatsApp fallara antes', async () => {
  const { copia, contenedor } = await conLaBarra();
  assert.equal(paso(contenedor, 'Enviada'), 'current', 'antes: el WhatsApp falló y no consta que saliera');
  copia.click();
  await hasta('la ficha repintada', () => botones(contenedor).some((n) => /Reenviar por WhatsApp/.test(n.textContent)));
  assert.equal(paso(contenedor, 'Enviada'), 'done');
  // Y el dato sale de SU línea, no de la de otro presupuesto del mismo cliente.
  sembrar({}, { id: ID + 1 });
  await copiar();
  const q = (id) => ({ id, merchantId: MERCHANT, customerId: 55 });
  assert.deepEqual([await seEntregoPorEnlace(q(ID)), await seEntregoPorEnlace(q(ID + 1))], [true, false]);
});

test('SCRUM-1297 · ③ 🔴 si el servidor falla: el enlace está copiado, se dice sin código y la ficha sigue en borrador', async () => {
  const fallos = [() => respuesta(500, { ok: false, error: 'internal_error' }), () => { throw new TypeError('fetch failed'); }];
  for (const apuntar of fallos) {
    const { m, copia, contenedor, enlace } = await conLaBarra({ apuntar });
    copia.click();
    await hasta('el aviso del fallo', () => m.avisos.some(([, tipo]) => tipo === 'error'));
    assert.deepEqual(m.pasos, [`copia ${enlace}`, 'servidor']);
    const [texto, tipo] = m.avisos.at(-1);
    assert.equal(tipo, 'error', '🔴 el fallo no se dice');
    assert.match(texto, /^El enlace está copiado/);
    assert.doesNotMatch(texto, /internal_error|fetch|500|HTTP/i);
    assert.ok(botones(contenedor).some((n) => /📤 Enviar por WhatsApp/.test(n.textContent)), '🔴 la ficha dice que está enviado');
    assert.ok(botones(contenedor).includes(copia), 'y se puede volver a copiar');
  }
});

test('SCRUM-1297 · ③ 🔴 sin portapapeles: «Cancelar» en el cuadro no es copiar; aceptarlo, sí', async () => {
  const no = await conLaBarra({ sinPortapapeles: true, cuadro: null });
  no.copia.click();
  await respirar(40);
  assert.deepEqual(no.m.pasos, ['cuadro'], '🔴 «Cancelar» lo ha dado por enviado');
  const si = await conLaBarra({ sinPortapapeles: true, cuadro: 'el enlace' });
  si.copia.click();
  await hasta('el aviso al servidor', () => si.m.pasos.includes('servidor'));
  assert.deepEqual(si.m.pasos, ['cuadro', 'servidor']);
});

test('SCRUM-1297 · ③ si mientras tanto se abrió otra pantalla, no se pinta encima', async () => {
  let contestar;
  const { m, copia, contenedor } = await conLaBarra({ apuntar: () => new Promise((r) => { contestar = () => r(respuesta(200, { ok: true, status: 'sent' })); }) });
  copia.click();
  await hasta('el aviso al servidor', () => contestar);
  [...contenedor.children].forEach((n) => n.remove());
  contestar();
  await respirar(40);
  assert.equal(m.lecturas, 0, '🔴 pinta la ficha encima de la pantalla que se abrió después');
});

test('SCRUM-1297 · ③ CONTROL · la barra de los demás documentos solo copia: sin `alCopiar` no llama a nadie', async () => {
  const llamadas = [];
  const banco = cargarDashboard(RAIZ, { red: { fetch: async (u) => { llamadas.push(u); return respuesta(200, {}); } } });
  const copiado = [];
  banco.ctx.navigator.clipboard = { writeText: async (t) => { copiado.push(t); } };
  llamadas.length = 0;
  const barra = banco.ctx.waFallbackBar({ link: 'https://ejemplo.invalid/pay/invoice/x', emailDisabledReason: 'x' });
  botones(barra)[0].click();
  await respirar(40);
  assert.deepEqual(copiado, ['https://ejemplo.invalid/pay/invoice/x']);
  assert.deepEqual(llamadas, []);
});
