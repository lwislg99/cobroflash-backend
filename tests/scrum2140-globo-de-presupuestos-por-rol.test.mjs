// SCRUM-2140 · EL GLOBO «PRESUPUESTOS» CUENTA LO QUE ENSEÑA LA LISTA QUE ABRE, PARA ESE ROL.
//
// La misma regla que SCRUM-2138 puso en el de Facturas. Se piden las DOS rutas de verdad (`GET /admin/quotes`
// y la que alimenta el globo) sobre las MISMAS filas y se comparan entre sí: si mañana la lista cambia de
// criterio y el globo no, cae aquí. Sin base: el doble evalúa el `where` entero y LANZA con lo que no sepa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));

const NEGOCIO = 42;
const ANA = 30;   // con presupuestos suyos por cada camino
const BLAS = 31;  // sin ninguno

const presupuesto = (id, extra = {}) => ({
  id, merchantId: NEGOCIO, status: 'sent', teamMemberId: null, jobId: null, asignados: [], archivedAt: null,
  quoteNumber: null, seriesYear: 2026, revision: 0, total: 10, currency: 'EUR', customer: { id: 1, name: 'Marta' }, charge: null, signatureUrl: null,
  createdAt: new Date('2026-12-01T10:00:00Z'), updatedAt: new Date('2026-12-01T10:00:00Z'), ...extra,
});
const PRESUPUESTOS = [
  presupuesto(1, { teamMemberId: ANA }),                                    // autora
  presupuesto(2, { asignados: [{ teamMemberId: ANA }], quoteNumber: 12 }),  // asignada al documento
  presupuesto(3, { quoteNumber: 12 }),                                      // otra revisión del que lleva
  presupuesto(4, { jobId: 700 }),                                           // un adicional de su Trabajo
  presupuesto(5), presupuesto(6),                                           // de la oficina
  presupuesto(7, { teamMemberId: ANA, status: 'draft' }),                   // suyo, sin enviar
  presupuesto(8, { teamMemberId: ANA, archivedAt: new Date(0) }),           // suyo, archivado: fuera de la lista
  presupuesto(9, { merchantId: 43, teamMemberId: ANA }),                    // de otro negocio
];
const TRABAJOS = [{ id: 700, merchantId: NEGOCIO, quoteId: null, operarioId: ANA }];

function casa(fila, where = {}) {
  return Object.entries(where).every(([k, v]) => {
    if (v === undefined) return true;
    if (k === 'OR') return v.some((w) => casa(fila, w));
    if (k === 'AND') return (Array.isArray(v) ? v : [v]).every((w) => casa(fila, w));
    if (!(k in fila)) throw new Error(`🔴 EL DOBLE NO TIENE LA COLUMNA \`${k}\``);
    if (v === null || typeof v !== 'object') return fila[k] === v;
    return Object.entries(v).every(([op, x]) => {
      if (op === 'not' && (x === null || typeof x !== 'object')) return fila[k] !== x;
      if (op === 'in' && Array.isArray(x)) return x.includes(fila[k]);
      if (op === 'gte') return fila[k] >= x;
      if (op === 'lt') return fila[k] < x;
      if (op === 'some' && Array.isArray(fila[k])) return fila[k].some((f) => casa(f, x));
      throw new Error(`🔴 EL DOBLE NO SABE EVALUAR \`${k}: { ${op} }\`. Enséñaselo; no lo des por bueno.`);
    });
  });
}
const queCasan = (a) => PRESUPUESTOS.filter((q) => casa(q, a?.where));
const TABLAS = {
  quote: {
    findMany: async (a) => queCasan(a),
    count: async (a) => queCasan(a).length,
    aggregate: async (a) => {
      // Las sumas de `/home` que no son la del globo llevan fechas u otros estados: a cero, sin evaluarlas.
      if (a?.where?.status !== 'sent') return { _sum: { total: 0 }, _count: { id: 0 } };
      const filas = queCasan(a);
      return { _sum: { total: filas.length * 10 }, _count: { id: filas.length } };
    },
    groupBy: async () => [],
  },
  invoice: { findMany: async () => [], count: async () => 6, aggregate: async () => ({ _sum: { total: 0 }, _count: { id: 6 } }), groupBy: async () => [] },
  job: { findMany: async (a) => TRABAJOS.filter((t) => t.merchantId === a.where.merchantId && JSON.stringify(a.where).includes(String(t.operarioId))) },
  merchant: { findUnique: async () => ({ id: NEGOCIO, timezone: 'Europe/Madrid' }) },
  quoteRequest: { count: async () => 1 },
  expense: { aggregate: async () => ({ _sum: { amount: 0 }, _count: { id: 0 } }) },
};
const prisma = new Proxy({}, {
  get: (_t, tabla) => new Proxy({}, {
    get: (_m, metodo) => TABLAS[tabla]?.[metodo] ?? (async () => {
      if (!(tabla in TABLAS) && metodo === 'count') return 0;
      if (!(tabla in TABLAS) && metodo === 'findMany') return [];
      throw new Error(`🔴 EL DOBLE NO TIENE \`${String(tabla)}.${String(metodo)}\``);
    }),
  }),
});
const R_PRISMA = require_.resolve('./dist/core/db/prisma.js');
require_.cache[R_PRISMA] = { id: R_PRISMA, filename: R_PRISMA, loaded: true, exports: { prisma } };

const MONTAJES = {
  '/admin/metrics': './dist/modules/metrics/app/routes/metrics.routes.js',
  '/admin/quotes': './dist/modules/system/app/routes/quotesAdmin.routes.js',
};

async function pedir(quien, url) {
  const express = require_('express');
  const app = express();
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ merchantId: NEGOCIO, ...quien })); next(); });
  for (const [prefijo, rel] of Object.entries(MONTAJES)) app.use(prefijo, require_(rel).default);
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    // `agent: false`, nunca `fetch`: ver el aviso de libuv en scrum1107b.
    return await new Promise((ok, mal) => {
      http.get({ host: '127.0.0.1', port: server.address().port, path: url, agent: false }, (res) => {
        let d = '';
        res.setEncoding('utf8');
        res.on('data', (t) => { d += t; });
        res.on('end', () => {
          if (res.statusCode !== 200) return mal(new Error(`🔴 CIEGO: ${url} contestó ${res.statusCode} ${d}`));
          return ok(JSON.parse(d));
        });
      }).on('error', mal);
    });
  } finally {
    await new Promise((r) => server.close(r));
  }
}

const tecnico = (teamMemberId) => ({ rol: 'tecnico', teamMemberId });
const ADMIN = { rol: 'admin', teamMemberId: null };
const idsDeSuLista = async (quien, resto = '') => (await pedir(quien, `/admin/quotes?status=sent${resto}`)).map((q) => q.id).sort();
const globo = async (quien) => (await pedir(quien, '/admin/metrics/inicio')).quotesAwaiting;

test('SCRUM-2140 · 🔴 al Técnico sin presupuestos suyos el globo le dice 0, como su lista', async () => {
  assert.deepEqual(await idsDeSuLista(tecnico(BLAS)), [], '🔴 CIEGO: su lista no sale vacía');
  const n = await globo(tecnico(BLAS));
  assert.equal(n, 0, `🔴 el globo le dice ${n} y su lista está vacía: cuenta los del negocio`);
});

test('SCRUM-2140 · el globo del Técnico cuenta sus presupuestos enviados, por todos los caminos, y ninguno más', async () => {
  const lista = await idsDeSuLista(tecnico(ANA));
  assert.deepEqual(lista, [1, 2, 3, 4], '🔴 CIEGO: su lista no enseña los suyos; el doble no evalúa el recorte');
  assert.equal(await globo(tecnico(ANA)), lista.length, '🔴 el globo no cuenta lo mismo que la lista que abre');
});

test('SCRUM-2140 · un presupuesto suyo ARCHIVADO no entra en el globo: su lista no lo enseña', async () => {
  assert.deepEqual(await idsDeSuLista(tecnico(ANA), '&archivados=1'), [8], '🔴 CIEGO: no hay archivado suyo que contar');
  assert.equal(await globo(tecnico(ANA)), 4, '🔴 el globo cuenta un presupuesto archivado que la lista no enseña');
});

test('SCRUM-2144 · 🔴 el globo del administrador cuenta lo mismo que su lista de enviados: sin los archivados', async () => {
  const lista = await idsDeSuLista(ADMIN);
  assert.deepEqual(lista, [1, 2, 3, 4, 5, 6], '🔴 CIEGO: su lista no enseña todos los enviados del negocio');
  assert.deepEqual(await idsDeSuLista(ADMIN, '&archivados=1'), [8], '🔴 CIEGO: no hay enviado archivado que contar');
  const home = await pedir(ADMIN, '/admin/metrics/home');
  assert.equal(home.quotesAwaiting, lista.length, `🔴 el globo dice ${home.quotesAwaiting} y su lista enseña ${lista.length}`);
  // El importe de «Tienes en juego» va con los mismos presupuestos (10 € cada uno en el doble).
  assert.equal(home.awaitingAmount, lista.length * 10, '🔴 el importe suma presupuestos que el recuento no cuenta');
});

test('SCRUM-2144 · el archivado vuelve a contar si se desarchiva; si el cliente lo acepta vuelve a la lista, pero ya no espera respuesta', async () => {
  const fila = PRESUPUESTOS.find((q) => q.id === 8);
  const original = { ...fila };
  const enLista = async () => (await pedir(ADMIN, '/admin/quotes')).some((q) => q.id === 8);
  const espera = async () => (await pedir(ADMIN, '/admin/metrics/home')).quotesAwaiting;
  try {
    assert.deepEqual([await enLista(), await espera()], [false, 6]);
    fila.archivedAt = null; // desarchivar
    assert.deepEqual([await enLista(), await espera()], [true, 7]);
    fila.status = 'accepted'; // lo que escribe la decisión del cliente: `accepted` y sin archivar
    assert.deepEqual([await enLista(), await espera()], [true, 6]);
  } finally {
    Object.assign(fila, original);
  }
});

test('SCRUM-2140 · control: los otros globos no cambian, ni los del administrador ni los del Técnico', async () => {
  // Decía 7, el archivado incluido. Desde SCRUM-2144 son 6 por decisión: lo mira el caso de arriba.
  const home = await pedir(ADMIN, '/admin/metrics/home');
  assert.deepEqual([home.pendingCount, home.quotesAwaiting, home.pendingRequests], [6, 6, 1], '🔴 ha cambiado un globo del administrador');
  const inicio = await pedir(tecnico(BLAS), '/admin/metrics/inicio');
  assert.deepEqual(['pendingCount' in inicio, inicio.pendingRequests], [false, 1]); // SCRUM-1762as · el de Facturas ya no le llega
  assert.equal((await pedir(ADMIN, '/admin/metrics/inicio')).pendingCount, 6);
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/metrics/domain/metrics.service.ts',
    de: "status: 'sent', archivedAt: null }, // SCRUM-2144",
    a: "status: 'sent' },",
    cae: 'SCRUM-2144 · 🔴 el globo del administrador cuenta lo mismo que su lista de enviados: sin los archivados',
  },
  {
    fichero: 'src/modules/metrics/domain/metrics.service.ts',
    de: '...(recorte ? { AND: [recorte] } : {}), // el globo de Presupuestos',
    a: '',
    cae: 'SCRUM-2140 · 🔴 al Técnico sin presupuestos suyos el globo le dice 0, como su lista',
  },
  {
    fichero: 'src/modules/metrics/domain/metrics.service.ts',
    de: "status: 'sent', archivedAt: null,",
    a: "status: 'sent',",
    cae: 'SCRUM-2140 · un presupuesto suyo ARCHIVADO no entra en el globo: su lista no lo enseña',
  },
];
