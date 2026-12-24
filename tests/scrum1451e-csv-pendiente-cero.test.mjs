// tests/scrum1451e-csv-pendiente-cero.test.mjs — SCRUM-1451e
//
// EL CSV DE TRABAJOS DECÍA «PAGADO» Y, AL LADO, «PENDIENTE 0,02». Desde SCRUM-1451d hasta 2 céntimos de menos es
// Pagado; ahora su «Pendiente» es 0. La regla es la de `estadoCobroFor`: el CSV mira el estado, no tiene otro margen.
// NO cambia lo cobrado de más (sale en negativo, como antes) ni los totales por operario.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';

const EXPORT = '../dist/modules/exports/domain/exportData.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/exports/domain/exportData.ts', de: "csvNum(estado === 'Pagado' ? Math.min(falta, 0) : falta),", a: 'csvNum(falta),', cae: 'SCRUM-1451e · Pagado por el margen' },
  { fichero: 'src/modules/exports/domain/exportData.ts', de: "csvNum(estado === 'Pagado' ? Math.min(falta, 0) : falta),", a: "csvNum(estado === 'Pagado' ? 0 : falta),", cae: 'SCRUM-1451e · lo cobrado de más' },
  { fichero: 'src/modules/exports/domain/exportData.ts', de: "csvNum(estado === 'Pagado' ? Math.min(falta, 0) : falta),", a: 'csvNum(Math.min(falta, 0)),', cae: 'SCRUM-1451e · control' },
];

/** [«Pendiente», «Estado de cobro»] de un trabajo, leídos por el NOMBRE de su columna. */
async function fila(totalAceptado, totalCobrado) {
  inyectarBase({
    'job.findMany': () => [{ id: 1, merchantId: MERCHANT, titulo: 'Obra', status: 'scheduled', customerId: 55, operarioId: null, scheduledAt: new Date(), createdAt: new Date(), totalAceptado, totalCobrado }],
    'customer.findMany': () => [], 'teamMember.findMany': () => [],
  }, [EXPORT]);
  const { header, rows } = await moduloDeDist(EXPORT).buildTrabajos(MERCHANT, {});
  assert.equal(rows.length, 1, '🔴 CIEGO: no ha salido la fila del trabajo');
  const celdas = rows[0].split(';').map((c) => c.replace(/^"|"$/g, ''));
  assert.equal(celdas.length, header.length, '🔴 CIEGO: la fila no casa con su cabecera');
  return ['Pendiente', 'Estado de cobro'].map((c) => celdas[header.indexOf(c)]);
}

test('SCRUM-1451e · Pagado por el margen: «Pendiente» es 0,00', async () => {
  for (const cobrado of ['3.39', '3.38']) assert.deepEqual(await fila('3.40', cobrado), ['0,00', 'Pagado']);
});

test('SCRUM-1451e · control: exacto, a medias, sin cobrar y sin importe, como antes', async () => {
  assert.deepEqual(await fila('3.40', '3.40'), ['0,00', 'Pagado']);
  assert.deepEqual(await fila('3.40', '3.37'), ['0,03', 'Parcial']);
  assert.deepEqual(await fila('0.02', '0'), ['0,02', 'Pendiente']);
  assert.deepEqual(await fila(null, '0'), ['0,00', '']);
});

test('SCRUM-1451e · lo cobrado de más sigue saliendo en negativo', async () => {
  assert.deepEqual(await fila('3.40', '4.00'), ['-0,60', 'Pagado']);
});
