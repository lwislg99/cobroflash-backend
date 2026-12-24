// tests/scrum1907b-confirmaciones-de-envio.test.mjs — SCRUM-1907b (Hotfix del piloto, SCRUM-1893) · S2
//
// 🔴 NADA SALE HACIA UN CLIENTE SIN QUE QUIEN PULSA VEA A QUIÉN VA.
//
// El fundador (SCRUM-1907): «controlar muy bien que no se mande algo por error a un cliente al correo o al
// wasap». Hasta aquí, cada botón de envío hacía el POST al pulsarlo, sin enseñar el destinatario.
//
// Lo que se exige, con la pantalla REAL montada en el banco y la red doblada, CONTANDO los POST de envío:
//   · pulsar el botón → 0 POST, y aparece la confirmación con «Vas a enviar {QUÉ} por {CANAL} a {NOMBRE}…»;
//   · «Cancelar» → 0 POST; «Enviar» → 1 POST;
//   · el destinatario es el DEL DOCUMENTO. El número solo se enseña si la pantalla sabe que es el destino:
//     el WhatsApp sale al MÓVIL y, si no hay, al fijo (`canalDeWhatsApp`). La ficha del presupuesto no
//     trae el móvil (a propósito, `quoteAdmin.ts`), así que allí sale el nombre solo (L1b), nunca el fijo;
//   · FAIL-CLOSED: sin nada que enseñar (ni nombre ni número), no se envía.
//
// Textos FIRMADOS por el orquestador con la delegación del fundador (SCRUM-1656, uso nº27).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { casosEscritos } from './_casos-escritos.mjs';
import { telefonoDePrueba } from '../scripts/_telefonos-prueba.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIJO = telefonoDePrueba(1);
const MOVIL = telefonoDePrueba(2);
const respirar = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const respuesta = (status, cuerpo) => ({
  ok: status < 400, status, statusText: String(status),
  headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo), blob: async () => ({}),
});
const ENVIOS = /\/(send-whatsapp|send-email|resend-whatsapp|send-reminder|collect-rest|enviar-para-firmar)$/;

/** La caja de confirmación pintada en el documento, o null. */
function cajaDe(doc) {
  return todos(doc.body).find((x) => x.getAttribute && x.getAttribute('data-confirmar-envio') !== null) || null;
}
const fraseDe = (caja) => {
  const p = caja && todos(caja).find((x) => x.getAttribute && x.getAttribute('data-confirmar-envio-frase') !== null);
  return p ? String(p.textContent) : null;
};
const botonDe = (caja, marca) => todos(caja).find((x) => x.getAttribute && x.getAttribute(marca) !== null);

// ───────────────────────────── la pieza ─────────────────────────────

test('SCRUM-1907b · la frase: L1 con número, L1b sin él, L1c sin nombre; y null (no se envía) sin nada que enseñar', () => {
  const { ctx } = cargarDashboard(RAIZ);
  const f = ctx.fraseDeEnvio;
  assert.equal(typeof f, 'function', '🔴 CIEGO: el banco no cargó `confirmarEnvio.js`');
  assert.equal(f({ que: 'presupuesto', canal: 'whatsapp', nombre: 'Ana Ruiz', contacto: MOVIL }),
    `Vas a enviar el presupuesto por WhatsApp a Ana Ruiz · ${MOVIL}.`);
  assert.equal(f({ que: 'factura', canal: 'correo', nombre: 'Ana Ruiz' }), 'Vas a enviar la factura por correo a Ana Ruiz.');
  assert.equal(f({ que: 'cobro', canal: 'whatsapp', contacto: MOVIL }), `Vas a enviar la petición de cobro por WhatsApp a este cliente · ${MOVIL}.`);
  assert.equal(f({ que: 'recordatorio', canal: 'whatsapp', nombre: '  ', contacto: '' }), null, '🔴 sin nombre ni número hay frase: se enviaría a ciegas');
  assert.equal(f({ que: 'otra cosa', canal: 'whatsapp', nombre: 'Ana' }), null, '🔴 un {QUÉ} fuera de la lista firmada se pinta');
  assert.equal(f({ que: 'factura', canal: 'sms', nombre: 'Ana' }), null, '🔴 un {CANAL} fuera de la lista firmada se pinta');
});

test('SCRUM-1907b · 🔴 el número del WhatsApp: el MÓVIL manda; y sin el campo `mobile` la pantalla no lo sabe ("")', () => {
  const { ctx } = cargarDashboard(RAIZ);
  const n = ctx.numeroDeWhatsApp;
  assert.equal(n({ phone: FIJO, mobile: MOVIL }), MOVIL, '🔴 se enseña el fijo y el envío sale al móvil');
  assert.equal(n({ phone: FIJO, mobile: null }), FIJO);
  assert.equal(n({ phone: FIJO }), '', '🔴 sin saber el móvil se enseña el fijo: puede no ser el destino');
});

test('SCRUM-1907b · 🔴 FAIL-CLOSED: sin nada que enseñar, la pieza dice que no y no pinta nada', async () => {
  const banco = cargarDashboard(RAIZ);
  const boton = banco.mk('button');
  banco.ctx.document.body.appendChild(boton);
  // Carrera con un plazo: una pieza que pinta y ESPERA (el defecto) no debe colgar la tanda, debe salir en rojo.
  const sale = await Promise.race([
    banco.ctx.confirmarEnvio({ que: 'presupuesto', canal: 'whatsapp', nombre: '', contacto: '', junto: boton }),
    new Promise((r) => setTimeout(() => r('se quedó esperando un clic'), 300)),
  ]);
  assert.equal(sale, false, '🔴 sin destinatario la confirmación deja pasar el envío');
  assert.equal(cajaDe(banco.ctx.document), null, '🔴 sin destinatario se pinta una confirmación');
});

// ───────────────────────────── ficha del presupuesto ─────────────────────────────

const PRESUPUESTO = (customer) => ({
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1,
  status: 'draft', total: '100.00', currency: 'EUR', payToken: 'tok1',
  lines: [{ concept: 'Punto de luz', qty: 2, price: 50, tax: 0.21 }],
  createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z',
  customer,
  merchant: { id: 7, name: 'QA 1907', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null },
  charge: null, invoices: [],
  decision: { acceptedAt: null, rejectedAt: null, decisionChannel: null, decisionComment: null, rejectionReason: null, paymentTerms: null, evidence: null },
  billingPlan: [], nextStage: null, hasCustomPlan: false,
  asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false,
  albaranOrigen: { elegible: false, jobId: null, motivo: 'sin_trabajo' },
});
// Lo que manda el servidor (`quoteAdmin.ts`): `phone` y el booleano; el móvil NO viaja.
const CLIENTE_PRESUPUESTO = { id: 3, name: 'Ana Ruiz', phone: FIJO, email: 'ana@ejemplo.invalid', notes: null, tieneNumeroDeContacto: true };

async function fichaPresupuesto() {
  const envios = [];
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() === 'POST' && ENVIOS.test(u)) {
      envios.push(u);
      return respuesta(200, { ok: true, sent: true });
    }
    return respuesta(200, /\/admin\/quotes\/1$/.test(u) ? PRESUPUESTO(CLIENTE_PRESUPUESTO) : []);
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.renderAppView = () => {};
  const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 SUELO: la ficha del presupuesto revienta: ${r.error && r.error.message}`);
  const boton = (texto) => {
    const b = todos(r.contenedor).filter((n) => n.tagName === 'BUTTON' && String(n.textContent || '').includes(texto));
    assert.equal(b.length, 1, `🔴 CIEGO: esperaba un «${texto}» y hay ${b.length}`);
    return b[0];
  };
  return { banco, doc: banco.ctx.document, envios, boton };
}

test('SCRUM-1907b · 🔴 presupuesto por WhatsApp: pulsar NO envía; enseña a quién (sin el fijo, que puede no ser el destino); Cancelar = 0; Enviar = 1', async () => {
  const f = await fichaPresupuesto();
  const b = f.boton('Enviar por WhatsApp');
  b.click();
  await respirar();
  assert.deepEqual(f.envios, [], `🔴 el clic envió sin confirmar: ${f.envios.join(', ')}`);
  const caja = cajaDe(f.doc);
  assert.ok(caja, '🔴 el clic no abrió la confirmación con el destinatario');
  assert.equal(fraseDe(caja), 'Vas a enviar el presupuesto por WhatsApp a Ana Ruiz.');
  assert.equal(b.hidden, true, '🔴 con la confirmación abierta el botón de origen sigue a mano: dos caminos a la vez');
  botonDe(caja, 'data-confirmar-envio-cancelar').click();
  await respirar();
  assert.deepEqual(f.envios, [], '🔴 «Cancelar» envió');
  assert.equal(cajaDe(f.doc), null, '🔴 «Cancelar» no quitó la confirmación');
  assert.equal(b.hidden, false, '🔴 tras «Cancelar» el botón no vuelve');
  b.click();
  await respirar();
  botonDe(cajaDe(f.doc), 'data-confirmar-envio-enviar').click();
  await respirar();
  assert.deepEqual(f.envios.map((u) => u.replace(/^.*\/admin/, '/admin')), ['/admin/quotes/1/send-whatsapp'], '🔴 «Enviar» no hizo UN envío');
});

test('SCRUM-1907b · 🔴 presupuesto por correo: la confirmación lleva el correo del cliente del documento, y solo «Enviar» envía', async () => {
  const f = await fichaPresupuesto();
  f.boton('Enviar por correo').click();
  await respirar();
  assert.deepEqual(f.envios, [], '🔴 el clic del correo envió sin confirmar');
  const caja = cajaDe(f.doc);
  assert.equal(fraseDe(caja), 'Vas a enviar el presupuesto por correo a Ana Ruiz · ana@ejemplo.invalid.');
  botonDe(caja, 'data-confirmar-envio-enviar').click();
  await respirar();
  assert.deepEqual(f.envios.map((u) => u.replace(/^.*\/admin/, '/admin')), ['/admin/quotes/1/send-email']);
});

// ───────────────────────────── ficha de la factura (SCRUM-2166) ─────────────────────────────

// Lo que manda el servidor (`invoiceAdmin.ts`): `phone` y si hay algún número; el móvil NO viaja, así que la
// frase lleva el nombre solo (L1b), como en el presupuesto. `fallo`: qué contesta el reenvío por WhatsApp.
async function fichaFactura({ fallo = null, name = 'Ana Ruiz' } = {}) {
  const envios = [];
  const FACTURA = {
    id: 7, number: 'F-7', status: 'pending', type: 'F1', total: 326.7, currency: 'EUR', createdAt: '2026-11-02T09:00:00.000Z', payToken: 'tok7',
    customer: { id: 31, name, phone: FIJO, email: 'ana@ejemplo.invalid', tieneNumeroDeContacto: true, notes: null },
    lines: [{ concept: 'Punto de luz', qty: 1, price: 270, tax: 0.21 }], rectifiedBy: [],
  };
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() === 'POST' && ENVIOS.test(u)) {
      envios.push(u.replace(/^.*\/admin/, '/admin'));
      if (/resend-whatsapp$/.test(u) && fallo === 'red') throw new Error('sin red');
      if (/resend-whatsapp$/.test(u) && fallo === 'servidor') return respuesta(200, { ok: true, sent: false, message: 'No salió' });
      return respuesta(200, { ok: true, sent: true });
    }
    return respuesta(200, /\/admin\/invoices\/7$/.test(u) ? FACTURA : []);
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.renderAppView = () => {};
  const r = await pintarVista(banco, 'renderInvoiceDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha de la factura revienta: ${r.error && r.error.message}`);
  const doc = banco.ctx.document;
  const busca = (texto) => [...new Set([...todos(r.contenedor), ...todos(doc.body)])].filter((n) => n.tagName === 'BUTTON' && String(n.textContent || '').includes(texto));
  const boton = (texto) => {
    // El recordatorio vive en el «⋯»: hay que abrirlo, como quien lo usa.
    if (!busca(texto).length) todos(r.contenedor).filter((n) => /overflow-trigger/.test(String(n.className))).forEach((n) => n.click());
    const b = busca(texto);
    assert.equal(b.length, 1, `🔴 CIEGO: esperaba un «${texto}» y hay ${b.length}`);
    return b[0];
  };
  return { doc, envios, boton };
}

const ENVIOS_DE_FACTURA = [
  ['Enviar por WhatsApp', 'Vas a enviar la factura por WhatsApp a Ana Ruiz.', '/admin/invoices/7/resend-whatsapp'],
  ['Enviar recordatorio de pago', 'Vas a enviar un recordatorio de pago por WhatsApp a Ana Ruiz.', '/admin/invoices/7/send-reminder'],
];
// SCRUM-1415: cada caso, con su nombre ESCRITO.
const casoPregunta = casosEscritos(ENVIOS_DE_FACTURA,
  ([rotulo]) => `SCRUM-2166 · 🔴 factura, «${rotulo}»: pulsar NO envía; enseña a quién; Cancelar = 0; Enviar = 1`,
  async ([rotulo, frase, ruta]) => {
    const f = await fichaFactura();
    const b = f.boton(rotulo);
    b.click();
    await respirar();
    assert.deepEqual(f.envios, [], `🔴 el clic envió sin preguntar: ${f.envios.join(', ')}`);
    const caja = cajaDe(f.doc);
    assert.ok(caja, '🔴 el clic no abrió la pregunta');
    assert.equal(fraseDe(caja), frase);
    botonDe(caja, 'data-confirmar-envio-cancelar').click();
    await respirar();
    assert.deepEqual(f.envios, [], '🔴 «Cancelar» envió');
    assert.equal(cajaDe(f.doc), null, '🔴 «Cancelar» no quitó la pregunta');
    assert.equal(b.disabled, false, '🔴 tras «Cancelar» el botón se queda apagado');
    assert.equal(b.textContent, rotulo, '🔴 tras «Cancelar» el botón cambió de rótulo');
    b.click();
    await respirar();
    botonDe(cajaDe(f.doc), 'data-confirmar-envio-enviar').click();
    await respirar();
    assert.deepEqual(f.envios, [ruta], '🔴 «Enviar» no hizo UN envío');
  });

const casoSinDestinatario = casosEscritos(ENVIOS_DE_FACTURA,
  ([rotulo]) => `SCRUM-2166 · 🔴 factura, «${rotulo}» sin saber a quién: no se envía`,
  async ([rotulo]) => {
    const f = await fichaFactura({ name: '' });
    f.boton(rotulo).click();
    await respirar();
    assert.equal(cajaDe(f.doc), null);
    assert.deepEqual(f.envios, [], '🔴 sin destinatario que enseñar, salió');
  });
test('SCRUM-2166 · 🔴 factura, «Enviar por WhatsApp»: pulsar NO envía; enseña a quién; Cancelar = 0; Enviar = 1', casoPregunta(0));
test('SCRUM-2166 · 🔴 factura, «Enviar recordatorio de pago»: pulsar NO envía; enseña a quién; Cancelar = 0; Enviar = 1', casoPregunta(1));
casoPregunta.todos();
test('SCRUM-2166 · 🔴 factura, «Enviar por WhatsApp» sin saber a quién: no se envía', casoSinDestinatario(0));
test('SCRUM-2166 · 🔴 factura, «Enviar recordatorio de pago» sin saber a quién: no se envía', casoSinDestinatario(1));
casoSinDestinatario.todos();

const casoRespaldo = casosEscritos(['servidor', 'red'],
  (fallo) => `SCRUM-2166 · 🔴 factura, el WhatsApp no sale (${fallo}): el correo de respaldo también pregunta`,
  async (fallo) => {
    const f = await fichaFactura({ fallo });
    f.boton('Enviar por WhatsApp').click();
    await respirar();
    botonDe(cajaDe(f.doc), 'data-confirmar-envio-enviar').click();
    await respirar();
    assert.deepEqual(f.envios, ['/admin/invoices/7/resend-whatsapp']);
    f.boton('Enviar por email').click();
    await respirar();
    assert.equal(f.envios.length, 1, '🔴 el correo de respaldo salió sin preguntar');
    assert.equal(fraseDe(cajaDe(f.doc)), 'Vas a enviar la factura por correo a Ana Ruiz · ana@ejemplo.invalid.');
    botonDe(cajaDe(f.doc), 'data-confirmar-envio-enviar').click();
    await respirar();
    assert.deepEqual(f.envios, ['/admin/invoices/7/resend-whatsapp', '/admin/invoices/7/send-email']);
  });
test('SCRUM-2166 · 🔴 factura, el WhatsApp no sale (servidor): el correo de respaldo también pregunta', casoRespaldo(0));
test('SCRUM-2166 · 🔴 factura, el WhatsApp no sale (red): el correo de respaldo también pregunta', casoRespaldo(1));
casoRespaldo.todos();

// ───────────────────────────── la hoja de «presupuesto creado» ─────────────────────────────

// `openQuoteModal` vive DENTRO de `renderQuotesView`: se llega por el camino real —elegir cliente y
// «Generar»—, como SCRUM-1785. El cliente de la hoja sale del detalle que la vista pide tras crear
// (`GET /admin/quotes/:id`), que es lo que manda el servidor: sin el móvil (`quoteAdmin.ts`).
async function hojaCreado({ conDetalle = true } = {}) {
  const envios = [];
  const CLIENTE = { id: 5, name: 'Ana Ruiz', phone: FIJO, email: 'ana@ejemplo.invalid' };
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    const metodo = String(opts.method || 'GET').toUpperCase();
    let cuerpo = {};
    if (metodo === 'POST' && ENVIOS.test(u)) { envios.push(u); cuerpo = { ok: true, sent: true }; }
    else if (/\/admin\/customers/.test(u)) cuerpo = [CLIENTE];
    else if (/\/admin\/merchant$/.test(u)) cuerpo = { id: 1, name: 'Taller', defaultCurrency: 'EUR', clausulasPresupuesto: [] };
    else if (/\/quote\/create/.test(u) && metodo === 'POST') cuerpo = { id: 99, number: 'P-2026-0003', status: 'draft' };
    else if (/\/admin\/quotes\/\d+$/.test(u)) {
      if (!conDetalle) return respuesta(500, { error: 'internal_error' });
      cuerpo = { id: 99, pdfUrl: '/pdf/99.pdf', customer: { id: 5, name: 'Ana Ruiz', phone: FIJO, email: 'ana@ejemplo.invalid', tieneNumeroDeContacto: true } };
    }
    return respuesta(200, cuerpo);
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  banco.ctx.appMerchantId = 1;
  banco.ctx.renderAppView = () => {};
  const r = await pintarVista(banco, 'renderQuotesView', { name: 'x', currency: 'EUR', lines: [{ concept: 'Bajante', qty: 1, price: 80 }] });
  assert.equal(r.error, null, `🔴 SUELO: la vista de presupuestos no monta: ${r.error && r.error.message}`);
  await new Promise((res) => setTimeout(res, 0));
  const sel = todos(r.contenedor).find((x) => x.tagName === 'SELECT' && x.name === 'customer_id');
  assert.ok(sel, '🔴 CIEGO: no se encuentra el selector de cliente');
  sel.value = '5';
  sel.disparar('change');
  const generar = todos(r.contenedor).find((x) => x.tagName === 'BUTTON' && /^Generar/.test(String(x.textContent || '')));
  assert.ok(generar, '🔴 CIEGO: la pantalla no tiene «Generar»');
  generar.disparar('click');
  await respirar(80);
  const boton = (texto) => todos(banco.ctx.document.body).find((n) => n.tagName === 'BUTTON' && String(n.textContent || '').trim() === texto) || null;
  assert.ok(boton('Enviar por WhatsApp'), '🔴 CIEGO: tras «Generar» no se abrió la hoja con «Enviar por WhatsApp»');
  return { banco, doc: banco.ctx.document, envios, boton };
}

test('SCRUM-1907b · 🔴 hoja de «presupuesto creado»: WhatsApp y correo piden confirmación con el cliente del presupuesto', async () => {
  const h = await hojaCreado();
  const wa = h.boton('Enviar por WhatsApp');
  wa.click();
  await respirar();
  assert.deepEqual(h.envios, [], '🔴 el WhatsApp de la hoja salió sin confirmar');
  assert.equal(fraseDe(cajaDe(h.doc)), 'Vas a enviar el presupuesto por WhatsApp a Ana Ruiz.');
  botonDe(cajaDe(h.doc), 'data-confirmar-envio-cancelar').click();
  await respirar();
  h.boton('✉ Enviar por email').click();
  await respirar();
  assert.deepEqual(h.envios, [], '🔴 el correo de la hoja salió sin confirmar');
  assert.equal(fraseDe(cajaDe(h.doc)), 'Vas a enviar el presupuesto por correo a Ana Ruiz · ana@ejemplo.invalid.');
});

test('SCRUM-1907b · 🔴 hoja de «presupuesto creado» SIN el cliente (el detalle no llegó): no se envía', async () => {
  const h = await hojaCreado({ conDetalle: false });
  h.boton('Enviar por WhatsApp').click();
  await respirar();
  assert.equal(cajaDe(h.doc), null);
  assert.deepEqual(h.envios, [], '🔴 sin saber a quién, el WhatsApp salió');
});

// ───────────────────────────── el presupuesto rápido ─────────────────────────────

function rapido() {
  const hecho = { envios: [], presupuestos: 0, vistas: [] };
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    const metodo = String(opts.method || 'GET').toUpperCase();
    if (metodo === 'GET') return respuesta(200, []);
    if (/\/admin\/customers$/.test(u)) return respuesta(201, { id: 901, name: 'Luis Gil', phone: FIJO });
    if (/\/quote\/create$/.test(u)) { hecho.presupuestos++; return respuesta(201, { id: 77, status: 'draft' }); }
    if (ENVIOS.test(u)) { hecho.envios.push(u); return respuesta(200, { ok: true, sent: true }); }
    return respuesta(200, {});
  };
  const { ctx } = cargarDashboard(RAIZ, { red: { fetch } });
  ctx.appMerchantId = 46;
  ctx.renderAppView = (v, d) => hecho.vistas.push([v, d && d.quoteId]);
  ctx.showToast = () => {};
  ctx.openQuickQuoteModal();
  const $ = (id) => ctx.document.getElementById(id);
  assert.ok($('qq-send'), '🔴 CIEGO: el modal del presupuesto rápido no se pintó');
  const e = vm.runInContext('qqState', ctx);
  e.customerName = 'Luis Gil';
  e.customerId = null;
  if ($('qq-customer-phone')) $('qq-customer-phone').value = FIJO;
  e.products = [{ concept: 'Punto de luz', qty: 1, price: 50 }];
  return { ctx, hecho, doc: ctx.document };
}

test('SCRUM-1907b · 🔴 presupuesto rápido: se CREA, pero el WhatsApp espera a la confirmación con el cliente y su teléfono', async () => {
  const q = rapido();
  q.ctx.submitQuickQuote(); // no se espera: queda parado en la confirmación
  await respirar(80);
  assert.equal(q.hecho.presupuestos, 1, '🔴 CIEGO: no llegó a crear el presupuesto');
  assert.deepEqual(q.hecho.envios, [], '🔴 el presupuesto rápido envió el WhatsApp sin confirmar');
  const caja = cajaDe(q.doc);
  assert.equal(fraseDe(caja), `Vas a enviar el presupuesto por WhatsApp a Luis Gil · ${FIJO}.`);
  botonDe(caja, 'data-confirmar-envio-enviar').click();
  await respirar(80);
  assert.equal(q.hecho.envios.length, 1, '🔴 «Enviar» no envió');
});

test('SCRUM-1907b · 🔴 presupuesto rápido, «Cancelar»: queda guardado, NO se envía y se abre su ficha', async () => {
  const q = rapido();
  q.ctx.submitQuickQuote();
  await respirar(80);
  botonDe(cajaDe(q.doc), 'data-confirmar-envio-cancelar').click();
  await respirar(80);
  await new Promise((r) => setTimeout(r, 450)); // la ficha se abre a los 400 ms, como en el caso de aprobación
  assert.deepEqual(q.hecho.envios, [], '🔴 «Cancelar» envió');
  assert.equal(q.hecho.presupuestos, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(q.hecho.vistas)), [['quotes-detail', 77]], '🔴 tras cancelar no se abre la ficha del presupuesto guardado');
});

// ───────────────────────────── ficha del trabajo ─────────────────────────────

function fichaTrabajo(job) {
  const envios = [];
  const banco = cargarDashboard(RAIZ);
  banco.ctx.apiRequest = async (u, o = {}) => {
    const url = String(u);
    if (String(o.method || 'GET').toUpperCase() === 'POST' && ENVIOS.test(url)) { envios.push(url); return { ok: true, sent: true, amount: 100, currency: 'EUR', whatsapp: { sent: true } }; }
    if (/\/admin\/team/.test(url)) return [];
    if (/\/admin\/merchant/.test(url)) return { name: 'Taller' };
    if (/\/admin\/partes/.test(url)) return { partes: [] };
    if (/gastos/.test(url)) return [];
    return job;
  };
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appModoEmision = 'fiscal';
  return { banco, envios };
}
const TRABAJO = {
  id: 42, status: 'terminado', createdAt: '2026-09-01T09:00:00Z', titulo: 'Reparación caldera',
  customer: { id: 5, name: 'Ana Ruiz', phone: FIJO, mobile: MOVIL },
  asignados: [], operario: null, albaranes: [], gastos: [], notes: null, quote: { currency: 'EUR', total: 500 },
  direccion: null, invoices: [], totalAceptado: 500, totalCobrado: 0,
  remaining: { amount: 100, currency: 'EUR' }, pendingStagesCount: 0, nextStage: null, hasCustomPlan: false,
  scheduledAt: '2026-09-02T09:00:00Z',
};

test('SCRUM-1907b · 🔴 «Cobrar el resto» (manda un WhatsApp sin decirlo): confirma con el cliente y su MÓVIL antes del POST', async () => {
  const t = fichaTrabajo(TRABAJO);
  const r = await pintarVista(t.banco, 'renderJobDetailView');
  assert.equal(r.error, null, `🔴 SUELO: la ficha del trabajo no monta (${r.error && r.error.message})`);
  const cta = todos(r.contenedor).find((n) => n.dataset && n.dataset.accion === 'cta');
  assert.ok(cta && /Cobrar el resto/.test(String(cta.textContent)), `🔴 CIEGO: el CTA no es «Cobrar el resto» (${cta && cta.textContent})`);
  cta.click();
  await respirar();
  assert.deepEqual(t.envios, [], '🔴 «Cobrar el resto» envió sin confirmar');
  const caja = cajaDe(t.banco.ctx.document);
  assert.equal(fraseDe(caja), `Vas a enviar la petición de cobro por WhatsApp a Ana Ruiz · ${MOVIL}.`);
  botonDe(caja, 'data-confirmar-envio-enviar').click();
  await respirar();
  assert.deepEqual(t.envios, ['/admin/jobs/42/collect-rest'], '🔴 «Enviar» no hizo UN cobro');
});

test('SCRUM-1907b · 🔴 ⑦ «Entregar y enviar a firmar»: bajo la frase firmada, A QUIÉN sale el albarán', async () => {
  const t = fichaTrabajo({ ...TRABAJO, status: 'en_curso', remaining: null });
  const r = await pintarVista(t.banco, 'renderJobDetailView');
  assert.equal(r.error, null, `🔴 SUELO: la ficha del trabajo no monta (${r.error && r.error.message})`);
  const doc = t.banco.ctx.document;
  const nuevo = [...doc.querySelectorAll('button')].find((b) => String(b.textContent).trim() === '+ Nuevo albarán');
  assert.ok(nuevo, '🔴 CIEGO: no encuentro «+ Nuevo albarán»');
  await Promise.all(((nuevo._oyentes && nuevo._oyentes.click) || []).map((fn) => fn.call(nuevo, { type: 'click', target: nuevo, preventDefault() {}, stopPropagation() {} })));
  const box = doc.getElementById('alb-confirmar-entrega');
  assert.ok(box, '🔴 CIEGO: la hoja de alta no lleva la confirmación de «Entregar y enviar a firmar»');
  const textos = todos(box).filter((x) => x.tagName === 'P').map((x) => String(x.textContent));
  assert.equal(textos[0], 'Esto emite el albarán —los datos del cliente quedan fijos en el documento— y lo envía a firmar por WhatsApp.', '🔴 se tocó la frase firmada de SCRUM-993');
  assert.equal(textos[1], `Vas a enviar el albarán para que lo firme por WhatsApp a Ana Ruiz · ${MOVIL}.`, '🔴 la confirmación no dice a quién sale el albarán');
});

// Catálogo del meta-guard (SCRUM-1387): cada pieza de la cura, quitada, tumba el caso que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "      if (!confirmado) return;\n      btnSend.disabled = true;",
    a: '      btnSend.disabled = true;',
    cae: 'SCRUM-1907b · 🔴 presupuesto por WhatsApp: pulsar NO envía; enseña a quién (sin el fijo, que puede no ser el destino); Cancelar = 0; Enviar = 1',
  },
  {
    fichero: 'public/dashboard/js/confirmarEnvio.js',
    de: "  if (!cliente || typeof cliente !== 'object' || !('mobile' in cliente)) return '';",
    a: "  if (!cliente || typeof cliente !== 'object') return '';",
    cae: 'SCRUM-1907b · 🔴 el número del WhatsApp: el MÓVIL manda; y sin el campo `mobile` la pantalla no lo sabe ("")',
  },
  {
    fichero: 'public/dashboard/js/confirmarEnvio.js',
    de: '  if (!nombre && !contacto) return null;',
    a: '',
    cae: 'SCRUM-1907b · 🔴 FAIL-CLOSED: sin nada que enseñar, la pieza dice que no y no pinta nada',
  },
  {
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: "const ENVIO_DEL_CTA = Object.freeze({ cobrar: 'cobro', recordar: 'recordatorio', firmar: 'albaranAFirmar' });",
    a: "const ENVIO_DEL_CTA = Object.freeze({ recordar: 'recordatorio', firmar: 'albaranAFirmar' });",
    cae: 'SCRUM-1907b · 🔴 «Cobrar el resto» (manda un WhatsApp sin decirlo): confirma con el cliente y su MÓVIL antes del POST',
  },
  {
    fichero: 'public/dashboard/js/homeView.js',
    de: "typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({\n      que: 'presupuesto', canal: 'whatsapp', nombre: customerName,",
    a: "true || ({\n      que: 'presupuesto', canal: 'whatsapp', nombre: customerName,",
    cae: 'SCRUM-1907b · 🔴 presupuesto rápido: se CREA, pero el WhatsApp espera a la confirmación con el cliente y su teléfono',
  },
  {
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: "que: 'factura', canal: 'whatsapp', nombre: cli.name,",
    a: "que: 'albaran', canal: 'whatsapp', nombre: cli.name,",
    cae: 'SCRUM-2166 · 🔴 factura, «Enviar por WhatsApp»: pulsar NO envía; enseña a quién; Cancelar = 0; Enviar = 1',
  },
  {
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: "if (!seguirRecordatorio) return;",
    a: '',
    cae: 'SCRUM-2166 · 🔴 factura, «Enviar recordatorio de pago» sin saber a quién: no se envía',
  },
  {
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: "confirmarCorreo: correoDeRespaldo, // tras el fallo del servidor",
    a: '',
    cae: 'SCRUM-2166 · 🔴 factura, el WhatsApp no sale (servidor): el correo de respaldo también pregunta',
  },
  {
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: "confirmarCorreo: correoDeRespaldo, // tras el fallo de red",
    a: '',
    cae: 'SCRUM-2166 · 🔴 factura, el WhatsApp no sale (red): el correo de respaldo también pregunta',
  },
];
