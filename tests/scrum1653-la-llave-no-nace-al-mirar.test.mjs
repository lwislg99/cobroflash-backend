// tests/scrum1653-la-llave-no-nace-al-mirar.test.mjs — SCRUM-1653
//
// ABRIR LA FICHA DE UN PRESUPUESTO ESCRIBÍA EN LA BASE: le creaba su llave pública, que es permanente.
//
// Ahora la ficha devuelve la llave que haya, o `null`. La crea `POST /admin/quotes/:id/enlace`, que la
// pantalla llama SOLO cuando un envío ha fallado y hace falta un enlace que copiar.
//
// ① servidor, ficha: leer no escribe. ② servidor, ruta: la crea una vez, y al ajeno le contesta 404 sin
// escribir. ③ pantalla: tras el fallo, «Copiar enlace» copia el enlace bueno; nunca «…/pay/quote/null».
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUTA = '../dist/modules/system/app/routes/quotesAdmin.routes.js';
const FICHA = '../dist/modules/system/quoteAdmin.js';
// La puerta del operario: también toman `prisma` y hay que releerlas con el doble.
const PUERTA = ['../dist/core/documentos/accesoAlPresupuesto.js', '../dist/core/documentos/accesoALaFactura.js'];
const MERCHANT = 7;
const ID = 1653;

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: "    if (quote.status === 'pending_approval') return res.status(409).json({ ok: false, error: 'pending_approval' });\n    return res.json({ ok: true, payToken",
    a: '    return res.json({ ok: true, payToken',
    cae: 'SCRUM-1653b · 🔴 pendiente de aprobar: 409 al jefe y al operario, sin la llave y sin escribir, la haya o no',
  },
  {
    fichero: 'src/modules/system/quoteAdmin.ts',
    de: "payToken: quote.status === 'pending_approval' ? null : (quote.decisionToken ?? null),",
    a: 'payToken: quote.decisionToken ?? null,',
    cae: 'SCRUM-1653b · 🔴 la ficha de uno pendiente no da la llave que ya tenía; al aprobarlo vuelve a dar la misma',
  },
  {
    fichero: 'src/modules/system/quoteAdmin.ts',
    de: "payToken: quote.status === 'pending_approval' ? null : (quote.decisionToken ?? null),",
    a: 'payToken: null,',
    cae: 'SCRUM-1653 · ① una llave que ya existe se sigue devolviendo, la misma, y tampoco se escribe nada',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: "    if (!quote) return res.status(404).json({ ok: false, error: 'not_found' });\n    // SCRUM-1653b · la misma regla que WhatsApp y correo: sin aprobar no sale para nadie, tampoco para el jefe.\n    if (quote.status === 'pending_approval') return res.status(409).json({ ok: false, error: 'pending_approval' });\n    return res.json({ ok: true, payToken: await ensureQuoteDecisionToken(quote.id, prisma) });",
    a: '    return res.json({ ok: true, payToken: await ensureQuoteDecisionToken(id, prisma) });',
    cae: 'SCRUM-1653 · ② 🔴 otro comercio recibe 404, sin la llave y sin escribir, la haya o no',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: "    if (!(await puedeVerElPresupuesto(quienPideDe(req), id))) return res.status(404).json({ ok: false, error: 'not_found' });\n    const quote = await prisma.quote.findFirst({ where: { id, merchantId: req.merchantId }, select: { id: true, status: true } });",
    a: '    const quote = await prisma.quote.findFirst({ where: { id, merchantId: req.merchantId }, select: { id: true, status: true } });',
    cae: 'SCRUM-1653 · ② 🔴 el operario recibe 404 en un presupuesto de su comercio que no es suyo, sin la llave y sin escribir',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: 'link: llave ? location.origin + "/pay/quote/" + llave : null,',
    a: 'link: location.origin + "/pay/quote/" + llave,',
    cae: 'SCRUM-1653 · ③ si la llave no se puede pedir, no se ofrece copiar un enlace falso; correo y reintento siguen',
  },
];

// ───────────────────────────── servidor ─────────────────────────────
const banco = { fila: null, escrituras: [] };
const preparar = (extra = {}) => {
  banco.escrituras = [];
  banco.fila = {
    id: ID, merchantId: MERCHANT, quoteNumber: null, revision: 0, status: 'draft', decisionToken: null,
    signatureUrl: null, total: 100, currency: 'EUR', lines: [], tiers: null, discountGlobalAmount: null,
    createdAt: new Date('2026-12-20T10:00:00Z'), updatedAt: new Date('2026-12-20T10:00:00Z'),
    merchant: { id: MERCHANT, name: 'Fontanería de Prueba' },
    customer: { id: 5, name: 'Cliente de Prueba', email: null, notes: null, phone: null, mobile: null },
    charge: null, Invoice: [], ...extra,
  };
};
// El recorte del operario llega en `AND: [{ OR: […] }]`: aquí solo se imita el eje del AUTOR, que basta para «suyo / ajeno».
const casaElRecorte = (where) => (where.AND || []).every((r) => {
  assert.ok(Array.isArray(r.OR), '🔴 CIEGO: el recorte ha cambiado de forma y este doble no lo imita');
  return r.OR.some((o) => o.teamMemberId != null && o.teamMemberId === banco.fila.teamMemberId);
});
inyectarBase({
  'quote.findFirst': ({ where }) => (where.id === banco.fila.id && where.merchantId === banco.fila.merchantId && casaElRecorte(where) ? banco.fila : null),
  'quote.findMany': () => [],
  'job.findMany': () => [],
  'quote.findUnique': ({ where }) => (where.id === banco.fila.id ? banco.fila : null),
  'quote.update': ({ where, data }) => { banco.escrituras.push({ id: where.id, ...data }); Object.assign(banco.fila, data); return banco.fila; },
  'quote.updateMany': ({ where, data }) => { banco.escrituras.push({ id: where.id, ...data }); Object.assign(banco.fila, data); return { count: 1 }; }, // SCRUM-2202d
}, [RUTA, FICHA, ...PUERTA]);
const { getQuoteDetailAdmin } = moduloDeDist(FICHA);
const router = moduloDeDist(RUTA).default;

async function pedirEnlace({ merchantId = MERCHANT, id = ID, rol = 'admin', teamMemberId = null } = {}) {
  const capa = router.stack.find((l) => l.route && l.route.path === '/:id/enlace' && l.route.methods.post);
  assert.ok(capa, '🔴 no existe POST /admin/quotes/:id/enlace');
  const r = { status: 200, body: undefined };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.body = j; return res; }, setHeader() { return res; } };
  const req = reqDeSesion({ rol, params: { id: String(id) }, merchantId, teamMemberId, query: {}, body: {}, headers: {} });
  for (const c of capa.route.stack) await c.handle(req, res, () => {});
  return r;
}

test('SCRUM-1653 · ① 🔴 abrir la ficha de un borrador no escribe nada y dice que no hay llave', async () => {
  preparar();
  const d = await getQuoteDetailAdmin(ID, MERCHANT);
  assert.equal(d.id, ID, '🔴 CIEGO: la ficha no ha devuelto el presupuesto');
  assert.deepEqual(banco.escrituras, [], '🔴 leer la ficha ha escrito en la base');
  assert.equal(d.payToken, null);
});

test('SCRUM-1653 · ① una llave que ya existe se sigue devolviendo, la misma, y tampoco se escribe nada', async () => {
  preparar({ decisionToken: 'llave-de-antes' });
  assert.equal((await getQuoteDetailAdmin(ID, MERCHANT)).payToken, 'llave-de-antes');
  assert.deepEqual(banco.escrituras, []);
});

test('SCRUM-1653 · ② pedir el enlace crea la llave UNA vez; la segunda devuelve la misma sin escribir', async () => {
  preparar();
  const a = await pedirEnlace();
  assert.equal(a.status, 200);
  assert.match(a.body.payToken, /^[0-9a-f]{32}$/);
  assert.deepEqual(banco.escrituras, [{ id: ID, decisionToken: a.body.payToken }], '🔴 ha escrito algo más que la llave');
  assert.equal((await pedirEnlace()).body.payToken, a.body.payToken);
  assert.equal(banco.escrituras.length, 1, '🔴 la segunda petición ha cambiado la llave');
});

test('SCRUM-1653 · ② 🔴 otro comercio recibe 404, sin la llave y sin escribir, la haya o no', async () => {
  for (const decisionToken of [null, 'llave-de-antes']) {
    preparar({ decisionToken });
    const r = await pedirEnlace({ merchantId: MERCHANT + 1 });
    assert.equal(r.status, 404);
    assert.deepEqual(r.body, { ok: false, error: 'not_found' });
    assert.deepEqual(banco.escrituras, []);
  }
});

test('SCRUM-1653 · ② 🔴 el operario recibe 404 en un presupuesto de su comercio que no es suyo, sin la llave y sin escribir', async () => {
  for (const decisionToken of [null, 'llave-de-antes']) {
    preparar({ decisionToken, teamMemberId: 31 });
    const r = await pedirEnlace({ rol: 'tecnico', teamMemberId: 32 });
    assert.equal(r.status, 404);
    assert.deepEqual(r.body, { ok: false, error: 'not_found' });
    assert.deepEqual(banco.escrituras, []);
  }
});

test('SCRUM-1653 · ② el operario pide el enlace del SUYO y lo recibe', async () => {
  preparar({ teamMemberId: 31 });
  const r = await pedirEnlace({ rol: 'tecnico', teamMemberId: 31 });
  assert.equal(r.status, 200);
  assert.match(r.body.payToken, /^[0-9a-f]{32}$/);
});

const JEFE = { rol: 'admin' };
const OPERARIO = { rol: 'tecnico', teamMemberId: 31 };
test('SCRUM-1653b · 🔴 pendiente de aprobar: 409 al jefe y al operario, sin la llave y sin escribir, la haya o no', async () => {
  for (const quien of [JEFE, OPERARIO]) {
    for (const decisionToken of [null, 'llave-de-antes']) {
      preparar({ status: 'pending_approval', teamMemberId: 31, decisionToken });
      const r = await pedirEnlace(quien);
      assert.equal(r.status, 409, quien.rol);
      assert.deepEqual(r.body, { ok: false, error: 'pending_approval' });
      assert.deepEqual(banco.escrituras, []);
    }
  }
});

test('SCRUM-1653b · aprobado (vuelve a borrador), los dos reciben el enlace; y el de uno ya enviado no cambia', async () => {
  for (const quien of [JEFE, OPERARIO]) {
    preparar({ status: 'draft', teamMemberId: 31 });
    const r = await pedirEnlace(quien);
    assert.equal(r.status, 200, quien.rol);
    assert.match(r.body.payToken, /^[0-9a-f]{32}$/);
    preparar({ status: 'sent', teamMemberId: 31, decisionToken: 'llave-de-antes' });
    assert.deepEqual((await pedirEnlace(quien)).body, { ok: true, payToken: 'llave-de-antes' });
    assert.equal((await getQuoteDetailAdmin(ID, MERCHANT)).payToken, 'llave-de-antes');
    assert.deepEqual(banco.escrituras, []);
  }
});

test('SCRUM-1653b · 🔴 la ficha de uno pendiente no da la llave que ya tenía; al aprobarlo vuelve a dar la misma', async () => {
  preparar({ status: 'pending_approval', decisionToken: 'llave-de-antes' });
  assert.equal((await getQuoteDetailAdmin(ID, MERCHANT)).payToken, null);
  banco.fila.status = 'draft';
  assert.equal((await getQuoteDetailAdmin(ID, MERCHANT)).payToken, 'llave-de-antes');
  assert.deepEqual(banco.escrituras, []);
});

test('SCRUM-1653 · ② un id que no cabe en la columna es 400, sin tocar la base', async () => {
  preparar();
  assert.equal((await pedirEnlace({ id: '99999999999' })).status, 400);
  assert.deepEqual(banco.escrituras, []);
});

// ───────────────────────────── pantalla ─────────────────────────────
const respirar = () => new Promise((r) => setTimeout(r, 5));
const respuesta = (status, cuerpo) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });

/** Abre la ficha, manda el WhatsApp (que falla) y devuelve los rótulos de la barra y lo que copia. */
async function trasElFallo({ pendiente = false, payToken = null, envio = () => respuesta(200, { ok: true, sent: false, message: 'No salió.' }), enlace = () => respuesta(200, { ok: true, payToken: 'llave-nueva' }) } = {}) {
  const pedidas = [];
  let estado = pendiente ? 'pending_approval' : 'draft';
  const copiado = [];
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() === 'POST') {
      pedidas.push(u.replace(/^.*\/admin/, '/admin'));
      if (/\/approve$/.test(u)) { estado = 'draft'; return respuesta(200, { ok: true }); }
      if (/\/enlace$/.test(u)) return enlace();
      return envio();
    }
    return respuesta(200, /\/admin\/quotes\/1$/.test(u) ? {
      id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: estado, archivedAt: null,
      total: '100.00', currency: 'EUR', payToken, createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z',
      lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0 }], tiers: null, invoices: [], clausulasExcluidas: [],
      customer: { id: 3, name: 'Cliente de Prueba', phone: '34000000002', email: 'cliente@ejemplo.invalid', notes: null, tieneNumeroDeContacto: true },
    } : []);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch } });
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.renderAppView = () => {};
  b.ctx.appUserRole = 'admin';
  b.ctx.navigator.clipboard = { writeText: async (t) => { copiado.push(t); } };
  const r = await pintarVista(b, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 SUELO: la ficha revienta: ${r.error && r.error.message}`);
  assert.deepEqual(pedidas, [], '🔴 abrir la ficha ha pedido la llave');
  const botones = (raiz) => todos(raiz).filter((n) => n.tagName === 'BUTTON');
  if (pendiente) {
    const aprobar = botones(r.contenedor).find((n) => n.textContent === b.ctx.QUOTE_ACTION_ROTULOS.btnAprobar);
    assert.ok(aprobar, '🔴 CIEGO: no encuentro el botón de aprobar');
    aprobar.click();
    await respirar();
  }
  const enviar = botones(r.contenedor).find((n) => String(n.textContent).includes('Enviar por WhatsApp'));
  assert.ok(enviar, '🔴 CIEGO: no encuentro «Enviar por WhatsApp»');
  enviar.click();
  await respirar();
  const si = botones(b.ctx.document.body).concat(botones(r.contenedor)).find((n) => n.getAttribute('data-confirmar-envio-enviar') != null);
  assert.ok(si, '🔴 CIEGO: no encuentro el «Enviar» de la confirmación');
  si.click();
  await respirar();
  const barras = todos(r.contenedor).filter((n) => String(n.className || '') === 'wa-fallback-bar');
  assert.equal(barras.length, 1, `🔴 tras el fallo hay ${barras.length} barras de respaldo`);
  const rotulos = botones(barras[0]).map((n) => n.textContent);
  const copiar = botones(barras[0]).find((n) => /Copiar enlace/.test(n.textContent));
  if (copiar) { copiar.click(); await respirar(); }
  return { pedidas, copiado, rotulos, origen: b.ctx.location.origin };
}

const FALLOS = [
  ['Meta lo rechaza (200, sent:false)', undefined],
  ['el servidor lo rechaza (400)', () => respuesta(400, { ok: false, error: 'invalid_phone_format' })],
  ['no hay red al enviar', () => { throw new TypeError('fetch failed'); }],
];
test('SCRUM-1653 · ③ 🔴 borrador sin llave: tras cada forma de fallar, «Copiar enlace» sale y copia el enlace bueno', async () => {
  for (const [caso, envio] of FALLOS) {
    const f = await trasElFallo(envio ? { envio } : {});
    assert.deepEqual(f.pedidas, ['/admin/quotes/1/send-whatsapp', '/admin/quotes/1/enlace', '/admin/quotes/1/enlace-copiado'], caso);
    assert.deepEqual(f.copiado, [`${f.origen}/pay/quote/llave-nueva`], `🔴 ${caso}: copia ${JSON.stringify(f.copiado)}`);
  }
});

test('SCRUM-1653b · 🔴 el jefe aprueba en la ficha y, sin recargar, «Copiar enlace» copia el bueno', async () => {
  const f = await trasElFallo({ pendiente: true });
  assert.deepEqual(f.pedidas, ['/admin/quotes/1/approve', '/admin/quotes/1/send-whatsapp', '/admin/quotes/1/enlace', '/admin/quotes/1/enlace-copiado']);
  assert.deepEqual(f.copiado, [`${f.origen}/pay/quote/llave-nueva`]);
});

test('SCRUM-1653 · ③ con llave de antes, no se pide otra: se copia la que ya tenía', async () => {
  const f = await trasElFallo({ payToken: 'llave-de-antes' });
  assert.deepEqual(f.pedidas, ['/admin/quotes/1/send-whatsapp', '/admin/quotes/1/enlace-copiado']);
  assert.deepEqual(f.copiado, [`${f.origen}/pay/quote/llave-de-antes`]);
});

test('SCRUM-1653 · ③ si la llave no se puede pedir, no se ofrece copiar un enlace falso; correo y reintento siguen', async () => {
  const f = await trasElFallo({ enlace: () => respuesta(500, { ok: false, error: 'internal_error' }) });
  assert.deepEqual(f.copiado, []);
  assert.deepEqual(f.rotulos, ['✉️ Enviar por email', '↻ Reintentar WhatsApp']);
});
