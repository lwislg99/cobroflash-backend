// tests/scrum2190m-la-ficha-no-reclama-la-rectificada.test.mjs — SCRUM-2190m (S2)
//
// LA VÍCTIMA: el cliente al que se le reclama una factura que ya se anuló entera con una rectificativa. La ficha
// del trabajo ya no ofrece su enlace (2190g); la ficha de la FACTURA seguía ofreciendo recordarla, reenviarla por
// WhatsApp y marcarla como cobrada, con `rectificadaPorElTotal` en la respuesta (2190j).
//
// SE QUEDAN «Cancelar cobro» y «Cobrar por Bizum» (SCRUM-2190 c.24806): cancelar es lo que hay que hacer, y un
// Bizum que YA entró se tiene que poder apuntar.
//
// La vista REAL en el banco, con el «⋯» abierto. QUÉ NO MIDE: que el servidor mande el campo (scrum2190j) ni que
// rechace el recordatorio, el reenvío y el cobro (2190c, 2190d, 2190i).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La marca deja de mirarse.
    fichero: 'public/dashboard/js/invoiceAccion.js',
    de: 'if (yaNoSeReclama(invoice) && NO_SI_YA_NO_SE_DEBE.includes(id)) return',
    a: 'if (false) return',
    cae: 'SCRUM-2190m · ① 🔴 la rectificada por el total no ofrece recordar, reenviar ni marcar como cobrada',
  },
  { // Se esconde a cualquiera que tenga una rectificativa, también a la parcial, que se sigue debiendo.
    fichero: 'public/dashboard/js/invoiceAccion.js',
    de: 'return Boolean(invoice && invoice.rectificadaPorElTotal);',
    a: 'return Boolean(invoice && (invoice.rectifiedBy || []).length);',
    cae: 'SCRUM-2190m · ② la normal y la rectificada EN PARTE ofrecen lo de siempre',
  },
  { // Se pasa de frenada: esconde también el Bizum que ya entró.
    fichero: 'public/dashboard/js/invoiceAccion.js',
    de: "['btnReminder', 'btnWhatsApp', 'btnTogglePaid']",
    a: "['btnReminder', 'btnWhatsApp', 'btnTogglePaid', 'btnBizum']",
    cae: 'SCRUM-2190m · ③ con Bizum encendido, el Bizum recibido se sigue pudiendo apuntar',
  },
  { // Sin teléfono, el WhatsApp vuelve a entrar por el aviso, que no pregunta al registro.
    fichero: 'public/dashboard/js/invoiceAccion.js',
    de: 'if (yaNoSeReclama(invoice)) return false;',
    a: 'if (false) return false;',
    cae: 'SCRUM-2190m · ④ 🔴 sin teléfono tampoco: ni el WhatsApp apagado ni el aviso que pide el número',
  },
];

const R1_ENTERA = { id: 8, number: 'F-2026-0007R', type: 'R1', total: -133.1 };
const R1_PARCIAL = { ...R1_ENTERA, total: -50 };
const RECTIFICADA = { rectifiedBy: [R1_ENTERA], rectificadaPorElTotal: true };
const PARCIAL = { rectifiedBy: [R1_PARCIAL], rectificadaPorElTotal: false };
const NORMAL = { rectifiedBy: [], rectificadaPorElTotal: false };

const CON_TELEFONO = { id: 1, name: 'ZZCLIENTE', phone: '34000000001', email: 'zz@ejemplo.test', tieneNumeroDeContacto: true };
const SIN_TELEFONO = { ...CON_TELEFONO, phone: null, tieneNumeroDeContacto: false };

/** Los rótulos de los botones de «Acciones» (y del «⋯», abierto), y cuántos avisos de «falta el teléfono» hay. */
async function ficha(cambios, { customer = CON_TELEFONO, bizum = false, status = 'pending' } = {}) {
  const factura = {
    id: 7, number: 'F-2026-0007', status, type: 'F1', total: 133.1, currency: 'EUR', createdAt: '2026-11-02T09:00:00.000Z',
    paidAt: null, chargeId: 55, estadoDelCobro: 'pending', payToken: 'tok', customer,
    lines: [{ concept: 'ZZCONCEPTO', qty: 1, price: 110, tax: 0.21 }], ...cambios,
  };
  const banco = cargarDashboard(RAIZ);
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.appBizumManualEnabled = bizum;
  banco.ctx.fetch = async (u) => ({ ok: true, json: async () => (/\/admin\/invoices\/7$/.test(String(u)) ? factura : []) });
  banco.ctx.apiRequest = async () => [];
  const r = await pintarVista(banco, 'renderInvoiceDetailView', 7);
  assert.equal(r.error, null, `🔴 CIEGO: la ficha revienta: ${r.error && r.error.message}`);
  const mas = todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && n.textContent === '⋯');
  if (mas) await mas.click();
  const nodos = [...new Set([...todos(r.contenedor), ...todos(banco.ctx.document.body)])];
  const rotulos = nodos.filter((n) => n.tagName === 'BUTTON').map((b) => String(b.textContent || '').trim());
  assert.ok(rotulos.includes('Descargar PDF'), `🔴 CIEGO: no están las acciones: ${rotulos.join(' | ')}`);
  return { rotulos, avisos: nodos.filter((n) => String(n.className || '').split(/\s+/).includes('detail-falta')).length };
}

const RECLAMAN = ['Enviar por WhatsApp', 'Enviar recordatorio de pago', 'Marcar como cobrada'];
const queReclaman = (rotulos) => RECLAMAN.filter((r) => rotulos.includes(r));

test('SCRUM-2190m · ① 🔴 la rectificada por el total no ofrece recordar, reenviar ni marcar como cobrada', async () => {
  for (const status of ['pending', 'expired']) {
    const { rotulos } = await ficha(RECTIFICADA, { status });
    assert.deepEqual(queReclaman(rotulos), [], status);
    assert.ok(rotulos.includes('Cancelar cobro'), `🔴 ${status}: se ha escondido de más: falta «Cancelar cobro»`);
  }
});

test('SCRUM-2190m · ② la normal y la rectificada EN PARTE ofrecen lo de siempre', async () => {
  for (const [caso, cambios] of [['normal', NORMAL], ['en parte', PARCIAL], ['sin el campo', { rectifiedBy: [] }]]) {
    const { rotulos } = await ficha(cambios);
    assert.deepEqual(queReclaman(rotulos), RECLAMAN, caso);
    assert.ok(rotulos.includes('Cancelar cobro'), caso);
  }
});

test('SCRUM-2190m · ③ con Bizum encendido, el Bizum recibido se sigue pudiendo apuntar', async () => {
  const { rotulos } = await ficha(RECTIFICADA, { bizum: true });
  assert.ok(rotulos.includes('Cobrar por Bizum'), rotulos.join(' | '));
  assert.ok(rotulos.includes('Cancelar cobro'), rotulos.join(' | '));
  assert.deepEqual(queReclaman(rotulos), []);
});

test('SCRUM-2190m · ④ 🔴 sin teléfono tampoco: ni el WhatsApp apagado ni el aviso que pide el número', async () => {
  const conCorreo = await ficha(NORMAL, { customer: SIN_TELEFONO });
  assert.equal(conCorreo.avisos, 1, '🔴 SUELO: en la normal sin teléfono ya no sale el aviso');
  assert.ok(conCorreo.rotulos.includes('Enviar por WhatsApp'), '🔴 SUELO: en la normal el aviso ya no lleva el botón');
  for (const customer of [SIN_TELEFONO, { ...SIN_TELEFONO, email: null }]) {
    const { rotulos, avisos } = await ficha(RECTIFICADA, { customer });
    assert.deepEqual([queReclaman(rotulos), avisos], [[], 0]);
  }
});
