// SCRUM-1762am · FACTURAS › PENDIENTES NO ES DEL OPERARIO: ahí solo se factura, y él no puede. Veía la pestaña con su cifra y,
// al abrirla, un error (al grupo le falta el importe). Ni pestaña, ni cifra, ni petición; el administrador, igual.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/invoicesView.js',
    de: 'bulkBar, tabs, panelPendientes, ...columnas]',
    a: 'bulkBar, ...columnas]',
    cae: 'SCRUM-1762am · 🔴 el operario entra en Facturas y no hay «Pendientes», ni se piden',
  },
  {
    fichero: 'public/dashboard/js/invoicesView.js',
    de: 'if (!restringido) reloadPendientes();',
    a: 'reloadPendientes();',
    cae: 'SCRUM-1762am · 🔴 el operario entra en Facturas y no hay «Pendientes», ni se piden',
  },
  {
    fichero: 'public/dashboard/js/invoicesView.js',
    de: 'if (!restringido) reloadPendientes();',
    a: '',
    cae: 'SCRUM-1762am · CONTROL: el administrador ve «Pendientes», con su cifra y sus grupos',
  },
];

const DIA = '2026-09-20T10:00:00.000Z';
const FILA = { id: 1, number: 'F-0001', createdAt: DIA, customerName: 'ZZCLIENTE', customerPhone: null, customerEmail: null, customer: null };
const GRUPO = {
  mesLabel: 'Septiembre 2026', albaranes: [{ id: 5, numero: 'ALB-5' }], semaforo: 'ambar', fechaLimite: DIA, motivoSemaforo: 'plazo', avisar: false, motivoAviso: null,
};

/** Entra en Facturas como desde una dirección guardada (`#invoices`), y apunta lo que se pide. */
async function facturas(rol) {
  const pedidas = [];
  const admin = rol === 'admin';
  const banco = cargarDashboard(RAIZ, {
    rol,
    datos: (u) => {
      const url = String(u);
      pedidas.push(url);
      if (/pendientes-facturar/.test(url)) return { clientes: [{ customerId: 1, customerName: 'ZZCLIENTE', tipoDestinatario: 'PARTICULAR', billingPeriodicity: 'NINGUNA', grupos: [{ ...GRUPO, importePotencial: admin ? { base: 100, cuota: 21, total: 121 } : null }] }] };
      if (/\/admin\/invoices/.test(url)) return [admin ? { ...FILA, total: '7654.32', currency: 'EUR', status: 'pending', type: 'F1' } : FILA];
      return [];
    },
  });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.location.hash = '#invoices';
  const r = await pintarVista(banco, 'renderInvoicesView');
  assert.equal(r.error, null, `🔴 CIEGO: la lista revienta: ${r.error && r.error.message}`);
  await new Promise((ok) => setTimeout(ok, 50)); // la vista no espera a esa petición
  const nodos = todos(r.contenedor);
  const texto = nodos.map((n) => `${n.textContent || ''} ${n._html || ''}`).join(' ');
  assert.match(texto, /F-0001/, '🔴 CIEGO: no se pinta la lista');
  return { texto, pestanas: nodos.filter((n) => /data-card-tab(\s|$)/.test(String(n.className || ''))).length, cifra: nodos.find((n) => n.id === 'pend-badge' || n._id === 'pend-badge'), pedidas: pedidas.filter((u) => /pendientes-facturar/.test(u)) };
}

test('SCRUM-1762am · 🔴 el operario entra en Facturas y no hay «Pendientes», ni se piden', async () => {
  for (const rol of ['tecnico', 'contable']) {
    const f = await facturas(rol);
    assert.deepEqual([f.pestanas, f.cifra, f.pedidas], [0, undefined, []], rol);
    assert.doesNotMatch(f.texto, /Pendientes|No se han podido cargar/, rol);
  }
});

test('SCRUM-1762am · CONTROL: el administrador ve «Pendientes», con su cifra y sus grupos', async () => {
  const f = await facturas('admin');
  assert.equal(f.pestanas, 2);
  assert.equal(f.pedidas.length, 1);
  assert.equal(String(f.cifra.textContent), '1');
  assert.match(f.texto, /pendiente de facturar/);
});
