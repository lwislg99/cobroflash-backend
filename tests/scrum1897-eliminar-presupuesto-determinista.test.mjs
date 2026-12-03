// SCRUM-1897 · ELIMINAR UN PRESUPUESTO — la mitad DETERMINISTA, sin banco.
//
// Los casos de `scrum1897-eliminar-presupuesto.test.mjs` miden la fila de verdad y necesitan
// LIBRO_PG_URL; en la pasada limpia del meta-guard están SALTADOS, así que una mutación sobre ellos
// sale CIEGA (lo que tumbó #3544). Aquí la misma lógica de `eliminarPresupuesto` corre con una `tx`
// de mentira que anota cada llamada, y es donde caen las mutaciones del catálogo.
import test from 'node:test';
import assert from 'node:assert/strict';

const { eliminarPresupuesto } = await import('../dist/modules/quotes/domain/borradoPresupuesto.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin el cerrojo, la factura que entra en medio no frena el DELETE (y la FK le pone quoteId NULL).
    fichero: 'src/modules/quotes/domain/borradoPresupuesto.ts',
    de: 'AND "merchantId" = ${merchantId} FOR UPDATE`',
    a: 'AND "merchantId" = ${merchantId}`',
    cae: 'SCRUM-1897 · 🔴 el cerrojo: SELECT … FOR UPDATE sobre ESTE presupuesto y con el comercio, antes de nada',
  },
  {
    // Sin la comprobación, se borra un presupuesto facturado.
    fichero: 'src/modules/quotes/domain/borradoPresupuesto.ts',
    de: "    if (facturas > 0) return 'facturado';\n",
    a: '\n',
    cae: 'SCRUM-1897 · 🔴 con factura hija: «facturado», y no se desvincula ni se borra nada',
  },
  {
    // Sin desvincular el plan (que no tiene FK), queda apuntando a un id que ya no existe.
    fichero: 'src/modules/quotes/domain/borradoPresupuesto.ts',
    de: '    await tx.maintenancePlan.updateMany({ where: { merchantId, quoteId: id }, data: { quoteId: null } });\n',
    a: '\n',
    cae: 'SCRUM-1897 · 🔴 un borrador limpio: desvincula plan y gasto (con el comercio) y LUEGO borra',
  },
  {
    // (b) Sin mirar el trabajo que nace de él, un presupuesto que no dice «accepted» se borra y deja el trabajo huérfano.
    fichero: 'src/modules/quotes/domain/borradoPresupuesto.ts',
    de: "q.acceptedAt != null || trabajos > 0) return 'aceptado';",
    a: "q.acceptedAt != null) return 'aceptado';",
    cae: 'SCRUM-1897 · 🔴 (b) aceptado: por estado, por fecha o porque un trabajo nace de él',
  },
  {
    // (c) Sin mirar el cobro, se borra un presupuesto con un enlace de pago vivo.
    fichero: 'src/modules/quotes/domain/borradoPresupuesto.ts',
    de: "    if (q.chargeId != null) return 'con_cobro';\n",
    a: '\n',
    cae: 'SCRUM-1897 · 🔴 (c) con cobro: «con_cobro», y nada se borra',
  },
];

/** Un cliente de mentira: `$transaction(fn)` llama a `fn(tx)`; `tx` anota y contesta lo que se le diga. */
function banco({ existe = true, facturas = 0, quote = { status: 'draft', acceptedAt: null, chargeId: null }, trabajos = 0 } = {}) {
  const llamadas = [];
  const anota = (nombre, valor) => async (args) => { llamadas.push({ nombre, args }); return typeof valor === 'function' ? valor(args) : valor; };
  const tx = {
    $queryRaw: anota('$queryRaw', existe ? [{ id: 9 }] : []),
    invoice: { count: anota('invoice.count', facturas) },
    quote: {
      findFirst: anota('quote.findFirst', quote),
      deleteMany: anota('quote.deleteMany', { count: 1 }),
    },
    job: { count: anota('job.count', trabajos) },
    maintenancePlan: { updateMany: anota('maintenancePlan.updateMany', { count: 0 }) },
    expense: { updateMany: anota('expense.updateMany', { count: 0 }) },
  };
  return { cliente: { $transaction: async (fn) => fn(tx) }, llamadas, nombres: () => llamadas.map((l) => l.nombre) };
}

const ESCRITURAS = ['maintenancePlan.updateMany', 'expense.updateMany', 'quote.deleteMany'];

test('SCRUM-1897 · 🔴 el cerrojo: SELECT … FOR UPDATE sobre ESTE presupuesto y con el comercio, antes de nada', async () => {
  const b = banco();
  await eliminarPresupuesto(3, 9, b.cliente);
  assert.equal(b.llamadas[0]?.nombre, '$queryRaw', '🔴 lo primero es el cerrojo');
  const sql = b.llamadas[0].args;
  const texto = (sql?.strings ?? []).join('?');
  assert.match(texto, /FOR UPDATE/, '🔴 sin FOR UPDATE, una factura que entra en medio no frena el DELETE');
  assert.match(texto, /"merchantId"/, '🔴 el cerrojo lleva el comercio (regla 2)');
  assert.deepEqual(sql.values, [9, 3], 'control: el id y el comercio, en ese orden');
});

test('SCRUM-1897 · 🔴 de otro comercio (el cerrojo no encuentra nada): «no_existe», y nada se toca', async () => {
  const b = banco({ existe: false });
  assert.equal(await eliminarPresupuesto(3, 9, b.cliente), 'no_existe');
  assert.deepEqual(b.nombres().filter((n) => ESCRITURAS.includes(n)), []);
});

test('SCRUM-1897 · 🔴 con factura hija: «facturado», y no se desvincula ni se borra nada', async () => {
  const b = banco({ facturas: 1 });
  assert.equal(await eliminarPresupuesto(3, 9, b.cliente), 'facturado');
  assert.deepEqual(b.nombres().filter((n) => ESCRITURAS.includes(n)), [], '🔴 la factura manda: ni desvincular ni borrar');
  const cuenta = b.llamadas.find((l) => l.nombre === 'invoice.count');
  assert.deepEqual(cuenta.args.where, { quoteId: 9 }, 'se cuenta sin comercio A PROPÓSITO: la FK no lo filtra');
});

test('SCRUM-1897 · 🔴 (b) aceptado: por estado, por fecha o porque un trabajo nace de él', async () => {
  for (const [caso, opts] of [
    ['estado accepted', { quote: { status: 'accepted', acceptedAt: null, chargeId: null } }],
    ['con acceptedAt', { quote: { status: 'sent', acceptedAt: new Date(), chargeId: null } }],
    ['un trabajo nace de él', { trabajos: 1 }],
  ]) {
    const b = banco(opts);
    assert.equal(await eliminarPresupuesto(3, 9, b.cliente), 'aceptado', `🔴 ${caso} → «aceptado»`);
    assert.deepEqual(b.nombres().filter((n) => ESCRITURAS.includes(n)), [], `🔴 ${caso}: nada se borra`);
  }
});

test('SCRUM-1897 · 🔴 (c) con cobro: «con_cobro», y nada se borra', async () => {
  const b = banco({ quote: { status: 'sent', acceptedAt: null, chargeId: 55 } });
  assert.equal(await eliminarPresupuesto(3, 9, b.cliente), 'con_cobro');
  assert.deepEqual(b.nombres().filter((n) => ESCRITURAS.includes(n)), []);
});

test('SCRUM-1897 · 🔴 un borrador limpio: desvincula plan y gasto (con el comercio) y LUEGO borra', async () => {
  const b = banco();
  assert.equal(await eliminarPresupuesto(3, 9, b.cliente), 'borrado');
  assert.deepEqual(b.nombres().filter((n) => ESCRITURAS.includes(n)), ESCRITURAS, '🔴 plan, gasto y después el presupuesto');
  for (const n of ['maintenancePlan.updateMany', 'expense.updateMany']) {
    const l = b.llamadas.find((x) => x.nombre === n);
    assert.deepEqual(l.args, { where: { merchantId: 3, quoteId: 9 }, data: { quoteId: null } }, `🔴 ${n}: desvincula, con el comercio`);
  }
  assert.deepEqual(b.llamadas.find((x) => x.nombre === 'quote.deleteMany').args.where, { id: 9, merchantId: 3 });
});
