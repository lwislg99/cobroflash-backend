// SCRUM-1905 · BUG HEREDADO (regla 37, misma zona): el `POST /admin/customers/import` VIEJO creaba
// los clientes con `prisma.customer.create` a pelo, ESQUIVANDO la numeración por empresa de
// SCRUM-1906 (`reservarNumeroDeCliente`): salían con `numero = null` y el censo B no los veía.
//
// Se mide por el handler REAL del router: `prisma.$transaction` se sustituye por un banco que lleva
// el contador del merchant, y `prisma.customer` por un delegado que APUNTA lo que se crea fuera de
// una transacción. Antes del arreglo, las altas llegaban por ese delegado y sin `numero` (rojo).

import test from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../dist/core/db/prisma.js';
import { reqDeSesion } from './_arnes-de-router.mjs';
import routerModulo from '../dist/modules/system/app/routes/customersAdmin.routes.js';

const router = routerModulo.default ?? routerModulo;

function banco() {
  const clientes = [];
  const fueraDeTransaccion = [];
  let siguiente = 1;
  const delegado = (enTx) => ({
    findFirst: async ({ where }) => clientes.find((c) => c.merchantId === where.merchantId
      && (where.OR ?? []).some((cond) => Object.entries(cond).every(([k, v]) => (v && typeof v === 'object' && 'equals' in v
        ? String(c[k] ?? '').toLowerCase() === String(v.equals).toLowerCase() : c[k] === v)))) ?? null,
    create: async ({ data }) => {
      if (!enTx) fueraDeTransaccion.push(data);
      const c = { id: clientes.length + 1, ...data };
      clientes.push(c);
      return c;
    },
  });
  const tx = {
    $executeRaw: async () => 1,
    merchant: { update: async () => ({ nextCustomerNumber: ++siguiente }) },
    customer: delegado(true),
  };
  return { clientes, fueraDeTransaccion, delegadoSuelto: delegado(false), $transaction: async (fn) => fn(tx) };
}

async function llamarImport(body) {
  const capa = router.stack.find((l) => l.route?.path === '/import' && l.route.methods.post);
  assert.ok(capa, 'no encuentro POST /import');
  let status = 200;
  let cuerpo = null;
  const res = { status(c) { status = c; return res; }, json(b) { cuerpo = b; return res; } };
  await capa.route.stack[capa.route.stack.length - 1].handle(reqDeSesion({ rol: 'admin', merchantId: 7, body }), res);
  return { status, cuerpo };
}

test('SCRUM-1905 · bug heredado: el /import VIEJO crea los clientes CON su número por empresa (SCRUM-1906)', async () => {
  const b = banco();
  const transaccionOriginal = prisma.$transaction;
  const descriptor = Object.getOwnPropertyDescriptor(prisma, 'customer');
  prisma.$transaction = b.$transaction;
  Object.defineProperty(prisma, 'customer', { value: b.delegadoSuelto, configurable: true, writable: true });
  try {
    const csv = 'nombre;telefono;email\r\nAna;000000001;\r\nBruno;;bruno@ejemplo.es\r\n';
    const { status, cuerpo } = await llamarImport({ fichero: Buffer.from(csv, 'utf8').toString('base64'), mapeo: { name: 0, phone: 1, email: 2 } });
    assert.equal(status, 200, JSON.stringify(cuerpo));
    assert.equal(cuerpo.creados, 2, `CIEGO: no se creó nada (${JSON.stringify(cuerpo)})`);
    assert.deepEqual(b.fueraDeTransaccion.map((d) => d.name), [], 'ningún alta por el camino que esquiva la numeración');
    assert.deepEqual(b.clientes.map((c) => [c.name, c.merchantId, c.numero]), [['Ana', 7, 1], ['Bruno', 7, 2]]);
    // SCRUM-767: y con su enlace de portal, como el alta real.
    assert.ok(b.clientes.every((c) => /^[0-9a-f]{32}$/.test(c.portalToken ?? '')), 'todo alta nace con su portalToken');
  } finally {
    prisma.$transaction = transaccionOriginal;
    if (descriptor) Object.defineProperty(prisma, 'customer', descriptor);
    else delete prisma.customer;
  }
});
