// tests/scrum1595e-facturas-del-zip-con-el-cliente-congelado.test.mjs — SCRUM-1595e
//
// EL `facturas.csv` DE DENTRO DE `datos.zip` DICE EL CLIENTE QUE LLEVA LA FACTURA, como ya hacía el listado suelto
// (`invoices.csv`). Permiso de Luis del 24-dic-2026 («nombre del cliente en la copia de datos»). Una factura anterior a
// la congelación no guarda nombre y saca el de la ficha.
//
// Por `construirCsvsDelPaquete`, que es lo que la ruta mete en el ZIP, con las consultas de Prisma dobladas.
import test from 'node:test';
import assert from 'node:assert/strict';

const { prisma } = await import('../dist/core/db/prisma.js');
const { buildFacturas, construirCsvsDelPaquete } = await import('../dist/modules/exports/domain/exportData.js');
const { trocearCsv } = await import('../dist/core/csv/csv.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/exports/domain/exportData.ts', de: "buildFacturas(merchantId, rango, 'all', { clienteCongelado: true })", a: 'buildFacturas(merchantId, rango)', cae: 'SCRUM-1595e · 🔴 el facturas.csv del ZIP lleva el nombre congelado en la factura' },
  { fichero: 'src/modules/exports/domain/exportData.ts', de: "buildFacturas(merchantId, rango, 'all', { clienteCongelado: true })", a: "buildFacturas(merchantId, rango, 'paid', { clienteCongelado: true })", cae: 'SCRUM-1595e · solo cambia la columna «Cliente»: mismas filas, columnas y orden' },
  { fichero: 'src/modules/exports/domain/exportData.ts', de: 'opciones.clienteCongelado && (inv.customerName != null || inv.customer)', a: 'opciones.clienteCongelado && inv.customerName != null && !inv.customer', cae: 'SCRUM-1595e · 🔴 el facturas.csv del ZIP lleva el nombre congelado en la factura' },
  { fichero: 'src/modules/exports/domain/exportData.ts', de: ': inv.customer?.name ?? \'\',\n        inv.customer?.email', a: ": '',\n        inv.customer?.email", cae: 'SCRUM-1595e · solo cambia la columna «Cliente»: mismas filas, columnas y orden' },
];

const MIO = 77; // no es el 1: el 1 es el demo
const RANGO = { from: null, to: null };
const HOY = { id: 5, name: 'Nombre de HOY', email: 'hoy@juguete.test', createdAt: new Date('2026-01-10T10:00:00Z') };
const factura = (id, extra) => ({ id, merchantId: MIO, customerId: 5, number: `F-${id}`, customerName: null, customer: HOY,
  createdAt: new Date('2026-07-15T10:00:00Z'), lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0.21 }], total: '121.00',
  currency: 'EUR', status: 'pending', paidAt: null, vfHash: null, ...extra });
const FACTURAS = [
  factura(1, { customerName: 'Nombre AL EMITIR' }),
  factura(2, { customerName: null }), // anterior a la congelación
  factura(3, { customerName: 'Otro AL EMITIR', status: 'paid', paidAt: new Date('2026-07-20T10:00:00Z') }),
];

/** Corre `fn` con la base doblada; devuelve también los `where` con que se preguntó por facturas. */
async function conBase(fn) {
  const dobles = {
    invoice: (a) => { preguntas.push(a.where); return FACTURAS.filter((f) => !a.where.status || f.status === a.where.status); },
    customer: () => [HOY], charge: () => [], job: () => [], quote: () => [], expense: () => [], teamMember: () => [],
  };
  const preguntas = [];
  const antes = Object.fromEntries(Object.keys(dobles).map((m) => [m, prisma[m].findMany]));
  for (const [m, f] of Object.entries(dobles)) prisma[m].findMany = async (a) => f(a);
  try { return { r: await fn(), preguntas }; } finally { for (const m of Object.keys(dobles)) prisma[m].findMany = antes[m]; }
}

const leer = ({ header, rows }) => {
  const { filas } = trocearCsv([header.join(';'), ...rows].join('\r\n'));
  return filas.map((f) => Object.fromEntries(header.map((c, i) => [c, f[i]])));
};
const delZip = async (datasets) => {
  const { r, preguntas } = await conBase(() => construirCsvsDelPaquete(MIO, RANGO, datasets));
  const hoja = r.find((x) => x.nombre === 'facturas.csv');
  assert.ok(hoja, '🔴 CIEGO: el paquete no trae facturas.csv');
  return { data: hoja.data, filas: leer(hoja.data), nombres: r.map((x) => x.nombre), preguntas };
};

test('SCRUM-1595e · 🔴 el facturas.csv del ZIP lleva el nombre congelado en la factura', async () => {
  // Con el paquete entero y pidiendo solo las facturas.
  for (const datasets of [undefined, new Set(['facturas'])]) {
    const { filas, preguntas } = await delZip(datasets);
    assert.deepEqual(filas.map((f) => f.Cliente), ['Nombre AL EMITIR', 'Nombre de HOY', 'Otro AL EMITIR']);
    assert.ok(preguntas.length > 0 && preguntas.every((w) => w.merchantId === MIO), '🔴 no filtra por el comercio (regla 2)');
  }
});

test('SCRUM-1595e · una factura antigua, sin nombre congelado, saca el de la ficha', async () => {
  const { filas } = await delZip();
  assert.equal(filas[1]['Número'], 'F-2');
  assert.equal(filas[1].Cliente, HOY.name);
});

test('SCRUM-1595e · solo cambia la columna «Cliente»: mismas filas, columnas y orden', async () => {
  const { data, filas, nombres } = await delZip();
  const { r: deAntes } = await conBase(() => buildFacturas(MIO, RANGO)); // como salía hasta hoy: el de la ficha
  assert.deepEqual(data.header, ['Número', 'Fecha', 'Cliente', 'Email cliente', 'Base', 'IVA', 'Total', 'Moneda', 'Estado', 'Pagada en', 'VeriFactu']);
  assert.deepEqual(data.header, deAntes.header);
  const sinCliente = (fs) => fs.map(({ Cliente: _c, ...resto }) => resto);
  assert.deepEqual(sinCliente(filas), sinCliente(leer(deAntes)));
  assert.deepEqual(leer(deAntes).map((f) => f.Cliente), [HOY.name, HOY.name, HOY.name], '🔴 CIEGO: el control no saca la ficha');
  assert.deepEqual(nombres, ['clientes.csv', 'facturas.csv', 'cobros.csv', 'trabajos.csv', 'presupuestos.csv', 'gastos.csv']);
});

test('SCRUM-1595e · es el mismo fichero que el listado suelto, fila a fila', async () => {
  const { data } = await delZip();
  const { r: suelto } = await conBase(() => buildFacturas(MIO, RANGO, 'all', { clienteCongelado: true })); // la llamada de invoices.csv
  assert.deepEqual([data.header, data.rows], [suelto.header, suelto.rows]);
});
