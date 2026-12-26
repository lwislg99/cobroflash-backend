// tests/scrum2063-panel-sin-llave-de-espera.test.mjs — SCRUM-2063, paso ③
//
// `quote_requests.espera_token` es la llave de la página del CLIENTE: quien la tiene ve su solicitud.
// GET y PATCH de /admin/quote-requests devolvían la fila ENTERA, así que con la columna nueva la
// enseñarían en el panel. Aquí se llama a los handlers de verdad (dist/) con la base doblada.
//
// ⚠️ El doble MODELA una cosa de Prisma, y se dice: `omit: { campo: true }` quita ese campo y
// `select` devuelve solo lo pedido. Sin `omit` ni `select`, la fila sale ENTERA, llave incluida,
// que es lo que haría Prisma. El CONTROL lo demuestra: el mismo doble, sin `omit`, sí suelta la llave.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const LLAVE = 'llave-de-prueba-2063';
const FILA = {
  id: 7, merchantId: MERCHANT, customerId: 55, description: 'x', status: 'pending',
  esperaToken: LLAVE, visitaDesde: null, visitaHasta: null, visitaActualizadaAt: null,
  urgente: null, urgenteMotivo: null, urgenteMarcadoAt: null, createdAt: new Date(0),
};

/** Lo que Prisma devuelve para una fila, según `omit` y `select`. */
function comoPrisma(args) {
  if (args && args.select) {
    return Object.fromEntries(Object.keys(args.select).filter((k) => args.select[k]).map((k) => [k, FILA[k]]));
  }
  const fila = { ...FILA };
  for (const k of Object.keys((args && args.omit) || {})) if (args.omit[k]) delete fila[k];
  return fila;
}

const pedidas = [];
inyectarBase({
  'quoteRequest.findMany': (a) => { pedidas.push(['findMany', a]); return [{ ...comoPrisma(a), customer: null }]; },
  'quoteRequest.findFirst': (a) => { pedidas.push(['findFirst', a]); return comoPrisma(a); },
  'quoteRequest.update': (a) => { pedidas.push(['update', a]); return comoPrisma(a); },
  'attachment.findMany': () => [],
});

const router = moduloDeDist('../dist/modules/quoteRequests/app/routes/quoteRequests.routes.js').default;

function handler(verbo, ruta) {
  const capa = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[verbo]);
  assert.ok(capa, `🔴 CIEGO: no encuentro ${verbo.toUpperCase()} ${ruta}`);
  return capa.route.stack[capa.route.stack.length - 1].handle;
}

async function llamar(verbo, ruta, { params = {}, body = {}, query = {} } = {}) {
  const r = { status: 200, data: undefined };
  const res = new Proxy({}, {
    get: (_t, p) => {
      if (p === 'then') return undefined;
      if (p === 'status') return (s) => { r.status = s; return res; };
      if (p === 'json' || p === 'send') return (j) => { r.data = j; return res; };
      return () => res;
    },
  });
  await handler(verbo, ruta)(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params, body, query, teamMemberId: null }), res);
  return r;
}

test('SCRUM-2063 · CONTROL: sin omit, el doble devuelve la llave (si no, el test de abajo no prueba nada)', () => {
  assert.equal(comoPrisma({ where: {} }).esperaToken, LLAVE);
});

test('SCRUM-2063 · GET /admin/quote-requests no devuelve espera_token', async () => {
  pedidas.length = 0;
  const r = await llamar('get', '/', { query: { status: 'all' } });
  assert.equal(r.status, 200);
  assert.equal(r.data.length, 1, 'control: llega la fila');
  assert.equal(r.data[0].id, 7);
  assert.ok(!('esperaToken' in r.data[0]), 'el panel no recibe la llave del cliente');
  assert.ok(!JSON.stringify(r.data).includes(LLAVE));
});

test('SCRUM-2063 · PATCH /admin/quote-requests/:id no devuelve espera_token, y la búsqueda previa solo pide el id', async () => {
  pedidas.length = 0;
  const r = await llamar('patch', '/:id', { params: { id: '7' }, body: { status: 'done' } });
  assert.equal(r.status, 200);
  assert.equal(r.data.id, 7, 'control: llega la fila actualizada');
  assert.ok(!('esperaToken' in r.data));
  assert.ok(!JSON.stringify(r.data).includes(LLAVE));
  const previa = pedidas.find(([m]) => m === 'findFirst');
  assert.ok(previa, 'control: hubo búsqueda previa');
  assert.deepEqual(previa[1].where, { id: 7, merchantId: MERCHANT }, 'multi-tenant: filtra por merchant');
});
