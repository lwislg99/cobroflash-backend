// SCRUM-1941 · deshacer una importación y borrar clientes EN BLOQUE (feedback del fundador probando el
// importador en staging, 4-dic: «no puedo borrar clientes de forma fácil desde fuera o en bloque por si
// lo he importado mal»).
//
// Por la RUTA real con el doble de la casa (A10, SCRUM-1344: el handler suelto no vale). El criterio de
// «en uso» NO es nuevo: es `contarLoQueSeBorra` (SCRUM-1868: facturas, presupuestos, trabajos, partes y
// mantenimientos), y cada cliente se borra con `borrarClienteYSusDocumentos`, en SU transacción: un
// cliente en uso no tumba a los demás, y los que se quedan se dicen con su motivo.
//
// Trampa del banco (la de 1868a): el doble ejecuta `$transaction(cb)` como `cb(tx)` sobre los mismos
// modelos; se envuelve con foto y restauración para que «todo o nada» se pueda medir. Y el doble imita
// las FK RESTRICT de `quotes` e `invoices`: sin eso, un borrado que se saltara el bloqueo saldría bien
// aquí y con 500 en Postgres.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { silencioDoblado } from './_silencio-doblado.mjs'; // SCRUM-2041b: borrar un cliente recoge su silencio
import { reqDeSesion } from './_arnes-de-router.mjs';
import { telefonoDePrueba } from '../scripts/_telefonos-prueba.mjs'; // SCRUM-262: rango imposible

const requiere = createRequire(import.meta.url);

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin el bloqueo del borrado, el cliente con factura choca con la FK RESTRICT y la ruta da 500.
    fichero: 'src/modules/system/customerAdmin.ts',
    de: '  if (motivos.length > 0) throw new BorradoBloqueado(motivos, cuenta);\n',
    a: '',
    cae: 'SCRUM-1941 · 🔴 en bloque NO borra un cliente con factura: se queda, con su motivo, y los demás sí se borran',
  },
  {
    // Sin el lote en el `where`, deshacer borraría clientes que no entraron por esa importación.
    fichero: 'src/modules/system/domain/borradoEnBloque.ts',
    de: 'where: { merchantId, importLote: lote }',
    a: 'where: { merchantId }',
    cae: 'SCRUM-1941 · 🔴 deshacer borra SOLO los del lote, de este comercio, y deja los usados',
  },
  {
    // Sin el comercio en el `where` del lote, otro comercio ve que el lote EXISTE (200 en vez de 404).
    // No llega a borrar: `borrarEnBloque` vuelve a filtrar cada id por comercio (medido el 4-dic: esta
    // mutación NO tumba el caso de deshacer, y por eso no se declara contra él).
    fichero: 'src/modules/system/domain/borradoEnBloque.ts',
    de: 'where: { merchantId, importLote: lote }',
    a: 'where: { importLote: lote }',
    cae: 'SCRUM-1941 · un lote sin clientes de este comercio es 404; un lote mal formado o ids no válidos, 400',
  },
  {
    // Sin el lote en el alta, la importación no deja rastro y no hay nada que deshacer.
    fichero: 'src/modules/system/domain/importadorClientes/ejecutar.ts',
    de: '{ ...f.cliente, importLote: lote }',
    a: '{ ...f.cliente }',
    cae: 'SCRUM-1941 · 🔴 ejecutar guarda el MISMO lote en cada alta y lo devuelve',
  },
];

const A = 7, B = 8;
const CON_FACTURA = 31, CON_PRESUPUESTO = 32, LIBRE = 33, LIBRE_2 = 34, DE_B = 40, DE_B_LOTE = 41;
const LOTE = '6f1c2a3e-1b2c-4d5e-8f90-123456789abc';
const RESTRICT = ['customerSite', 'customerEvent', 'quoteRequest', 'quote', 'invoice', 'equipment'];
const SIN_FK = ['job', 'parteTrabajo', 'maintenancePlan', 'whatsAppMessage', 'emailMessage'];
const TABLAS = ['customer', 'attachment', 'charge', ...RESTRICT, ...SIN_FK];
let db = {};

const casa = (fila, where = {}) => Object.entries(where).every(([k, v]) => fila[k] === v);
const proyecta = (fila, select) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, fila[k] ?? null])) : fila);
const esDe = (fila, c) => fila.customerId === c.id && fila.merchantId === c.merchantId;

function tabla(nombre) {
  return {
    [`${nombre}.findFirst`]: ({ where, select }) => { const f = db[nombre].find((x) => casa(x, where)); return f ? proyecta(f, select) : null; },
    [`${nombre}.findMany`]: ({ where, select }) => db[nombre].filter((x) => casa(x, where)).map((f) => proyecta(f, select)),
    [`${nombre}.count`]: ({ where }) => db[nombre].filter((x) => casa(x, where)).length,
    [`${nombre}.updateMany`]: ({ where, data }) => {
      const filas = db[nombre].filter((x) => casa(x, where));
      for (const f of filas) for (const [k, v] of Object.entries(data)) if (v !== undefined) f[k] = v;
      return { count: filas.length };
    },
    [`${nombre}.deleteMany`]: ({ where }) => {
      const filas = db[nombre].filter((x) => casa(x, where));
      if (nombre === 'customer') {
        for (const c of filas) for (const t of RESTRICT) if (db[t].some((r) => esDe(r, c))) throw new Error(`FK RESTRICT: ${t}.customer_id`);
      }
      db[nombre] = db[nombre].filter((x) => !casa(x, where));
      return { count: filas.length };
    },
  };
}

inyectarBase(Object.assign({}, ...TABLAS.map(tabla), silencioDoblado), [
  '../dist/modules/system/customerAdmin.js',
  '../dist/modules/system/domain/borradoEnBloque.js',
  '../dist/modules/system/app/routes/customersAdmin.routes.js',
]);
const modPrisma = requiere.cache[requiere.resolve('../dist/core/db/prisma.js')].exports;
const doble = modPrisma.prisma;
modPrisma.prisma = new Proxy(doble, {
  get: (t, p) => (p !== '$transaction' ? t[p] : async (cb) => {
    const foto = structuredClone(db);
    try { return await t.$transaction(cb); } catch (e) { db = foto; throw e; }
  }),
});

const express = requiere('express');
const router = moduloDeDist('../dist/modules/system/app/routes/customersAdmin.routes.js').default;

/** Cuatro clientes de A (con factura, con presupuesto, dos libres) y dos de B; los del lote, marcados. */
function sembrar() {
  db = {
    customer: [
      { id: CON_FACTURA, merchantId: A, name: 'Con factura', importLote: LOTE },
      { id: CON_PRESUPUESTO, merchantId: A, name: 'Con presupuesto', importLote: LOTE },
      { id: LIBRE, merchantId: A, name: 'Libre', importLote: LOTE },
      { id: LIBRE_2, merchantId: A, name: 'Libre a mano', importLote: null }, // 🔴 no entró por el lote
      { id: DE_B, merchantId: B, name: 'De otro comercio', importLote: null },
      { id: DE_B_LOTE, merchantId: B, name: 'De otro comercio con la misma cadena de lote', importLote: LOTE }, // 🔴
    ],
    invoice: [{ id: 1, merchantId: A, customerId: CON_FACTURA }],
    quote: [
      { id: 1, merchantId: A, customerId: CON_PRESUPUESTO },
      { id: 900, merchantId: B, customerId: LIBRE }, // 🔴 un presupuesto de B con el MISMO número no bloquea
    ],
    customerSite: [{ id: 1, merchantId: A, customerId: LIBRE }],
    customerEvent: [{ id: 1, merchantId: A, customerId: LIBRE }],
    quoteRequest: [],
    equipment: [],
    attachment: [{ id: 1, merchantId: A, entityType: 'customer', entityId: LIBRE, kind: 'document' }],
    charge: [],
    job: [], parteTrabajo: [], maintenancePlan: [],
    whatsAppMessage: [{ id: 1, merchantId: A, customerId: LIBRE, toPhone: telefonoDePrueba(1) }],
    emailMessage: [],
  };
}

async function pedir(metodo, ruta, { merchantId = A, rol = 'admin', cuerpo } = {}) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol, merchantId })); next(); });
  app.use('/admin/customers', router);
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const callar = console.error; console.error = () => {};
  try {
    return await new Promise((ok, ko) => {
      const datos = cuerpo === undefined ? null : JSON.stringify(cuerpo);
      const pet = http.request({
        host: '127.0.0.1', port: srv.address().port, path: ruta, method: metodo, agent: false,
        headers: datos ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(datos) } : {},
      }, (res) => {
        const trozos = [];
        res.on('data', (c) => trozos.push(c));
        res.on('end', () => { const t = Buffer.concat(trozos).toString('utf8'); ok({ status: res.statusCode, json: t ? JSON.parse(t) : undefined }); });
      });
      pet.on('error', ko);
      if (datos) pet.write(datos);
      pet.end();
    });
  } finally {
    console.error = callar;
    await new Promise((ok) => srv.close(ok));
  }
}

const ids = () => db.customer.map((c) => c.id).sort((x, y) => x - y);

test('SCRUM-1941 · ✅ control del banco: el sembrado tiene la factura, el presupuesto y las trampas de B (positivo)', () => {
  sembrar();
  assert.equal(db.invoice.filter((f) => f.customerId === CON_FACTURA && f.merchantId === A).length, 1);
  assert.equal(db.quote.filter((f) => f.customerId === CON_PRESUPUESTO && f.merchantId === A).length, 1);
  assert.equal(db.customer.filter((c) => c.importLote === LOTE).length, 4, 'tres de A y uno de B con la misma cadena');
});

test('SCRUM-1941 · 🔴 en bloque NO borra un cliente con factura: se queda, con su motivo, y los demás sí se borran', async () => {
  sembrar();
  const r = await pedir('POST', '/admin/customers/borrado-en-bloque', { cuerpo: { ids: [CON_FACTURA, LIBRE, DE_B] } });
  assert.equal(r.status, 200, `dio ${r.status} ${JSON.stringify(r.json)}`);
  assert.deepEqual(r.json.borrados, [LIBRE]);
  assert.deepEqual(r.json.enUso, [{ id: CON_FACTURA, nombre: 'Con factura', motivos: ['tiene_facturas'] }]);
  assert.deepEqual(r.json.noEncontrados, [DE_B], 'el de otro comercio no se toca ni se nombra');
  assert.ok(db.customer.some((c) => c.id === CON_FACTURA), 'una factura emitida jamás se queda sin cliente (regla 29)');
  assert.equal(db.invoice.length, 1, 'la factura sigue');
  assert.ok(db.customer.some((c) => c.id === DE_B), 'el cliente de B sigue (regla 2)');
  assert.ok(!db.customer.some((c) => c.id === LIBRE), 'el libre se ha borrado');
  assert.equal(db.customerSite.length + db.customerEvent.length + db.attachment.length, 0, 'con sus sitios, historial y documentos');
  assert.equal(db.whatsAppMessage[0].customerId, null, 'sus mensajes se quedan, desligados (SCRUM-1868d)');
  assert.equal(db.quote.filter((q) => q.merchantId === B).length, 1, 'el presupuesto de B con el mismo número, intacto');
});

test('SCRUM-1941 · la previa en bloque dice cuántos sí, cuáles no y por qué, SIN escribir nada', async () => {
  sembrar();
  const antes = structuredClone(db);
  const r = await pedir('POST', '/admin/customers/borrado-en-bloque/previa', { cuerpo: { ids: [CON_FACTURA, CON_PRESUPUESTO, LIBRE, LIBRE_2, DE_B] } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json.seBorran, [{ id: LIBRE, nombre: 'Libre' }, { id: LIBRE_2, nombre: 'Libre a mano' }]);
  assert.deepEqual(r.json.enUso, [
    { id: CON_FACTURA, nombre: 'Con factura', motivos: ['tiene_facturas'] },
    { id: CON_PRESUPUESTO, nombre: 'Con presupuesto', motivos: ['tiene_presupuestos'] },
  ]);
  assert.equal(r.json.noEncontrados, 1);
  assert.deepEqual(db, antes, 'la previa no toca ninguna fila');
});

test('SCRUM-1941 · 🔴 deshacer borra SOLO los del lote, de este comercio, y deja los usados', async () => {
  sembrar();
  const previa = await pedir('GET', `/admin/customers/import/lote/${LOTE}/previa`);
  assert.equal(previa.status, 200, JSON.stringify(previa.json));
  assert.deepEqual(previa.json.seBorran, [{ id: LIBRE, nombre: 'Libre' }]);
  assert.deepEqual(previa.json.enUso.map((x) => x.id), [CON_FACTURA, CON_PRESUPUESTO]);

  const r = await pedir('POST', `/admin/customers/import/lote/${LOTE}/deshacer`);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json.borrados, [LIBRE]);
  assert.deepEqual(r.json.enUso.map((x) => [x.id, x.motivos]), [[CON_FACTURA, ['tiene_facturas']], [CON_PRESUPUESTO, ['tiene_presupuestos']]]);
  assert.deepEqual(ids(), [CON_FACTURA, CON_PRESUPUESTO, LIBRE_2, DE_B, DE_B_LOTE],
    'se quedan los usados, el que no entró por el lote y los dos de B (el de B con la MISMA cadena de lote, también)');
});

test('SCRUM-1941 · un lote sin clientes de este comercio es 404; un lote mal formado o ids no válidos, 400', async () => {
  sembrar();
  assert.equal((await pedir('GET', `/admin/customers/import/lote/${LOTE}/previa`, { merchantId: 99 })).status, 404);
  assert.equal((await pedir('POST', `/admin/customers/import/lote/${LOTE}/deshacer`, { merchantId: 99 })).status, 404);
  assert.equal((await pedir('GET', '/admin/customers/import/lote/no-es-un-lote/previa')).status, 400);
  for (const malo of [undefined, [], ['31'], [1.5], [0], [-3], 'x', Array.from({ length: 501 }, (_, i) => i + 1)]) {
    const r = await pedir('POST', '/admin/customers/borrado-en-bloque', { cuerpo: { ids: malo } });
    assert.equal(r.status, 400, `ids=${JSON.stringify(malo)?.slice(0, 40)} dio ${r.status}`);
  }
  assert.equal(db.customer.length, 6, 'nada de eso borró una fila');
});

test('SCRUM-1941 · las cuatro rutas son de admin: el técnico recibe 403 y no se toca nada', async () => {
  sembrar();
  const antes = structuredClone(db);
  const tecnico = { rol: 'tecnico' };
  assert.equal((await pedir('POST', '/admin/customers/borrado-en-bloque', { ...tecnico, cuerpo: { ids: [LIBRE] } })).status, 403);
  assert.equal((await pedir('POST', '/admin/customers/borrado-en-bloque/previa', { ...tecnico, cuerpo: { ids: [LIBRE] } })).status, 403);
  assert.equal((await pedir('GET', `/admin/customers/import/lote/${LOTE}/previa`, tecnico)).status, 403);
  assert.equal((await pedir('POST', `/admin/customers/import/lote/${LOTE}/deshacer`, tecnico)).status, 403);
  assert.deepEqual(db, antes);
});

test('SCRUM-1941 · 🔴 ejecutar guarda el MISMO lote en cada alta y lo devuelve', async () => {
  const { ejecutarImportacion } = await import('../dist/modules/system/domain/importadorClientes/ejecutar.js');
  const creados = [];
  const tx = {
    $executeRaw: async () => 1,
    merchant: { update: async () => ({ nextCustomerNumber: creados.length + 2 }) },
    customer: {
      findFirst: async () => null,
      create: async ({ data }) => { creados.push(data); return { id: 100 + creados.length }; },
    },
  };
  const fila = (n) => ({ fila: n, estado: 'importar', motivo: null, cliente: { name: `Cliente ${n}`, mobile: telefonoDePrueba(n) } });
  const plan = { recuento: { entrada: 3 }, filas: [fila(1), fila(2), { fila: 3, estado: 'rechazada', motivo: 'sin_nombre' }] };
  const r = await ejecutarImportacion(A, plan, { $transaction: async (fn) => fn(tx) });
  assert.equal(r.recuento.creadas, 2);
  assert.match(r.lote ?? '', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, 'un UUID por ejecución');
  assert.deepEqual(creados.map((d) => d.importLote), [r.lote, r.lote], 'cada alta lleva el lote de su ejecución');

  // Sin ninguna alta, no hay lote que deshacer.
  const vacio = await ejecutarImportacion(A, { recuento: { entrada: 1 }, filas: [{ fila: 1, estado: 'rechazada', motivo: 'sin_nombre' }] }, { $transaction: async (fn) => fn(tx) });
  assert.equal(vacio.lote, null);
});
