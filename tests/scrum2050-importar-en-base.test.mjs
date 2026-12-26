// tests/scrum2050-importar-en-base.test.mjs — SCRUM-2050 (parte A)
//
// Lo que un doble no puede probar: DOS importaciones A LA VEZ del mismo fichero contra Postgres, y que lo
// de otro negocio no cuenta. En productos lo cierra el índice único; en proveedores, que no lo tienen, el
// cerrojo. Con la app compilada, por HTTP y con sesión de verdad.
import './_staging-db.mjs'; // SCRUM-60: fail-closed anti-prod
import { URL_BANCO } from './_banco-libro.mjs'; // asigna DATABASE_URL antes de cualquier dist/
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

const ENABLED = URL_BANCO !== '';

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

const N = 25;
const TARIFA = `Código;Descripción;Precio;Coste\n${Array.from({ length: N }, (_, i) => `R-${i};Artículo número ${i};${i + 1}.234,50;10,00`).join('\n')}`;
const LISTA = `Proveedor;Teléfono\n${Array.from({ length: N }, (_, i) => `Proveedor Número ${i};000000041`).join('\n')}`;
const CLIENTES = 'Nombre;Teléfono\nAna Reservada;000000042\nLuis Reservado;000000043\nSin Llave;\n';

test('dos importaciones a la vez no duplican, y lo del otro negocio no cuenta', {
  skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md',
}, async (t) => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  t.after(() => new Promise((r) => server.close(r)));
  const raiz = `http://127.0.0.1:${server.address().port}/admin`;
  const sello = () => crypto.randomBytes(6).toString('hex');
  const galleta = async (merchantId) => {
    const token = `qa2050-${sello()}`;
    await prisma.authSession.create({ data: { merchantId, token, type: 'session', expiresAt: new Date(Date.now() + 600_000) } });
    return `pf_session=${token}`;
  };
  async function doble(que, cookie, texto) {
    const fichero = Buffer.from(texto, 'utf8').toString('base64');
    const plan = await pedir(`${raiz}/${que}/import/analizar`, cookie, { fichero });
    assert.equal(plan.status, 200, plan.texto);
    const cuerpo = { fichero, huella: plan.json.huella, mapeo: plan.json.mapeo };
    const dos = await Promise.all([1, 2].map(() => pedir(`${raiz}/${que}/import/ejecutar`, cookie, cuerpo)));
    for (const r of dos) {
      assert.equal(r.status, 200, r.texto);
      assert.equal(r.json.porMotivo.error_al_guardar, undefined, 'lo que se cruza sale como «ya existe», no como error');
    }
    return dos.reduce((s, r) => s + r.json.recuento.creadas, 0);
  }
  const quien = (n) => ({ name: `QA 2050 ${n}`, email: `qa2050-${sello()}@test.local`, country: 'ES' });

  await withMerchant(prisma, quien('A'), async (a) => {
    await withMerchant(prisma, quien('B'), async (b) => {
      await prisma.product.create({ data: { merchantId: b.id, name: 'Artículo número 0', nameSearch: 'articulo numero 0', price: 1 } });
      await prisma.provider.create({ data: { merchantId: b.id, name: 'Proveedor Número 0' } });
      await prisma.provider.create({ data: { merchantId: a.id, name: 'PROVEEDOR NÚMERO 1', phone: 'el de siempre' } });
      const cookie = await galleta(a.id);

      assert.equal(await doble('products', cookie, TARIFA), N, 'cada producto se crea UNA vez entre las dos');
      const productos = await prisma.product.findMany({ where: { merchantId: a.id }, orderBy: { price: 'asc' } });
      assert.equal(productos.length, N);
      assert.deepEqual([Number(productos[0].price), Number(productos[0].cost), productos[0].vat, productos[0].sku], [1234.5, 10, null, 'R-0']);

      assert.equal(await doble('providers', cookie, LISTA), N - 1, 'el que ya estaba, escrito en mayúsculas, no se repite');
      const proveedores = await prisma.provider.findMany({ where: { merchantId: a.id } });
      assert.equal(proveedores.length, N);
      assert.equal(proveedores.find((p) => p.name === 'PROVEEDOR NÚMERO 1')?.phone, 'el de siempre');

      assert.equal(await prisma.product.count({ where: { merchantId: b.id } }), 1);
      assert.equal(await prisma.provider.count({ where: { merchantId: b.id } }), 1);

      // El apunte no se espera (fire-safe): se le da un margen.
      const filas = () => prisma.auditLog.findMany({ where: { merchantId: a.id, action: 'importacion_ejecutada' } });
      for (let i = 0; i < 100 && (await filas()).length < 4; i += 1) await new Promise((r) => setTimeout(r, 20));
      assert.deepEqual((await filas()).map((f) => f.entityType).sort(), ['product', 'product', 'provider', 'provider']);

      // SCRUM-2122 · CLIENTES, que hasta aquí solo se miraba con la base doblada. La fila se busca por su LOTE en
      // toda la base, no por negocio: así, si se apuntara a otro, se ve de quién es en vez de «no hay fila».
      await t.test('importar clientes deja su fila en Postgres, con su meta y en su negocio', async () => {
        const fichero = Buffer.from(CLIENTES, 'utf8').toString('base64');
        const plan = await pedir(`${raiz}/customers/import/analizar`, cookie, { fichero });
        assert.equal(plan.status, 200, plan.texto);
        const deClientes = (donde) => prisma.auditLog.findMany({ where: { action: 'importacion_ejecutada', entityType: 'customer', ...donde } });
        const suyas = { merchantId: { in: [a.id, b.id] } };
        assert.equal((await deClientes(suyas)).length, 0, 'mirar la vista previa no deja fila');
        const r = await pedir(`${raiz}/customers/import/ejecutar`, cookie, { fichero, huella: plan.json.huella, mapeo: plan.json.mapeo });
        assert.equal(r.status, 200, r.texto);
        assert.deepEqual(r.json.recuento, { entrada: 4, creadas: 2, rechazadas: 1, ignoradas: 1 });
        assert.equal(await prisma.customer.count({ where: { merchantId: a.id, importLote: r.json.lote } }), 2, 'CIEGO: los clientes no están en la base');

        const delLote = () => deClientes({ meta: { path: ['lote'], equals: r.json.lote } });
        for (let i = 0; i < 100 && (await delLote()).length < 1; i += 1) await new Promise((x) => setTimeout(x, 20));
        const apuntes = await delLote();
        assert.equal(apuntes.length, 1, 'UNA fila por importación');
        const [apunte] = apuntes;
        assert.equal(apunte.merchantId, a.id, 'el negocio es el de la sesión');
        assert.equal(apunte.teamMemberId, null, 'null = el propietario');
        assert.deepEqual(apunte.meta, {
          huella: crypto.createHash('sha256').update(CLIENTES, 'utf8').digest('hex'),
          entrada: 4, creadas: 2, rechazadas: 1, ignoradas: 1, lote: r.json.lote,
        });
        for (const dato of ['Ana', 'Luis', 'Reservad', '000000042', '000000043']) assert.ok(!JSON.stringify(apunte).includes(dato), `lleva «${dato}»`);
        assert.equal((await deClientes(suyas)).length, 1, 'ni otra más, ni una en el otro negocio');
      });
    });
  });
});
