// tests/scrum2161-archivado-fuera-de-la-precarga.test.mjs — SCRUM-2161
//
// Un trabajo ARCHIVADO se seguía bajando al móvil y contaba en «Llevas N»: la precarga no miraba
// `archivedAt`, y archivar mueve `updatedAt`, así que uno recién archivado entraba como «reciente».
//
// El doble APLICA el `where` que recibe (igualdades, `not`, `in`, rangos, `OR`, `AND`), y ante una
// condición que no conoce revienta: un filtro que no se evalúa no puede dar verde.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  construirPaquetePrecarga, motivosDePrecarga, ALBARAN_FIRMABLE, PRECARGA_LISTA,
} from '../dist/modules/jobs/domain/precarga.service.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/jobs/domain/precarga.service.ts',
    de: 'const suyosYVivos = { merchantId, archivedAt: null };',
    a: 'const suyosYVivos = { merchantId };',
    cae: 'archivado con un albarán por firmar no entra',
  },
  {
    fichero: 'src/modules/jobs/domain/precarga.service.ts',
    de: 'if (job.archivedAt) return [];',
    a: '',
    cae: 'el criterio dice lo mismo que la consulta',
  },
];

const AHORA = new Date('2026-12-23T10:00:00.000Z');
const dias = (n) => new Date(AHORA.getTime() + n * 86_400_000);
const EMPRESA = 7;
const ANA = 5;

function cumple(valor, cond) {
  if (cond === null || typeof cond !== 'object' || cond instanceof Date) return (valor ?? null) === cond;
  return Object.entries(cond).every(([op, x]) => {
    if (op === 'not') return (valor ?? null) !== x;
    if (op === 'in') return x.includes(valor);
    if (op === 'gte') return valor != null && valor >= x;
    if (op === 'lt') return valor != null && valor < x;
    throw new Error(`🔴 CIEGO: el doble no sabe evaluar «${op}».`);
  });
}
const casa = (fila, where) => Object.entries(where).every(([k, c]) => {
  if (k === 'OR') return c.some((w) => casa(fila, w));
  if (k === 'AND') return c.every((w) => casa(fila, w));
  return cumple(fila[k], c);
});
const tabla = (filas) => ({ findMany: async ({ where }) => filas.filter((f) => casa(f, where)) });

const trabajo = (o) => ({
  id: 1, merchantId: EMPRESA, customerId: 100, titulo: 'Baño', status: 'en_curso', scheduledAt: null,
  updatedAt: AHORA, archivedAt: null, assignedUserId: ANA, operarioId: null, ...o,
});
const albaran = (id, jobId) => ({
  id, merchantId: EMPRESA, jobId, numero: `ALB-${id}`, estado: ALBARAN_FIRMABLE, fecha: AHORA,
  fechaEntrega: null, lugarEntrega: null, modoValoracion: 'SIN_VALORAR', lineas: [], notas: null,
  customerName: 'Comunidad', customerLegalName: null,
});

async function paquete(jobs, tecnico = null) {
  const r = await construirPaquetePrecarga(EMPRESA, AHORA, {
    job: tabla(jobs),
    albaran: tabla(jobs.map((j) => albaran(j.id * 10, j.id))),
    customer: tabla([{ id: 100, merchantId: EMPRESA, name: 'Comunidad' }]),
  }, tecnico);
  assert.equal(r.estado, PRECARGA_LISTA, `🔴 CIEGO: el paquete no se construyó: ${r.motivo}`);
  return { albaranes: r.albaranes.map((a) => a.id).sort((a, b) => a - b), total: r.trabajos.total };
}

test('SCRUM-2161 · un trabajo archivado con un albarán por firmar no entra, ni cuenta, por ninguna de las dos vías', async () => {
  const jobs = [
    trabajo({ id: 1 }), // el vivo: sin él, «no entra nada» sería trivial
    trabajo({ id: 2, archivedAt: AHORA }), // recién archivado: «reciente» por su updatedAt
    trabajo({ id: 3, archivedAt: dias(-20), updatedAt: dias(-20), scheduledAt: AHORA }), // agendado para hoy
  ];
  assert.deepEqual(await paquete(jobs), { albaranes: [10], total: 1 }, '🔴 el paquete del dueño lleva trabajos archivados.');
  assert.deepEqual(await paquete(jobs, ANA), { albaranes: [10], total: 1 }, '🔴 el paquete del técnico lleva trabajos archivados.');
});

test('SCRUM-2161 · al desarchivarlo, vuelve', async () => {
  const archivado = trabajo({ id: 2, archivedAt: AHORA });
  assert.deepEqual(await paquete([archivado]), { albaranes: [], total: 0 });
  assert.deepEqual(await paquete([{ ...archivado, archivedAt: null }]), { albaranes: [20], total: 1 });
});

test('SCRUM-2161 · el criterio dice lo mismo que la consulta', () => {
  assert.deepEqual(motivosDePrecarga(trabajo({ scheduledAt: AHORA }), AHORA), ['agendado', 'reciente'], '🔴 CIEGO: el vivo no entra.');
  assert.deepEqual(motivosDePrecarga(trabajo({ scheduledAt: AHORA, archivedAt: AHORA }), AHORA), []);
});
