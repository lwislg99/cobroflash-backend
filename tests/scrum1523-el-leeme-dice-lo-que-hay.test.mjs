// SCRUM-1523 · la línea de los PDF del LÉEME sólo nombra el justificante si el paquete lleva alguno.
//
// Desde SCRUM-1027 YaQu ya no emite justificantes, pero el LÉEME de TODO export decía «PDF de
// factura/justificante». Texto firmado: «PDF de factura» en el caso normal; con alguna fila antigua de
// tipo `JUST` en el paquete, se queda «PDF de factura/justificante».
//
// Dos alturas, sin red y sin base: la función pura, y la RUTA (el router de verdad, con Prisma y el
// render del PDF doblados), porque quien sabe si hay un `JUST` es la ruta y no la función.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { reqDeSesion } from './_arnes-de-router.mjs';

const require = createRequire(import.meta.url);
const { construirLeeme } = require('../dist/modules/exports/domain/exportData.js');
const { prisma } = require('../dist/core/db/prisma.js');
const facturacion = require('../dist/lib/invoicing.js');
const modRutas = require('../dist/modules/exports/app/routes/exports.routes.js');
const router = modRutas.default ?? modRutas;

// Catálogo del meta-guard (SCRUM-1387 / A3, SCRUM-1731).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El LÉEME deja de nombrar el justificante aunque lo haya.
    fichero: 'src/modules/exports/domain/exportData.ts',
    de: "PDF de factura${llevaJustificantes ? '/justificante' : ''}`,",
    a: 'PDF de factura`,',
    cae: 'la función: con algún justificante',
  },
  {
    // La ruta deja de mirar el tipo.
    fichero: 'src/modules/exports/app/routes/exports.routes.ts',
    de: "llevaJustificantes: invoices.some((inv) => inv.type === 'JUST'),",
    a: 'llevaJustificantes: false,',
    cae: 'la ruta: con una fila JUST',
  },
  {
    // La ruta lo afirma siempre: el defecto de antes.
    fichero: 'src/modules/exports/app/routes/exports.routes.ts',
    de: "llevaJustificantes: invoices.some((inv) => inv.type === 'JUST'),",
    a: 'llevaJustificantes: true,',
    cae: 'la ruta: sólo con facturas',
  },
];

const NORMAL = (n, m) => `facturas/  ${n} de ${m} PDF de factura`;
const CON_JUST = (n, m) => `facturas/  ${n} de ${m} PDF de factura/justificante`;
/** La línea del recuento, ENTERA: «PDF de factura» es subcadena de la otra. */
const lineaDePdf = (leeme) => leeme.split('\n').filter((l) => /^facturas\/ .* PDF de /.test(l));

const BASE = {
  nombre: 'Fontanería Torres S.L.', generado: '2026-12-24T10:00:00.000Z',
  from: null, to: null, pdfsOk: 4, pdfsTotal: 5, xmlAnios: [], cabecera: [],
};

test('SCRUM-1523 · la función: sin justificantes, «PDF de factura» a secas', () => {
  assert.deepEqual(lineaDePdf(construirLeeme({ ...BASE, llevaJustificantes: false })), [NORMAL(4, 5)]);
});

test('SCRUM-1523 · la función: con algún justificante, «PDF de factura/justificante»', () => {
  assert.deepEqual(lineaDePdf(construirLeeme({ ...BASE, llevaJustificantes: true })), [CON_JUST(4, 5)]);
});

// ── La ruta ─────────────────────────────────────────────────────────────────────────────────────────

/** LEEME.txt del ZIP, por el directorio central. */
function leemeDe(buf) {
  for (let i = 0; i + 46 <= buf.length; i++) {
    if (buf.readUInt32LE(i) !== 0x02014b50) continue;
    const nombre = buf.toString('utf8', i + 46, i + 46 + buf.readUInt16LE(i + 28));
    if (nombre !== 'LEEME.txt') continue;
    const lho = buf.readUInt32LE(i + 42);
    const ini = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28);
    const datos = buf.subarray(ini, ini + buf.readUInt32LE(i + 20));
    return (buf.readUInt16LE(i + 10) === 0 ? datos : zlib.inflateRawSync(datos)).toString('utf8');
  }
  return null;
}

/** GET /datos.zip?incluir=facturas con estas filas en la base doblada. Devuelve el LÉEME. */
async function leemeDeLaRuta(tipos) {
  const filas = tipos.map((type, i) => ({
    id: i + 1, merchantId: 7, customerId: null, customer: null, type, status: 'paid',
    number: type === 'JUST' ? `J-2026-${i + 1}` : `2026-${i + 1}`,
    total: '121.00', currency: 'EUR', lines: [], createdAt: new Date('2026-05-04T10:00:00Z'),
    paidAt: null, vfHash: null,
  }));
  const orig = {
    mf: prisma.merchant.findUnique, fm: prisma.invoice.findMany,
    al: prisma.auditLog.create, pdf: facturacion.ensureInvoicePdf,
  };
  prisma.merchant.findUnique = async () => ({ id: 7, name: 'QA 1523', legalName: null, country: 'ES', taxId: null, flags: {} });
  // Como Prisma: con `select`, sólo salen los campos pedidos. Sin esto, una ruta que no pidiera el tipo
  // pasaría igual.
  prisma.invoice.findMany = async ({ where, select }) => {
    assert.equal(where.merchantId, 7, 'la consulta filtra por el merchant de la sesión');
    return select ? filas.map((f) => Object.fromEntries(Object.keys(select).map((k) => [k, f[k]]))) : filas;
  };
  prisma.auditLog.create = async () => ({});
  facturacion.ensureInvoicePdf = async () => ({ diskPath: fileURLToPath(import.meta.url) }); // un fichero que existe

  const app = express();
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: 7 })); next(); }); // SCRUM-1344
  app.use(router);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  try {
    const { status, cuerpo } = await new Promise((ok, mal) => {
      http.get({ host: '127.0.0.1', port: server.address().port, path: '/datos.zip?incluir=facturas', agent: false }, (r) => {
        const trozos = [];
        r.on('data', (d) => trozos.push(d));
        r.on('end', () => ok({ status: r.statusCode, cuerpo: Buffer.concat(trozos) }));
      }).on('error', mal);
    });
    assert.equal(status, 200, cuerpo.toString('utf8').slice(0, 300));
    const leeme = leemeDe(cuerpo);
    assert.ok(leeme, 'el paquete tiene que llevar LEEME.txt');
    return leeme;
  } finally {
    await new Promise((r) => server.close(r));
    prisma.merchant.findUnique = orig.mf;
    prisma.invoice.findMany = orig.fm;
    prisma.auditLog.create = orig.al;
    facturacion.ensureInvoicePdf = orig.pdf;
  }
}

test('SCRUM-1523 · la ruta: sólo con facturas, el LÉEME no nombra el justificante', async () => {
  assert.deepEqual(lineaDePdf(await leemeDeLaRuta(['F1', 'R1'])), [NORMAL(2, 2)]);
});

test('SCRUM-1523 · la ruta: con una fila JUST entre las facturas, lo nombra', async () => {
  assert.deepEqual(lineaDePdf(await leemeDeLaRuta(['F1', 'JUST', 'F1'])), [CON_JUST(3, 3)]);
});
