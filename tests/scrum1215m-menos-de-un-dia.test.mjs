// tests/scrum1215m-menos-de-un-dia.test.mjs — SCRUM-1215m (S2)
//
// Un cobro pedido hace menos de 24 horas decía «0 días» en la tabla y «Sin cobrar desde hace 0 días» en
// el móvil. Se monta la pantalla de Cobros real en el banco y se lee la celda pintada en los tres casos
// firmados (0, 1 y varios días), en sus dos formas.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/cobrosView.js',
    de: "if (n === 0) return 'menos de 1 día';",
    a: '',
    cae: 'un cobro de hace unas horas dice «Menos de 1 día»',
  },
];

const HORA = 3600000;
/** La celda «Sin cobrar» de un cobro pendiente creado hace esas horas. */
async function celdaDe(horas) {
  const cobro = {
    origen: 'charge', id: 1, fecha: new Date(Date.now() - horas * HORA).toISOString(), cliente: 'Cliente 1215m',
    concepto: null, importe: '10.00', moneda: 'EUR', metodo: null, metodoCubo: 'sin-metodo', estado: 'pending',
    referencia: null, numero: null, tipo: null, invoiceId: null, chargeId: 1, correoNoSalio: null,
  };
  const b = cargarDashboard(RAIZ, { datos: [cobro] });
  const r = await pintarVista(b, 'renderCobrosView');
  const celda = todos(r.contenedor).find((n) => n.className === 'cell-status' && n.hijos.length);
  assert.ok(celda, 'SUELO: la pantalla no ha pintado la celda del cobro pendiente');
  const de = (clase) => celda.hijos.find((h) => h.className === clase).textContent;
  return { tabla: de('solo-tabla'), movil: de('solo-card') };
}

test('SCRUM-1215m · 🔴 un cobro de hace unas horas dice «Menos de 1 día»', async () => {
  for (const horas of [0, 5, 23]) {
    assert.deepEqual(await celdaDe(horas), { tabla: 'Menos de 1 día', movil: 'Sin cobrar desde hace menos de 1 día' });
  }
});

test('SCRUM-1215m · de 1 día en adelante, igual que antes y con el singular', async () => {
  assert.deepEqual(await celdaDe(25), { tabla: '1 día', movil: 'Sin cobrar desde hace 1 día' });
  assert.deepEqual(await celdaDe(24 * 12 + 1), { tabla: '12 días', movil: 'Sin cobrar desde hace 12 días' });
});