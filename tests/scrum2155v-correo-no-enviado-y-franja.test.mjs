// tests/scrum2155v-correo-no-enviado-y-franja.test.mjs — SCRUM-2155
//
// Dos dudas del QA en yaqu.app. Con un correo que rebotó y un reintento que ni salió, la ficha decía
// «Correo: No enviado» y a la vez daba «Enviada» por hecha. Y entre la cabecera y «Estado» había una franja
// vacía: la caja de confirmar «Eliminar presupuesto», con relleno de sección y sin nada a la vista.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bancoDePrisma } from './_banco-camino-real.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '|| correoNoSalio ', a: '',
    cae: 'SCRUM-2155 · rebotado y el reintento no salió: «Enviada» no se da por hecha' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'eliminarBox.hidden = confirmar.hidden;', a: '',
    cae: 'SCRUM-2155 · la caja de confirmar «Eliminar» no ocupa sitio hasta que se pide' },
];

const PRESUPUESTO = Object.freeze({
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1,
  status: 'sent', total: '326.70', currency: 'EUR', payToken: 'tok1',
  lines: [{ concept: 'Punto de luz', qty: 1, price: 270, tax: 0.21 }],
  createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z',
  customer: { id: 3, name: 'Ana Ruiz', phone: '34000000001', email: 'ana@ejemplo.test', notes: null },
  merchant: { id: 7, name: 'QA 2155v', defaultCurrency: 'EUR' }, charge: null, invoices: [],
  decision: { acceptedAt: null, rejectedAt: null, decisionChannel: null, paymentTerms: 'FIFTY_FIFTY' },
  billingPlan: [], nextStage: null, hasCustomPlan: false, asignados: [], waDelivery: null, tags: null,
  internalNotes: null, signatureUrl: null, firmaConTrazo: false, albaranOrigen: { elegible: false, jobId: null },
});

let correoDelPresupuesto;
before(async () => {
  globalThis.prisma = bancoDePrisma(); // antes del primer import: `dist` adopta este doble
  ({ correoDelPresupuesto } = await import('../dist/modules/quotes/domain/correoDelPresupuesto.js'));
});

/** Lo que manda el servidor tras estos intentos, en el orden en que ocurrieron. */
async function trasIntentos(...estados) {
  const filas = estados.map((status, i) => ({ id: i + 1, status, createdAt: new Date(`2026-12-${21 + i}T09:00:00.000Z`) }));
  bancoDePrisma().programar({ emailMessage: { findMany: async () => [...filas].reverse() } });
  return JSON.parse(JSON.stringify(await correoDelPresupuesto(7, 1)));
}

async function ficha(cambios = {}) {
  const q = { ...PRESUPUESTO, ...cambios };
  const banco = cargarDashboard(RAIZ, { datos: (u) => (/\/admin\/quotes\/1$/.test(String(u)) ? q : []) });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.appUserRole = 'admin';
  banco.ctx.renderAppView = () => {};
  const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 la ficha revienta: ${r.error && r.error.message}`);
  const pasos = todos(r.contenedor).filter((n) => n.dataset && n.dataset.paso).map((n) => n.dataset.paso);
  assert.ok(pasos.length >= 3, '🔴 CIEGO: no veo los pasos.');
  return { contenedor: r.contenedor, enviada: pasos[1], decidida: pasos[2] };
}

test('SCRUM-2155 · rebotado y el reintento no salió: «Enviada» no se da por hecha', async () => {
  const intentos = await trasIntentos('rebotado', 'fallo_envio');
  assert.deepEqual([intentos.correoEnviado, intentos.ultimoCorreo.status], [false, 'fallo_envio'], '🔴 CIEGO: no es el caso');
  const f = await ficha(intentos);
  assert.deepEqual([f.enviada, f.decidida], ['current', 'pending']);
});

test('SCRUM-2155 · el reintento no salió, pero antes llegó por correo o por WhatsApp: «Enviada» sigue hecha', async () => {
  const correo = await ficha(await trasIntentos('entregado', 'fallo_envio'));
  assert.equal(correo.enviada, 'done', '🔴 por correo');
  const wa = await ficha({ ...(await trasIntentos('rebotado', 'fallo_envio')), whatsappEnviado: true });
  assert.equal(wa.enviada, 'done', '🔴 por WhatsApp');
});

test('SCRUM-2155 · la caja de confirmar «Eliminar» no ocupa sitio hasta que se pide', async () => {
  const { contenedor } = await ficha({ status: 'rejected' }); // con el botón a la vista, no en el menú
  const por = (atributo, valor) => todos(contenedor).find((n) => n.getAttribute && n.getAttribute(atributo) === valor);
  const confirmar = por('data-eliminar', 'confirmar');
  assert.ok(confirmar, '🔴 CIEGO: no hay confirmación que mirar.');
  const caja = todos(contenedor).find((n) => (n.hijos || []).includes(confirmar));
  assert.ok(caja && caja.className === 'detail-section', '🔴 CIEGO: no veo su caja.');
  assert.deepEqual([caja.hidden, confirmar.hidden], [true, true], '🔴 queda una franja vacía sobre «Estado»');
  await por('data-accion', 'btnEliminar').click();
  assert.deepEqual([caja.hidden, confirmar.hidden], [false, false], '🔴 al pedirla, no se ve');
  await por('data-eliminar', 'cancelar').click();
  assert.deepEqual([caja.hidden, confirmar.hidden], [true, true], '🔴 al cancelar, vuelve la franja');
});
