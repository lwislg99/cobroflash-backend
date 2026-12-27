// tests/scrum2195f-presupuesto-factura-sin-efecto.test.mjs — SCRUM-2195f, la lista de facturas de la ficha del presupuesto.
//
// D1: no ofrece «Marcar como pagada» en una rectificada entera (el servidor contesta 409). D2: cada factura dice su
// estado con la pieza de la ficha del trabajo (`invoiceStatusMeta`), así que una anulada no parece viva. La rectificada
// entera sin cobrar dice «Rectificada» (firma: SCRUM-2195 c.25152) y la rectificativa,
// «Rectificativa», sin estado. Y las filas no van pegadas. Al operario, nada de eso: su lista es la de siempre (SCRUM-1707).
//
// La vista REAL en el banco. QUÉ NO MIDE: que el servidor mande `vale` (scrum2195-volver-a-facturar) ni `type` (scrum2195f-tipo-de-factura-por-rol).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "if (inv.status === 'pending' && !yaNoSeDebe) {",
    a: "if (inv.status === 'pending') {",
    cae: 'SCRUM-2195f · 🔴 la rectificada entera sin cobrar no ofrece marcarla como pagada, y dice «Rectificada»',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "yaNoSeDebe ? { label: ",
    a: "false ? { label: ",
    cae: 'SCRUM-2195f · 🔴 la rectificada entera sin cobrar no ofrece marcarla como pagada, y dice «Rectificada»',
  },
  { // Sin el dato del servidor se escondería el cobro de una viva.
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "inv.status === 'pending' && inv.vale === false;",
    a: "inv.status === 'pending' && !inv.vale;",
    cae: 'SCRUM-2195f · CONTROL: la viva, la rectificada en parte y la que no trae el dato se marcan como siempre',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: '</strong>${etiqueta}<br>',
    a: '</strong><br>',
    cae: 'SCRUM-2195f · 🔴 la anulada dice «ANULADA», y no se puede cobrar',
  },
  {
    fichero: 'public/dashboard/css/styles.css',
    de: '.facturas-con-etiqueta .invoice-item + .invoice-item { margin-top: 16px; }',
    a: '',
    cae: 'SCRUM-2195f · 🔴 las filas van separadas, y la etiqueta también del número',
  },
  {
    fichero: 'public/dashboard/css/styles.css',
    de: '.facturas-con-etiqueta .invoice-item strong { margin-right: 4px; }',
    a: '',
    cae: 'SCRUM-2195f · 🔴 las filas van separadas, y la etiqueta también del número',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "const esRectificativa = conEtiquetas && tipoDeFactura(inv) === 'rectificativa';",
    a: 'const esRectificativa = false;',
    cae: 'SCRUM-2195f · 🔴 la rectificativa dice «Rectificativa» y no dice que esté pagada',
  },
  { // El operario vería el estado de cobro.
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "const conEtiquetas = window.appUserRole === 'admin';",
    a: 'const conEtiquetas = true;',
    cae: 'SCRUM-2195f · 🔴 el operario ve su lista como siempre: ni etiquetas ni separación',
  },
];

const FACTURA = (mas) => ({ id: 1, number: 'F-0001', status: 'pending', total: '121.00', currency: 'EUR', createdAt: '2026-11-02T09:00:00.000Z', pdfUrl: null, stageLabel: null, vale: true, ...mas });

/** Lo que enseña la tarjeta de cada factura: sus etiquetas de estado, si ofrece cobrarla y si pregunta la fecha. */
async function pintar(rol, invoices) {
  const dato = {
    id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: 'accepted', total: '121.00', currency: 'EUR', payToken: 'tok1',
    lines: [{ concept: 'ZZCONCEPTO', qty: 1, price: 100, tax: 0.21 }], createdAt: '2026-09-20T10:00:00.000Z', updatedAt: '2026-09-20T10:00:00.000Z',
    customer: { id: 1, name: 'ZZCLIENTE', phone: '34000000001', email: null, notes: null, tieneNumeroDeContacto: true },
    merchant: { id: 7, name: 'QA 2195', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null }, charge: null,
    decision: { acceptedAt: '2026-09-20T10:00:00.000Z', rejectedAt: null, decisionChannel: 'backoffice', decisionComment: null, rejectionReason: null, paymentTerms: 'FULL_UPFRONT', evidence: null },
    billingPlan: [], tramosFacturados: [], nextStage: null, hasCustomPlan: false, asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false,
    albaranOrigen: { elegible: false, jobId: null, motivo: 'sin_trabajo' }, invoices,
  };
  const banco = cargarDashboard(RAIZ, { rol, datos: (u) => (/\/admin\/quotes\/1$/.test(String(u)) ? dato : []) });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.renderAppView = () => {};
  const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 CIEGO: la ficha revienta: ${r.error && r.error.message}`);
  const items = todos(r.contenedor).filter((n) => String(n.className || '') === 'invoice-item');
  assert.equal(items.length, invoices.length, `🔴 CIEGO: ${items.length} tarjetas para ${invoices.length} facturas`);
  return items.map((item) => {
    const nodos = todos(item);
    const html = nodos.map((n) => String(n.innerHTML || '')).find((h) => h.includes('Creada:'));
    assert.ok(html, '🔴 CIEGO: la tarjeta no tiene resumen');
    return { nodos, html, separadas: todos(r.contenedor).some((n) => String(n.className || '') === 'facturas-con-etiqueta') };
  });
}
/** Lo que se lee, trozo a trozo: una etiqueta de más o de menos cambia la lista. */
const trozos = (html) => html.split(/<[^>]*>/).map((t) => t.trim()).filter(Boolean);
async function tarjetas(...invoices) {
  return (await pintar('admin', invoices)).map(({ nodos, html }) => {
    return {
      estado: [...html.matchAll(/<span[^>]*class="status-pill ([\w-]+)"[^>]*>([^<]*)<\/span>/g)].map((m) => [m[2], m[1]]),
      cobrar: nodos.some((n) => n.tagName === 'BUTTON' && n.textContent === 'Marcar como pagada'),
      pregunta: nodos.some((n) => /^¿Cuándo/.test(String(n.textContent || ''))),
    };
  });
}
const PENDIENTE = [['PENDIENTE', 'status-pill-pending']];
const PAGADA = [['PAGADA', 'status-pill-accepted']];
const ANULADA = [['ANULADA', 'status-pill-rejected']];
const RECTIFICADA = [['Rectificada', 'status-pill-draft']];

test('SCRUM-2195f · CONTROL: la viva, la rectificada en parte y la que no trae el dato se marcan como siempre', async () => {
  const como = { estado: PENDIENTE, cobrar: true, pregunta: true };
  assert.deepEqual(await tarjetas(FACTURA()), [como], 'viva');
  assert.deepEqual((await tarjetas(FACTURA(), FACTURA({ id: 2, number: 'R-0001', status: 'paid', total: '-20.00' })))[0], como, 'en parte');
  assert.deepEqual(await tarjetas(FACTURA({ vale: undefined })), [como], 'sin el dato');
});

test('SCRUM-2195f · 🔴 la rectificada entera sin cobrar no ofrece marcarla como pagada, y dice «Rectificada»', async () => {
  assert.deepEqual(await tarjetas(FACTURA({ vale: false })), [{ estado: RECTIFICADA, cobrar: false, pregunta: false }]);
});

test('SCRUM-2195f · 🔴 la anulada dice «ANULADA», y no se puede cobrar', async () => {
  assert.deepEqual(await tarjetas(FACTURA({ status: 'annulled', vale: false })), [{ estado: ANULADA, cobrar: false, pregunta: false }]);
});

test('SCRUM-2195f · 🔴 la cobrada dice «PAGADA», también si luego se rectificó entera', async () => {
  const como = { estado: PAGADA, cobrar: false, pregunta: false };
  assert.deepEqual(await tarjetas(FACTURA({ status: 'paid' })), [como]);
  assert.deepEqual(await tarjetas(FACTURA({ status: 'paid', vale: false })), [como]);
});

// Los pasos «md» (16 px) y «xs» (4 px, más el espacio del texto) de DESIGN.md. Lo que ocupan se midió en navegador a 390 y 1280.
test('SCRUM-2195f · 🔴 las filas van separadas, y la etiqueta también del número', () => {
  const css = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.invoice-item input' });
  assert.match(css, /\.facturas-con-etiqueta \.invoice-item \+ \.invoice-item \{ margin-top: 16px; \}/);
  assert.match(css, /\.facturas-con-etiqueta \.invoice-item strong \{ margin-right: 4px; \}/);
});

const R1 = (mas) => FACTURA({ id: 2, number: '2026-F-R-001', type: 'R1', status: 'paid', total: '-121.00', vale: false, ...mas });

test('SCRUM-2195f · 🔴 la rectificativa dice «Rectificativa» y no dice que esté pagada', async () => {
  for (const mas of [{}, { total: '-20.00', vale: true }]) {
    const [{ html }] = await pintar('admin', [R1(mas)]);
    assert.deepEqual(trozos(html).slice(0, 2), ['Rectificativa 2026-F-R-001', 'Total:'], html);
  }
  // Manda el tipo, no el signo: una factura normal con total negativo no es una rectificativa.
  const [{ html }] = await pintar('admin', [FACTURA({ type: 'F1', total: '-9.68' })]);
  assert.deepEqual(trozos(html).slice(0, 3), ['F-0001', 'PENDIENTE', 'Total:'], html);
});

test('SCRUM-2195f · 🔴 el operario ve su lista como siempre: ni etiquetas ni separación', async () => {
  const casos = [FACTURA(), FACTURA({ status: 'paid' }), FACTURA({ status: 'annulled', vale: false }), FACTURA({ vale: false }), R1(), R1({ type: undefined })];
  for (const rol of ['tecnico', 'uno-que-no-existe']) {
    for (const f of casos) {
      const [{ nodos, html, separadas }] = await pintar(rol, [f]);
      const creada = new Date(f.createdAt).toLocaleString('es-ES');
      const leido = trozos(html);
      assert.deepEqual([leido[0], leido[1], ...leido.slice(3)], [f.number, 'Total:', `Creada: ${creada}`], `${rol}: ${html}`);
      assert.doesNotMatch(html, /status-pill/, rol);
      assert.equal(separadas, false, `🔴 ${rol}: cambia la separación de su lista`);
      const cobrar = nodos.some((n) => n.tagName === 'BUTTON' && n.textContent === 'Marcar como pagada');
      assert.equal(cobrar, f.status === 'pending' && f.vale !== false, `${rol}, ${f.status}: solo cambia la rectificada entera`);
    }
  }
  assert.equal((await pintar('admin', [FACTURA()]))[0].separadas, true, 'CONTROL: al administrador sí se le separan');
});
