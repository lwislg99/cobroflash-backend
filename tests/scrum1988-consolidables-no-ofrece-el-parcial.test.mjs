// tests/scrum1988-consolidables-no-ofrece-el-parcial.test.mjs — SCRUM-1988 (carril S1)
//
// 🔴 LA SOSPECHA (S1, SCRUM-1986, declarada SIN medir): `POST /admin/albaranes/consolidar` rellena
// `facturadoParcial` (el libro `albaranLineaFacturada`) y descarta con `facturado_parcial`; la VISTA
// PREVIA `GET /admin/albaranes/consolidables` no lo rellena. Entonces ofrece un albarán a medias que,
// al pulsar emitir, da 409. Y el profesional ve en la pantalla una selección que no puede emitir.
//
// Se mide por las RUTAS REALES (app compilada) contra el banco desechable, como SCRUM-1986: el albarán
// nace por `POST /admin/jobs/:id/albaranes`, se factura a medias por `POST …/facturar-parcial` y luego
// se pregunta a la vista previa y a `consolidar`. Lo único de fixture: enlazar la línea, firmar y valorar,
// que en la pantalla hacen el profesional y el cliente.
//
// La fila donde la causa NO está: el albarán LIMPIO (sin facturar nada) sigue ofreciéndose y
// consolidándose. Si ese control cae, el rojo de arriba no mide nada.
import './_staging-db.mjs'; // SCRUM-60: fuerza staging (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable; asigna DATABASE_URL antes de cualquier dist/
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

const ENABLED = URL_BANCO !== '';

const pedir = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  const cuerpo = body === undefined ? undefined : JSON.stringify(body);
  if (cuerpo !== undefined) { cabeceras['content-type'] = 'application/json'; cabeceras['content-length'] = Buffer.byteLength(cuerpo); }
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    const trozos = [];
    r.on('data', (t) => { trozos.push(t); });
    r.on('end', () => {
      const texto = Buffer.concat(trozos).toString('utf8');
      let json = null;
      try { json = JSON.parse(texto); } catch { /* no es JSON */ }
      ok({ status: r.statusCode, cookie: [].concat(r.headers['set-cookie'] || []).join(';'), json, texto });
    });
  });
  req.on('error', mal);
  req.end(cuerpo);
});

let entorno = null;
async function arrancar() {
  if (entorno) return entorno;
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  entorno = { prisma, server, base: `http://127.0.0.1:${server.address().port}` };
  return entorno;
}
after(async () => { if (entorno) await new Promise((r) => entorno.server.close(r)); });

// Facturación ES encendida POR MERCHANT, como `scrum1986-parte-y-albaran-no-facturan-dos-veces`.
const COMERCIO = {
  country: 'ES', taxId: 'B12345678', llevaLibrosPorSii: false, defaultCurrency: 'EUR',
  iban: 'PT50000201231234567890154', bizumPhone: '+34600111222', connectStatus: 'none', stripeAccountId: null,
  flags: { INVOICING_ES_ENABLED: true, PAYMENTS_CONNECT_ENABLED: false, BIZUM_MANUAL_ENABLED: true, BIZUM_AUTO_ENABLED: false },
};
const LINEAS_QUOTE = [{ concept: 'Mano de obra fontanero', qty: 2, price: 38, tax: 0.21 }];
const LINEAS_PARTE = [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Mano de obra fontanero', precioUnitario: 38, tipoIva: 21 }];

const sello = () => `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

async function sesion(e, merchantId) {
  const token = 'qa1988-' + crypto.randomBytes(12).toString('hex');
  await e.prisma.authSession.create({ data: { merchantId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
  const r = await pedir(`${e.base}/auth/verify?token=${token}`);
  const cookie = r.cookie.split(';').find((c) => c.trim().startsWith('pf_session=')) || '';
  assert.ok(cookie, `no se obtuvo cookie de sesión (verify → ${r.status})`);
  return cookie.trim();
}
const post = (e, ruta, cookie, body) => pedir(`${e.base}${ruta}`, { method: 'POST', headers: { cookie }, body });
const get = (e, ruta, cookie) => pedir(`${e.base}${ruta}`, { headers: { cookie } });
const facturasDe = (e, merchantId) => e.prisma.invoice.findMany({ where: { merchantId }, orderBy: { id: 'asc' }, select: { id: true, number: true, total: true } });

/** Un albarán firmado y VALORADO de un Trabajo de operaciones sueltas (el que se agrupa por meses). */
async function albaranConsolidable(e, m, cliente, cookie) {
  const q = await e.prisma.quote.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'accepted', currency: 'EUR', total: '91.96', lines: LINEAS_QUOTE } });
  const job = await e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, status: 'terminado', tipoOperacion: 'OPERACIONES_SUELTAS' } });
  await e.prisma.parteTrabajo.create({
    data: {
      merchantId: m.id, customerId: cliente.id, jobId: job.id, numero: `PT-1988-${sello()}`,
      fecha: new Date('2026-12-01T08:00:00Z'), lineas: LINEAS_PARTE, estado: 'firmado',
      firmadoAt: new Date(), firmadoPorNombre: 'Cliente 1988',
    },
  });
  const alta = await post(e, `/admin/jobs/${job.id}/albaranes`, cookie, {});
  assert.equal(alta.status, 201, `control: el alta crea el albarán (${alta.status} ${alta.texto.slice(0, 200)})`);
  const albaranId = alta.json.id;
  const fila = await e.prisma.albaran.findUnique({ where: { id: albaranId }, select: { lineas: true } });
  await e.prisma.albaran.update({
    where: { id: albaranId },
    data: {
      estado: 'firmado', firmadoAt: new Date(), modoValoracion: 'VALORADO',
      lineas: fila.lineas.map((l) => ({ ...l, quoteLineIndex: 0, precioUnitario: 38, tipoIva: 21 })),
    },
  });
  return albaranId;
}

const ofrecidos = (vista) => (vista.json?.grupos || []).flatMap((g) => g.albaranes.map((a) => a.id));

function conComercio(nombre, fn) {
  return async () => {
    const e = await arrancar();
    await withMerchant(e.prisma, { name: nombre, email: `qa1988-${sello()}@test.local`, ...COMERCIO }, async (m) => {
      const cliente = await e.prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1988' } });
      await fn({ e, m, cliente, cookie: await sesion(e, m.id) });
    });
  };
}

test('SCRUM-1988 · 🔴 la vista previa NO ofrece el albarán facturado a medias: lo descarta con `facturado_parcial`, como `consolidar`',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1988 parcial', async ({ e, m, cliente, cookie }) => {
    const albaranId = await albaranConsolidable(e, m, cliente, cookie);
    // A medias: 1 de las 2 unidades. El albarán NO lleva `invoiceId` (eso es «facturado entero»).
    const rp = await post(e, `/admin/albaranes/${albaranId}/facturar-parcial`, cookie, { lineas: [{ index: 0, cantidad: 1 }] });
    assert.ok(rp.status < 300, `control: la parcial factura una unidad (${rp.status} ${rp.texto.slice(0, 300)})`);
    const fila = await e.prisma.albaran.findUnique({ where: { id: albaranId }, select: { invoiceId: true } });
    assert.equal(fila.invoiceId, null, 'suelo: el albarán a medias no lleva `invoiceId`, o no se mide el hueco');

    const vista = await get(e, `/admin/albaranes/consolidables?customerId=${cliente.id}`, cookie);
    assert.equal(vista.status, 200, `control: la vista previa contesta (${vista.status} ${vista.texto.slice(0, 200)})`);

    // Lo que hace `consolidar` con ESE albarán: la referencia contra la que se compara la vista previa.
    const rc = await post(e, '/admin/albaranes/consolidar', cookie, { customerId: cliente.id, albaranIds: [albaranId] });
    assert.equal(rc.status, 409, `control: consolidar rechaza el albarán a medias (${rc.status} ${rc.texto.slice(0, 200)})`);
    assert.equal(rc.json?.error, 'facturado_parcial');
    assert.equal((await facturasDe(e, m.id)).length, 1, 'control: solo la factura parcial');

    assert.ok(!ofrecidos(vista).includes(albaranId),
      `🔴 la vista previa ofrece el albarán a medias que luego da 409: ${JSON.stringify(vista.json)}`);
    const d = (vista.json.descartados || []).find((x) => x.id === albaranId);
    assert.ok(d, `🔴 la vista previa no dice por qué no lo ofrece: ${JSON.stringify(vista.json.descartados)}`);
    // El MISMO motivo y el MISMO mensaje que `consolidar`: cero texto nuevo.
    const enConsolidar = rc.json.descartados.find((x) => x.id === albaranId);
    assert.equal(d.motivo, 'facturado_parcial');
    assert.equal(d.mensaje, enConsolidar.mensaje);
  }));

test('SCRUM-1988 · control: el albarán LIMPIO se ofrece en la vista previa y se consolida',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1988 control', async ({ e, m, cliente, cookie }) => {
    const albaranId = await albaranConsolidable(e, m, cliente, cookie);
    const vista = await get(e, `/admin/albaranes/consolidables?customerId=${cliente.id}`, cookie);
    assert.equal(vista.status, 200, `control: la vista previa contesta (${vista.status} ${vista.texto.slice(0, 200)})`);
    assert.ok(ofrecidos(vista).includes(albaranId), `control: el albarán limpio se ofrece (${JSON.stringify(vista.json)})`);
    assert.deepEqual(vista.json.descartados, [], 'control: nada descartado');
    const rc = await post(e, '/admin/albaranes/consolidar', cookie, { customerId: cliente.id, albaranIds: [albaranId] });
    assert.ok(rc.status < 300, `control: la recapitulativa lo factura (${rc.status} ${rc.texto.slice(0, 300)})`);
    assert.equal((await facturasDe(e, m.id)).length, 1);
  }));
