// SCRUM-1444m · UN PRESUPUESTO CON UNA VERSIÓN MÁS RECIENTE NO SE LE MANDA AL CLIENTE. Su enlace ya no deja aceptar
// (SCRUM-1302), así que mandárselo es mandarle un papel muerto. Cuatro puertas: el botón antiguo del mantenimiento, el
// WhatsApp y el correo del panel, y el recordatorio automático. Un rechazo no deja rastro, y la vigente sale como siempre.
// Se corre el camino real de `dist/`: la base está doblada, WhatsApp va en dry-run y el correo está doblado. No sale nada.
process.env.WHATSAPP_DRY_RUN = '1';
delete process.env.OUTBOUND_TO_CUSTOMERS_ENABLED;
delete process.env.MAINTENANCE_ENABLED;
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { fileURLToPath } from 'node:url';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/domain/maintenance.service.ts', de: 'if (!draft || await estaSustituido(draft, merchant)) {', a: 'if (!draft) {', cae: 'SCRUM-1444m · mantenimiento: el botón antiguo de un borrador revisado no manda nada' },
  { fichero: 'src/modules/quotes/domain/sendQuote.service.ts', de: 'if (await estaSustituido(quote, quote.merchant)) {', a: 'if (false) {', cae: 'SCRUM-1444m · panel, WhatsApp: la sustituida se rechaza sin rastro' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: 'if (await estaSustituido(quote, quote.merchant)) return', a: 'if (false) return', cae: 'SCRUM-1444m · panel, correo: la sustituida se rechaza sin rastro' },
  { fichero: 'src/modules/quotes/domain/reminder.service.ts', de: 'if (await estaSustituido(q, q.merchant)) porEnlace.add(q.id);', a: '', cae: 'SCRUM-1444m · recordatorio: la sustituida no se recuerda ni se marca' },
  { fichero: 'src/modules/quotes/domain/reminder.service.ts', de: 'if (!porEnlace.size || lote.length < LOTE) break;', a: 'break;', cae: 'SCRUM-1444m · recordatorio: cincuenta sustituidas no dejan sin aviso a la vigente' },
  { fichero: 'src/modules/quotes/domain/versionMasReciente.ts', de: '  return tieneVersionMasReciente(q, merchant);', a: '  return true;', cae: 'SCRUM-1444m · el mismo número de otro año no la sustituye, y una aceptada se puede reenviar' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (data.error !== 'quote_has_newer_version') showWaFallback(", a: 'showWaFallback(', cae: 'SCRUM-1444m · ficha: la sustituida dice por qué y no ofrece copiar ni mandar la vieja' },
];

const requiere = createRequire(import.meta.url);
const D = '../dist/modules/';
const MANT = `${D}maintenance/domain/maintenance.service.js`;
const RUTAS = `${D}system/app/routes/quotesAdmin.routes.js`;
const RECORDATORIO = `${D}quotes/domain/reminder.service.js`;
const CORREO = `${D}messaging/domain/email.service.js`;
const RECARGAR = [MANT, RUTAS, RECORDATORIO, `${D}quotes/domain/sendQuote.service.js`, `${D}quotes/domain/versionMasReciente.js`,
  `${D}quotes/domain/quoteToken.service.js`, `${D}quotes/domain/entregaPorEnlace.js`, `${D}system/customerEvents.service.js`,
  `${D}messaging/domain/whatsappLog.service.js`, '../dist/core/envios/puertaDeEnvio.js', '../dist/core/documentos/accesoAlPresupuesto.js'];
const TEL_PRO = '34000014441'; // rango imposible (SCRUM-262)
const TEL_CLIENTE = '34000014442';
const HACE_DOS_DIAS = new Date('2026-12-08T11:00:00Z');
const MEDIODIA = new Date('2026-12-10T11:00:00Z');
const AVISO = 'Este presupuesto tiene una versión más reciente.';

const merchant = { id: MERCHANT, name: 'Taller', legalName: null, logoUrl: null, country: 'ES', timezone: 'Europe/Madrid', whatsappPhone: TEL_PRO,
  flags: { MAINTENANCE_ENABLED: true, OUTBOUND_TO_CUSTOMERS_ENABLED: true } };
const customer = { id: CLIENTE, merchantId: MERCHANT, name: 'Ana', phone: TEL_CLIENTE, mobile: null, email: 'ana@example.invalid', waOptOut: false };
const presupuesto = (id, extra) => ({
  id, merchantId: MERCHANT, customerId: CLIENTE, quoteNumber: 12, revision: 0, seriesYear: 2026, createdAt: new Date('2026-12-01T10:00:00Z'),
  updatedAt: HACE_DOS_DIAS, status: 'draft', origin: 'maintenance', total: '150.00', currency: 'EUR', reminderSentAt: null,
  decisionToken: String(id).padStart(32, '0'), merchant, customer, ...extra,
});

/** ¿Casa la fila con el `where` de recuento? Evalúa lo que construyen `estaSustituido` y `whereDelGrupo`, y nada más. */
function casa(q, where) {
  return Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return v.some((w) => casa(q, w));
    if (k === 'revision') return q.revision > v.gt;
    if (k === 'createdAt') return q.createdAt >= v.gte && q.createdAt < v.lt;
    return q[k] === v;
  });
}

/** Monta la base con esas filas y devuelve lo que salió y TODO lo que se escribió. */
function montar(filas) {
  const escrito = [];
  const correos = [];
  const buscar = ({ where }) => filas.find((q) => q.id === where.id) ?? null;
  const laMasAlta = ({ where }) => filas.filter((q) => casa(q, where)).sort((x, y) => y.revision - x.revision)[0] ?? null;
  const apuntar = (que, vuelta) => ({ data }) => { escrito.push([que, data]); return vuelta; };
  inyectarBase({
    'merchant.findUnique': () => merchant, 'customer.findUnique': () => customer,
    'customer.findFirst': (a) => (a?.where?.waOptOut === true ? null : customer), 'customer.findMany': (a) => (a?.where?.waOptOut === true ? [] : [customer]),
    'maintenancePlan.findUnique': () => ({ id: 7, merchantId: MERCHANT, customerId: CLIENTE, intervalMonths: 12, active: true, rejectedStreak: 0 }),
    'maintenancePlan.update': apuntar('plan', {}),
    'quote.findFirst': (a) => (a.where.quoteNumber ? laMasAlta(a) : buscar(a)), 'quote.findUnique': buscar, 'quote.count': ({ where }) => filas.filter((q) => casa(q, where)).length,
    'quote.findMany': ({ where, take }) => filas.filter((q) => q.status === where.status && q.reminderSentAt === null && !(where.id?.notIn ?? []).includes(q.id)).slice(0, take),
    'quote.update': apuntar('presupuesto', {}),
    'quote.updateMany': ({ where, data }) => { escrito.push(['candado', where.id]); Object.assign(buscar({ where }), data); return { count: 1 }; },
    'whatsAppMessage.findFirst': () => ({ id: 1 }), 'whatsAppMessage.create': ({ data }) => { if (data.toPhone === TEL_CLIENTE) escrito.push(['mensaje', data.status]); return { id: 1 }; },
    'customerEvent.create': apuntar('historial', { id: 1 }),
  }, RECARGAR);
  const ruta = requiere.resolve(CORREO);
  requiere.cache[ruta] = { id: ruta, filename: ruta, loaded: true, exports: { sendQuoteEmail: async (p) => { correos.push(p.quoteId); } } };
  globalThis.__waDryRunOutbox = [];
  const a = (tel) => globalThis.__waDryRunOutbox.filter((m) => m.to === tel);
  return { escrito, correos, a };
}

async function callado(fn) {
  const antes = { log: console.log, error: console.error, warn: console.warn };
  console.log = console.error = console.warn = () => {};
  try { const r = await fn(); await new Promise((ok) => setImmediate(ok)); return r; } finally { Object.assign(console, antes); }
}
const boton = (id) => callado(() => moduloDeDist(MANT).handleMaintenanceButton(TEL_PRO, 'ok', 7, id));
const recordar = () => callado(() => moduloDeDist(RECORDATORIO).sendPendingReminders(MEDIODIA));
async function pulsar(camino, id) {
  const capa = moduloDeDist(RUTAS).default.stack.find((l) => l.route?.path === camino && l.route.methods.post);
  assert.ok(capa, `🔴 CIEGO: no existe POST ${camino}`);
  const r = { estado: 200, cuerpo: null };
  const res = { status(n) { r.estado = n; return res; }, json(j) { r.cuerpo = j; return res; } };
  await callado(() => capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: String(id) }, query: {}, body: {}, headers: {} }), res));
  return r;
}
const conRevision = (status) => [presupuesto(900, { status }), presupuesto(901, { status, revision: 1, total: '90.00' })];
const RECHAZO = { ok: false, error: 'quote_has_newer_version', message: AVISO };

test('SCRUM-1444m · mantenimiento: el botón antiguo de un borrador revisado no manda nada', async () => {
  const b = montar(conRevision('draft'));
  assert.equal(await boton(900), true);
  assert.equal(b.a(TEL_CLIENTE).length, 0, '🔴 al cliente le ha salido la versión sustituida');
  assert.deepEqual(b.a(TEL_PRO).map((m) => m.text), ['Ese borrador ya no existe (¿lo gestionaste desde el panel?).']);
  assert.deepEqual(b.escrito, []);
});

test('SCRUM-1444m · mantenimiento: control, un borrador sin revisar se manda como siempre', async () => {
  const b = montar([presupuesto(900)]);
  await boton(900);
  assert.equal(b.a(TEL_CLIENTE).length, 1);
  assert.match(b.a(TEL_PRO)[0].text, /^✅ Presupuesto #12 enviado al cliente\./);
  assert.ok(b.escrito.some(([que]) => que === 'plan'), '🔴 el plan no avanza su fecha');
});

test('SCRUM-1444m · panel, WhatsApp: la sustituida se rechaza sin rastro', async () => {
  for (const status of ['draft', 'sent']) {
    const b = montar(conRevision(status));
    assert.deepEqual(await pulsar('/:id/send-whatsapp', 900), { estado: 409, cuerpo: RECHAZO });
    assert.equal(b.a(TEL_CLIENTE).length, 0);
    assert.deepEqual(b.escrito, []);
  }
});

test('SCRUM-1444m · panel, correo: la sustituida se rechaza sin rastro', async () => {
  for (const status of ['draft', 'sent']) {
    const b = montar(conRevision(status));
    assert.deepEqual(await pulsar('/:id/send-email', 900), { estado: 409, cuerpo: RECHAZO });
    assert.deepEqual(b.correos, []);
    assert.deepEqual(b.escrito, []);
  }
});

test('SCRUM-1444m · panel: la vigente se envía y se reenvía por los dos canales', async () => {
  for (const status of ['draft', 'sent']) {
    const w = montar(conRevision(status));
    assert.equal((await pulsar('/:id/send-whatsapp', 901)).cuerpo.sent, true);
    assert.match(w.a(TEL_CLIENTE)[0].bodyText, /Presupuesto #12\.1\*/);
    assert.equal(w.escrito.some(([que, d]) => que === 'presupuesto' && d.status === 'sent'), status === 'draft');
    const c = montar(conRevision(status));
    assert.equal((await pulsar('/:id/send-email', 901)).cuerpo.sent, true);
    assert.deepEqual(c.correos, [901]);
  }
});

test('SCRUM-1444m · el mismo número de otro año no la sustituye, y una aceptada se puede reenviar', async () => {
  const otroAnio = montar([presupuesto(900, { status: 'sent' }), presupuesto(800, { status: 'sent', revision: 1, seriesYear: 2025 })]);
  assert.equal((await pulsar('/:id/send-whatsapp', 900)).cuerpo.sent, true);
  assert.equal(otroAnio.a(TEL_CLIENTE).length, 1);
  montar(conRevision('accepted')); // lo decidido es historia cierta: la página del enlace también la deja (SCRUM-1302)
  assert.equal((await pulsar('/:id/send-email', 900)).cuerpo.sent, true);
});

test('SCRUM-1444m · recordatorio: la sustituida no se recuerda ni se marca', async () => {
  const b = montar(conRevision('sent'));
  await recordar();
  assert.deepEqual(b.a(TEL_CLIENTE).map((m) => m.kind), ['template'], '🔴 solo se recuerda la vigente');
  assert.deepEqual(b.escrito.filter(([que]) => que === 'candado'), [['candado', 901]]);
});

test('SCRUM-1444m · recordatorio: cincuenta sustituidas no dejan sin aviso a la vigente', async () => {
  const viejas = Array.from({ length: 50 }, (_, i) => presupuesto(1000 + i, { status: 'sent', quoteNumber: 100 + i }));
  const nuevas = viejas.map((v, i) => presupuesto(2000 + i, { status: 'draft', quoteNumber: v.quoteNumber, revision: 1 }));
  const b = montar([...viejas, ...nuevas, presupuesto(900, { status: 'sent' })]);
  await recordar();
  assert.deepEqual(b.escrito.filter(([que]) => que === 'candado'), [['candado', 900]]);
  assert.equal(b.a(TEL_CLIENTE).length, 1);
});

/** Abre la ficha, pulsa «Enviar por WhatsApp», confirma, y devuelve lo que se lee, las barras de respaldo y lo pedido. */
async function enviarDesdeLaFicha(estado, cuerpo) {
  const pedidas = [];
  const respuesta = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() === 'POST') {
      pedidas.push(u.replace(/^.*\/admin/, '/admin'));
      return /\/enlace$/.test(u) ? respuesta(200, { ok: true, payToken: 'llave' }) : respuesta(estado, cuerpo);
    }
    return respuesta(200, /\/admin\/quotes\/1$/.test(u) ? {
      id: 1, number: 1, quoteNumber: 1, revision: 0, revisiones: [], vigenteId: 1, status: 'draft', archivedAt: null, total: '100.00', currency: 'EUR',
      payToken: null, createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z', lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0 }],
      tiers: null, invoices: [], clausulasExcluidas: [], customer: { id: 3, name: 'Ana', phone: TEL_CLIENTE, email: 'ana@example.invalid', notes: null, tieneNumeroDeContacto: true },
    } : []);
  };
  const b = cargarDashboard(fileURLToPath(new URL('..', import.meta.url)), { red: { fetch } });
  Object.assign(b.ctx, { appModoEmision: 'fiscal', renderAppView: () => {}, appUserRole: 'admin' });
  const { contenedor, error } = await pintarVista(b, 'renderQuoteDetailView', 1);
  assert.equal(error, null);
  const pulsarEn = async (raiz, cual, que) => {
    const n = todos(raiz).find((x) => x.tagName === 'BUTTON' && cual(x));
    assert.ok(n, `🔴 CIEGO: no encuentro ${que}`);
    n.click();
    await new Promise((ok) => setTimeout(ok, 5));
  };
  await pulsarEn(contenedor, (n) => String(n.textContent).includes('Enviar por WhatsApp'), '«Enviar por WhatsApp»');
  await pulsarEn(b.ctx.document.body, (n) => n.getAttribute('data-confirmar-envio-enviar') != null, 'la confirmación');
  return { pedidas, barras: todos(contenedor).filter((n) => String(n.className || '') === 'wa-fallback-bar').length,
    textos: todos(contenedor).map((n) => String(n.textContent || '')) };
}

test('SCRUM-1444m · ficha: la sustituida dice por qué y no ofrece copiar ni mandar la vieja', async () => {
  const f = await enviarDesdeLaFicha(409, RECHAZO);
  assert.ok(f.textos.includes(`No se pudo enviar: ${AVISO}`), '🔴 el profesional no lee el motivo');
  assert.equal(f.barras, 0, '🔴 ofrece el enlace de la versión sustituida');
  assert.deepEqual(f.pedidas, ['/admin/quotes/1/send-whatsapp'], '🔴 se ha creado una llave tras el rechazo');
  // Control: con otro rechazo, la barra de respaldo sigue saliendo.
  assert.equal((await enviarDesdeLaFicha(400, { ok: false, error: 'invalid_phone_format' })).barras, 1);
});
