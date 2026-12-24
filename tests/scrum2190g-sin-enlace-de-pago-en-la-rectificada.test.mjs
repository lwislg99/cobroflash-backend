// tests/scrum2190g-sin-enlace-de-pago-en-la-rectificada.test.mjs — SCRUM-2190g, mitad de pantalla (S2)
//
// Una factura rectificada por el total ya no se debe y su página de pago contesta 404 (SCRUM-2190d), pero
// el menú del trabajo seguía ofreciendo su «Enlace de pago». El dato lo da el servidor
// (`rectificadaPorElTotal`, SCRUM-2190f): aquí no se decide quién lo está. Sin el dato, como siempre.
//
// QUÉ NO MIDE: las demás acciones de esa fila, que se quedan como están (caso ③).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const ENLACE = 'Enlace de pago';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (inv.payToken && !inv.rectificadaPorElTotal) {', a: 'if (inv.payToken) {',
    cae: 'SCRUM-2190g · ① 🔴 rectificada por el total: sin «Enlace de pago», ni para el administrador ni para el técnico' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (inv.payToken && !inv.rectificadaPorElTotal) {', a: 'if (inv.payToken && inv.rectificadaPorElTotal === false) {',
    cae: 'SCRUM-2190g · ② sin rectificar, o sin el dato, el enlace sigue y es el de esa factura' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (inv.payToken && !inv.rectificadaPorElTotal) {', a: 'if (false) {',
    cae: 'SCRUM-2190g · ② sin rectificar, o sin el dato, el enlace sigue y es el de esa factura' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (!paid && !anulada) {', a: 'if (!paid && !anulada && !inv.rectificadaPorElTotal) {',
    cae: 'SCRUM-2190g · ③ lo demás de la fila no cambia' },
];

const factura = (extra) => ({
  id: 8, number: 'F-2190-8', status: 'pending', type: 'F1', total: 100, currency: 'EUR', createdAt: '2026-12-01T09:00:00Z',
  paidAt: null, chargeId: 3, payToken: 'tok8', stageLabel: null, rectifiesId: null, envioDocumento: null, estadoDelCobro: 'pending', ...extra,
});
const clases = (n) => String((n && n.className) || '').split(/\s+/);

/** Los controles de la fila de la factura, con el «⋯» abierto. */
async function controles(extra, rol = 'admin') {
  const banco = cargarDashboard(RAIZ, { rol });
  const job = {
    id: 2190, status: 'en_curso', createdAt: '2026-11-01T09:00:00Z', titulo: 'Caldera',
    customer: { id: 5, name: 'Cliente Ejemplo', phone: '34000000001', mobile: null },
    asignados: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [], quote: null, direccion: null,
    totalAceptado: 100, totalCobrado: 0, estadoCobro: 'Pendiente', tipoOperacion: 'OPERACIONES_SUELTAS', invoices: [factura(extra)],
  };
  banco.ctx.apiRequest = async () => job;
  banco.ctx.appUserRole = rol;
  banco.ctx.appModoEmision = 'fiscal';
  const r = await pintarVista(banco, 'renderJobDetailView', 2190);
  assert.equal(r.error, null, `🔴 SUELO: la ficha del trabajo no monta (${r.error && r.error.message})`);
  const acts = todos(r.contenedor).filter((n) => clases(n).includes('jobdet-inv-actions'));
  assert.equal(acts.length, 1, '🔴 CIEGO: no encuentro las acciones de LA factura');
  const mas = todos(acts[0]).find((n) => clases(n).includes('overflow-trigger'));
  if (mas) await mas.click();
  const enMenu = (n) => { for (let p = n; p; p = p.parentNode) if (clases(p).some((c) => /^overflow-(menu|sheet|panel)/.test(c))) return true; return false; };
  const nodos = [...new Set([...todos(acts[0]), ...todos(banco.ctx.document.body).filter(enMenu)])];
  return nodos.filter((n) => ['BUTTON', 'A'].includes(n.tagName) && !clases(n).includes('overflow-trigger'));
}
const rotulos = (nodos) => nodos.map((n) => String(n.textContent || '').trim()).sort();

test('SCRUM-2190g · ① 🔴 rectificada por el total: sin «Enlace de pago», ni para el administrador ni para el técnico', async () => {
  for (const rol of ['admin', 'tecnico']) {
    const visto = rotulos(await controles({ rectificadaPorElTotal: true }, rol));
    assert.ok(visto.includes('Cancelar cobro'), `🔴 CIEGO: ${rol} no ve la fila: ${visto.join(' | ')}`);
    assert.ok(!visto.includes(ENLACE), `🔴 ${rol}: se ofrece pagar una factura que ya no se debe: ${visto.join(' | ')}`);
  }
});

test('SCRUM-2190g · ② sin rectificar, o sin el dato, el enlace sigue y es el de esa factura', async () => {
  for (const extra of [{ rectificadaPorElTotal: false }, {}]) {
    for (const rol of ['admin', 'tecnico']) {
      const enlace = (await controles(extra, rol)).filter((n) => String(n.textContent).trim() === ENLACE);
      assert.equal(enlace.length, 1, `🔴 ${rol}, ${JSON.stringify(extra)}: ${enlace.length} enlaces de pago`);
      assert.equal(enlace[0].href, '/pay/invoice/tok8');
    }
  }
});

test('SCRUM-2190g · ③ lo demás de la fila no cambia', async () => {
  const sin = rotulos(await controles({ rectificadaPorElTotal: true }));
  const con = rotulos(await controles({ rectificadaPorElTotal: false }));
  assert.deepEqual(sin, con.filter((t) => ![ENLACE, 'Marcar como PAGADA', 'Recordar pago', 'Reenviar por WhatsApp'].includes(t)));
});
