// SCRUM-2113 · borrar un cliente se lleva también las fotos de sus solicitudes. Decisión del fundador,
// panel `eventos.log` línea 656, 21-dic-2026 18:39:03Z, tarjeta fotos-al-borrar-cliente-2113: «Sí, que se
// borren con el cliente». SCRUM-2095 era el mismo fallo, visto desde otro sitio.
//
// Antes: `borrarClienteYSusDocumentos` borraba las solicitudes del cliente y sólo los adjuntos con
// `entityType: 'customer'`. Las fotos de esas solicitudes (`entityType: 'quote_request'`, las del bot y las
// de la lista de espera) se quedaban en `attachments` colgando de una solicitud que ya no existía.
//
// Dónde viven los bytes: en la misma fila (`attachments.data`, bytea, MEDIA-1). No hay almacenamiento fuera
// de la base (`attachment.service.ts`: «al no haber R2»; los tres escritores de `quote_request` pasan por
// `saveQuoteRequestPhoto`). Borrar la fila es borrar el fichero: el caso ② lo comprueba sobre `data`.
//
// Dos caminos, como SCRUM-2041b: ① sin Postgres, sobre una base en memoria que entiende `in` y rechaza lo
// que no sabe imitar; corre siempre. ② con Postgres desechable (`LIBRO_PG_URL`, el CI lo pone),
// `deleteCustomer` y `borrarEnBloque` de verdad.
import './_staging-db.mjs'; // SCRUM-60: con un gate de staging puesto, manda esa base (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable: loopback y base «*_test», o no carga
import test from 'node:test';
import assert from 'node:assert/strict';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin el borrado de las fotos: es el código de antes de este ticket.
    fichero: 'src/modules/system/customerAdmin.ts',
    de: "  if (solicitudes.length > 0) await tx.attachment.deleteMany({ where: { merchantId, entityType: 'quote_request', entityId: { in: solicitudes.map((s) => s.id) } } });\n",
    a: '',
    cae: 'SCRUM-2113 · 🔴 borrar un cliente con solicitudes con foto deja 0 adjuntos de esas solicitudes',
  },
  {
    // Sin el comercio en el borrado de las fotos: se lleva las de B que nombran el mismo número (regla 2).
    fichero: 'src/modules/system/customerAdmin.ts',
    de: "await tx.attachment.deleteMany({ where: { merchantId, entityType: 'quote_request', entityId: { in: solicitudes.map((s) => s.id) } } });",
    a: "await tx.attachment.deleteMany({ where: { entityType: 'quote_request', entityId: { in: solicitudes.map((s) => s.id) } } });",
    cae: 'SCRUM-2113 · 🔴 no toca adjuntos de otros clientes, de otros comercios ni de otro tipo',
  },
  {
    // Sin el tipo: se lleva el documento del cliente, el albarán o el parte que tengan ese mismo número.
    fichero: 'src/modules/system/customerAdmin.ts',
    de: "await tx.attachment.deleteMany({ where: { merchantId, entityType: 'quote_request', entityId: { in: solicitudes.map((s) => s.id) } } });",
    a: 'await tx.attachment.deleteMany({ where: { merchantId, entityId: { in: solicitudes.map((s) => s.id) } } });',
    cae: 'SCRUM-2113 · 🔴 no toca adjuntos de otros clientes, de otros comercios ni de otro tipo',
  },
  {
    // Sin el comercio al buscar las solicitudes: las de B con el mismo número de cliente pierden sus fotos.
    fichero: 'src/modules/system/customerAdmin.ts',
    de: '  const solicitudes: Array<{ id: number }> = await tx.quoteRequest.findMany({ where: { merchantId, customerId: id }, select: { id: true } });\n',
    a: '  const solicitudes: Array<{ id: number }> = await tx.quoteRequest.findMany({ where: { customerId: id }, select: { id: true } });\n',
    cae: 'SCRUM-2113 · 🔴 un cliente bloqueado, o de otro comercio, no pierde ninguna foto',
  },
  {
    // Sólo las fotos: el audio de la solicitud se quedaría. Un dato personal no se queda por su `kind`.
    fichero: 'src/modules/system/customerAdmin.ts',
    de: "await tx.attachment.deleteMany({ where: { merchantId, entityType: 'quote_request', entityId: { in: solicitudes.map((s) => s.id) } } });",
    a: "await tx.attachment.deleteMany({ where: { merchantId, entityType: 'quote_request', kind: 'photo', entityId: { in: solicitudes.map((s) => s.id) } } });",
    cae: 'SCRUM-2113 · 🔴 borrar un cliente con solicitudes con foto deja 0 adjuntos de esas solicitudes',
  },
];

const { borrarClienteYSusDocumentos, BorradoBloqueado } = await import('../dist/modules/system/customerAdmin.js');

const A = 7, B = 8, CLI = 31, CLI_OTRO = 32;
// Las solicitudes tienen id global (autoincremento): 101 y 102 son del cliente, 103 de otro cliente de A,
// 104 de B con el MISMO número de cliente (la trampa de la regla 2).
const SUYAS = [101, 102];

/**
 * El cliente CLI de A con dos solicitudes: tres fotos y un audio entre las dos. Y las trampas, siempre:
 * la foto de una solicitud de otro cliente de A, la de una solicitud de B con el mismo número de cliente,
 * una fila de B que nombra la solicitud 101 (sólo la separa el comercio), y tres adjuntos de A de OTRO tipo
 * con el número 101 (sólo los separa el tipo).
 */
function sembrar({ presupuestos = 0 } = {}) {
  return {
    customer: [{ id: CLI, merchantId: A }, { id: CLI_OTRO, merchantId: A }, { id: CLI, merchantId: B }],
    quoteRequest: [
      { id: 101, merchantId: A, customerId: CLI },
      { id: 102, merchantId: A, customerId: CLI },
      { id: 103, merchantId: A, customerId: CLI_OTRO },
      { id: 104, merchantId: B, customerId: CLI },
    ],
    quote: Array.from({ length: presupuestos }, (_, i) => ({ id: 1 + i, merchantId: A, customerId: CLI })),
    attachment: [
      { id: 1, merchantId: A, entityType: 'quote_request', entityId: 101, kind: 'photo', data: 'bytes-1' },
      { id: 2, merchantId: A, entityType: 'quote_request', entityId: 101, kind: 'photo', data: 'bytes-2' },
      { id: 3, merchantId: A, entityType: 'quote_request', entityId: 102, kind: 'photo', data: 'bytes-3' },
      { id: 4, merchantId: A, entityType: 'quote_request', entityId: 102, kind: 'audio', data: 'bytes-4' },
      { id: 5, merchantId: A, entityType: 'customer', entityId: CLI, kind: 'document', data: 'bytes-5' },
      // 🔴 las trampas
      { id: 10, merchantId: A, entityType: 'quote_request', entityId: 103, kind: 'photo', data: 'otro-cliente' },
      { id: 11, merchantId: B, entityType: 'quote_request', entityId: 104, kind: 'photo', data: 'de-b' },
      { id: 12, merchantId: B, entityType: 'quote_request', entityId: 101, kind: 'photo', data: 'de-b-mismo-numero' },
      { id: 13, merchantId: A, entityType: 'customer', entityId: 101, kind: 'document', data: 'cliente-101' },
      { id: 14, merchantId: A, entityType: 'albaran', entityId: 101, kind: 'photo', data: 'albaran-101' },
      { id: 15, merchantId: A, entityType: 'parte', entityId: 101, kind: 'photo', data: 'parte-101' },
    ],
  };
}
const TRAMPAS = [10, 11, 12, 13, 14, 15];

/** ¿Casa la fila con el `where`? Igualdad y `{ in: [...] }`; cualquier otro operador, lo dice y para. */
function casa(fila, where = {}) {
  return Object.entries(where).every(([k, v]) => {
    if (v !== null && typeof v === 'object') {
      const ops = Object.keys(v);
      if (ops.length === 1 && ops[0] === 'in' && Array.isArray(v.in)) return v.in.includes(fila[k]);
      throw new Error(`🔴 la base en memoria no sabe imitar el filtro ${k}: ${JSON.stringify(v)}`);
    }
    return fila[k] === v;
  });
}
const proyecta = (fila, select) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, fila[k] ?? null])) : fila);

/**
 * Una transacción en memoria. Una tabla que no está sembrada contesta vacía; un método que no conoce, lo
 * DICE (contestar `undefined` daría un verde falso). `$executeRaw` (la lista de silenciados, SCRUM-2041b)
 * sólo se apunta: lo que hace con la lista lo mide su propio test.
 */
function baseEnMemoria(semilla) {
  const db = structuredClone(semilla);
  const llamadas = [];
  const filas = (t) => (db[t] ??= []);
  const metodos = {
    findFirst: (t, { where, select } = {}) => { const f = filas(t).find((x) => casa(x, where)); return f ? proyecta(f, select) : null; },
    findMany: (t, { where, select } = {}) => filas(t).filter((x) => casa(x, where)).map((f) => proyecta(f, select)),
    count: (t, { where } = {}) => filas(t).filter((x) => casa(x, where)).length,
    updateMany: (t, { where, data }) => {
      const tocadas = filas(t).filter((x) => casa(x, where));
      for (const f of tocadas) Object.assign(f, data);
      return { count: tocadas.length };
    },
    deleteMany: (t, { where }) => {
      const antes = filas(t).length;
      db[t] = filas(t).filter((x) => !casa(x, where));
      return { count: antes - db[t].length };
    },
    findUnique: (t, { where }) => (t === 'merchant' ? { id: where.id, flags: {} } : metodos.findFirst(t, { where })),
  };
  const tx = new Proxy({}, {
    get: (_t, tabla) => {
      if (tabla === '$executeRaw') return async (trozos) => { llamadas.push({ nombre: '$executeRaw', sql: trozos.join('?') }); return 0; };
      return new Proxy({}, {
        get: (_m, metodo) => async (args) => {
          const nombre = `${String(tabla)}.${String(metodo)}`;
          if (!metodos[metodo]) throw new Error(`🔴 la base en memoria no sabe imitar ${nombre}`);
          llamadas.push({ nombre, args });
          return metodos[metodo](String(tabla), args);
        },
      });
    },
  });
  return { tx, db, llamadas };
}

const adjuntosDe = (db, ids) => db.attachment.filter((a) => a.merchantId === A && a.entityType === 'quote_request' && ids.includes(a.entityId));

test('SCRUM-2113 · ✅ control del banco: el cliente tiene 4 adjuntos en sus 2 solicitudes, y las 6 trampas están', () => {
  const { db } = baseEnMemoria(sembrar());
  assert.equal(adjuntosDe(db, SUYAS).length, 4, 'CONTROL: sin fotos sembradas, el 0 de después no mide nada');
  assert.deepEqual(adjuntosDe(db, SUYAS).map((a) => a.kind).sort(), ['audio', 'photo', 'photo', 'photo']);
  assert.deepEqual(db.attachment.filter((a) => TRAMPAS.includes(a.id)).map((a) => a.id), TRAMPAS);
  // Las trampas sólo sirven si de verdad se parecen: la 12 nombra la solicitud 101, y la 13-15 llevan el 101.
  assert.deepEqual(db.attachment.filter((a) => a.entityId === 101 && a.id !== 1 && a.id !== 2).map((a) => a.id), [12, 13, 14, 15]);
});

test('SCRUM-2113 · ✅ control del banco: la base en memoria dice lo que no sabe imitar', async () => {
  const { tx } = baseEnMemoria(sembrar());
  await assert.rejects(tx.attachment.deleteMany({ where: { entityId: { notIn: [1] } } }), /no sabe imitar el filtro/);
  await assert.rejects(tx.attachment.aggregate({}), /no sabe imitar attachment\.aggregate/);
});

test('SCRUM-2113 · 🔴 borrar un cliente con solicitudes con foto deja 0 adjuntos de esas solicitudes', async (t) => {
  const { tx, db, llamadas } = baseEnMemoria(sembrar());
  const r = await borrarClienteYSusDocumentos(tx, A, CLI);
  t.diagnostic(`población: ${llamadas.length} llamadas → ${llamadas.map((l) => l.nombre).join(' · ')}`);
  assert.equal(r.count, 1, 'CONTROL: el cliente se ha borrado');
  assert.equal(db.quoteRequest.filter((q) => SUYAS.includes(q.id)).length, 0, 'CONTROL: sus solicitudes se han ido');
  assert.deepEqual(adjuntosDe(db, SUYAS).map((a) => a.id), [], '🔴 las fotos de sus solicitudes se quedan huérfanas, con sus bytes');
  assert.equal(db.attachment.some((a) => a.id === 5), false, 'CONTROL: su documento se va, como antes (SCRUM-1005b)');
});

test('SCRUM-2113 · 🔴 no toca adjuntos de otros clientes, de otros comercios ni de otro tipo', async () => {
  const { tx, db } = baseEnMemoria(sembrar());
  await borrarClienteYSusDocumentos(tx, A, CLI);
  assert.deepEqual(db.attachment.map((a) => a.id).sort((x, y) => x - y), TRAMPAS, '🔴 el borrado se llevó un adjunto que no era de este cliente');
  assert.deepEqual(db.quoteRequest.map((q) => q.id), [103, 104], 'CONTROL: las solicitudes ajenas siguen');
});

test('SCRUM-2113 · 🔴 un cliente bloqueado, o de otro comercio, no pierde ninguna foto', async () => {
  const bloqueado = baseEnMemoria(sembrar({ presupuestos: 1 }));
  await assert.rejects(borrarClienteYSusDocumentos(bloqueado.tx, A, CLI), BorradoBloqueado);
  assert.equal(adjuntosDe(bloqueado.db, SUYAS).length, 4, '🔴 el cliente se queda y sus solicitudes se han quedado sin fotos');
  assert.equal(bloqueado.llamadas.filter((l) => l.nombre === 'attachment.deleteMany').length, 0);

  // B borra SU cliente 31, con el mismo número que el de A: se van las fotos de su solicitud 104 y nada más.
  const deB = baseEnMemoria(sembrar());
  assert.equal((await borrarClienteYSusDocumentos(deB.tx, B, CLI)).count, 1, 'CONTROL: el 31 de B se ha borrado');
  assert.equal(adjuntosDe(deB.db, SUYAS).length, 4, '🔴 borrar el 31 de B se llevó las fotos del 31 de A');
  assert.deepEqual(deB.db.attachment.filter((a) => a.merchantId === B).map((a) => a.id), [12],
    '🔴 la 11 (de su solicitud 104) tiene que irse; la 12 nombra la solicitud 101, que es de A, y se queda');

  // B pide un cliente que sólo existe en A: no se toca nada.
  const ajeno = baseEnMemoria(sembrar());
  assert.deepEqual(await borrarClienteYSusDocumentos(ajeno.tx, B, CLI_OTRO), { count: 0 });
  assert.equal(ajeno.llamadas.filter((l) => l.nombre === 'attachment.deleteMany').length, 0, '🔴 un cliente ajeno borró adjuntos');
});

const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

test('SCRUM-2113 · 🔴 contra Postgres: borrar el cliente se lleva las filas y los bytes de sus fotos; las ajenas siguen', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async (t) => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { deleteCustomer } = await import('../dist/modules/system/customerAdmin.js');
  const { borrarEnBloque } = await import('../dist/modules/system/domain/borradoEnBloque.js');
  const { saveQuoteRequestPhoto } = await import('../dist/modules/quoteRequests/domain/attachment.service.js');
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const stamp = Date.now();
  await withMerchant(prisma, { name: 'QA 2113 A', email: `qa-2113-a-${stamp}@test.local` }, (a) =>
    withMerchant(prisma, { name: 'QA 2113 B', email: `qa-2113-b-${stamp}@test.local` }, async (b) => {
      const alta = (merchantId, name) => prisma.customer.create({ data: { merchantId, name } });
      const solicitud = (m, c) => prisma.quoteRequest.create({ data: { merchantId: m.id, customerId: c.id, description: 'QA 2113' } });
      const foto = (m, s) => saveQuoteRequestPhoto({ merchantId: m.id, quoteRequestId: s.id, buffer: PNG, mime: 'image/png' });
      const fotosDe = (m, ids) => prisma.attachment.findMany({ where: { merchantId: m.id, entityType: 'quote_request', entityId: { in: ids } }, select: { id: true, data: true } });

      const ana = await alta(a.id, 'Ana 2113'), luis = await alta(a.id, 'Luis 2113'), pepa = await alta(a.id, 'Pepa 2113');
      const deB = await alta(b.id, 'De B 2113');
      const sAna = [await solicitud(a, ana), await solicitud(a, ana)];
      const sLuis = await solicitud(a, luis), sPepa = await solicitud(a, pepa), sB = await solicitud(b, deB);
      for (const s of sAna) { await foto(a, s); await foto(a, s); }
      await foto(a, sLuis); await foto(a, sPepa); await foto(b, sB);
      const idsAna = sAna.map((s) => s.id);
      const antes = await fotosDe(a, idsAna);
      assert.equal(antes.length, 4, 'CONTROL: las cuatro fotos de Ana están');
      assert.ok(antes.every((f) => f.data && f.data.length === PNG.length), 'CONTROL: los bytes viven en la fila (`data`), no fuera');

      // Todo o nada: con un presupuesto no se borra, y sus fotos siguen.
      const bloqueo = await prisma.quote.create({ data: { merchantId: a.id, customerId: ana.id, total: 1, currency: 'EUR', lines: [] } });
      await assert.rejects(deleteCustomer(a.id, ana.id), /tiene_presupuestos/);
      assert.equal((await fotosDe(a, idsAna)).length, 4, '🔴 el cliente se quedó y sus solicitudes perdieron las fotos');
      await prisma.quote.delete({ where: { id: bloqueo.id } });

      // El borrado de la ficha.
      assert.equal((await deleteCustomer(a.id, ana.id)).count, 1);
      assert.equal(await prisma.quoteRequest.count({ where: { id: { in: idsAna } } }), 0, 'CONTROL: sus solicitudes se han ido');
      assert.equal(await prisma.attachment.count({ where: { entityType: 'quote_request', entityId: { in: idsAna } } }), 0,
        '🔴 las fotos de las solicitudes de Ana siguen en la base (filas y bytes), sin solicitud ni cliente');

      // B intenta borrar un cliente de A: nada se mueve.
      assert.equal((await deleteCustomer(b.id, luis.id)).count, 0);
      assert.equal((await fotosDe(a, [sLuis.id])).length, 1, '🔴 el otro comercio tocó las fotos de A');

      // El borrado en bloque pasa por la misma función.
      assert.deepEqual((await borrarEnBloque(a.id, [luis.id])).borrados, [luis.id]);
      assert.equal(await prisma.attachment.count({ where: { entityType: 'quote_request', entityId: sLuis.id } }), 0, '🔴 el borrado en bloque dejó fotos');

      assert.equal((await fotosDe(a, [sPepa.id])).length, 1, '🔴 se borró la foto de otro cliente del mismo comercio');
      assert.equal((await fotosDe(b, [sB.id])).length, 1, '🔴 borrar en A tocó las fotos de B');
      t.diagnostic('población: 4 clientes en 2 comercios, 5 solicitudes, 7 fotos; 2 clientes borrados (1 por la ficha, 1 en bloque)');
    }));
});
