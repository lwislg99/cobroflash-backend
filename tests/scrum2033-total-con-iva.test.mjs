// SCRUM-2033 · EL TOTAL DE CADA LÍNEA DICE QUE LLEVA EL IVA DENTRO.
//
// S6 lo sufrió en el editor: 350 € → 423,50 € y nada decía por qué. Texto firmado por el orquestador
// por delegación (SCRUM-2033 c.24151): «Total · IVA incluido» en la línea del editor y en la columna de
// la vista previa, SOLO si hay cuota de IVA (la condición de SCRUM-1431). «Total del apartado» no cambia.
//
// Se mide POR EFECTO en el banco de vistas: se monta el editor de verdad y se lee lo que pinta.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
createRequire(import.meta.url)(path.join(RAIZ, 'public/dashboard/js/quoteApartados.js'));

/** Las mutaciones que tumban este test (contrato de `scripts/meta-guard-mutaciones.mjs`). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/quotesView.js',
    de: '      line.totalLabel.textContent = rotuloDelTotal(lineVat); // SCRUM-2033\n',
    a: '',
    cae: 'la línea del editor dice que su total lleva el IVA',
  },
  {
    fichero: 'public/dashboard/js/quotesView.js',
    de: 'return Math.round(cuota * 100) > 0 ? "Total · IVA incluido" : "Total";',
    a: 'return "Total · IVA incluido";',
    cae: 'al 0 %, en un suplido y en blanco sigue siendo «Total»',
  },
  {
    fichero: 'public/dashboard/js/quotesView.js',
    de: '["Concepto", "Cant.", "Precio", rotuloDelTotal(mayorCuota)]',
    a: '["Concepto", "Cant.", "Precio", "Total"]',
    cae: 'la columna de la vista previa lo dice en cuanto una línea lleva IVA',
  },
];

const CON_IVA = 'Total · IVA incluido';
const CLIENTE = { id: 5, name: 'QA2033', phone: '34000203300', mobile: '34000203300', email: 'qa2033@correo.es' };
const texto = (n) => String(n.textContent || '').trim();
const tieneClase = (n, c) => String(n.className || '').split(/\s+/).includes(c);

async function montar(lines) {
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url) => {
      let cuerpo = [];
      if (/\/admin\/customers/.test(String(url))) cuerpo = [CLIENTE];
      else if (/\/admin\/merchant$/.test(String(url))) cuerpo = { id: 7, name: 'Taller', defaultCurrency: 'EUR', country: 'ES', clausulasPresupuesto: [] };
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '' };
    },
  };
  const b = cargarDashboard(RAIZ, { red });
  b.ctx.appMerchantId = 7;
  b.ctx.renderAppView = () => {};
  const r = await pintarVista(b, 'renderQuotesView', { name: 'Copia', currency: 'EUR', paymentTerms: 'FULL_UPFRONT', lines });
  assert.equal(r.error, null, `SUELO: la vista no monta: ${r.error && r.error.message}`);
  await new Promise((ok) => setTimeout(ok, 0));
  return r.contenedor;
}

/** Rótulo e importe del total de cada tarjeta, como los ve la persona. */
function totales(contenedor) {
  return todos(contenedor).filter((n) => tieneClase(n, 'quote-line')).map((fila) => {
    const wrap = todos(fila).find((n) => tieneClase(n, 'quote-line__totalwrap'));
    return {
      rotulo: texto(todos(wrap).find((n) => tieneClase(n, 'quote-line__label'))),
      importe: texto(todos(wrap).find((n) => tieneClase(n, 'quote-line__total'))).replace(/\s/g, ' '),
    };
  });
}

/** La vista previa: su última cabecera y el importe de cada fila. */
function previa(contenedor) {
  const tabla = todos(contenedor).find((n) => tieneClase(n, 'preview-lines-table'));
  assert.ok(tabla, 'SUELO: no hay tabla en la vista previa');
  const ths = todos(tabla).filter((n) => n.tagName === 'TH').map(texto);
  assert.deepEqual(ths.slice(0, 3), ['Concepto', 'Cant.', 'Precio'], 'SUELO: no son las columnas de la vista previa');
  return ths[3];
}

test('SCRUM-2033 · 🔴 la línea del editor dice que su total lleva el IVA, y el importe no cambia', async () => {
  const c = await montar([{ concept: 'Mano de obra', qty: 1, price: 350, tax: 0.21 }]);
  assert.deepEqual(totales(c)[0], { rotulo: CON_IVA, importe: '423,50 €' });
});

test('SCRUM-2033 · 🔴 al 0 %, en un suplido y en blanco sigue siendo «Total»', async () => {
  const c = await montar([
    { concept: 'Exenta', qty: 1, price: 100, tax: 0 },
    { concept: 'Tasa', qty: 1, price: 40, tax: 0.21, suplido: true },
    { concept: 'Regalo', qty: 1, price: 0, tax: 0.21 },
  ]);
  const t = totales(c);
  assert.deepEqual(t.slice(0, 2), [{ rotulo: 'Total', importe: '100,00 €' }, { rotulo: 'Total', importe: '40,00 €' }]);
  assert.ok(t.length >= 3, 'SUELO: faltan líneas');
  assert.ok(t.slice(2).every((x) => x.rotulo === 'Total'), '🔴 una línea sin cuota afirma «IVA incluido»');
  assert.equal(previa(c), 'Total', '🔴 ninguna línea lleva IVA y la columna dice que sí');
});

test('SCRUM-2033 · 🔴 la columna de la vista previa lo dice en cuanto una línea lleva IVA', async () => {
  assert.equal(previa(await montar([
    { concept: 'Exenta', qty: 1, price: 100, tax: 0 },
    { concept: 'Grifo', qty: 1, price: 80, tax: 0.1 },
  ])), CON_IVA);
});

test('SCRUM-2033 · «Total del apartado» no se toca', async () => {
  const t = totales(await montar([{ concept: 'Baño', apartado: true }, { concept: 'Grifo', qty: 1, price: 80, tax: 0.21 }]));
  assert.deepEqual(t.slice(0, 2).map((x) => x.rotulo), ['Total del apartado', CON_IVA]);
});