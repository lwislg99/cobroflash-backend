// tests/scrum1233v-anular-y-rectificar-sin-tripa.test.mjs — SCRUM-1233v
//
// AL FALLAR, ANULAR DECÍA «internal_error» (500) o «Failed to fetch» (sin red), y rectificar «Failed to fetch» (sin
// red). Ahora dicen los textos que ya existían. Lo que el servidor escribe para personas al anular se enseña igual.
// Cómo se anula y cómo se rectifica no cambia: se comprueba la petición entera.
//
// La vista REAL en el banco, con un servidor que falla. No sale nada: el `fetch` es del banco.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ANULAR = 'No se pudo anular la factura.';
const RECTIFICAR = 'Error emitiendo la rectificativa.';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "throw errorParaPersona(mensajeParaPersona({ data: d }, 'No se pudo anular la factura.'));",
    a: "throw errorParaPersona(d.message || d.error || 'No se pudo anular la factura.');", cae: 'SCRUM-1233v · 🔴 anular: ni el código del servidor ni «Failed to fetch»' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "throw errorParaPersona(mensajeParaPersona({ data: d }, 'No se pudo anular la factura.'));",
    a: "throw errorParaPersona('No se pudo anular la factura.');", cae: 'SCRUM-1233v · anular: la frase del servidor escrita para personas se enseña tal cual' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "err.textContent = mensajeParaPersona(e, 'No se pudo anular la factura.');",
    a: "err.textContent = e && e.message ? e.message : 'No se pudo anular la factura.';", cae: 'SCRUM-1233v · 🔴 anular: ni el código del servidor ni «Failed to fetch»' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "setStatus('error', mensajeParaPersona(e, 'Error emitiendo la rectificativa.'));",
    a: "setStatus('error', e && e.message ? e.message : 'Error emitiendo la rectificativa.');", cae: 'SCRUM-1233v · 🔴 rectificar: ni el código del servidor ni «Failed to fetch»' },
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: 'throw errorParaPersona(msg);', a: 'throw new Error(msg);',
    cae: 'SCRUM-1233v · rectificar: «ya tiene rectificativa» se sigue diciendo' },
  // SCRUM-1233w · el aviso de fallo al anular, en rojo.
  { fichero: 'public/dashboard/js/invoiceDetailView.js', de: "err.classList.add('error');", a: '', cae: 'SCRUM-1233v · 🔴 anular: ni el código del servidor ni «Failed to fetch»' },
];

const respuesta = (status, cuerpo) => ({
  ok: status < 400, status, statusText: String(status), headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo),
});
const FALLOS = {
  codigo: async () => respuesta(500, { error: 'internal_error' }),
  sinCodigo: async () => respuesta(500, {}),
  enBlanco: async () => respuesta(500, { error: 'internal_error', message: '  ' }),
  noEsJson: async () => ({ ...respuesta(502, null), json: async () => { throw new SyntaxError('Unexpected token <'); } }),
  sinRed: async () => { throw new TypeError('Failed to fetch'); },
};
const TRIPA = /API \d|internal_error|Failed to fetch|Unexpected token|\[PENDIENTE/;
const esperar = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const FACTURA = {
  id: 7, number: 'F-2026-0007', status: 'pending', type: 'F1', total: 121, currency: 'EUR',
  createdAt: '2026-11-02T09:00:00.000Z', customerName: 'Cliente Ejemplo',
  customer: { id: 1, name: 'Cliente Ejemplo', phone: '34000000001', email: 'cliente@ejemplo.test' },
  lines: [{ concept: 'Alicatado', qty: 1, price: 100, tax: 0.21 }], rectifiedBy: [],
};

async function ficha(fallo) {
  const banco = cargarDashboard(RAIZ);
  const { ctx } = banco;
  const llamadas = [];
  const visitas = [];
  ctx.appModoEmision = 'fiscal';
  ctx.confirm = () => true;
  ctx.apiRequest = async () => [];
  ctx.fetch = async (u, o = {}) => {
    if (String(o.method || 'GET').toUpperCase() !== 'GET') { llamadas.push([String(u), structuredClone(o)]); return fallo(); }
    return respuesta(200, /\/admin\/invoices\/7$/.test(String(u)) ? FACTURA : []);
  };
  const r = await pintarVista(banco, 'renderInvoiceDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no se pinta: ${r.error && r.error.message}`);
  ctx.renderAppView = (...a) => { visitas.push(a); };
  const nodos = () => [...new Set([...todos(r.contenedor), ...todos(ctx.document.body)])];
  const boton = (rotulo) => {
    const b = nodos().find((n) => n.tagName === 'BUTTON' && String(n.textContent).trim() === rotulo);
    assert.ok(b, `🔴 CIEGO: no encuentro «${rotulo}»`);
    return b;
  };
  return { ctx, llamadas, visitas, boton, visto: () => nodos().filter((n) => n && n._texto).map((n) => String(n._texto)) };
}

/** Anula hasta el final. Devuelve lo que se lee en el aviso del cuadro, el botón y las peticiones. */
async function anular(fallo) {
  const f = await ficha(fallo);
  f.boton('Anular factura…').click();
  const $ = (id) => f.ctx.document.getElementById(id);
  assert.ok($('anul-si') && $('anul-err'), '🔴 CIEGO: no se abre el cuadro de anular');
  const [si, err, motivo] = [$('anul-si'), $('anul-err'), $('anul-motivo')];
  motivo.value = 'duplicada';
  motivo.disparar('change');
  si.click();
  await esperar();
  return { ...f, aviso: String(err.textContent), si, err };
}

async function rectificar(fallo) {
  const f = await ficha(fallo);
  const mas = f.boton('⋯');
  await mas.click();
  const b = f.boton('Emitir factura rectificativa');
  b.click();
  await esperar();
  return { ...f, b, textos: f.visto() };
}

test('SCRUM-1233v · 🔴 anular: ni el código del servidor ni «Failed to fetch»', async () => {
  for (const [caso, fallo] of Object.entries(FALLOS)) {
    const r = await anular(fallo);
    assert.equal(r.aviso, ANULAR, caso);
    assert.equal(r.err.style.display, 'block', `🔴 ${caso}: el aviso no se ve`);
    assert.ok(r.err.classList.contains('alert') && r.err.classList.contains('error'), `🔴 ${caso}: el aviso no sale en rojo`);
    assert.equal(r.si.disabled, false, `🔴 ${caso}: el botón se queda muerto`);
  }
});

test('SCRUM-1233v · anular: la frase del servidor escrita para personas se enseña tal cual', async () => {
  const frase = 'Solo se anula una factura pendiente. Si ya se cobró, hay que rectificarla (R1), no anularla.';
  assert.equal((await anular(async () => respuesta(409, { error: 'invoice_not_pending', message: frase }))).aviso, frase);
});

test('SCRUM-1233v · 🔴 rectificar: ni el código del servidor ni «Failed to fetch»', async () => {
  // El último lleva un texto SIN FIRMAR del servidor (SCRUM-308): tampoco se enseña.
  const casos = { ...FALLOS, sinFirmar: async () => respuesta(409, { error: 'x', message: '[PENDIENTE microcopy oficial]' }) };
  for (const [caso, fallo] of Object.entries(casos)) {
    const r = await rectificar(fallo);
    assert.ok(r.textos.includes(RECTIFICAR), `🔴 ${caso}: no se lee «${RECTIFICAR}»: ${r.textos.join(' | ')}`);
    assert.doesNotMatch(r.textos.join(' | '), TRIPA, caso);
    assert.equal(r.b.disabled, false, `🔴 ${caso}: el botón se queda muerto`);
  }
});

test('SCRUM-1233v · rectificar: «ya tiene rectificativa» se sigue diciendo', async () => {
  const r = await rectificar(async () => respuesta(409, { error: 'already_rectified', rectification: { number: 'R-2026-0001' } }));
  assert.ok(r.textos.includes('Esta factura ya tiene rectificativa (R-2026-0001).'), r.textos.join(' | '));
});

test('SCRUM-1233v · lo que se manda, y lo que pasa si sale bien, es lo de siempre', async () => {
  const a = await anular(async () => respuesta(200, { ok: true, status: 'annulled' }));
  assert.deepEqual(a.llamadas, [['/admin/invoices/7/annul',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"motivo":"duplicada"}' }]]);
  assert.deepEqual(structuredClone(a.visitas), [['invoice-detail', { invoiceId: 7 }]]);
  const r = await rectificar(async () => respuesta(201, { id: 8, number: 'R-2026-0001' }));
  assert.deepEqual(r.llamadas, [['/admin/invoices/7/rectify', { method: 'POST' }]]);
  assert.deepEqual(structuredClone(r.visitas), [['invoice-detail', { invoiceId: 8 }]]);
});
