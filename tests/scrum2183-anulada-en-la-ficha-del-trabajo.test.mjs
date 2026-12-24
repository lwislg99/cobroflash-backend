// tests/scrum2183-anulada-en-la-ficha-del-trabajo.test.mjs — SCRUM-2183
//
// LA VÍCTIMA: el profesional que anula una factura y en la ficha del trabajo la sigue leyendo «Pendiente»,
// como si el cliente se la debiera. Todas las demás pantallas dicen «Anulada».
//
// LA CAUSA: `jobDetailView.js` llevaba su propia copia del mapa de estados, que solo conocía `paid` y
// `expired`; todo lo demás caía en «Pendiente». Ahora lee `invoiceStatusMeta` (api.js), la pieza de la
// lista de Facturas, de su ficha, del buscador y de la ficha del cliente.
//
// Se monta la ficha REAL en el banco y se lee la píldora de cada fila de factura. QUÉ NO MIDE: el color
// pintado (la clase sí), ni las ACCIONES que la fila ofrece sobre una anulada, que son otro asunto.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

// SCRUM-1731 · cada mutación, aplicada SOLA, tumba el test que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Vuelve la copia que se tragaba lo que no conocía.
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: "const estadoFactura = window.invoiceStatusMeta(String(inv.status || '').toLowerCase());",
    a: "const estadoFactura = window.invoiceStatusMeta(paid ? 'paid' : inv.status === 'expired' ? 'expired' : 'pending');",
    cae: 'SCRUM-2183 · 🔴 una factura anulada se lee ANULADA en la ficha del trabajo, no PENDIENTE',
  },
  { // Lee la pieza del presupuesto: vencida → «Caducado».
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: "const estadoFactura = window.invoiceStatusMeta(String(inv.status || '').toLowerCase());",
    a: "const estadoFactura = window.quoteStatusMeta(String(inv.status || '').toLowerCase());",
    cae: 'SCRUM-2183 · pagada, vencida y pendiente dicen lo mismo que antes, con la misma píldora',
  },
  { // El estado sin mapear se escribe sin escapar.
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: '${esc(estadoFactura.label)}',
    a: '${estadoFactura.label}',
    cae: 'SCRUM-2183 · un estado desconocido se ve, no se disfraza de PENDIENTE, y va escapado',
  },
];

const factura = (status, i) => ({
  id: 800 + i, number: `F-2183-${i}`, status, type: 'F1', total: 100, currency: 'EUR',
  createdAt: '2026-12-21T10:00:00.000Z', paidAt: status === 'paid' ? '2026-12-22T10:00:00.000Z' : null,
  chargeId: null, payToken: null, stageLabel: null, rectifiesId: null, envioDocumento: null, estadoDelCobro: null,
});

/** Monta la ficha con una factura por estado y devuelve, por estado, el texto y la clase de su píldora. */
async function pildoras(estados) {
  const banco = cargarDashboard(RAIZ);
  banco.ctx.apiRequest = async () => ({
    id: 2183, status: 'en_curso', createdAt: '2026-12-20T09:00:00Z', titulo: 'ZZ caldera',
    customer: { id: 5, name: 'ZZCLIENTE Ejemplo', phone: '34000000001', mobile: null },
    asignados: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [],
    quote: null, direccion: null, totalAceptado: 100, totalCobrado: 0, estadoCobro: 'Pendiente',
    tipoOperacion: 'OPERACIONES_SUELTAS', invoices: estados.map(factura),
  });
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appModoEmision = 'fiscal';
  const r = await pintarVista(banco, 'renderJobDetailView', 2183);
  assert.equal(r.error, null, `🔴 SUELO: la ficha del trabajo no monta (${r.error && r.error.message})`);
  // El banco no da `textContent` a lo que nace de un `innerHTML`: la fila se lee por su marcado.
  const filas = todos(r.contenedor).filter((n) => String(n.className || '') === 'job-doc-row').map((n) => String(n.innerHTML));
  return Object.fromEntries(estados.map((st, i) => {
    const fila = filas.find((h) => h.includes(`F-2183-${i}<`));
    assert.ok(fila, `🔴 CIEGO: no encuentro la fila de la factura «${st}»`);
    const pill = [...fila.matchAll(/<span class="status-pill ([^"]+)"[^>]*>(.*?)<\/span>/g)];
    assert.equal(pill.length, 1, `🔴 CIEGO: la fila «${st}» no tiene UNA píldora: ${fila}`);
    return [st, { texto: pill[0][2], clase: pill[0][1] }];
  }));
}

test('SCRUM-2183 · 🔴 una factura anulada se lee ANULADA en la ficha del trabajo, no PENDIENTE', async () => {
  const p = await pildoras(['annulled', 'ANNULLED']);
  for (const st of ['annulled', 'ANNULLED']) assert.deepEqual(p[st], { texto: 'ANULADA', clase: 'status-pill-rejected' });
});

test('SCRUM-2183 · pagada, vencida y pendiente dicen lo mismo que antes, con la misma píldora', async () => {
  const p = await pildoras(['paid', 'expired', 'pending']);
  // En mayúsculas, porque `.status-pill` ya las pinta así: se compara lo que se lee, no la caja del fuente.
  const leido = Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { ...v, texto: v.texto.toUpperCase() }]));
  assert.deepEqual(leido, {
    paid: { texto: 'PAGADA', clase: 'status-pill-accepted' },
    expired: { texto: 'VENCIDA', clase: 'status-pill-rejected' },
    pending: { texto: 'PENDIENTE', clase: 'status-pill-pending' },
  });
});

test('SCRUM-2183 · un estado desconocido se ve, no se disfraza de PENDIENTE, y va escapado', async () => {
  const p = await pildoras(['raro<b>']);
  assert.deepEqual(p['raro<b>'], { texto: 'RARO&lt;B&gt;', clase: 'status-pill-draft' });
});
