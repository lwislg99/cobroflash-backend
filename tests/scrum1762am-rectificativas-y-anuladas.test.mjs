// SCRUM-1762am · EN PANTALLA, EL OPERARIO DISTINGUE UNA RECTIFICATIVA Y UNA ANULADA de la factura de siempre: sin el
// distintivo se leen como otro trabajo. Y los cuatro fallos que la revisión metió sin que cayera ninguna prueba: cuántas
// debe el cliente, el importe y el estado en la ficha del cliente y en el buscador, y las etiquetas que no puede guardar.
//
// Lo que manda el servidor lo mide `scrum1762am-facturas-sin-precio.test.mjs`; aquí, lo que se pinta con ello.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Cuántas facturas debe el cliente.
    fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts',
    de: '        ...(sinDinero ? {} : {\n          totalBilled,',
    a: '        pendingCount: pendiente.get(id)?.count ?? 0,\n        ...(sinDinero ? {} : {\n          totalBilled,',
    cae: 'SCRUM-1762am · 🔴 de las cifras del cliente, al operario solo le llegan las que no son dinero',
  },
  {
    fichero: 'public/dashboard/js/customerDetailView.js',
    de: "const sinDinero = stats.totalPaid === undefined;",
    a: 'const sinDinero = false;',
    cae: 'SCRUM-1762am · 🔴 la ficha del cliente: ni Total ni Estado, y con su distintivo',
  },
  {
    fichero: 'public/dashboard/js/customerDetailView.js',
    de: '${window.distintivosDeFactura(inv).map((d)',
    a: '${[].map((d)',
    cae: 'SCRUM-1762am · 🔴 la ficha del cliente: ni Total ni Estado, y con su distintivo',
  },
  {
    fichero: 'public/dashboard/js/globalSearch.js',
    de: "inv.total === undefined ? window.distintivosDeFactura(inv).map(pill).join(' ') : ",
    a: '',
    cae: 'SCRUM-1762am · 🔴 el buscador: ni importe ni estado de cobro, y con su distintivo',
  },
  {
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: "if (window.montarEtiquetasDelDocumento && window.appUserRole === 'admin') {",
    a: 'if (window.montarEtiquetasDelDocumento) {',
    cae: 'SCRUM-1762am · 🔴 la ficha: qué documento es y si está anulada, y nada que él no pueda guardar',
  },
  { // La anulada vuelve a decir solo «Emitida».
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: "const anulada = st === 'annulled' || invoice.anulada === true;",
    a: "const anulada = st === 'annulled';",
    cae: 'SCRUM-1762am · 🔴 la ficha: qué documento es y si está anulada, y nada que él no pueda guardar',
  },
  {
    fichero: 'public/dashboard/js/invoicesView.js',
    de: 'window.distintivosDeFactura(inv).forEach(',
    a: '[].forEach(',
    cae: 'SCRUM-1762am · 🔴 la lista de facturas: cada una con su distintivo',
  },
];

// ── LO QUE SALE DEL SERVIDOR ─────────────────────────────────────────────────────────────────────

/** Las cifras de la ficha del cliente, con la expresión de la ruta EVALUADA para quien ve dinero y para quien no. */
function cifras(sinDinero) {
  const fichero = 'src/modules/system/app/routes/customersAdmin.routes.ts';
  const sf = ts.createSourceFile(fichero, fs.readFileSync(path.join(RAIZ, fichero), 'utf8'), ts.ScriptTarget.Latest, true);
  const hallados = [];
  (function visita(n) { if (ts.isPropertyAssignment(n) && n.name.getText(sf) === 'stats') hallados.push(n.initializer.getText(sf)); ts.forEachChild(n, visita); })(sf);
  assert.equal(hallados.length, 1, '🔴 CIEGO: no encuentro las cifras de la ficha del cliente');
  const js = ts.transpileModule(`salen = (${hallados[0]});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const ctx = { sinDinero, id: 7, totalQuotes: 3, acceptedQuotes: 2, totalBilled: 10, totalPaid: 5, pendiente: new Map([[7, { total: 5, count: 1 }]]), expenses: { _sum: { amount: 1 } }, garantias: null, Number };
  vm.runInNewContext(js, ctx);
  return Object.keys(ctx.salen).sort();
}

test('SCRUM-1762am · 🔴 de las cifras del cliente, al operario solo le llegan las que no son dinero', () => {
  assert.deepEqual(cifras(true), ['acceptedQuotes', 'totalQuotes']);
  assert.ok(cifras(false).includes('pendingCount'), '🔴 CIEGO: tampoco le llega al administrador');
});

// ── LAS PANTALLAS ────────────────────────────────────────────────────────────────────────────────

const DIA = '2026-09-20T10:00:00.000Z';
const CLIENTE = { id: 7, name: 'Ana Ruiz', phone: '34000000001', email: 'a@x.test', createdAt: DIA, tags: [], isRecurring: false };
/** Lo que recibe el operario (`facturaEnUnaFila`) y lo que recibe el administrador, de las mismas cuatro. */
const CUATRO = [['F-NORMAL', 'factura', false, 'F1', 'paid'], ['F-ANULADA', 'factura', true, 'F1', 'annulled'], ['F-RECTI', 'rectificativa', false, 'R1', 'paid'], ['J-JUSTI', 'justificante', false, 'JUST', 'pending']];
const SUYAS = CUATRO.map(([number, documento, anulada], i) => ({ id: i + 1, number, createdAt: DIA, documento, anulada, customerName: 'Ana Ruiz', customer: CLIENTE }));
const ENTERAS = CUATRO.map(([number, , , type, status], i) => ({ id: i + 1, number, createdAt: DIA, type, status, total: '7654.32', currency: 'EUR', pdfUrl: null, customerName: 'Ana Ruiz', customer: CLIENTE }));
const DISTINTIVO = { 'F-NORMAL': [], 'F-ANULADA': ['ANULADA'], 'F-RECTI': ['RECTIFICATIVA'], 'J-JUSTI': ['JUSTIFICANTE'] };
const DINERO = /€|EUR|7\.?654/;
const COBRO = /PAGADA|PENDIENTE|VENCIDA|cobrad|por cobrar/i;

const clases = (n) => String(n.className || '').split(/\s+/);
const pildoras = (n) => todos(n).filter((x) => clases(x).includes('status-pill')).map((x) => String(x.textContent).trim().toUpperCase()); // la hoja los pone en mayúsculas
const dicho = (n) => todos(n).filter((x) => !x.hijos.length).map((x) => String(x.textContent || '')).filter(Boolean);
/** Los distintivos de cada fila, por su número de factura. */
const porFila = (filas) => Object.fromEntries(CUATRO.map(([number]) => {
  const fila = filas.find((f) => todos(f).some((n) => String(n.textContent || '').includes(number)));
  assert.ok(fila, `🔴 CIEGO: no se pinta ${number}`);
  return [number, pildoras(fila)];
}));
const filasDe = (raiz) => todos(raiz).filter((n) => n.tagName === 'TR' && n.hijos.some((h) => h.tagName === 'TD'));
const calladas = (raiz, donde) => { for (const r of [DINERO, COBRO]) assert.deepEqual(dicho(raiz).filter((t) => r.test(t)), [], `🔴 ${donde}: ${r}`); };
const vueltas = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

test('SCRUM-1762am · 🔴 la lista de facturas: cada una con su distintivo', async () => {
  const pinta = async (rol, facturas) => {
    const r = await pintarVista(cargarDashboard(RAIZ, { rol, datos: (u) => (/\/admin\/invoices(\?|$)/.test(String(u)) ? facturas : []) }), 'renderInvoicesView');
    assert.equal(r.error, null, `🔴 CIEGO: la lista revienta: ${r.error && r.error.message}`);
    return filasDe(r.contenedor);
  };
  // El justificante no: esta lista es solo de facturas (`soloFacturas`).
  const suyas = await pinta('tecnico', SUYAS);
  for (const [number, d] of Object.entries(DISTINTIVO).filter(([n]) => n !== 'J-JUSTI')) {
    const fila = suyas.find((f) => todos(f).some((n) => String(n.textContent || '').includes(number)));
    assert.ok(fila, `🔴 CIEGO: no se pinta ${number}`);
    assert.deepEqual(pildoras(fila), d, number);
    calladas(fila, number);
  }
  const delJefe = (await pinta('admin', ENTERAS)).flatMap(pildoras);
  assert.deepEqual(delJefe.sort(), ['ANULADA', 'PAGADA', 'PAGADA'], '🔴 al administrador le sale algo nuevo');
});

/** La ficha del cliente, en su pestaña de facturas. */
async function fichaDelCliente(rol, invoices, stats) {
  const banco = cargarDashboard(RAIZ, {
    rol,
    datos: (u) => {
      const url = String(u);
      if (/\/detail$/.test(url)) return { customer: CLIENTE, quotes: [], invoices, events: [], stats };
      if (/\/historial/.test(url)) return { trabajos: [], partesSueltos: [] };
      return /\/whatsapp/.test(url) ? { waOptOut: false, mensajes: [] } : [];
    },
  });
  const r = await pintarVista(banco, 'renderCustomer360View', CLIENTE.id);
  assert.equal(r.error, null, `🔴 CIEGO: la ficha revienta: ${r.error && r.error.message}`);
  await vueltas();
  const pestana = todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && n.dataset && n.dataset.key === 'invoices');
  assert.ok(pestana, '🔴 CIEGO: la ficha no tiene la pestaña de facturas');
  pestana.disparar('click');
  await vueltas();
  return todos(r.contenedor).find((n) => n.tagName === 'TABLE');
}

test('SCRUM-1762am · 🔴 la ficha del cliente: ni Total ni Estado, y con su distintivo', async () => {
  const columnas = (t) => todos(t).filter((n) => n.tagName === 'TH').map((n) => String(n.textContent).trim());
  const suya = await fichaDelCliente('tecnico', SUYAS, { totalQuotes: 3, acceptedQuotes: 2 });
  assert.deepEqual(columnas(suya), ['Nº', 'Fecha', '']);
  assert.deepEqual(filasDe(suya).map((f) => f.hijos.length), [3, 3, 3, 3]);
  assert.deepEqual(porFila(filasDe(suya)), DISTINTIVO);
  calladas(suya, 'la ficha del cliente');
  const delJefe = await fichaDelCliente('admin', ENTERAS, { totalQuotes: 3, acceptedQuotes: 2, totalBilled: 0, totalPaid: 0, totalPending: 0, pendingCount: 0 });
  assert.deepEqual(columnas(delJefe), ['Nº', 'Fecha', 'Total', 'Estado', '']);
  assert.deepEqual(filasDe(delJefe).flatMap(pildoras), ['PAGADA', 'ANULADA', 'PAGADA', 'PENDIENTE'], '🔴 al administrador le sale algo nuevo');
});

/** El buscador de arriba: `globalSearch.js` arranca en `DOMContentLoaded` y espera 220 ms antes de pedir. */
async function buscador(rol, invoices) {
  const banco = cargarDashboard(RAIZ, { rol, datos: (u) => (/\/admin\/search\?/.test(String(u)) ? { customers: [], quotes: [], invoices } : []) });
  banco.ctx.appLocale = { currency: 'EUR' };
  const doc = banco.ctx.document;
  const entrada = banco.mk('input'); entrada.id = 'global-search-input';
  const lista = banco.mk('div'); lista.id = 'global-search-dropdown';
  doc.body.appendChild(entrada); doc.body.appendChild(lista);
  const alArrancar = [];
  doc.addEventListener = (tipo, fn) => { if (tipo === 'DOMContentLoaded') alArrancar.push(fn); };
  vm.runInContext(fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/globalSearch.js'), 'utf8'), banco.ctx, { filename: 'js/globalSearch.js' });
  alArrancar.forEach((fn) => fn());
  entrada.value = 'zz';
  entrada.disparar('input');
  await new Promise((r) => setTimeout(r, 300));
  await vueltas();
  return lista;
}

test('SCRUM-1762am · 🔴 el buscador: ni importe ni estado de cobro, y con su distintivo', async () => {
  const filas = (l) => todos(l).filter((n) => clases(n).includes('gs-item'));
  const suya = await buscador('tecnico', SUYAS);
  assert.deepEqual(porFila(filas(suya)), DISTINTIVO);
  calladas(suya, 'el buscador');
  const delJefe = await buscador('admin', ENTERAS);
  assert.deepEqual(filas(delJefe).flatMap(pildoras), ['PAGADA', 'ANULADA', 'PAGADA', 'PENDIENTE'], '🔴 al administrador le sale algo nuevo');
  assert.ok(dicho(delJefe).some((t) => DINERO.test(t)), '🔴 CIEGO: tampoco ve el importe el administrador');
});

test('SCRUM-1762am · 🔴 la ficha: qué documento es y si está anulada, y nada que él no pueda guardar', async () => {
  const ficha = async (rol, factura) => {
    const banco = cargarDashboard(RAIZ, { rol, datos: (u) => (/\/admin\/invoices\/\d+$/.test(String(u)) ? { ...factura, lines: [{ concept: 'Alicatado', qty: 12 }], asignados: [], demo: false } : []) });
    const r = await pintarVista(banco, 'renderInvoiceDetailView', factura.id);
    assert.equal(r.error, null, `🔴 CIEGO: la ficha revienta: ${r.error && r.error.message}`);
    const nodos = todos(r.contenedor);
    return {
      raiz: r.contenedor, etiquetas: nodos.some((n) => String(n.textContent || '').trim() === banco.ctx.filtroClientes.TEXTOS_ETIQUETAS.rotulo),
      pasos: nodos.filter((n) => clases(n).includes('j1-prog-rotulo')).map((n) => n.textContent),
      distintivos: ['ANULADA', 'RECTIFICATIVA', 'JUSTIFICANTE'].filter((t) => nodos.some((n) => !clases(n).includes('j1-prog-rotulo') && n.tagName === 'SPAN' && String(n.textContent).trim() === t)),
    };
  };
  const PASOS = { 'F-NORMAL': ['Emitida'], 'F-ANULADA': ['Emitida', 'ANULADA'], 'F-RECTI': ['Emitida', 'RECTIFICATIVA'], 'J-JUSTI': ['Emitida'] };
  for (const f of SUYAS) {
    const p = await ficha('tecnico', f);
    assert.deepEqual([p.distintivos, p.pasos, p.etiquetas], [DISTINTIVO[f.number], PASOS[f.number], false], f.number);
    calladas(p.raiz, f.number);
  }
  assert.equal((await ficha('admin', ENTERAS[0])).etiquetas, true, '🔴 CIEGO: el administrador tampoco tiene las etiquetas');
});
