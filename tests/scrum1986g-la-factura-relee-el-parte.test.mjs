// tests/scrum1986g-la-factura-relee-el-parte.test.mjs — SCRUM-1986 (g)
//
// LA FACTURA DE UN PARTE SALE CON LO QUE EL PARTE DICE AHORA, O NO SALE. `facturarParte` con `emitInvoice`
// DE VERDAD (`dist/`) sobre el banco con estado de la casa. Corre siempre, sin base.
//
// 🔴 LO QUE NO PRUEBA: que Postgres deshaga la factura y su número (este banco no deshace una tx que lanza),
// ni dos peticiones a la vez de verdad. Eso se midió aparte: `docs/master/SCRUM-1986.md`, tramo 1986g.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Prisma } from '@prisma/client';
import { banco, reiniciar, requiere, rutaDe, M_ES, asentar, prisma as prismaDelBanco } from './_banco-emision-con-estado.mjs';
import { casa } from './_where-como-prisma.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

/** Lo que el meta-guard muta (scripts/meta-guard-mutaciones.mjs, `aplicarUna`). `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Se relee y no se hace caso.
    fichero: 'src/modules/invoicing/domain/facturaDesdeParte.ts',
    de: 'if (!ahora || loQueSeFactura(ahora) !== loQueSeFactura(parte)) throw',
    a: 'if (false) throw',
    cae: 'SCRUM-1986g · cambia el precio → 409 parte_cambiado',
  },
  {
    // El cliente deja de compararse.
    fichero: 'src/modules/invoicing/domain/facturaDesdeParte.ts',
    de: 'JSON.stringify([p.customerId, lineasDelParteParaFactura(p.lineas)])',
    a: 'JSON.stringify([lineasDelParteParaFactura(p.lineas)])',
    cae: 'SCRUM-1986g · cambia el cliente → 409 parte_cambiado',
  },
  {
    // Se compara la fila tal cual, y un cambio que no va a la factura la frena.
    fichero: 'src/modules/invoicing/domain/facturaDesdeParte.ts',
    de: 'JSON.stringify([p.customerId, lineasDelParteParaFactura(p.lineas)])',
    a: 'JSON.stringify([p.customerId, p.lineas])',
    cae: 'SCRUM-1986g · control: cambia algo que no va a la factura → se emite igual',
  },
  {
    // Se relee fuera de la transacción: no vería lo que hay con la fila ya cerrada.
    fichero: 'src/modules/invoicing/domain/facturaDesdeParte.ts',
    de: 'const ahora = await tx.parteTrabajo.findFirst',
    a: 'const ahora = await prisma.parteTrabajo.findFirst',
    cae: 'SCRUM-1986g · control: nada cambia → la factura de siempre, y se releyó dentro de la transacción',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDesdeParte.ts',
    de: 'if (esCerrojoSaturado(err)) return',
    a: 'if (false) return',
    cae: 'SCRUM-1986g · la espera del número vence → 503 con el texto firmado, y nada emitido',
  },
];

const CLIENTE = 7986;
const OTRO_CLIENTE = 7987;
const PARTE = 1987;
let fila = null;
let alAbrirLaTx = null; // lo que otra petición confirma entre nuestra lectura y nuestra transacción
let lecturas = [];      // con qué cliente se leyó el parte: 'fuera' o 'tx'

const modelos = (donde) => ({
  parteTrabajo: {
    findFirst: async (a) => { lecturas.push(donde); return casa(fila, a?.where) ? structuredClone(fila) : null; },
    updateMany: async (a) => {
      if (!casa(fila, a?.where)) return { count: 0 };
      lecturas.push('enlace');
      Object.assign(fila, a.data);
      return { count: 1 };
    },
  },
  albaran: { findMany: async () => [] },
  albaranLineaFacturada: { count: async () => 0 },
});
const envolver = (base, donde) => {
  const propios = modelos(donde);
  return new Proxy({}, {
    get: (_t, prop) => {
      if (Object.hasOwn(propios, prop)) return propios[prop];
      if (prop === '$transaction') {
        const tr = base.$transaction;
        return tr === undefined ? undefined : (cb) => tr((tx) => { alAbrirLaTx?.(); return cb(envolver(tx, 'tx')); });
      }
      return base[prop];
    },
  });
};
const fPrisma = rutaDe('dist/core/db/prisma.js');
requiere.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma: envolver(prismaDelBanco, 'fuera') } };
const DIST = pathToFileURL(path.resolve(import.meta.dirname, '../dist/')).href + '/';
const { facturarParte } = await import(DIST + 'modules/invoicing/domain/facturaDesdeParte.js');

const facturas = () => banco.tablas.invoice;
async function facturar(entreMedias = null) {
  alAbrirLaTx = entreMedias;
  let salida = null;
  const res = {
    status(c) { this._c = c; return this; },
    json(b) { salida = { code: this._c ?? 200, body: b }; return this; },
    setHeader() { return this; },
  };
  await facturarParte(reqDeSesion({ rol: 'admin', merchantId: M_ES, params: { id: String(PARTE) }, body: {}, headers: {} }), res);
  await asentar();
  return salida;
}

test.beforeEach(() => {
  reiniciar();
  lecturas = [];
  for (const id of [CLIENTE, OTRO_CLIENTE]) banco.tablas.customer.push({ id, merchantId: M_ES, name: `Cliente ${id}`, legalName: null, taxId: null, email: null, phone: null });
  banco.tablas.merchant.find((m) => m.id === M_ES).llevaLibrosPorSii = false; // como scrum1780c
  fila = {
    id: PARTE, merchantId: M_ES, customerId: CLIENTE, estado: 'firmado', invoiceId: null, notas: null,
    lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Mano de obra', precioUnitario: 38, tipoIva: 21 }],
  };
});

async function cambiado(entreMedias) {
  const r = await facturar(entreMedias);
  assert.deepEqual(r, { code: 409, body: { error: 'parte_cambiado' } });
}

test('SCRUM-1986g · cambia el precio → 409 parte_cambiado', () => cambiado(() => { fila.lineas[0].precioUnitario = 95; }));
test('SCRUM-1986g · cambia el IVA → 409 parte_cambiado', () => cambiado(() => { fila.lineas[0].tipoIva = 10; }));
test('SCRUM-1986g · cambia la cantidad → 409 parte_cambiado', () => cambiado(() => { fila.lineas[0].unds = 3; }));
test('SCRUM-1986g · cambia el concepto → 409 parte_cambiado', () => cambiado(() => { fila.lineas[0].descripcion = 'Otra cosa'; }));
test('SCRUM-1986g · entra una línea más → 409 parte_cambiado', () => cambiado(() => { fila.lineas.push({ ...fila.lineas[0], id: 'l2' }); }));
test('SCRUM-1986g · una línea se queda sin precio → 409 parte_cambiado', () => cambiado(() => { fila.lineas[0].precioUnitario = null; }));
test('SCRUM-1986g · cambia el cliente → 409 parte_cambiado', () => cambiado(() => { fila.customerId = OTRO_CLIENTE; }));

test('SCRUM-1986g · después del aviso, otro intento sale con el precio nuevo', async () => {
  await cambiado(() => { fila.lineas[0].precioUnitario = 95; });
  // El banco no deshace la transacción: se deja como la deja Postgres.
  fila.invoiceId = null;
  facturas().length = 0;
  const r = await facturar();
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(Number(r.body.factura.total), 229.9);
});

test('SCRUM-1986g · control: nada cambia → la factura de siempre, y se releyó dentro de la transacción', async () => {
  const r = await facturar();
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(Number(r.body.factura.total), 91.96);
  assert.equal(facturas().length, 1);
  assert.equal(facturas()[0].customerId, CLIENTE);
  assert.deepEqual(facturas()[0].lines, [{ concept: 'Mano de obra', qty: 2, price: 38, tax: 0.21 }]);
  assert.equal(fila.invoiceId, facturas()[0].id);
  // DETRÁS del enlace: desde ahí la fila está cerrada para los demás, y lo que se lee es lo que queda.
  assert.deepEqual(lecturas, ['fuera', 'enlace', 'tx']);
});

test('SCRUM-1986g · control: cambia algo que no va a la factura → se emite igual', async () => {
  const r = await facturar(() => { fila.notas = 'Falta una junta'; fila.lineas[0].bloque = 'material'; });
  assert.equal(r.code, 201, JSON.stringify(r.body));
});

test('SCRUM-1986g · control: otro lo factura entre medias → sigue siendo 409 parte_ya_facturado', async () => {
  const r = await facturar(() => { fila.invoiceId = 4242; fila.lineas[0].precioUnitario = 95; });
  assert.deepEqual(r, { code: 409, body: { error: 'parte_ya_facturado' } });
  assert.equal(fila.invoiceId, 4242);
});

const deLaBase = (code) => () => { throw new Prisma.PrismaClientKnownRequestError('de la base', { code, clientVersion: 'x' }); };

test('SCRUM-1986g · la espera del número vence → 503 con el texto firmado, y nada emitido', async () => {
  const r = await facturar(deLaBase('P2028'));
  assert.deepEqual(r, { code: 503, body: { error: 'serie_ocupada', message: 'No hemos podido crear el documento. Inténtalo otra vez en unos segundos.' } });
  assert.equal(facturas().length, 0);
  assert.equal(fila.invoiceId, null);
});

test('SCRUM-1986g · control: otro fallo de la base sigue siendo un 500', async () => {
  const r = await facturar(deLaBase('P2002'));
  assert.deepEqual(r, { code: 500, body: { error: 'internal_error' } });
});
