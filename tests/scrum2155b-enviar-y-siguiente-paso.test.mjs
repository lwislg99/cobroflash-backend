// tests/scrum2155b-enviar-y-siguiente-paso.test.mjs — SCRUM-2155 ②
//
// Sin teléfono, la factura solo ofrecía un botón apagado y el porqué en el `title`: en un móvil, nada. Y un
// presupuesto rechazado, caducado o pendiente de aprobar no decía qué hacer después. Vistas REALES, con el banco.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/invoiceAccion.js', de: "alReves[id] && !c['cliente-con-telefono'] && c['cliente-con-correo'] ? alReves[id] : id", a: 'id',
    cae: 'SCRUM-2155 · factura sin teléfono y con correo: «Enviar por correo» a la vista, con el motivo escrito' },
  { fichero: 'public/dashboard/js/invoiceAccion.js', de: "typeof c.tieneNumeroDeContacto === 'boolean' ? c.tieneNumeroDeContacto : !!c.phone", a: '!!c.phone',
    cae: 'SCRUM-2155 · factura de un cliente que solo tiene móvil: se puede enviar por WhatsApp y no se dice que falte' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: '      if (!confirmado) return;\n      btnEmail.disabled = true;', a: '      btnEmail.disabled = true;',
    cae: 'SCRUM-2155 · el correo de la factura no sale sin confirmar, y confirmado sale UNA vez' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (esPrimaria('btnDuplicar')) {", a: 'if (false) {',
    cae: 'SCRUM-2155 · presupuesto rechazado o caducado: el siguiente paso es «Duplicar», y sale una sola vez' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "esPrimaria('btnAprobar') && window.appUserRole === 'admin'", a: "esPrimaria('btnAprobar')",
    cae: 'SCRUM-2155 · pendiente de aprobación: «Aprobar» solo para el administrador, y llama a su ruta' },
];

const limpio = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const texto = (n) => limpio([n.textContent || '', ...(n.hijos || []).map(texto)].join(' '));
const conClase = (nodos, c) => nodos.filter((n) => String(n.className || '').split(/\s+/).includes(c));
const botones = (nodos) => nodos.filter((n) => n.tagName === 'BUTTON');
const rotulos = (nodos) => botones(nodos).map((b) => limpio(b.textContent || b.innerHTML));
const boton = (nodos, t) => botones(nodos).find((b) => limpio(b.textContent || b.innerHTML) === t);
const aviso = (nodos) => conClase(nodos, 'detail-falta').map(texto).join(' ');
const espera = () => new Promise((r) => setTimeout(r, 5));

const SIN_TELEFONO = 'El cliente no tiene teléfono de WhatsApp configurado.';
const SIN_NADA = 'El cliente no tiene teléfono ni correo guardados. Sin uno de los dos no se puede enviar desde YaQu.';
const CORREO = 'zz@ejemplo.test';

async function factura(customer, cambios = {}, respuesta = { ok: true, sent: true }) {
  const f = { id: 7, number: 'F-7', status: 'pending', type: 'F1', total: 326.7, currency: 'EUR', createdAt: '2026-11-02T09:00:00.000Z',
    customer: { id: 31, name: 'ZZCLIENTE', phone: null, email: null, tieneNumeroDeContacto: false, ...customer },
    lines: [{ concept: 'ZZ', qty: 1, price: 270, tax: 0.21 }], rectifiedBy: [], ...cambios };
  const banco = cargarDashboard(RAIZ);
  const envios = [];
  const vistas = [];
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.renderAppView = (v) => vistas.push([v, banco.ctx.appState && banco.ctx.appState.customerId360]);
  banco.ctx.fetch = async (u, o) => {
    if (o && o.method === 'POST') { envios.push(String(u)); return { ok: true, json: async () => respuesta }; }
    return { ok: true, json: async () => (/\/admin\/invoices\/7$/.test(String(u)) ? f : []) };
  };
  banco.ctx.apiRequest = async () => [];
  const r = await pintarVista(banco, 'renderInvoiceDetailView', 7);
  assert.equal(r.error, null, `🔴 la ficha de factura revienta: ${r.error && r.error.message}`);
  const nodos = () => todos(r.contenedor);
  assert.ok(boton(nodos(), 'Descargar PDF'), '🔴 CIEGO: no veo la barra de acciones.');
  return { nodos, envios, vistas };
}

async function presupuesto(status, { customer = {}, rol = 'admin' } = {}) {
  const q = { id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status, total: '326.70', currency: 'EUR', payToken: 't',
    lines: [{ concept: 'ZZ', qty: 1, price: 270, tax: 0.21 }], createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z',
    customer: { id: 3, name: 'Ana Ruiz', phone: '34000000001', email: CORREO, tieneNumeroDeContacto: true, ...customer },
    merchant: { id: 7, name: 'QA', defaultCurrency: 'EUR' }, charge: null, invoices: [], decision: { paymentTerms: 'FIFTY_FIFTY' }, billingPlan: [], nextStage: null,
    hasCustomPlan: false, asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false, albaranOrigen: { elegible: false } };
  const banco = cargarDashboard(RAIZ, { datos: (u) => (/\/admin\/quotes\/1$/.test(String(u)) ? q : []) });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.appUserRole = rol;
  banco.ctx.renderAppView = () => {};
  const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 la ficha de presupuesto revienta: ${r.error && r.error.message}`);
  const nodos = todos(r.contenedor);
  assert.ok(rotulos(nodos).includes('← Volver'), '🔴 CIEGO: no veo la cabecera.');
  const bloque = conClase(nodos, 'detail-next');
  return { nodos, banco, siguiente: bloque.length ? rotulos(todos(bloque[0])) : null };
}

test('SCRUM-2155 · factura sin teléfono y con correo: «Enviar por correo» a la vista, con el motivo escrito', async () => {
  for (const status of ['pending', 'paid']) {
    const f = await factura({ email: CORREO }, { status });
    const b = boton(f.nodos(), 'Enviar por correo');
    assert.ok(b && !b.disabled, `🔴 ${status}: no se ofrece el correo`);
    assert.match(b.className, /btn-secondary/, `🔴 ${status}: está escondido en el «⋮»`);
    const wa = boton(f.nodos(), 'Enviar por WhatsApp');
    assert.ok(wa && wa.disabled, `🔴 ${status}: el WhatsApp apagado ha desaparecido o se puede pulsar`);
    const caja = conClase(f.nodos(), 'detail-falta')[0];
    assert.ok(todos(caja).includes(wa), `🔴 ${status}: el WhatsApp apagado no está junto a su motivo`);
    assert.ok(aviso(f.nodos()).includes(SIN_TELEFONO), aviso(f.nodos()));
  }
});

test('SCRUM-2155 · factura sin teléfono ni correo: se dice, y «Añadir teléfono» abre la ficha de ESE cliente', async () => {
  const f = await factura({});
  assert.equal(rotulos(f.nodos()).includes('Enviar por correo'), false);
  assert.ok(aviso(f.nodos()).startsWith(SIN_NADA), aviso(f.nodos()));
  boton(f.nodos(), 'Añadir teléfono').click();
  assert.deepEqual(f.vistas, [['customer-360', 31]]);
});

test('SCRUM-2155 · factura de un cliente que solo tiene móvil: se puede enviar por WhatsApp y no se dice que falte', async () => {
  const f = await factura({ tieneNumeroDeContacto: true });
  const b = boton(f.nodos(), 'Enviar por WhatsApp');
  assert.ok(b && !b.disabled);
  assert.equal(aviso(f.nodos()), '');
});

test('SCRUM-2155 · en una anulada o una rectificativa no se ofrece enviar ni se pide el teléfono', async () => {
  for (const cambios of [{ status: 'annulled' }, { type: 'R1', status: 'paid' }]) {
    const f = await factura({ email: CORREO }, cambios);
    assert.equal(rotulos(f.nodos()).includes('Enviar por correo'), false);
    assert.equal(aviso(f.nodos()), '');
  }
});

test('SCRUM-2155 · el correo de la factura no sale sin confirmar, y confirmado sale UNA vez', async () => {
  const f = await factura({ email: CORREO });
  boton(f.nodos(), 'Enviar por correo').click();
  await espera();
  assert.deepEqual(f.envios, [], '🔴 ha salido sin confirmar');
  boton(f.nodos(), 'Cancelar').click();
  await espera();
  assert.deepEqual(f.envios, [], '🔴 ha salido al cancelar');
  boton(f.nodos(), 'Enviar por correo').click();
  await espera();
  const si = boton(f.nodos(), 'Enviar');
  si.click();
  si.click();
  await espera();
  assert.deepEqual(f.envios, ['/admin/invoices/7/send-email']);
});

test('SCRUM-2155 · si el correo falla (200 con sent:false) se dice, y no se da por enviado', async () => {
  const f = await factura({ email: CORREO }, {}, { ok: true, sent: false, message: 'ZZMOTIVO' });
  boton(f.nodos(), 'Enviar por correo').click();
  await espera();
  boton(f.nodos(), 'Enviar').click();
  await espera();
  const caja = conClase(f.nodos(), 'alert').map(texto);
  assert.ok(caja.includes('ZZMOTIVO'), `🔴 no se dice que ha fallado: ${caja.join('|')}`);
  assert.equal(boton(f.nodos(), 'Enviar por correo').disabled, false, '🔴 no se puede reintentar');
});

test('SCRUM-2155 · presupuesto en borrador sin teléfono: el correo es la primaria y el motivo está escrito', async () => {
  const p = await presupuesto('draft', { customer: { phone: null, tieneNumeroDeContacto: false } });
  assert.equal(boton(p.nodos, '✉️ Enviar por correo').className, 'btn-primary');
  assert.ok(aviso(p.nodos).startsWith(SIN_TELEFONO));
  const con = await presupuesto('draft');
  assert.equal(aviso(con.nodos), '');
  assert.equal(boton(con.nodos, '📤 Enviar por WhatsApp').className, 'btn-primary');
});

test('SCRUM-2155 · presupuesto rechazado o caducado: el siguiente paso es «Duplicar», y sale una sola vez', async () => {
  for (const st of ['rejected', 'expired']) {
    const p = await presupuesto(st);
    assert.deepEqual(p.siguiente, ['⎘ Duplicar'], st);
    assert.equal(rotulos(p.nodos).filter((t) => /Duplicar/.test(t)).length, 1, `🔴 ${st}: «Duplicar» dos veces`);
  }
  assert.ok(rotulos((await presupuesto('sent')).nodos).includes('⎘ Duplicar'), '🔴 en los demás estados ha desaparecido');
});

test('SCRUM-2155 · pendiente de aprobación: «Aprobar» solo para el administrador, y llama a su ruta', async () => {
  const p = await presupuesto('pending_approval');
  assert.deepEqual(p.siguiente, ['Aprobar']);
  const rutas = [];
  p.banco.ctx.apiRequest = async (u, o) => { rutas.push([u, o && o.method]); return {}; };
  boton(p.nodos, 'Aprobar').click();
  await espera();
  assert.deepEqual(rutas.find((r) => r[1] === 'POST'), ['/admin/quotes/1/approve', 'POST']);
  assert.equal((await presupuesto('pending_approval', { rol: 'technician' })).siguiente, null);
});

test('SCRUM-2155 · la cabecera y los botones largos del presupuesto bajan de línea a 390', async () => {
  const p = await presupuesto('rejected');
  const grupo = conClase(p.nodos, 'detail-head-acciones');
  assert.equal(grupo.length, 1);
  assert.ok(rotulos(todos(grupo[0])).includes('← Volver'));
  const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8');
  assert.match(css, /\.detail-head-acciones \{[^}]*flex-wrap: wrap/);
  assert.match(css, /\.presupuesto-ficha \.btn-primary \{ white-space: normal; max-width: 100%; \}/);
});
