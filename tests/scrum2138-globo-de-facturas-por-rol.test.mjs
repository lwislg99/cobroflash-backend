// SCRUM-2138 · EL GLOBO «FACTURAS» CUENTA LO QUE ENSEÑA LA LISTA QUE ABRE, PARA ESE ROL.
//
// Medido en yaqu.app el 23-dic-2026: a un Técnico sin ninguna factura suya el globo le decía 6 —las
// pendientes de todo el negocio— y la lista le salía vacía.
//
// Se piden las DOS rutas de verdad (`GET /admin/invoices` y la que alimenta el globo) sobre las MISMAS
// filas, y se comparan entre sí. No se compara con un número escrito a mano nada más: si mañana la lista
// cambia de criterio y el globo no, cae aquí. Sin base: la de prueba evalúa el `where` entero y LANZA con
// lo que no sepa evaluar, porque un doble que ignora media condición mide otra cosa (SCRUM-1315).
//
// SCRUM-1762as (fundador, 27-dic-2026) · cuántas facturas están sin cobrar es estado de cobro: el Técnico se
// queda sin ese globo y sin poder filtrar su lista por él. Lo de arriba se mide con quien sí lo recibe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));

const NEGOCIO = 42;
const ANA = 30;   // con facturas suyas por cada camino
const BLAS = 31;  // sin ninguna: el caso medido en yaqu.app

// ── LAS FILAS ───────────────────────────────────────────────────────────────────────────────
const presupuesto = (id, teamMemberId, jobId = null) => ({ id, teamMemberId, jobId });
const factura = (id, extra = {}) => ({
  id, merchantId: NEGOCIO, status: 'pending', type: 'F1', quoteId: null, quote: null, asignados: [], rectifies: null,
  number: `F-${id}`, total: 10, currency: 'EUR', lines: [], customer: { id: 1, name: 'Marta' }, createdAt: new Date(0), ...extra,
});
const FACTURAS = [
  factura(1, { quoteId: 101, quote: presupuesto(101, ANA) }),                  // autora del presupuesto
  factura(2, { asignados: [{ teamMemberId: ANA }] }),                          // asignada al documento
  factura(3, { quoteId: 103, quote: presupuesto(103, null, 700) }),            // de su Trabajo
  factura(4), factura(5), factura(6),                                          // de la oficina
  factura(7, { quoteId: 101, quote: presupuesto(101, ANA), status: 'paid' }),  // suya, ya cobrada
  factura(8, { quoteId: 101, quote: presupuesto(101, ANA), type: 'JUST' }),    // suyo, y no es factura
  factura(9, { merchantId: 43, quoteId: 101, quote: presupuesto(101, ANA) }),  // de otro negocio
];
const TRABAJOS = [{ id: 700, merchantId: NEGOCIO, quoteId: null, operarioId: ANA }];

// ── LA BASE DE PRUEBA ───────────────────────────────────────────────────────────────────────
function casa(fila, where = {}) {
  return Object.entries(where).every(([k, v]) => {
    if (v === undefined) return true;
    if (k === 'OR') return v.some((w) => casa(fila, w));
    if (k === 'AND') return v.every((w) => casa(fila, w));
    if (v === null || typeof v !== 'object') return fila[k] === v;
    if (k === 'quote' || k === 'rectifies') return fila[k] != null && casa(fila[k], v);
    return Object.entries(v).every(([op, x]) => {
      if (op === 'not' && typeof x !== 'object') return fila[k] !== x;
      if (op === 'in' && Array.isArray(x)) return x.includes(fila[k]);
      if (op === 'notIn' && Array.isArray(x)) return !x.includes(fila[k]); // SCRUM-2190c
      if (op === 'some' && Array.isArray(fila[k])) return fila[k].some((f) => casa(f, x));
      throw new Error(`🔴 EL DOBLE NO SABE EVALUAR \`${k}: { ${op} }\`. Enséñaselo; no lo des por bueno.`);
    });
  });
}
const facturasQueCasan = (args) => FACTURAS.filter((f) => casa(f, args?.where));
const TABLAS = {
  invoice: {
    findMany: async (a) => facturasQueCasan(a),
    count: async (a) => facturasQueCasan(a).length,
    aggregate: async (a) => {
      // Las demás sumas de `/home` llevan fechas y no son la cifra del globo: a cero, sin evaluarlas.
      if (a.where.status !== 'pending') return { _sum: { total: 0 }, _count: { id: 0 } };
      const filas = facturasQueCasan(a);
      return { _sum: { total: filas.reduce((s, f) => s + f.total, 0) }, _count: { id: filas.length } };
    },
    groupBy: async () => [],
  },
  // Los tres ejes del Trabajo salen de `whereSuyoElTrabajo`; aquí basta con el del operario.
  job: { findMany: async (a) => TRABAJOS.filter((t) => t.merchantId === a.where.merchantId && JSON.stringify(a.where).includes(String(t.operarioId))) },
  albaran: { findMany: async () => [] },
  quote: { count: async () => 5, findMany: async () => [], aggregate: async () => ({ _sum: { total: 0 }, _count: { id: 5 } }) },
  quoteRequest: { count: async () => 1 },
  expense: { aggregate: async () => ({ _sum: { amount: 0 }, _count: { id: 0 } }) },
};
const prisma = new Proxy({}, {
  get: (_t, tabla) => new Proxy({}, {
    get: (_m, metodo) => TABLAS[tabla]?.[metodo] ?? (async () => {
      // `/home` lee además tablas que no deciden ningún globo: vacías. Las de arriba, o se saben o lanza.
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
  '/admin/invoices': './dist/modules/system/app/routes/invoicesAdmin.routes.js',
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
const idsDeSuLista = async (quien) => (await pedir(quien, '/admin/invoices?status=pending')).map((f) => f.id).sort();

test('SCRUM-2138 · 🔴 al Técnico sin facturas suyas no le llega el globo de Facturas; al administrador, sí', async () => {
  assert.deepEqual(await idsDeSuLista(tecnico(BLAS)), [], '🔴 CIEGO: su lista no sale vacía; no es el caso medido');
  assert.equal('pendingCount' in await pedir(tecnico(BLAS), '/admin/metrics/inicio'), false, '🔴 al Técnico le viaja cuántas facturas están sin cobrar');
  assert.equal((await pedir(ADMIN, '/admin/metrics/inicio')).pendingCount, 6, '🔴 al administrador le falta su globo');
});

test('SCRUM-2138 · 🔴 al Técnico con facturas suyas tampoco, ni puede filtrarlas por pendientes; el administrador, las dos cosas', async () => {
  // La 7 es suya y está cobrada: con el filtro puesto le sale igual, así que no le dice cuáles se deben.
  assert.deepEqual(await idsDeSuLista(tecnico(ANA)), [1, 2, 3, 7], '🔴 la lista le separa las cobradas de las que se deben');
  assert.equal('pendingCount' in await pedir(tecnico(ANA), '/admin/metrics/inicio'), false, '🔴 al Técnico le viaja cuántas facturas están sin cobrar');
  const lista = await idsDeSuLista(ADMIN);
  assert.deepEqual(lista, [1, 2, 3, 4, 5, 6], '🔴 al administrador no se le filtra la lista');
  assert.equal((await pedir(ADMIN, '/admin/metrics/inicio')).pendingCount, lista.length, '🔴 el globo no cuenta lo mismo que la lista que abre');
});

test('SCRUM-2138 · un justificante pendiente no entra en el globo: la lista no lo enseña', async () => {
  const justificantes = FACTURAS.filter((f) => f.type === 'JUST' && f.quote?.teamMemberId === ANA && f.status === 'pending');
  assert.equal(justificantes.length, 1, '🔴 CIEGO: no hay justificante pendiente suyo que contar');
  for (const quien of [tecnico(ANA), ADMIN]) assert.ok(!(await idsDeSuLista(quien)).includes(justificantes[0].id));
  assert.equal('pendingCount' in await pedir(tecnico(ANA), '/admin/metrics/inicio'), false);
  assert.equal((await pedir(ADMIN, '/admin/metrics/inicio')).pendingCount, 6, '🔴 el globo cuenta un justificante que la lista no enseña');
});

test('SCRUM-2138 · control: los globos del administrador siguen contando todo el negocio, y los otros dos del Técnico no cambian', async () => {
  const home = await pedir(ADMIN, '/admin/metrics/home');
  const facturasDelNegocio = await idsDeSuLista(ADMIN);
  assert.deepEqual(facturasDelNegocio, [1, 2, 3, 4, 5, 6]);
  assert.ok(home.pendingCount >= facturasDelNegocio.length, `🔴 al administrador se le ha recortado el globo: ${home.pendingCount}`);
  assert.deepEqual([home.quotesAwaiting, home.pendingRequests], [5, 1]);
  const inicio = await pedir(tecnico(BLAS), '/admin/metrics/inicio');
  assert.deepEqual([inicio.quotesAwaiting, inicio.pendingRequests], [5, 1]);
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/metrics/app/routes/metrics.routes.ts',
    de: '!veEconomiaDelNegocio(req.userRole),',
    a: 'false,',
    cae: 'SCRUM-2138 · 🔴 al Técnico sin facturas suyas no le llega el globo de Facturas; al administrador, sí',
  },
  {
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: 'req.query.status && veEconomiaDelNegocio(req.userRole)',
    a: 'req.query.status',
    cae: 'SCRUM-2138 · 🔴 al Técnico con facturas suyas tampoco, ni puede filtrarlas por pendientes; el administrador, las dos cosas',
  },
  {
    fichero: 'src/modules/metrics/domain/metrics.service.ts',
    de: "type: { not: 'JUST' }, // la lista de Facturas no los enseña",
    a: '',
    cae: 'SCRUM-2138 · un justificante pendiente no entra en el globo: la lista no lo enseña',
  },
];
