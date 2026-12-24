// tests/scrum1986c-el-parte-mira-su-albaran.test.mjs — SCRUM-1986 (a)
//
// EL PARTE NO SE FACTURA SI SU ALBARÁN YA LO ESTÁ. `facturarParteDeMerchant` con `emitInvoice` DE VERDAD
// (`dist/`) sobre el banco con estado de la casa. Corre siempre, sin base: es la mitad determinista de
// `scrum1986-parte-y-albaran-no-facturan-dos-veces` ① ②, que lo mide por las rutas contra Postgres.
//
// Son DOS comprobaciones y cada una tiene su caso y su mutación: la de antes de emitir, y la de dentro
// de la transacción, para el albarán que se facturó después de la primera.
//
// 🔴 LO QUE NO PRUEBA: que Postgres deshaga la factura cuando salta la segunda (este banco no deshace una
// tx que lanza), ni dos peticiones a la vez de verdad.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { banco, reiniciar, requiere, rutaDe, M_ES, M_PT, asentar, prisma as prismaDelBanco } from './_banco-emision-con-estado.mjs';
import { casa } from './_where-como-prisma.mjs';

/** Lo que el meta-guard muta (scripts/meta-guard-mutaciones.mjs, `aplicarUna`). `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin la comprobación de antes, se llega a emitir una factura para nada.
    fichero: 'src/modules/invoicing/domain/facturaDesdeParte.ts',
    de: 'if (yaPorSuAlbaran) return',
    a: 'if (false) return',
    cae: 'albarán en el libro de lo facturado → 409 y nada emitido',
  },
  {
    // Sin la de dentro de la transacción, el albarán facturado entre medias da una segunda factura.
    fichero: 'src/modules/invoicing/domain/facturaDesdeParte.ts',
    de: 'if (enSuAlbaran) throw',
    a: 'if (false) throw',
    cae: 'el albarán se factura entre medias → 409 dentro de la transacción',
  },
];

let partes = [];
let albaranes = [];
let libro = [];
// Lo que otra petición confirma justo al abrirse nuestra transacción: la lectura de antes no lo ve.
let alAbrirLaTx = null;

const modelos = {
  parteTrabajo: {
    findFirst: async (a) => { const f = partes.find((x) => casa(x, a?.where)); return f ? { ...f } : null; },
    updateMany: async (a) => {
      const filas = partes.filter((x) => casa(x, a?.where));
      for (const f of filas) Object.assign(f, a.data ?? {});
      return { count: filas.length };
    },
  },
  albaran: { findMany: async (a) => albaranes.filter((x) => casa(x, a?.where)).map((x) => ({ ...x })) },
  albaranLineaFacturada: { count: async (a) => libro.filter((x) => casa(x, a?.where)).length },
};
const envolver = (base) => new Proxy({}, {
  get: (_t, prop) => {
    if (Object.hasOwn(modelos, prop)) return modelos[prop];
    if (prop === '$transaction') {
      const tr = base.$transaction;
      return tr === undefined ? undefined : (cb) => tr((tx) => { alAbrirLaTx?.(); return cb(envolver(tx)); });
    }
    return base[prop];
  },
});
const fPrisma = rutaDe('dist/core/db/prisma.js');
requiere.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma: envolver(prismaDelBanco) } };

const DIST = pathToFileURL(path.resolve(import.meta.dirname, '../dist/')).href + '/';
const { facturarParteDeMerchant } = await import(DIST + 'modules/invoicing/domain/facturaDesdeParte.js');

const CLIENTE = 7986;
const PARTE = 1986;
const ALBARAN = 55;
const facturar = async () => {
  const r = await facturarParteDeMerchant({ merchantId: M_ES, parteId: PARTE, actor: { userId: null, role: 'admin' } });
  await asentar();
  return r;
};
const facturas = () => banco.tablas.invoice;
const YA = { ok: false, status: 409, error: 'parte_ya_facturado' };

test.beforeEach(() => {
  reiniciar();
  alAbrirLaTx = null;
  banco.tablas.customer.push({ id: CLIENTE, merchantId: M_ES, name: 'Cliente 1986', legalName: null, taxId: null, email: null, phone: null });
  banco.tablas.merchant.find((m) => m.id === M_ES).llevaLibrosPorSii = false; // como scrum1780c
  partes = [{
    id: PARTE, merchantId: M_ES, customerId: CLIENTE, estado: 'firmado', invoiceId: null,
    lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Mano de obra fontanero', precioUnitario: 38, tipoIva: 21 }],
  }];
  albaranes = [{ id: ALBARAN, merchantId: M_ES, parteId: PARTE, invoiceId: null }];
  libro = [];
});

test('SCRUM-1986c · control: su albarán SIN facturar → el parte se factura', async () => {
  const r = await facturar();
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(facturas().length, 1);
  assert.equal(partes[0].invoiceId, facturas()[0].id);
});

test('SCRUM-1986c · albarán en el libro de lo facturado → 409 y nada emitido', async () => {
  libro = [{ merchantId: M_ES, albaranId: ALBARAN }];
  assert.deepEqual(await facturar(), YA);
  assert.equal(facturas().length, 0, 'se para ANTES de emitir');
  assert.equal(partes[0].invoiceId, null);
});

test('SCRUM-1986c · albarán en una recapitulativa → 409 y nada emitido', async () => {
  albaranes[0].invoiceId = 4242;
  assert.deepEqual(await facturar(), YA);
  assert.equal(facturas().length, 0, 'se para ANTES de emitir');
});

test('SCRUM-1986c · el albarán se factura entre medias → 409 dentro de la transacción', async () => {
  alAbrirLaTx = () => { albaranes[0].invoiceId = 4242; };
  assert.deepEqual(await facturar(), YA);
});

test('SCRUM-1986c · el albarán facturado de OTRO comercio no frena este parte (regla 2)', async () => {
  albaranes = [{ id: ALBARAN, merchantId: M_PT, parteId: PARTE, invoiceId: 4242 }];
  const r = await facturar();
  assert.equal(r.ok, true, JSON.stringify(r));
});
