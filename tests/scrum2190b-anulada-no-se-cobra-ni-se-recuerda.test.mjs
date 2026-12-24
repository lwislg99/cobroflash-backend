// tests/scrum2190b-anulada-no-se-cobra-ni-se-recuerda.test.mjs — SCRUM-2190, mitad de pantalla (S2)
//
// LA VÍCTIMA: el cliente que recibe un WhatsApp pidiéndole el pago de una factura que ya no existe, y el
// profesional al que se lo sirve la app: con una anulada de más de 7 días, el botón principal del trabajo
// era «Recordar pago», y su fila ofrecía «Marcar como PAGADA», reenviarla y su enlace de pago.
//
// EL CRITERIO NO ES NUEVO: es el de la ficha de factura (`invoiceActionsRegistry.js`, columna `annulled`),
// que en una anulada esconde esas mismas acciones. El caso ③ ata las dos pantallas.
//
// QUÉ NO MIDE: que el servidor las rechace (la otra mitad de SCRUM-2190), ni la factura rectificada con R1.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

// SCRUM-1731 · cada mutación, aplicada SOLA, tumba el test que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La escalera vuelve a descartar solo la pagada.
    fichero: 'public/dashboard/js/jobNextAction.js',
    de: "if (['paid', 'annulled'].includes(String(inv.status).toLowerCase())) return false;",
    a: "if (['paid'].includes(String(inv.status).toLowerCase())) return false;",
    cae: 'SCRUM-2190 · ① 🔴 una anulada vieja no pone «Recordar pago» de botón principal, y no tapa a la pendiente de detrás',
  },
  { // La fila vuelve a tratar la anulada como pendiente.
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: 'if (!paid && !anulada) {',
    a: 'if (!paid) {',
    cae: 'SCRUM-2190 · ② 🔴 la fila de una anulada no ofrece ninguna acción, ni al administrador ni al técnico',
  },
  { // Se pasa de frenada: esconde las acciones de todas.
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: 'if (!paid && !anulada) {',
    a: 'if (false) {',
    cae: 'SCRUM-2190 · ④ pendiente y vencida siguen ofreciendo lo de siempre, y la pagada nada',
  },
];

const HACE_10_DIAS = () => new Date(Date.now() - 10 * 86400000).toISOString();
const factura = (status, id = 8) => ({
  id, number: `F-2190-${id}`, status, type: 'F1', total: 100, currency: 'EUR', createdAt: HACE_10_DIAS(),
  paidAt: status === 'paid' ? HACE_10_DIAS() : null, chargeId: 3, payToken: 'tok', stageLabel: null,
  rectifiesId: null, envioDocumento: null, estadoDelCobro: 'pending',
});
const trabajo = (invoices) => ({
  id: 2190, status: 'en_curso', createdAt: '2026-11-01T09:00:00Z', titulo: 'ZZ caldera',
  customer: { id: 5, name: 'ZZCLIENTE Ejemplo', phone: '34000000001', mobile: null },
  asignados: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [], quote: null, direccion: null,
  totalAceptado: 100, totalCobrado: 0, estadoCobro: 'Pendiente', tipoOperacion: 'OPERACIONES_SUELTAS', invoices,
});
const clases = (n) => String((n && n.className) || '').split(/\s+/);
const rotulo = (n) => String(n.textContent || '').trim();

/** Lo que se puede pulsar en la fila de la factura, con el «⋯» abierto. */
async function accionesDeLaFila(status, rol = 'admin') {
  const banco = cargarDashboard(RAIZ, { rol });
  const job = trabajo([factura(status)]);
  banco.ctx.apiRequest = async () => job;
  banco.ctx.appUserRole = rol;
  banco.ctx.appModoEmision = 'fiscal';
  const r = await pintarVista(banco, 'renderJobDetailView', 2190);
  assert.equal(r.error, null, `🔴 SUELO: la ficha del trabajo no monta (${r.error && r.error.message})`);
  const acts = todos(r.contenedor).filter((n) => clases(n).includes('jobdet-inv-actions'));
  assert.equal(acts.length, 1, '🔴 CIEGO: no encuentro las acciones de LA factura');
  const mas = todos(acts[0]).find((n) => clases(n).includes('overflow-trigger'));
  if (mas) {
    for (const f of mas._oyentes.click) {
      await f.call(mas, { type: 'click', target: mas, currentTarget: mas, preventDefault() {}, stopPropagation() {} });
    }
  }
  // El menú puede colgar del body: se busca en los dos sitios.
  const nodos = new Set([...todos(acts[0]), ...todos(banco.ctx.document.body).filter((n) => {
    for (let p = n; p; p = p.parentNode) if (clases(p).some((c) => /^overflow-(menu|sheet|panel)/.test(c))) return true;
    return false;
  })]);
  return [...nodos].filter((n) => (n.tagName === 'BUTTON' || n.tagName === 'A') && !clases(n).includes('overflow-trigger')).map(rotulo);
}

test('SCRUM-2190 · ① 🔴 una anulada vieja no pone «Recordar pago» de botón principal, y no tapa a la pendiente de detrás', () => {
  const { ctx } = cargarDashboard(RAIZ);
  const siguiente = (...invoices) => ctx.jobNextAction(trabajo(invoices), true);
  assert.equal(siguiente(factura('pending')).kind, 'recordar', '🔴 SUELO: la pendiente vieja ya no se recuerda');
  for (const st of ['annulled', 'ANNULLED']) assert.notEqual(siguiente(factura(st))?.kind, 'recordar', st);
  const conDos = siguiente(factura('annulled', 8), factura('pending', 9));
  assert.deepEqual([conDos.kind, conDos.invoiceId], ['recordar', 9], '🔴 se recuerda la que no es');
});

test('SCRUM-2190 · ② 🔴 la fila de una anulada no ofrece ninguna acción, ni al administrador ni al técnico', async () => {
  assert.deepEqual(await accionesDeLaFila('annulled'), []);
  assert.deepEqual(await accionesDeLaFila('annulled', 'tecnico'), []);
});

test('SCRUM-2190 · ③ es lo mismo que decide la ficha de factura para una anulada', () => {
  const { INVOICE_ACTION_REGISTRY } = createRequire(import.meta.url)(path.join(RAIZ, 'public/dashboard/js/invoiceActionsRegistry.js'));
  const deLaFila = ['btnTogglePaid', 'btnBizum', 'btnReminder', 'btnWhatsApp', 'btnCancelarCobro'];
  const destinos = deLaFila.map((id) => (INVOICE_ACTION_REGISTRY || []).find((a) => a.id === id)?.destinos?.annulled);
  assert.deepEqual(destinos, deLaFila.map(() => 'oculta'), '🔴 la ficha de factura ha cambiado de criterio: mirar la fila del trabajo');
});

test('SCRUM-2190 · ④ pendiente y vencida siguen ofreciendo lo de siempre, y la pagada nada', async () => {
  const siempre = ['Cancelar cobro', 'Enlace de pago', 'Marcar como PAGADA', 'Recordar pago', 'Reenviar por WhatsApp'];
  for (const st of ['pending', 'expired']) assert.deepEqual((await accionesDeLaFila(st)).sort(), siempre, st);
  assert.deepEqual(await accionesDeLaFila('paid'), []);
});
