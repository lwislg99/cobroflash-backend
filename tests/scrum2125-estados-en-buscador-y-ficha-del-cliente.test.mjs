// tests/scrum2125-estados-en-buscador-y-ficha-del-cliente.test.mjs — SCRUM-2125
//
// LA VÍCTIMA: el profesional que busca un presupuesto pendiente de aprobación en el buscador de arriba y
// lee «PENDING_APPROVAL», o abre la ficha de un cliente y su factura anulada dice «ANNULLED». Y el que lee
// «Pend. aprob.» y «Caducada» en la ficha del cliente, donde la lista de Presupuestos dice «Pendiente de
// aprobación» y «Caducado» del mismo presupuesto.
//
// LA CAUSA: `globalSearch.js` y `customerDetailView.js` llevaban cada uno su diccionario, uno solo para
// presupuestos y facturas. Ahora cada fila lee de la pieza de SU documento (`api.js`): `quoteStatusMeta`
// los presupuestos e `invoiceStatusMeta` las facturas, rótulo y clase de píldora.
//
// 🔴 POR QUÉ SE MIDEN LOS DOS DOCUMENTOS EN LOS ESTADOS QUE COMPARTEN (`paid`, `pending`, `expired`): ahí
// es donde un mapa único miente. El presupuesto está «Pagado» y «Caducado»; la factura, «PAGADA» y
// «VENCIDA». Cruzar las dos piezas pintaría castellano correcto y dato equivocado.
//
// Se mide en el DOM del banco, con los ficheros de verdad y la red de mentira. QUÉ NO MIDE: el color
// pintado ni el ancho de la píldora (QA en yaqu.app, en el comentario de Jira).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUSCADOR = 'public/dashboard/js/globalSearch.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // El buscador vuelve a enseñar el identificador del presupuesto.
    fichero: 'public/dashboard/js/globalSearch.js',
    de: '${pill(window.quoteStatusMeta(q2.status))}',
    a: '${pill({ label: q2.status, pillClass: "status-pill-draft" })}',
    cae: 'SCRUM-2125 · ① el buscador dice el estado del PRESUPUESTO como la lista, en todos los estados',
  },
  { // La factura del buscador lee la pieza del presupuesto: anulada → «—», vencida → «Caducado».
    fichero: 'public/dashboard/js/globalSearch.js',
    de: '${pill(window.invoiceStatusMeta(inv.status))}',
    a: '${pill(window.quoteStatusMeta(inv.status))}',
    cae: 'SCRUM-2125 · ② el buscador dice el estado de la FACTURA con la pieza de las facturas',
  },
  { // La ficha del cliente cruza las piezas en la tabla de presupuestos.
    fichero: 'public/dashboard/js/customerDetailView.js',
    de: 'const estado = window.quoteStatusMeta(q.status);',
    a: 'const estado = window.invoiceStatusMeta(q.status);',
    cae: 'SCRUM-2125 · ③ la ficha del cliente dice el estado del PRESUPUESTO como la lista',
  },
  { // Y en la de facturas.
    fichero: 'public/dashboard/js/customerDetailView.js',
    de: 'const estado = window.invoiceStatusMeta(inv.status);',
    a: 'const estado = window.quoteStatusMeta(inv.status);',
    cae: 'SCRUM-2125 · ④ la ficha del cliente dice el estado de la FACTURA con la pieza de las facturas',
  },
];

const ESTADOS_PRESUPUESTO = ['draft', 'sent', 'accepted', 'rejected', 'expired', 'pending_approval', 'paid', 'pending'];
const ESTADOS_FACTURA = ['pending', 'paid', 'expired', 'annulled'];
const CUANDO = '2026-12-11T08:12:00.000Z';
const CLIENTE = { id: 7, name: 'Ana Ruiz', phone: '34600111222', email: 'a@x.es', createdAt: CUANDO, tags: [], isRecurring: false };
const STATS = { totalBilled: 0, totalPaid: 0, totalPending: 0, totalQuotes: 0, acceptedQuotes: 0, conversionRate: 0, totalInvoices: 0, paidInvoices: 0 };

const respuesta = (cuerpo) => ({ ok: true, status: 200, headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo), blob: async () => ({}) });
const vueltas = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const clases = (n) => String((n && n.className) || '').split(/\s+/);
const pildoras = (raiz) => todos(raiz).filter((n) => clases(n).includes('status-pill'))
  .map((n) => ({ texto: String(n.textContent || '').trim(), clase: clases(n).find((c) => c.startsWith('status-pill-')) || '(sin clase)' }));

const presupuesto = (status, i) => ({ id: 200 + i, number: i + 1, quoteNumber: i + 1, numeroVisible: '#' + (i + 1), status,
  total: '100.00', currency: 'EUR', createdAt: CUANDO, customer: { id: 7, name: 'Ana Ruiz' } });
const factura = (status, i) => ({ id: 300 + i, number: 'F-' + (i + 1), status, total: '100.00', currency: 'EUR',
  createdAt: CUANDO, pdfUrl: null, customer: { id: 7, name: 'Ana Ruiz' } });

/** Lo que dice la pieza oficial de cada documento: es la que leen la lista de Presupuestos y la de Facturas. */
function referencia(banco, pieza, estados) {
  return estados.map((st) => { const m = banco.ctx[pieza](st); return { texto: m.label, clase: m.pillClass }; });
}

/** Busca con el fichero real. `globalSearch.js` arranca en `DOMContentLoaded`: el oyente se guarda y se llama. */
async function buscar(quotes, invoices) {
  let pedidas = 0;
  const fetch = async (url) => {
    if (/\/admin\/search\?/.test(String(url))) { pedidas++; return respuesta({ customers: [], quotes, invoices }); }
    return respuesta([]);
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  banco.ctx.appLocale = { quote: 'Presupuesto', quotePlural: 'Presupuestos', quoteVerb: 'presupuesto', currency: 'EUR' };
  const doc = banco.ctx.document;
  const entrada = banco.mk('input'); entrada.id = 'global-search-input';
  const lista = banco.mk('div'); lista.id = 'global-search-dropdown';
  doc.body.appendChild(entrada); doc.body.appendChild(lista);
  const alArrancar = [];
  doc.addEventListener = (tipo, fn) => { if (tipo === 'DOMContentLoaded') alArrancar.push(fn); };
  vm.runInContext(fs.readFileSync(path.join(RAIZ, BUSCADOR), 'utf8'), banco.ctx, { filename: 'js/globalSearch.js' });
  assert.equal(alArrancar.length, 1, 'CIEGO: `globalSearch.js` ya no se engancha en `DOMContentLoaded`');
  alArrancar[0]();
  entrada.value = 'luz'; // no casa con ningún texto de la fila: el resaltado no parte nada
  entrada.disparar('input');
  await new Promise((r) => setTimeout(r, 300)); // la búsqueda espera 220 ms antes de pedir
  await vueltas();
  assert.equal(pedidas, 1, 'CIEGO: el buscador no ha pedido nada al servidor');
  const filas = todos(lista).filter((n) => clases(n).includes('gs-item'));
  assert.equal(filas.length, quotes.length + invoices.length, 'CIEGO: el buscador no ha pintado todas las filas');
  return { banco, lista };
}

/** Monta la ficha del cliente y abre la pestaña pedida. */
async function ficha(clave, quotes, invoices) {
  const fetch = async (url) => {
    const u = String(url);
    if (/\/detail$/.test(u)) return respuesta({ customer: CLIENTE, quotes, invoices, events: [], stats: STATS });
    if (/\/historial/.test(u)) return respuesta({ trabajos: [], partesSueltos: [] });
    if (/\/whatsapp/.test(u)) return respuesta({ waOptOut: false, mensajes: [] });
    return respuesta([]);
  };
  const banco = cargarDashboard(RAIZ, { rol: 'admin', red: { fetch } });
  const r = await pintarVista(banco, 'renderCustomer360View', CLIENTE.id);
  assert.equal(r.error, null, `SUELO: la ficha no monta: ${r.error && r.error.message}`);
  await vueltas();
  const pestana = todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && n.dataset && n.dataset.key === clave);
  assert.ok(pestana, `CIEGO: la ficha no tiene la pestaña «${clave}»`);
  pestana.disparar('click');
  await vueltas();
  const tabla = todos(r.contenedor).find((n) => n.tagName === 'TABLE');
  assert.ok(tabla, 'CIEGO: la pestaña no pinta ninguna tabla');
  return { banco, tabla };
}

test('SCRUM-2125 · SUELO: las dos piezas dicen cosas distintas en los estados que comparten', () => {
  const b = cargarDashboard(RAIZ);
  for (const st of ['paid', 'expired']) {
    assert.notEqual(b.ctx.quoteStatusMeta(st).label.toLowerCase(), b.ctx.invoiceStatusMeta(st).label.toLowerCase(),
      `CIEGO: «${st}» se dice igual en presupuestos y en facturas: cruzar las piezas no se vería abajo`);
  }
});

test('SCRUM-2125 · ① el buscador dice el estado del PRESUPUESTO como la lista, en todos los estados', async () => {
  const { banco, lista } = await buscar(ESTADOS_PRESUPUESTO.map(presupuesto), []);
  assert.deepEqual(pildoras(lista), referencia(banco, 'quoteStatusMeta', ESTADOS_PRESUPUESTO),
    '🔴 el buscador y la lista de Presupuestos no dicen lo mismo del mismo presupuesto');
});

test('SCRUM-2125 · ② el buscador dice el estado de la FACTURA con la pieza de las facturas', async () => {
  const { banco, lista } = await buscar([], ESTADOS_FACTURA.map(factura));
  assert.deepEqual(pildoras(lista), referencia(banco, 'invoiceStatusMeta', ESTADOS_FACTURA),
    '🔴 el buscador y la lista de Facturas no dicen lo mismo de la misma factura');
});

test('SCRUM-2125 · ③ la ficha del cliente dice el estado del PRESUPUESTO como la lista', async () => {
  const { banco, tabla } = await ficha('quotes', ESTADOS_PRESUPUESTO.map(presupuesto), []);
  assert.deepEqual(pildoras(tabla), referencia(banco, 'quoteStatusMeta', ESTADOS_PRESUPUESTO),
    '🔴 la ficha del cliente y la lista de Presupuestos no dicen lo mismo del mismo presupuesto');
});

test('SCRUM-2125 · ④ la ficha del cliente dice el estado de la FACTURA con la pieza de las facturas', async () => {
  const { banco, tabla } = await ficha('invoices', [], ESTADOS_FACTURA.map(factura));
  assert.deepEqual(pildoras(tabla), referencia(banco, 'invoiceStatusMeta', ESTADOS_FACTURA),
    '🔴 la ficha del cliente y la lista de Facturas no dicen lo mismo de la misma factura');
});
