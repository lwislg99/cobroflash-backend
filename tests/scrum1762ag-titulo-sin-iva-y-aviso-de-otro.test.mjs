// SCRUM-1762ag · el título de un apartado no lleva IVA en el PDF, y el fallo de un proveedor no sale en la ventana de otro.
//
// ① ② El esquema pone `tax: 0` a toda línea que no lo trae, también a los títulos: el papel les pintaba «0%» y las demás celdas vacías.
// ③ ④ Lo mismo que en Productos (SCRUM-1762ac): si abren otro mientras se guarda, el fallo del primero va en la página.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { lineasDePdf } from './_texto-del-pdf.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/invoicing/infra/pdf/pdf.service.ts', de: 'const vat = Number.isFinite(lineTotal) && Number.isFinite(l.tax)', a: 'const vat = Number.isFinite(l.tax)', cae: 'SCRUM-1762ag ①' },
  { fichero: 'src/modules/invoicing/infra/pdf/pdf.service.ts', de: 'const vat = Number.isFinite(lineTotal) && Number.isFinite(l.tax)', a: 'const vat = Number.isFinite(lineTotal) && l.tax', cae: 'SCRUM-1762ag ②' },
  { fichero: 'src/modules/invoicing/infra/pdf/pdf.service.ts', de: 'const vat = Number.isFinite(lineTotal) && Number.isFinite(l.tax)', a: 'const vat = lineTotal && Number.isFinite(l.tax)', cae: 'SCRUM-1762ag ②' },
  { fichero: 'public/dashboard/js/providersView.js', de: "codigoDelFalloProveedor(e), 'Error actualizando.'), guardado);", a: "codigoDelFalloProveedor(e), 'Error actualizando.'));", cae: 'SCRUM-1762ag ③' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'if (msg && _editingProvider !== guardado)', a: 'if (msg && !_editingProvider)', cae: 'SCRUM-1762ag ③' },
  { fichero: 'public/dashboard/js/providersView.js', de: "if (msg && _editingProvider !== guardado) return avisarSinMover('error', msg);", a: "if (msg && _editingProvider !== guardado) return setAlert('error', msg);", cae: 'SCRUM-1762ag ③' },
  { fichero: 'public/dashboard/js/providersView.js', de: 'if (msg && _editingProvider !== guardado)', a: 'if (msg)', cae: 'SCRUM-1762ag ④' },
];

/** Las filas del PDF de un presupuesto, con las líneas pasadas por el esquema, que es como se guardan. */
async function papel(lineas) {
  const { generateQuotePdf } = require('../dist/lib/pdf.js');
  const { CreateQuoteSchema } = require('../dist/core/validation/schemas.js');
  const lines = CreateQuoteSchema.shape.lines.parse(lineas);
  const { outPath } = await generateQuotePdf({
    quoteId: 917627000 + (process.pid % 1000), quoteNumber: 1, merchant: { name: 'QA' }, customer: { name: 'Cliente QA' }, currency: 'EUR',
    total: '121', lines, country: 'ES',
  });
  try {
    const r = lineasDePdf(fs.readFileSync(outPath));
    assert.equal(r.ok, true, `🔴 CIEGO: no sé leer el PDF: ${r.motivo}`);
    return { lines, fila: (rotulo) => {
      const l = r.lineas.filter((x) => x.texto.startsWith(rotulo));
      assert.equal(l.length, 1, `🔴 CIEGO: ${l.length} filas empiezan por «${rotulo}»`);
      return l[0].texto.slice(rotulo.length);
    } };
  } finally {
    fs.rmSync(outPath, { force: true });
  }
}

test('SCRUM-1762ag ① · en el PDF del presupuesto, el título de un apartado no lleva nada en la columna del IVA', async () => {
  const p = await papel([{ concept: 'COCINA', apartado: true }, { concept: 'Grifo', qty: 1, price: 100, tax: 0.21 }]);
  assert.equal(p.lines[0].tax, 0, '🔴 CIEGO: el esquema ya no pone el 0 que se pintaba');
  assert.equal(p.fila('COCINA'), '');
  assert.equal(p.fila('Grifo'), '1100,0021%100,00', '🔴 la línea que sí cobra ha cambiado');
});

test('SCRUM-1762ag ② · una línea al 0 %, también con precio 0, sigue diciendo «0%»', async () => {
  const p = await papel([{ concept: 'Tasa', qty: 1, price: 50, tax: 0 }, { concept: 'Regalo', qty: 1, price: 0, tax: 0 }]);
  assert.equal(p.fila('Tasa'), '150,000%50,00');
  assert.equal(p.fila('Regalo'), '10,000%0,00');
});

const espera = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const FALLO = 'Error actualizando.';

/** Proveedores con dos fichas. Lo que se guarda se queda en el aire hasta `rechazar()`. */
async function proveedores() {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  const items = [1, 2].map((id) => ({ id, name: `P${id}`, isActive: true }));
  const enElAire = [];
  b.ctx.fetch = async (ruta, o) => {
    if (o && o.method) {
      await new Promise((r) => enElAire.push(r));
      return { ok: false, status: 500, json: async () => ({ ok: false, error: 'internal_error' }) };
    }
    return { ok: true, json: async () => (String(ruta).startsWith('/admin/providers') ? { ok: true, items } : { id: 1 }) };
  };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderProvidersView(c);
  await espera(40);
  const nodo = (id) => todos(b.ctx.document.body).find((x) => x.id === id);
  const pulsa = async (n) => { assert.ok(n, '🔴 CIEGO: falta un botón'); n.disparar('click'); await espera(); };
  const p = { pagina: todos(c).find((x) => /^alert\b/.test(x.className || '')) };
  p.editar = async (cual) => {
    await pulsa(todos(c).filter((x) => x.tagName === 'BUTTON' && x.textContent === 'Editar')[cual]);
    p.caja = nodo('pf-prov-edit-aviso');
    assert.ok(p.caja, '🔴 CIEGO: no se ha abierto la ventana');
  };
  p.guardar = () => pulsa(nodo('pf-prov-edit-save'));
  p.cancelar = () => pulsa(nodo('pf-prov-edit-cancel'));
  p.rechazar = async () => { assert.equal(enElAire.length, 1, '🔴 CIEGO: no se está guardando'); enElAire.pop()(); await espera(); };
  /** [lo que dice la ventana, lo que dice la página] */
  p.dicen = () => [p.caja, p.pagina].map((x) => (x.hidden ? null : x.textContent));
  return p;
}

test('SCRUM-1762ag ③ · si falla un proveedor ya cerrado, se dice en la página, a la vista, y no en la ventana de otro', async () => {
  for (const abreOtro of [true, false]) {
    const p = await proveedores();
    await p.editar(0);
    await p.guardar();
    await p.cancelar();
    if (abreOtro) await p.editar(1);
    await p.rechazar();
    assert.deepEqual(p.dicen(), [null, FALLO], abreOtro ? '🔴 el fallo de uno sale en la ventana de otro' : '🔴 no se ha guardado y nadie lo dice');
    assert.ok(p.pagina.classList.contains('prod-aviso-fijo'), '🔴 con la página bajada no se ve');
  }
});

test('SCRUM-1762ag ④ · con su ventana abierta, el fallo se dice dentro, como siempre', async () => {
  const p = await proveedores();
  await p.editar(0);
  await p.guardar();
  await p.rechazar();
  assert.deepEqual(p.dicen(), [FALLO, null]);
});
