// tests/scrum1762al-presupuesto-del-operario.test.mjs — SCRUM-1762al, la ficha del presupuesto con rol de operario.
//
// ① No le ofrece lo que el servidor le rechaza (`requireRole('admin')`): facturar, «Marcar como pagada», el recordatorio
// de mantenimiento, las etiquetas y los gastos. ② Con nadie asignado, el bloque «Responsable» dice «Sin asignar»; si la lista no llega,
// no se pinta y se avisa en la consola, como antes.
//
// La vista REAL en el banco. QUÉ NO MIDE: el permiso del servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '} else if (esAdministrador && typeof window', a: '} else if (typeof window', cae: 'SCRUM-1762al · 🔴 al operario no se le ofrece facturar, ni queda un «Siguiente paso» vacío' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'const faltaFacturar = esAdministrador && ', a: 'const faltaFacturar = ', cae: 'SCRUM-1762al · 🔴 al operario no se le ofrece facturar, ni queda un «Siguiente paso» vacío' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'const facturaDisponible = esAdministrador && ', a: 'const facturaDisponible = ', cae: 'SCRUM-1762al · 🔴 al operario no se le ofrece facturar, ni queda un «Siguiente paso» vacío' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (!m.plan && !puede) return null;', a: '', cae: 'SCRUM-1762al · 🔴 el recordatorio de mantenimiento lo ve, pero no se le ofrece crearlo ni cancelarlo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (!puede) { box.querySelector('#mant-cancel').remove(); return box; }", a: '', cae: 'SCRUM-1762al · 🔴 el recordatorio de mantenimiento lo ve, pero no se le ofrece crearlo ni cancelarlo' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '{ soloLectura: !esAdministrador }', a: '{}', cae: 'SCRUM-1762al · 🔴 las etiquetas, el operario las lee y no las escribe' },
  { fichero: 'public/dashboard/js/etiquetasDelDocumento.js', de: 'if (soloLectura && !FC.tagsDe(documento).length) return null;', a: '', cae: 'SCRUM-1762al · 🔴 las etiquetas, el operario las lee y no las escribe' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (esAdministrador) page.appendChild(marginSec);', a: 'page.appendChild(marginSec);', cae: 'SCRUM-1762al · 🔴 los gastos y el margen ni se piden ni se pintan para el operario' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: '(esAdministrador ? apiRequest(`/admin/expenses/margin/${id}`) : Promise.resolve(null))', a: 'apiRequest(`/admin/expenses/margin/${id}`)', cae: 'SCRUM-1762al · 🔴 los gastos y el margen ni se piden ni se pintan para el operario' },
  { fichero: 'public/dashboard/js/documentoAsignados.js', de: 'var asignables = o.puedeEditar ? asignablesDelDocumento(o.miembros) : [];', a: 'var asignables = asignablesDelDocumento(o.miembros);', cae: 'SCRUM-1762al · 🔴 con nadie asignado, el operario lee «Sin asignar» y no salta ningún error' },
  { fichero: 'public/dashboard/js/documentoAsignados.js', de: 'if (!o.puedeEditar && !Array.isArray(o.asignados)) {', a: 'if (false) {', cae: 'SCRUM-1762al · 🔴 si los asignados no llegan, se avisa y no se dice que no hay nadie' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'asignados: quote.asignados,', a: 'asignados: quote.asignados || [],', cae: 'SCRUM-1762al · 🔴 si los asignados no llegan, se avisa y no se dice que no hay nadie' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (esAdministrador) div.append(zonaCobro, btnPaid);', a: 'div.append(zonaCobro, btnPaid);', cae: 'SCRUM-1762al · 🔴 «Marcar como pagada» y su «¿Cómo lo has cobrado?», solo para el administrador, y sin dejar hueco' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (esAdministrador) div.append(zonaCobro, btnPaid);', a: 'div.append(zonaCobro); if (esAdministrador) div.append(btnPaid);', cae: 'SCRUM-1762al · 🔴 «Marcar como pagada» y su «¿Cómo lo has cobrado?», solo para el administrador, y sin dejar hueco' },
];

const DIA = '2026-09-20T10:00:00.000Z';
const FACTURA = { id: 1, number: 'F-0001', status: 'paid', total: '121.00', currency: 'EUR', createdAt: DIA, pdfUrl: null, stageLabel: null, vale: true };
const PRESUPUESTO = {
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: 'accepted', total: '121.00', currency: 'EUR', payToken: 'tok1',
  lines: [{ concept: 'ZZCONCEPTO', qty: 1, price: 100, tax: 0.21 }], createdAt: DIA, updatedAt: DIA,
  customer: { id: 1, name: 'ZZCLIENTE', phone: '34000000001', email: 'zz@ejemplo.test', notes: null, tieneNumeroDeContacto: true },
  merchant: { id: 7, name: 'QA 1762', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null }, charge: null,
  decision: { acceptedAt: DIA, rejectedAt: null, decisionChannel: 'backoffice', decisionComment: null, rejectionReason: null, paymentTerms: 'FULL_UPFRONT', evidence: null },
  billingPlan: [], tramosFacturados: [], nextStage: null, hasCustomPlan: false, asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false,
  albaranOrigen: { elegible: false, jobId: null, motivo: 'sin_trabajo' }, invoices: [],
};
const MARGEN = { ok: true, revenue: 100, totalExpenses: 40, margin: 60, marginPct: 60, currency: 'EUR', expenses: [] };

/** La ficha pintada para un rol: sus botones, sus textos, lo que pide y lo que se queja. */
async function ficha(rol, mas = {}) {
  const pedidas = [];
  const dato = { ...PRESUPUESTO, ...mas };
  const banco = cargarDashboard(RAIZ, { rol, datos: (u) => {
    pedidas.push(String(u));
    if (/\/admin\/quotes\/1$/.test(u)) return dato;
    if (/\/expenses\/margin\//.test(u)) return MARGEN;
    if (/\/admin\/team$/.test(u)) return [{ id: null, name: 'Titular' }, { id: 5, name: 'ZZOPERARIO', status: 'active' }];
    return [];
  } });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.renderAppView = () => {};
  banco.ctx.appMetodosDeclarables = [{ valor: 'cash', rotulo: 'Efectivo' }];
  const r = await pintarVista(banco, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 CIEGO: la ficha revienta: ${r.error && r.error.message}`);
  await new Promise((s) => setTimeout(s, 20));
  const nodos = todos(r.contenedor);
  const textos = nodos.map((n) => String(n.textContent || '').trim());
  const con = (clase) => nodos.filter((n) => String(n.className || '').split(' ').includes(clase));
  return {
    nodos, textos, con, pedidas, errores: banco.reg.errores,
    botones: nodos.filter((n) => n.tagName === 'BUTTON' && !n.disabled).map(letrero),
    titulos: con('detail-section-title').map((n) => n.textContent),
  };
}
/** Lo que dice un botón, se haya escrito como texto o como `innerHTML`. */
const letrero = (n) => String(n.textContent || n.innerHTML || '').trim();
const facturan = (f) => f.nodos.filter((n) => n.tagName === 'BUTTON' && /factura|tramo:/i.test(String(n.textContent || ''))).map((n) => n.textContent.trim());

test('SCRUM-1762al · 🔴 al operario no se le ofrece facturar, ni queda un «Siguiente paso» vacío', async () => {
  const plan = {
    hasCustomPlan: true, billingPlan: [{ index: 0, label: 'Anticipo', percent: 1, amount: 121, currency: 'EUR' }],
    nextStage: { index: 0, label: 'Anticipo', percent: 1, amount: 121, currency: 'EUR' },
  };
  const manual = { decision: { ...PRESUPUESTO.decision, paymentTerms: 'MANUAL' } };
  for (const [caso, mas] of Object.entries({ entera: {}, plan, manual })) {
    assert.equal(facturan(await ficha('admin', mas)).length, 2, `CONTROL ${caso}: el administrador conserva los dos botones`);
    const op = await ficha('tecnico', mas);
    assert.deepEqual(facturan(op), [], caso);
    assert.equal(op.con('detail-next').length, 0, `${caso}: «Siguiente paso» sin nada debajo`);
    assert.ok(!op.textos.includes('Estas condiciones no generan tramos automáticos'), `${caso}: la nota acompañaba al botón`);
  }
  // Cobrada la primera de dos, en vez de la que falta ve la que hay.
  const mitad = await ficha('tecnico', { invoices: [FACTURA], decision: { ...PRESUPUESTO.decision, paymentTerms: 'FIFTY_FIFTY' } });
  assert.deepEqual(facturan(mitad), ['🧾 Ver factura']);
  // Un borrador tampoco le promete la factura para después.
  assert.deepEqual(facturan(await ficha('tecnico', { status: 'sent', decision: {} })), []);
});

test('SCRUM-1762al · 🔴 «Marcar como pagada» y su «¿Cómo lo has cobrado?», solo para el administrador, y sin dejar hueco', async () => {
  const ver = async (rol, status) => {
    const f = await ficha(rol, { invoices: [{ ...FACTURA, status }] });
    const [fila] = f.con('invoice-item');
    assert.ok(fila, `🔴 CIEGO: ${rol} no tiene la factura en su lista`);
    const html = todos(fila).map((n) => `${n.textContent || ''}${n._html || ''}`).join(' ');
    return { boton: f.botones.includes('Marcar como pagada'), pregunta: html.includes('¿Cómo lo has cobrado?'), piezas: fila.children.length };
  };
  const admin = await ver('admin', 'pending');
  assert.deepEqual([admin.boton, admin.pregunta], [true, true], 'CONTROL: el administrador conserva el botón y la pregunta');
  const cobrada = await ver('tecnico', 'paid'); // la fila que nunca llevó botón
  assert.deepEqual(await ver('tecnico', 'pending'), { boton: false, pregunta: false, piezas: cobrada.piezas });
  assert.equal(admin.piezas, cobrada.piezas + 2, 'CONTROL: la fila del administrador lleva esas dos piezas de más');
});

test('SCRUM-1762al · CONTROL: lo que el servidor sí le deja al operario se queda', async () => {
  const op = await ficha('tecnico', { status: 'sent', decision: {} });
  const admin = await ficha('admin', { status: 'sent', decision: {} });
  for (const boton of ['📄 PDF', '⎘ Duplicar', '← Volver', '↻ Reenviar por WhatsApp', '↻ Reenviar por correo', 'Aceptar presupuesto', 'Rechazar presupuesto']) {
    assert.ok(op.botones.includes(boton), `🔴 el operario ha perdido «${boton}»: ${op.botones}`);
    assert.ok(admin.botones.includes(boton), `🔴 el administrador ha perdido «${boton}»`);
  }
  assert.ok(op.titulos.includes('Notas internas') && op.nodos.some((n) => n.tagName === 'TEXTAREA'), '🔴 ha perdido las notas');
  const aceptado = await ficha('tecnico', { invoices: [FACTURA], albaranOrigen: { elegible: true, jobId: 3, motivo: null } });
  assert.ok(aceptado.botones.includes('🧾 Ver factura'), `${aceptado.botones}`);
  assert.equal(aceptado.nodos.filter((n) => n.getAttribute && n.getAttribute('data-accion') === 'btnNuevoAlbaran').length, 1);
  assert.equal(aceptado.con('invoice-item').length, 1, '🔴 ha perdido la lista de facturas');
});

test('SCRUM-1762al · 🔴 el recordatorio de mantenimiento lo ve, pero no se le ofrece crearlo ni cancelarlo', async () => {
  const sugerido = { maintenance: { enabled: true, plan: null, suggestion: { title: 'Revisión', intervalMonths: 12, matchedConcept: 'Caldera' } } };
  const hecho = { maintenance: { enabled: true, plan: { id: 4, title: 'Revisión', intervalMonths: 12, nextDueAt: DIA }, suggestion: null } };
  assert.ok((await ficha('admin', sugerido)).botones.includes('Crear recordatorio'), 'CONTROL: el administrador lo crea');
  assert.ok((await ficha('admin', hecho)).botones.includes('Cancelar'), 'CONTROL: el administrador lo cancela');
  const sin = await ficha('tecnico', sugerido);
  assert.equal(sin.con('pfic-mant-titulo').length, 0);
  assert.ok(!sin.botones.includes('Crear recordatorio'), `${sin.botones}`);
  const con = await ficha('tecnico', hecho);
  assert.equal(con.con('pfic-mant-plan').length, 1, '🔴 ha perdido saber que hay un mantenimiento');
  assert.ok(!con.botones.includes('Cancelar'), `${con.botones}`);
});

test('SCRUM-1762al · 🔴 las etiquetas, el operario las lee y no las escribe', async () => {
  const ROTULO = (await ficha('admin')).titulos.find((t) => /etiqueta/i.test(t));
  assert.ok(ROTULO, 'CONTROL: el administrador tiene su bloque aunque no haya ninguna');
  const conDos = { tags: ['urgente', 'obra'] };
  const campos = (f) => f.nodos.filter((n) => n.tagName === 'INPUT' && n.value === 'urgente, obra').length;
  assert.equal(campos(await ficha('admin', conDos)), 1, 'CONTROL: el administrador las escribe');
  const op = await ficha('tecnico', conDos);
  assert.equal(campos(op), 0);
  assert.deepEqual(op.con('badge-slate').map((n) => n.textContent), ['urgente', 'obra'], '🔴 ha dejado de verlas');
  assert.ok(!(await ficha('tecnico')).titulos.includes(ROTULO), 'sin ninguna no hay nada que leer');
});

test('SCRUM-1762al · 🔴 los gastos y el margen ni se piden ni se pintan para el operario', async () => {
  const pide = (f) => f.pedidas.filter((u) => /\/expenses\/margin\//.test(u)).length;
  const admin = await ficha('admin');
  assert.equal(pide(admin), 1, 'CONTROL: el administrador los pide');
  assert.ok(admin.titulos.includes('Gastos y margen'), 'CONTROL: y los ve');
  assert.ok(admin.botones.includes('+ Añadir gasto a este trabajo'), 'CONTROL: y puede añadir uno');
  const op = await ficha('tecnico');
  assert.equal(pide(op), 0);
  assert.ok(!op.titulos.includes('Gastos y margen'), 'le decía «No hay datos de gastos.» cuando lo que no tiene es permiso');
});

const responsable = (f) => f.con('doc-asignados').map(() => f.con('doc-asignados-lectura').map((n) => n.textContent));
const ciegos = (f) => f.errores.filter((e) => /SCRUM-597/.test(e));

test('SCRUM-1762al · 🔴 con nadie asignado, el operario lee «Sin asignar» y no salta ningún error', async () => {
  const nadie = await ficha('tecnico');
  assert.deepEqual(ciegos(nadie), []);
  assert.deepEqual(responsable(nadie), [['Sin asignar']]);
  const uno = await ficha('tecnico', { asignados: [{ id: 5, name: 'ZZOPERARIO' }] });
  assert.deepEqual([ciegos(uno), responsable(uno)], [[], [['ZZOPERARIO']]], 'CONTROL: con alguien, su nombre');
});

test('SCRUM-1762al · 🔴 si los asignados no llegan, se avisa y no se dice que no hay nadie', async () => {
  for (const asignados of [undefined, null, 'ilegible']) {
    const f = await ficha('tecnico', { asignados });
    assert.equal(ciegos(f).length, 1, `${asignados}: 🔴 se ha callado el fallo`);
    assert.deepEqual(responsable(f), [], `${asignados}: 🔴 afirma que no hay nadie sin saberlo`);
  }
});
