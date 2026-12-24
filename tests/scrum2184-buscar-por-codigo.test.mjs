// tests/scrum2184-buscar-por-codigo.test.mjs — SCRUM-2184
//
// EL BUSCADOR DEL PRESUPUESTO, POR CÓDIGO: `sku` y `supplierRef`, enteros o por el principio.
//
// Se mide por la RUTA (`GET /admin/products/autocomplete`), con sesiones de verdad y contra
// Postgres: el orden, el corte a 10 y los comodines de LIKE los decide la base, y un doble de
// Prisma contestaría lo que yo creyera que contesta. La lista de Productos (la otra mitad) va en
// `scrum2184-lista-por-codigo.test.mjs`, que no necesita base.
//
//   LIBRO_PG_URL=<banco loopback, base *_test> npm test           → el banco desechable del CI
//   QA_DB_TEST=1 DATABASE_URL_TESTS="..." npm run test:staging    → staging
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs';

const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

// `node:http` sin agente y no `fetch` (SCRUM-1218d / SCRUM-560).
const pedir = (url, cookie) => new Promise((ok, mal) => {
  http.get(url, { headers: { cookie }, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({ status: r.statusCode, text: d }));
  }).on('error', mal);
});

/** Dos empresas con sesión de dueño, un técnico en la primera, y `buscar(cookie, q)` por la ruta. */
async function conEmpresas(cuerpo) {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { createProduct } = await import('../dist/modules/products/domain/products.service.js');
  const { app } = await import('../dist/app.js');
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const s = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const sesion = async (merchantId, teamMemberId = null) => {
    const token = 'qa2184-' + crypto.randomBytes(16).toString('hex');
    await prisma.authSession.create({ data: { merchantId, teamMemberId, token, type: 'session', expiresAt: new Date(Date.now() + 3600e3) } });
    return `pf_session=${token}`;
  };
  const buscar = async (cookie, q) => {
    const r = await pedir(`${base}/admin/products/autocomplete?q=${encodeURIComponent(q)}`, cookie);
    assert.equal(r.status, 200, `🔴 CIEGO: el buscador contestó ${r.status} ${r.text.slice(0, 200)}`);
    return JSON.parse(r.text).items;
  };
  try {
    await withMerchant(prisma, { name: 'QA 2184 una', email: `qa-2184a-${s}@test.local` }, async (una) => {
      await withMerchant(prisma, { name: 'QA 2184 otra', email: `qa-2184b-${s}@test.local` }, async (otra) => {
        const ana = await prisma.teamMember.create({ data: { merchantId: una.id, name: 'Ana', email: `qa-2184t-${s}@test.local`, role: 'tecnico' } });
        await cuerpo({
          prisma, buscar,
          alta: (merchantId, name, extra = {}) => createProduct(merchantId, { name, price: 10, ...extra }),
          una, otra,
          duena: await sesion(una.id), tecnico: await sesion(una.id, ana.id), ajena: await sesion(otra.id),
        });
      });
    });
  } finally {
    await new Promise((r) => server.close(r));
  }
}
const nombres = (items) => items.map((p) => p.name);

test('SCRUM-2184 · el código o la referencia, enteros o por el principio y sin mirar mayúsculas, sacan el producto', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  await conEmpresas(async ({ alta, buscar, una, duena }) => {
    await alta(una.id, 'Monomando de cocina', { sku: 'GR-0042', supplierRef: 'Roca 77/B' });
    await alta(una.id, 'Codo de cobre');
    for (const q of ['GR-0042', 'gr-0042', 'GR-0', '  gr-00 ', 'Roca 77/B', 'roca 77/b', 'ROCA 7']) {
      assert.deepEqual(nombres(await buscar(duena, q)), ['Monomando de cocina'], `🔴 «${q}» no saca el producto`);
    }
    // «El principio», no cualquier trozo: un número suelto de en medio llenaría la lista de ruido.
    assert.deepEqual(await buscar(duena, '0042'), []);
  });
});

test('SCRUM-2184 · la coincidencia exacta de código sale la primera aunque haya más de 10 resultados', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  await conEmpresas(async ({ alta, buscar, una, duena }) => {
    // 12 que casan por NOMBRE y 12 que casan por el PRINCIPIO del código, todos antes por orden alfabético.
    for (let i = 10; i < 22; i++) {
      await alta(una.id, `A tubo T20 ${i}`);
      await alta(una.id, `B racor ${i}`, { sku: `T20-${i}` });
    }
    await alta(una.id, 'Y con la referencia', { supplierRef: 't20' });
    await alta(una.id, 'Z con el código', { sku: 'T20' });
    const r = nombres(await buscar(duena, 'T20'));
    assert.deepEqual(r.slice(0, 2), ['Z con el código', 'Y con la referencia'], '🔴 el exacto no va primero');
    assert.equal(new Set(r).size, r.length, '🔴 hay productos repetidos');
    assert.ok(r.length <= 15, `🔴 la lista ha crecido a ${r.length}`);
  });
});

test('SCRUM-2184 · buscar por nombre da lo mismo que antes, y un código que empieza igual no le quita el sitio a nadie', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  await conEmpresas(async ({ prisma, alta, buscar, una, duena }) => {
    for (let i = 10; i < 22; i++) await alta(una.id, `Grifería ${i}`);
    // La búsqueda de antes, escrita aparte: por nombre normalizado, alfabética y cortada a 10.
    const antes = nombres(await prisma.product.findMany({
      where: { merchantId: una.id, isActive: true, nameSearch: { contains: 'griferia' } }, orderBy: { name: 'asc' }, take: 10,
    }));
    assert.equal(antes.length, 10, '🔴 CIEGO: hacen falta más de 10 para medir el corte');
    assert.deepEqual(nombres(await buscar(duena, 'GRIFERIA')), antes);

    await alta(una.id, 'Aireador', { sku: 'GRIFERIA-1' });
    assert.deepEqual(nombres(await buscar(duena, 'griferia')), [...antes, 'Aireador'],
      '🔴 el que casa por el principio del código falta, o ha desplazado a uno que casa por nombre');
  });
});

test('SCRUM-2184 · `_`, `%` y la barra de un código son letras, no comodines', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  await conEmpresas(async ({ alta, buscar, una, duena }) => {
    await alta(una.id, 'Bueno', { sku: 'AB_1%\\X' });
    await alta(una.id, 'Parecido', { sku: 'ABZ1ZZX' });
    assert.deepEqual(nombres(await buscar(duena, 'AB_1')), ['Bueno'], '🔴 `_` ha casado con cualquier letra');
    assert.deepEqual(nombres(await buscar(duena, 'ab_1%\\x')), ['Bueno'], '🔴 el código con signos no se encuentra a sí mismo');
  });
});

test('SCRUM-2184 · otra empresa no ve nada, y un producto desactivado tampoco sale por su código', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  await conEmpresas(async ({ alta, buscar, una, otra, duena, ajena }) => {
    await alta(una.id, 'Válvula', { sku: 'VAL-9', supplierRef: 'PROV-9' });
    await alta(una.id, 'Retirada', { sku: 'VAL-9-VIEJA', isActive: false });
    await alta(otra.id, 'Lo suyo', { sku: 'SUYO-1' });
    assert.deepEqual(nombres(await buscar(duena, 'VAL-9')), ['Válvula']);
    assert.deepEqual(nombres(await buscar(ajena, 'SUYO-1')), ['Lo suyo'], '🔴 CIEGO: la sesión de la otra empresa no encuentra ni lo suyo');
    for (const q of ['VAL-9', 'VAL', 'PROV-9', 'PROV']) assert.deepEqual(await buscar(ajena, q), [], `🔴 «${q}» enseña el catálogo de otra empresa`);
  });
});

test('SCRUM-2184 · al técnico no le llega ni el coste ni ninguna clave nueva al buscar por código', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  await conEmpresas(async ({ alta, buscar, una, duena, tecnico }) => {
    await alta(una.id, 'Bomba', { sku: 'BOM-1', supplierRef: 'REF-1', cost: 7 });
    for (const q of ['BOM-1', 'BO', 'REF-1', 'bomba']) {
      const [suyo] = await buscar(tecnico, q);
      assert.deepEqual(Object.keys(suyo).sort(), ['description', 'id', 'isActive', 'name', 'price', 'providerId', 'vat'], `🔴 con «${q}» el técnico recibe otras claves`);
    }
    const [deLaDuena] = await buscar(duena, 'BOM-1');
    assert.equal(Number(deLaDuena.cost), 7, '🔴 CIEGO: si a la dueña tampoco le llega el coste, lo de arriba no prueba nada');
  });
});
