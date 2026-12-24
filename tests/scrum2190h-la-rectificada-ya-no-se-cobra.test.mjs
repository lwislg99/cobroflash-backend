// tests/scrum2190h-la-rectificada-ya-no-se-cobra.test.mjs — SCRUM-2190h, mitad de pantalla (S2)
//
// Una factura rectificada por el total ya no se debe, y el trabajo seguía ofreciendo «Recordar pago» (en la
// fila y como botón principal), «Reenviar por WhatsApp» y «Marcar como PAGADA». Se quedan «Cancelar cobro»
// y «Confirmar Bizum recibido»: el dinero que ya entró no se esconde (SCRUM-2190 c.24806). El dato lo da el
// servidor (`rectificadaPorElTotal`): aquí no se decide quién lo está. Sin el dato, como siempre.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const BIZUM = '📲 Confirmar Bizum recibido';
const DE_COBRO = ['Marcar como PAGADA', 'Recordar pago', 'Reenviar por WhatsApp'];

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'const seDebe = !inv.rectificadaPorElTotal;', a: 'const seDebe = true;',
    cae: 'SCRUM-2190h · 🔴 rectificada por el total: solo quedan «Cancelar cobro» y «Confirmar Bizum recibido»' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'const seDebe = !inv.rectificadaPorElTotal;', a: 'const seDebe = inv.rectificadaPorElTotal === false;',
    cae: 'SCRUM-2190h · CONTROL: sin rectificar, o sin el dato, se ofrece todo' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (!paid && !anulada) {', a: 'if (!paid && !anulada && !inv.rectificadaPorElTotal) {',
    cae: 'SCRUM-2190h · 🔴 rectificada por el total: solo quedan «Cancelar cobro» y «Confirmar Bizum recibido»' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (conIvaAlDiez && seDebe && ', a: 'if (conIvaAlDiez && ',
    cae: 'SCRUM-2190h · 🔴 sin «Marcar como PAGADA» no se pregunta ni cómo ni cuándo se cobró' },
  { fichero: 'public/dashboard/js/jobNextAction.js', de: 'if (inv.rectificadaPorElTotal) return false;', a: '',
    cae: 'SCRUM-2190h · 🔴 el botón principal no propone recordar el pago de la rectificada' },
];

const factura = (extra) => ({
  id: 8, number: 'F-2190-8', status: 'pending', type: 'F1', total: 100, currency: 'EUR', createdAt: '2026-11-01T09:00:00Z',
  paidAt: null, chargeId: 3, payToken: 'tok8', stageLabel: null, rectifiesId: null, envioDocumento: null, estadoDelCobro: 'pending', ...extra,
});
const trabajo = (invoices) => ({
  id: 2190, status: 'en_curso', createdAt: '2026-11-01T09:00:00Z', titulo: 'Caldera',
  customer: { id: 5, name: 'Cliente Ejemplo', phone: '34000000001', mobile: null },
  asignados: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [], quote: null, direccion: null,
  totalAceptado: 100, totalCobrado: 0, estadoCobro: 'Pendiente', tipoOperacion: 'OPERACIONES_SUELTAS', invoices,
});
const clases = (n) => String((n && n.className) || '').split(/\s+/);
const texto = (n) => String((n && n.textContent) || '').trim();

/** La fila de la factura con el «⋯» abierto: sus botones, y lo que se pregunta encima de ellos. */
async function fila(extra, rol = 'admin') {
  const banco = cargarDashboard(RAIZ, { rol });
  const { ctx } = banco;
  const pedido = [];
  ctx.apiRequest = async () => trabajo([factura(extra)]);
  ctx.appUserRole = rol;
  ctx.appModoEmision = 'fiscal';
  ctx.appBizumManualEnabled = true;
  ctx.pintarSelectorMetodo = () => { pedido.push('cómo'); return null; };
  ctx.pintarFechaDeCobro = () => { pedido.push('cuándo'); return null; };
  const r = await pintarVista(banco, 'renderJobDetailView', 2190);
  assert.equal(r.error, null, `🔴 SUELO: la ficha del trabajo no monta (${r.error && r.error.message})`);
  const acts = todos(r.contenedor).filter((n) => clases(n).includes('jobdet-inv-actions'));
  assert.equal(acts.length, 1, '🔴 CIEGO: no encuentro las acciones de LA factura');
  const mas = todos(acts[0]).find((n) => clases(n).includes('overflow-trigger'));
  if (mas) await mas.click();
  const enMenu = (n) => { for (let p = n; p; p = p.parentNode) if (clases(p).some((c) => /^overflow-(menu|sheet|panel)/.test(c))) return true; return false; };
  const nodos = [...new Set([...todos(acts[0]), ...todos(ctx.document.body).filter(enMenu)])];
  const botones = nodos.filter((n) => ['BUTTON', 'A'].includes(n.tagName) && !clases(n).includes('overflow-trigger')).map(texto).sort();
  return { botones, pedido, hijos: acts[0].children.length };
}

test('SCRUM-2190h · 🔴 rectificada por el total: solo quedan «Cancelar cobro» y «Confirmar Bizum recibido»', async () => {
  for (const rol of ['admin', 'tecnico']) {
    assert.deepEqual((await fila({ rectificadaPorElTotal: true }, rol)).botones, ['Cancelar cobro', BIZUM].sort(), rol);
    // Sin cobro vivo no queda nada que hacer, tampoco la nota de «esto es del administrador».
    const vacia = await fila({ rectificadaPorElTotal: true, chargeId: null, estadoDelCobro: null }, rol);
    assert.deepEqual([vacia.botones, vacia.hijos], [[], 0], `${rol}, sin cobro`);
  }
});

test('SCRUM-2190h · CONTROL: sin rectificar, o sin el dato, se ofrece todo', async () => {
  for (const extra of [{ rectificadaPorElTotal: false }, {}]) {
    for (const rol of ['admin', 'tecnico']) {
      assert.deepEqual((await fila(extra, rol)).botones, [...DE_COBRO, BIZUM, 'Cancelar cobro', 'Enlace de pago'].sort(), `${rol}, ${JSON.stringify(extra)}`);
    }
  }
});

test('SCRUM-2190h · 🔴 sin «Marcar como PAGADA» no se pregunta ni cómo ni cuándo se cobró', async () => {
  assert.deepEqual((await fila({ conIvaAlDiez: true, rectificadaPorElTotal: false })).pedido, ['cómo', 'cuándo'], '🔴 CIEGO: el control no pregunta');
  assert.deepEqual((await fila({ conIvaAlDiez: true, rectificadaPorElTotal: true })).pedido, []);
});

test('SCRUM-2190h · 🔴 el botón principal no propone recordar el pago de la rectificada', () => {
  const { ctx } = cargarDashboard(RAIZ);
  const paso = (...invoices) => structuredClone(ctx.jobNextAction(trabajo(invoices), true) || {});
  assert.equal(paso(factura({ rectificadaPorElTotal: false })).kind, 'recordar', '🔴 CIEGO: el control no propone recordar');
  assert.equal(paso(factura({})).kind, 'recordar', 'sin el dato, como siempre');
  assert.notEqual(paso(factura({ rectificadaPorElTotal: true })).kind, 'recordar');
  // Si hay otra que sí se debe, se recuerda ESA.
  const otra = paso(factura({ rectificadaPorElTotal: true }), factura({ id: 9 }));
  assert.deepEqual([otra.kind, otra.invoiceId], ['recordar', 9]);
});
