// tests/scrum1892-proveedor-ajeno-en-productos.test.mjs — SCRUM-1892 (carril S1)
//
// EL AGUJERO (regla 2): `createProduct` y `updateProduct` escribían `providerId` a pelo. La FK garantiza
// que el proveedor EXISTE, no que sea de este merchant. Y `listProducts` / `getProductById` hacen
// `include: { provider: { id, name } }`: un `providerId` ajeno colado deja LEER el nombre del proveedor
// de otra empresa. Es el hueco que SCRUM-135 cerró en gastos; la cura es la misma, en el DOMINIO.
//
// ⚠️ Toca BD real, gateado. Dos destinos (SCRUM-1599f, como scrum135):
//   QA_DB_TEST=1 DATABASE_URL_TESTS="..." npm run test:staging   → staging
//   LIBRO_PG_URL=<banco loopback, base *_test> npm test           → el banco desechable del CI
//
// GUARDA DE PRESENCIA: cada rechazo va precedido de su caso POSITIVO (el proveedor PROPIO sí entra),
// porque un test que solo comprueba que algo falla pasa igual si el servicio lanza siempre.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs'; // SCRUM-1599f: segundo destino (LIBRO_PG_URL), inerte con el gate de staging
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs';

const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';
const sello = () => `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

/** Dos merchants: la víctima con su proveedor, y el atacante con uno propio. */
async function dosEmpresas(prisma, cuerpo) {
  const s = sello();
  await withMerchant(prisma, { name: 'QA 1892 victima', email: `qa-1892v-${s}@test.local` }, async (victima) => {
    const ajeno = await prisma.provider.create({ data: { merchantId: victima.id, name: `Almacén ajeno QA 1892 ${s}` } });
    await withMerchant(prisma, { name: 'QA 1892 atacante', email: `qa-1892x-${s}@test.local` }, async (atacante) => {
      const propio = await prisma.provider.create({ data: { merchantId: atacante.id, name: `Almacén propio QA 1892 ${s}` } });
      await cuerpo({ victima, atacante, ajeno, propio, s });
    });
  });
}

const esRefAjena = (ProductRefError) => (err) => {
  assert.ok(err instanceof ProductRefError, `se esperaba ProductRefError, llegó ${err?.name}: ${err?.message}`);
  assert.equal(err.code, 'provider_not_found', 'mismo código que «no existe»: el endpoint no debe servir de oráculo para enumerar ids ajenos');
  return true;
};

test('SCRUM-1892 · alta: el proveedor PROPIO entra; el de OTRA empresa no, y su nombre no se lee en la lista', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { createProduct, listProducts, ProductRefError } = await import('../dist/modules/products/domain/products.service.js');
  await dosEmpresas(prisma, async ({ atacante, ajeno, propio, s }) => {
    const ok = await createProduct(atacante.id, { name: `Grifo propio ${s}`, price: 10, providerId: propio.id });
    assert.equal(ok.providerId, propio.id, 'SUELO: la vinculación LEGÍTIMA debe seguir funcionando; si esto falla, el rechazo no prueba nada');

    await assert.rejects(() => createProduct(atacante.id, { name: `Grifo ajeno ${s}`, price: 10, providerId: ajeno.id }), esRefAjena(ProductRefError));

    const escritos = await prisma.product.count({ where: { merchantId: atacante.id, providerId: ajeno.id } });
    assert.equal(escritos, 0, '🔴 el producto con proveedor ajeno se ha escrito');
    const lista = JSON.stringify(await listProducts(atacante.id));
    assert.ok(lista.includes(propio.name), 'SUELO: la lista sí trae el nombre del proveedor propio');
    assert.ok(!lista.includes(ajeno.name), '🔴 la lista del atacante enseña el nombre del proveedor de otra empresa');
  });
});

test('SCRUM-1892 · edición: re-vincular un producto propio al proveedor de OTRA empresa no se escribe', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { createProduct, updateProduct, ProductRefError } = await import('../dist/modules/products/domain/products.service.js');
  await dosEmpresas(prisma, async ({ atacante, ajeno, propio, s }) => {
    const limpio = await createProduct(atacante.id, { name: `Tubo ${s}`, price: 5 });
    const conPropio = await updateProduct(atacante.id, limpio.id, { providerId: propio.id });
    assert.equal(conPropio?.providerId, propio.id, 'SUELO: re-vincular al proveedor PROPIO debe funcionar');

    await assert.rejects(() => updateProduct(atacante.id, limpio.id, { providerId: ajeno.id }), esRefAjena(ProductRefError));
    const tras = await prisma.product.findUnique({ where: { id: limpio.id } });
    assert.equal(tras.providerId, propio.id, '🔴 el PUT ha escrito el proveedor de otra empresa');

    // Quitar el proveedor (null) sigue siendo legítimo: no hay nada que comprobar.
    const sinProveedor = await updateProduct(atacante.id, limpio.id, { providerId: null });
    assert.equal(sinProveedor?.providerId, null);
  });
});

// `node:http` sin agente y no `fetch` (SCRUM-1218d / SCRUM-560).
const pedir = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  if (body !== undefined) cabeceras['content-length'] = Buffer.byteLength(body);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({ status: r.statusCode, text: d, headers: r.headers }));
  });
  req.on('error', mal);
  if (body !== undefined) req.write(body);
  req.end();
});

test('SCRUM-1892 · rutas: POST y PUT con proveedor ajeno dan 400 provider_not_found (ni 201 ni 500)', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await dosEmpresas(prisma, async ({ atacante, ajeno, propio, s }) => {
      const token = 'qa1892-' + crypto.randomBytes(12).toString('hex');
      await prisma.authSession.create({ data: { merchantId: atacante.id, teamMemberId: null, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
      const v = await pedir(`${base}/auth/verify?token=${token}`);
      const cookie = String([].concat(v.headers['set-cookie'] || [])[0] || '').split(';')[0];
      assert.ok(cookie.startsWith('pf_session='), `control: no se obtuvo la cookie de sesión del dueño (verify → ${v.status})`);
      const enviar = (metodo, ruta, cuerpo) => pedir(`${base}${ruta}`, {
        method: metodo, headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo),
      });

      const bueno = await enviar('POST', '/admin/products', { name: `Codo ${s}`, price: 3, providerId: propio.id });
      assert.equal(bueno.status, 201, `SUELO: el alta con proveedor propio responde 201 (${bueno.status} ${bueno.text})`);
      const id = JSON.parse(bueno.text).item.id;

      const alta = await enviar('POST', '/admin/products', { name: `Codo ajeno ${s}`, price: 3, providerId: ajeno.id });
      assert.equal(alta.status, 400, `🔴 POST con proveedor ajeno → ${alta.status} ${alta.text}`);
      assert.equal(JSON.parse(alta.text).error, 'provider_not_found');

      const cambio = await enviar('PUT', `/admin/products/${id}`, { providerId: ajeno.id });
      assert.equal(cambio.status, 400, `🔴 PUT con proveedor ajeno → ${cambio.status} ${cambio.text}`);
      assert.equal(JSON.parse(cambio.text).error, 'provider_not_found');

      const ficha = await pedir(`${base}/admin/products/${id}`, { headers: { cookie } });
      assert.equal(ficha.status, 200);
      assert.ok(!ficha.text.includes(ajeno.name), '🔴 la ficha del producto enseña el proveedor de otra empresa');
    });
  } finally {
    await new Promise((r) => server.close(r));
  }
});
