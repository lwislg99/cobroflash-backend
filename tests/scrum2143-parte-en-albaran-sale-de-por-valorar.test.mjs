// SCRUM-2143 · UN PARTE QUE YA ESTÁ EN UN ALBARÁN SALE DE «PARTES POR VALORAR».
//
// Desde SCRUM-1695 el precio de ese trabajo se pone en el albarán, no en el parte: la fila se quedaba en la
// lista para siempre. La RUTA de verdad con la base doblada (como `scrum1691`); cada respuesta del doble
// EVALÚA su `where`, tenencia incluida: uno que devolviera todos los albaranes escondería partes ajenos a él.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';
const copia = (x) => JSON.parse(JSON.stringify(x));

/** Un parte firmado; sin precio si no se dice otra cosa. */
const parte = (id, precioUnitario = null) => ({
  id, merchantId: MERCHANT, jobId: 500 + id, customerId: null,
  numero: `PT-2026-${id}`, fecha: '2026-12-10T08:00:00.000Z', obra: null, referencia: null, tipo: null,
  tecnicos: [], notas: null, estado: 'firmado', firmadoAt: '2026-12-10T12:00:00.000Z', firmadoPorNombre: 'Firmante',
  invoiceId: null,
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Hora', precioUnitario, tipoIva: precioUnitario === null ? null : 21 }],
});

async function pendientes(partes, albaranes) {
  inyectarBase({
    'parteTrabajo.findMany': ({ where }) =>
      partes.filter((p) => p.merchantId === where.merchantId && p.estado === where.estado).map(copia),
    'albaran.findMany': typeof albaranes === 'function' ? albaranes : ({ where }) =>
      albaranes.filter((a) => a.merchantId === where.merchantId && where.parteId.in.includes(a.parteId)).map(copia),
  }, [RUTAS]);
  const router = moduloDeDist(RUTAS).default;
  const capa = router.stack.find((l) => l.route && l.route.path === '/oficina/pendientes' && l.route.methods.get);
  assert.ok(capa, '🔴 CIEGO: no encuentro GET /oficina/pendientes en el router de partes');
  const h = capa.route.stack[capa.route.stack.length - 1].handle;
  const r = { status: 200, data: undefined };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = copia(j); return res; } };
  await h(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, query: {}, params: {} }), res);
  return r;
}
const ids = (r) => r.data.pendientes.map((p) => p.id);
const albaran = (parteId, merchantId = MERCHANT) => ({ id: 900, merchantId, parteId });

test('SCRUM-2143 · 🔴 un parte firmado sin precios que ya está en un albarán no sale; el que no lo está, sí', async () => {
  const antes = await pendientes([parte(1), parte(2)], []);
  assert.deepEqual(ids(antes), [1, 2], '🔴 CIEGO: sin albaranes no salen los dos; lo de abajo sería un verde vacío');
  const r = await pendientes([parte(1), parte(2)], [albaran(1)]);
  assert.equal(r.status, 200);
  assert.deepEqual(ids(r), [2], `🔴 la lista enseña ${JSON.stringify(ids(r))}: el parte 1 ya está en un albarán`);
});

test('SCRUM-2143 · si era el único, la lista queda vacía y sigue diciendo cuántos firmados leyó', async () => {
  const r = await pendientes([parte(1)], [albaran(1)]);
  // La pantalla distingue «no queda ninguno» de «no se han podido leer» por `firmadosLeidos`.
  assert.deepEqual(r.data, { pendientes: [], firmadosLeidos: 1 });
});

test('SCRUM-2143 · control: el parte con todos sus precios sigue fuera, tenga albarán o no', async () => {
  assert.deepEqual(ids(await pendientes([parte(3, 40), parte(2)], [])), [2]);
});

test('SCRUM-2143 · regla 2: un albarán de OTRO negocio no esconde un parte', async () => {
  assert.deepEqual(ids(await pendientes([parte(1)], [albaran(1, MERCHANT + 1)])), [1]);
});

test('SCRUM-2143 · si los albaranes no se pueden leer, la lista falla: ni vacía ni a medias', async () => {
  const error = console.error;
  console.error = () => {};
  try {
    const r = await pendientes([parte(1)], () => { throw new Error('sin base'); });
    assert.equal(r.status, 500);
    assert.deepEqual(r.data, { error: 'internal_error' });
  } finally {
    console.error = error;
  }
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: 'sinPrecios.filter((p) => !enAlbaran.has(p.id))',
    a: 'sinPrecios',
    cae: 'SCRUM-2143 · 🔴 un parte firmado sin precios que ya está en un albarán no sale; el que no lo está, sí',
  },
];
