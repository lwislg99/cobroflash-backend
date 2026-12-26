// tests/scrum2185-actualizar-precios-en-base.test.mjs — SCRUM-2185
//
// Actualizar los precios al volver a importar una tarifa, contra Postgres y por HTTP con sesión de verdad: solo
// cambia lo marcado que siga como la persona lo vio, sin apunte no hay cambio, se puede deshacer, y un presupuesto,
// una factura y una plantilla ya hechos quedan IDÉNTICOS (condición de SCRUM-2185 c.24443).
// Los tres «sin base» corren siempre: el meta-guard no tiene Postgres y, sin ellos, sus mutaciones salían CIEGAS.
import './_staging-db.mjs'; // SCRUM-60: fail-closed anti-prod
import { URL_BANCO } from './_banco-libro.mjs'; // asigna DATABASE_URL antes de cualquier dist/
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { crearFactura } from './_factura-fixture.mjs';

const ENABLED = URL_BANCO !== '';
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // pisaría un precio que alguien cambió mientras se guardaba
    fichero: 'src/modules/system/domain/importadorCatalogo/actualizarPrecios.ts',
    de: 'where: { id, merchantId, price: enBase(de.precio)!, cost: enBase(de.coste) },',
    a: 'where: { id, merchantId }, // MUTADO',
    cae: 'sin base: no se pisa lo que alguien cambió, ni al actualizar ni al deshacer',
  },
  { // cambiaría algo distinto de lo que se vio
    fichero: 'src/modules/system/domain/importadorCatalogo/actualizarPrecios.ts',
    de: 'if (p && mismosImportes(p.antes, m.antes) && mismosImportes(p.despues, m.despues)) valen.push(m);',
    a: 'if (p) valen.push(m);',
    cae: 'sin base: lo marcado que hoy no sale igual del archivo no se guarda',
  },
  { // el apunte, fuera de la transacción: habría cambios que no se pueden deshacer
    fichero: 'src/modules/system/domain/importadorCatalogo/actualizarPrecios.ts',
    de: 'const hechos = await prisma.$transaction(async (tx) => {',
    a: 'const hechos = await (async (f: any, _p: unknown) => f(prisma))(async (tx: Prisma.TransactionClient) => {',
    cae: 'sin base: si el apunte falla, el precio vuelve a como estaba',
  },
];

const pedir = (url, cookie, cuerpo) => new Promise((ok, mal) => {
  const carga = JSON.stringify(cuerpo);
  const req = http.request(url, { method: 'POST', agent: false, headers: { cookie, 'content-type': 'application/json', 'content-length': Buffer.byteLength(carga) } }, (r) => {
    const trozos = [];
    r.on('data', (t) => trozos.push(t));
    r.on('end', () => { const texto = Buffer.concat(trozos).toString('utf8'); ok({ status: r.statusCode, texto, json: JSON.parse(texto) }); });
  });
  req.on('error', mal);
  req.end(carga);
});
const sello = () => crypto.randomBytes(6).toString('hex');
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');

/** La app, un negocio con su sesión y lo que hace falta para mirar su catálogo. */
async function conNegocio(t, fn) {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  t.after(() => new Promise((r) => server.close(r)));
  const raiz = `http://127.0.0.1:${server.address().port}/admin/products/import`;
  await withMerchant(prisma, { name: 'QA 2185', email: `qa2185-${sello()}@test.local`, country: 'ES' }, async (m) => {
    const token = `qa2185-${sello()}`;
    await prisma.authSession.create({ data: { merchantId: m.id, token, type: 'session', expiresAt: new Date(Date.now() + 600_000) } });
    const producto = (name, price, cost = null, resto = {}) =>
      prisma.product.create({ data: { merchantId: m.id, name, nameSearch: name.toLowerCase(), price, cost, ...resto } });
    const importes = async () => Object.fromEntries((await prisma.product.findMany({ where: { merchantId: m.id }, orderBy: { id: 'asc' } }))
      .map((p) => [p.name, [Number(p.price), p.cost === null ? null : Number(p.cost)]]));
    const post = (ruta, cuerpo) => pedir(`${raiz}/${ruta}`, `pf_session=${token}`, cuerpo);
    /** Comparar y dejar listo el cuerpo para actualizar todo lo propuesto. */
    const ver = async (texto, precioEs) => {
      const cuerpo = { fichero: b64(texto), ...(precioEs ? { precioEs } : {}) };
      const r = await post('comparar', cuerpo);
      assert.equal(r.status, 200, r.texto);
      const marcados = r.json.productos.map(({ id, antes, despues }) => ({ id, antes, despues }));
      return { vista: r.json, cuerpo: { ...cuerpo, huella: r.json.huella, mapeo: r.json.mapeo, marcados } };
    };
    const apuntes = (action) => prisma.auditLog.findMany({ where: { merchantId: m.id, action }, orderBy: { id: 'asc' } });
    await fn({ prisma, m, producto, importes, post, ver, apuntes });
  });
}

/** El catálogo y los apuntes en memoria: filtra por TODO lo que pide el `where` y deshace si la transacción falla. */
async function sinBase({ filas, apunteRoto = false }, fn) {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const motor = await import('../dist/modules/system/domain/importadorCatalogo/actualizarPrecios.js');
  let productos = structuredClone(filas);
  let apuntes = [];
  const product = {
    updateMany: async ({ where, data }) => {
      const suyas = productos.filter((p) => Object.entries(where).every(([k, v]) => p[k] === v));
      for (const p of suyas) Object.assign(p, data);
      return { count: suyas.length };
    },
  };
  const deLaAccion = ({ merchantId, action, meta }) => apuntes
    .filter((a) => a.merchantId === merchantId && a.action === action && (!meta || a.meta[meta.path[0]] === meta.equals));
  const auditLog = {
    create: async ({ data }) => {
      if (apunteRoto) throw new Error('apunte roto');
      apuntes.push({ ...structuredClone(data), id: apuntes.length + 1 });
      return { id: apuntes.length };
    },
    findFirst: async ({ where }) => deLaAccion(where).at(-1) ?? null,
    findMany: async ({ where }) => deLaAccion(where),
  };
  const transaccion = async (f) => {
    const foto = structuredClone([productos, apuntes]);
    try { return await f({ product, auditLog }); } catch (e) { [productos, apuntes] = foto; throw e; }
  };
  const antes = { transaccion: prisma.$transaction, updateMany: prisma.product.updateMany };
  const deApuntes = Object.fromEntries(Object.keys(auditLog).map((k) => [k, prisma.auditLog[k]]));
  prisma.$transaction = transaccion;
  prisma.product.updateMany = product.updateMany;
  Object.assign(prisma.auditLog, auditLog);
  try {
    await fn({
      ...motor,
      quien: { merchantId: 7, teamMemberId: null, ip: null },
      precio: (id) => productos.find((p) => p.id === id).price,
      cambiarAMano: (id, price) => { productos.find((p) => p.id === id).price = price; },
      apuntes: () => apuntes.map((a) => a.action),
    });
  } finally {
    prisma.$transaction = antes.transaccion;
    prisma.product.updateMany = antes.updateMany;
    Object.assign(prisma.auditLog, deApuntes);
  }
}
const fila = (id, price) => ({ id, merchantId: 7, price, cost: null });
const cambio = (id, de, a) => ({ id, antes: { precio: de, coste: null }, despues: { precio: a, coste: null } });
const ARCHIVO = { huella: 'h', precioEs: 'venta' };

test('sin base: no se pisa lo que alguien cambió, ni al actualizar ni al deshacer', async () => {
  await sinBase({ filas: [fila(1, '10.00'), fila(2, '10.00'), fila(3, '10.00')] }, async ({ actualizarPrecios, deshacerActualizacion, quien, precio, cambiarAMano, apuntes }) => {
    const vistos = [cambio(1, 10, 12), cambio(2, 10, 12), cambio(3, 10, 12)];
    cambiarAMano(1, '11.00'); // entre que se miró y se guarda
    const r = await actualizarPrecios(quien, vistos, vistos, ARCHIVO);
    assert.deepEqual([r.actualizados, r.noActualizados], [2, [{ id: 1, motivo: 'cambio_entre_medias' }]]);
    assert.deepEqual([precio(1), precio(2), precio(3)], ['11.00', '12.00', '12.00']);

    cambiarAMano(2, '15.00'); // después de actualizar
    assert.deepEqual(await deshacerActualizacion(quien, r.lote), { ok: true, devueltos: 1, noDevueltos: 1 });
    assert.deepEqual([precio(1), precio(2), precio(3)], ['11.00', '15.00', '10.00']);
    assert.deepEqual(apuntes(), ['precios_actualizados', 'precios_deshechos']);
  });
});

test('sin base: lo marcado que hoy no sale igual del archivo no se guarda', async () => {
  await sinBase({ filas: [fila(1, '10.00'), fila(2, '10.00')] }, async ({ actualizarPrecios, quien, precio }) => {
    const r = await actualizarPrecios(quien, [cambio(1, 10, 12), cambio(2, 10, 12)], [cambio(1, 10, 99), cambio(2, 10, 12)], ARCHIVO);
    assert.deepEqual([r.actualizados, r.noActualizados], [1, [{ id: 1, motivo: 'cambio_entre_medias' }]]);
    assert.deepEqual([precio(1), precio(2)], ['10.00', '12.00']);
  });
});

test('sin base: si el apunte falla, el precio vuelve a como estaba', async () => {
  await sinBase({ filas: [fila(1, '10.00')], apunteRoto: true }, async ({ actualizarPrecios, quien, precio }) => {
    const r = await actualizarPrecios(quien, [cambio(1, 10, 12)], [cambio(1, 10, 12)], ARCHIVO);
    assert.deepEqual(r, { lote: null, actualizados: 0, noActualizados: [{ id: 1, motivo: 'error_al_guardar' }] });
    assert.equal(precio(1), '10.00', 'el precio se ha quedado cambiado sin apunte con que deshacerlo');
  });
});

test('un presupuesto, una factura y una plantilla ya hechos quedan idénticos al actualizar y al deshacer', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async (t) => {
  await conNegocio(t, async ({ prisma, m, producto, importes, post, ver, apuntes }) => {
    const codo = await producto('codo', 10, 5, { sku: 'C-1' });
    await producto('te', 20, 8);
    const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 2185' } });
    const lines = [{ concept: 'codo', qty: 2, price: 10, vat: 0.21, productId: codo.id }];
    const presupuesto = await prisma.quote.create({ data: { merchantId: m.id, customerId: cliente.id, total: '24.20', currency: 'EUR', lines, quoteNumber: 2185 } });
    const factura = await crearFactura(prisma, {
      merchantId: m.id, customerId: cliente.id, quoteId: presupuesto.id, number: `T2185-${sello()}`, total: '24.20',
      currency: 'EUR', pdfUrl: 'PENDIENTE', qrData: '', status: 'issued', lines, vfEstado: 'sellado',
    });
    const plantilla = await prisma.quoteTemplate.create({ data: { merchantId: m.id, name: 'Baño', lines } });
    const documentos = async () => JSON.stringify([
      await prisma.quote.findUnique({ where: { id: presupuesto.id } }),
      await prisma.invoice.findUnique({ where: { id: factura.id } }),
      await prisma.quoteTemplate.findUnique({ where: { id: plantilla.id } }),
    ]);
    const antes = await documentos();
    assert.ok(antes.includes('"price":10') && antes.includes('24.2'), 'control: la foto lleva los importes');

    const { vista, cuerpo } = await ver('Código;Nombre;Precio\nC-1;Codo;12,50\n;Te;21', 'venta');
    assert.equal(vista.productos.length, 2);
    assert.deepEqual(await importes(), { codo: [10, 5], te: [20, 8] }, 'comparar no escribe');

    // Solo el marcado.
    const r = await post('actualizar', { ...cuerpo, marcados: cuerpo.marcados.filter((x) => x.id === codo.id) });
    assert.equal(r.status, 200, r.texto);
    assert.deepEqual([r.json.actualizados, r.json.noActualizados], [1, []]);
    assert.deepEqual(await importes(), { codo: [12.5, 5], te: [20, 8] });
    assert.equal(await documentos(), antes);

    const [apunte] = await apuntes('precios_actualizados');
    assert.equal(apunte.entityType, 'product');
    assert.deepEqual(apunte.meta, {
      huella: cuerpo.huella, precioEs: 'venta', lote: r.json.lote,
      cambios: [{ id: codo.id, antes: { precio: 10, coste: 5 }, despues: { precio: 12.5, coste: 5 } }],
    }, 'con los importes y sin nombres');

    const d = await post('actualizar/deshacer', { lote: r.json.lote });
    assert.deepEqual([d.status, d.json], [200, { ok: true, devueltos: 1, noDevueltos: 0 }]);
    assert.deepEqual(await importes(), { codo: [10, 5], te: [20, 8] });
    assert.equal(await documentos(), antes);
  });
});

test('lo que cambió mientras se revisaba, o no es lo que se vio, no se toca', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async (t) => {
  await conNegocio(t, async ({ prisma, producto, importes, post, ver, apuntes }) => {
    const a = await producto('a', 10);
    const b = await producto('b', 10);
    const { cuerpo } = await ver('Nombre;Precio\na;12\nb;12', 'venta');
    await prisma.product.update({ where: { id: a.id }, data: { price: 11 } });
    const falso = cuerpo.marcados.map((x) => (x.id === b.id ? { ...x, despues: { precio: 99, coste: null } } : x));
    const r = await post('actualizar', { ...cuerpo, marcados: falso });
    assert.equal(r.status, 200, r.texto);
    assert.deepEqual(r.json, {
      ok: true, lote: null, actualizados: 0,
      noActualizados: [{ id: a.id, motivo: 'cambio_entre_medias' }, { id: b.id, motivo: 'cambio_entre_medias' }],
    });
    assert.deepEqual(await importes(), { a: [11, null], b: [10, null] });
    assert.equal((await apuntes('precios_actualizados')).length, 0);
  });
});

test('no se actualiza sin decir qué es el precio, sin marcar nada, con otro archivo ni con lo de otro negocio', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async (t) => {
  await conNegocio(t, async ({ prisma, producto, importes, post, ver }) => {
    await producto('a', 10);
    const { cuerpo } = await ver('Nombre;Precio\na;12', 'venta');
    const error = async (cambio) => { const r = await post('actualizar', { ...cuerpo, ...cambio }); return [r.status, r.json.error]; };
    assert.deepEqual(await error({ precioEs: null }), [400, 'falta_que_es_el_precio']);
    assert.deepEqual(await error({ precioEs: 'otra' }), [400, 'precio_es_no_valido']);
    assert.deepEqual(await error({ marcados: [] }), [400, 'nada_marcado']);
    assert.deepEqual(await error({ marcados: [...cuerpo.marcados, ...cuerpo.marcados] }), [400, 'marcados_no_validos']);
    assert.deepEqual(await error({ marcados: [{ id: 1, antes: { precio: '10', coste: null }, despues: {} }] }), [400, 'marcados_no_validos']);
    assert.deepEqual(await error({ huella: 'x' }), [409, 'fichero_distinto']);
    await withMerchant(prisma, { name: 'QA 2185 otro', email: `qa2185-${sello()}@test.local`, country: 'ES' }, async (otro) => {
      const ajeno = await prisma.product.create({ data: { merchantId: otro.id, name: 'a', nameSearch: 'a', price: 10 } });
      const r = await post('actualizar', { ...cuerpo, marcados: cuerpo.marcados.map((x) => ({ ...x, id: ajeno.id })) });
      assert.deepEqual([r.json.actualizados, r.json.noActualizados], [0, [{ id: ajeno.id, motivo: 'cambio_entre_medias' }]]);
      assert.equal(Number((await prisma.product.findUnique({ where: { id: ajeno.id } })).price), 10);
    });
    assert.deepEqual(await importes(), { a: [10, null] });
  });
});

test('deshacer vuelve atrás una sola vez y respeta lo que alguien cambió después', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async (t) => {
  await conNegocio(t, async ({ prisma, producto, importes, post, ver, apuntes }) => {
    const a = await producto('a', 10, 5);
    await producto('b', 10);
    const { cuerpo } = await ver('Nombre;Coste\na;6\nb;7');
    const r = await post('actualizar', cuerpo);
    assert.equal(r.json.actualizados, 2, r.texto);
    assert.deepEqual(await importes(), { a: [10, 6], b: [10, 7] });
    await prisma.product.update({ where: { id: a.id }, data: { price: 15 } });

    const d = await post('actualizar/deshacer', { lote: r.json.lote });
    assert.deepEqual(d.json, { ok: true, devueltos: 1, noDevueltos: 1 });
    assert.deepEqual(await importes(), { a: [15, 6], b: [10, null] }, 'el coste que no había vuelve a no haberlo');
    const otra = await post('actualizar/deshacer', { lote: r.json.lote });
    assert.deepEqual([otra.status, otra.json.error], [409, 'ya_deshecha']);
    assert.equal((await apuntes('precios_deshechos')).length, 1);

    const dos = await ver('Nombre;Coste\nb;8');
    const nueva = await post('actualizar', dos.cuerpo);
    const vieja = await post('actualizar/deshacer', { lote: r.json.lote });
    assert.deepEqual([vieja.status, vieja.json.error], [409, 'no_es_la_ultima']);
    assert.equal((await post('actualizar/deshacer', { lote: nueva.json.lote })).json.devueltos, 1);
  });
});

test('sin apunte no hay cambio', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async (t) => {
  await conNegocio(t, async ({ m, producto, importes, ver }) => {
    await producto('a', 10);
    const { vista, cuerpo } = await ver('Nombre;Precio\na;12', 'venta');
    const { actualizarPrecios } = await import('../dist/modules/system/domain/importadorCatalogo/actualizarPrecios.js');
    // Postgres no admite un byte cero en un texto: rechaza el apunte, y con él se va el cambio.
    const r = await actualizarPrecios({ merchantId: m.id, teamMemberId: null, ip: '\x00' }, vista.productos, cuerpo.marcados, { huella: 'h', precioEs: 'venta' });
    assert.deepEqual(r, { lote: null, actualizados: 0, noActualizados: [{ id: vista.productos[0].id, motivo: 'error_al_guardar' }] });
    assert.deepEqual(await importes(), { a: [10, null] });
  });
});

test('más de un bloque: se cambian todos, cada bloque con su apunte, y se deshacen todos', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async (t) => {
  await conNegocio(t, async ({ prisma, m, importes, post, ver, apuntes }) => {
    const N = 201;
    const nombres = Array.from({ length: N }, (_, i) => `articulo ${i}`);
    await prisma.product.createMany({ data: nombres.map((name) => ({ merchantId: m.id, name, nameSearch: name, price: 10 })) });
    const { cuerpo } = await ver(`Nombre;Precio\n${nombres.map((n) => `${n};12`).join('\n')}`, 'venta');
    const r = await post('actualizar', cuerpo);
    assert.equal(r.json.actualizados, N, r.texto);
    assert.deepEqual((await apuntes('precios_actualizados')).map((a) => a.meta.cambios.length), [200, 1]);
    const d = await post('actualizar/deshacer', { lote: r.json.lote });
    assert.deepEqual(d.json, { ok: true, devueltos: N, noDevueltos: 0 });
    assert.ok(Object.values(await importes()).every(([p]) => p === 10));
  });
});

test('con «Lo que yo pago», un producto nuevo no entra: sale sin precio', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async (t) => {
  await conNegocio(t, async ({ producto, importes, post }) => {
    await producto('a', 10);
    const fichero = b64('Nombre;Precio\na;6\nnuevo;7');
    const plan = await post('analizar', { fichero });
    const cuerpo = { fichero, huella: plan.json.huella, mapeo: plan.json.mapeo };
    const r = await post('ejecutar', { ...cuerpo, precioEs: 'coste' });
    assert.deepEqual(r.json.porMotivo, { cabecera: 1, ya_existe: 1, sin_precio: 1 }, r.texto);
    assert.deepEqual(await importes(), { a: [10, null] });
    const mala = await post('ejecutar', { ...cuerpo, precioEs: 'compra' });
    assert.deepEqual([mala.status, mala.json.error], [400, 'precio_es_no_valido'], 'una respuesta que no se entiende no se da por no contestada');
    const sin = await post('ejecutar', cuerpo);
    assert.equal(sin.json.recuento.creadas, 1, 'sin contestar, el alta sigue como siempre');
  });
});
