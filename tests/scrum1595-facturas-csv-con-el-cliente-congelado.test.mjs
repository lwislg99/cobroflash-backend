// SCRUM-1595 · EL LISTADO DE FACTURAS QUE SE DESCARGA DICE EL CLIENTE QUE LLEVA LA FACTURA.
//
// `GET /admin/exports/invoices.csv` sacaba el nombre de la ficha de HOY: corregir una ficha cambiaba el
// listado de facturas ya emitidas, y dejaba de casar con el PDF. Decisión del fundador (24-dic-2026,
// SCRUM-1656 c.24552): sale el congelado al emitir. Una factura anterior a la congelación no lo tiene
// y cae a la ficha, como hasta hoy: la regla es la de `clienteDelDocumento`, no una copia.
//
// Por la RUTA real, con las consultas de Prisma dobladas. Sin base de datos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reqDeSesion } from './_arnes-de-router.mjs';
import http from 'node:http';
import express from 'express';

const { prisma } = await import('../dist/core/db/prisma.js');
const rutas = (await import('../dist/modules/exports/app/routes/exports.routes.js')).default.default;
const { buildFacturas } = await import('../dist/modules/exports/domain/exportData.js');
const { trocearCsv } = await import('../dist/core/csv/csv.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/exports/domain/exportData.ts',
    de: 'clienteDelDocumento(inv, inv.customer).name',
    a: "(inv.customer?.name ?? '')",
    cae: 'sale el nombre congelado en la factura',
  },
  {
    fichero: 'src/modules/exports/app/routes/exports.routes.ts',
    de: 'status, { clienteCongelado: true })',
    a: 'status)',
    cae: 'sale el nombre congelado en la factura',
  },
];

const MIO = 77; // no es el 1: el 1 es el demo
const HOY = { name: 'Nombre de HOY', email: 'hoy@juguete.test' };
const factura = (id, customerName) => ({ id, merchantId: MIO, customerId: 5, number: `F-${id}`, customerName,
  createdAt: new Date('2026-07-15T10:00:00Z'), customer: HOY, lines: [], total: '121.00', currency: 'EUR',
  status: 'pending', paidAt: null, vfHash: null });
const FACTURAS = [factura(1, 'Nombre AL EMITIR'), factura(2, null)];

async function conFacturas(fn) {
  const original = prisma.invoice.findMany;
  prisma.invoice.findMany = async (args) => {
    assert.equal(args.where.merchantId, MIO, '🔴 la consulta no filtra por el comercio (regla 2)');
    return FACTURAS;
  };
  try { return await fn(); } finally { prisma.invoice.findMany = original; }
}

async function descargar() {
  const app = express();
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: MIO })); next(); });
  app.use('/admin/exports', rutas);
  const server = http.createServer(app).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  try {
    const r = await new Promise((si, no) => { // `http.request` con `agent: false`, no `fetch`: SCRUM-560
      http.request({ host: '127.0.0.1', port: server.address().port, path: '/admin/exports/invoices.csv', agent: false }, (res) => {
        let texto = ''; res.setEncoding('utf8');
        res.on('data', (x) => { texto += x; });
        res.on('end', () => si({ status: res.statusCode, texto }));
      }).on('error', no).end();
    });
    assert.equal(r.status, 200, '🔴 CIEGO: la ruta no contesta el CSV');
    const { cabecera, filas } = trocearCsv(r.texto);
    assert.equal(filas.length, FACTURAS.length, '🔴 CIEGO: no salen las dos facturas');
    return filas.map((f) => Object.fromEntries(cabecera.map((c, i) => [c.replace('\uFEFF', ''), f[i]])));
  } finally { await new Promise((r) => server.close(r)); }
}

test('SCRUM-1595 · invoices.csv: sale el nombre congelado en la factura, no el de la ficha de hoy', async () => {
  const [emitida] = await conFacturas(descargar);
  assert.equal(emitida['Cliente'], 'Nombre AL EMITIR');
});

test('SCRUM-1595 · invoices.csv: una factura antigua, sin nombre congelado, saca el de la ficha como hasta hoy', async () => {
  const [, antigua] = await conFacturas(descargar);
  assert.equal(antigua['Cliente'], 'Nombre de HOY');
});

test('SCRUM-1595 · ninguna otra columna se mueve', async () => {
  const [emitida, antigua] = await conFacturas(descargar);
  const resto = ({ Cliente: _c, 'Número': _n, ...r }) => r;
  assert.deepEqual(resto(emitida), resto(antigua));
  assert.equal(emitida['Email cliente'], HOY.email);
  assert.equal(emitida.Total, '121,00');
});

test('SCRUM-1595 · el paquete datos.zip no entra en la decisión: su facturas.csv sigue como estaba', async () => {
  const { rows } = await conFacturas(() => buildFacturas(MIO, { from: null, to: null }));
  assert.match(rows[0], /Nombre de HOY/);
});
