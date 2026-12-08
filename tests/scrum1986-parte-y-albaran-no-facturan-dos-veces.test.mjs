// tests/scrum1986-parte-y-albaran-no-facturan-dos-veces.test.mjs — SCRUM-1986 (carril S1)
//
// 🔴 LA SOSPECHA (S4, diseñando SCRUM-1980, declarada como LECTURA): `facturarParteDeMerchant`
// (`facturaDesdeParte.ts`) solo mira `ParteTrabajo.invoiceId`. Si el parte ya salió hacia un albarán
// (`Albaran.parteId`, SCRUM-1914) y ESE albarán se facturó —por `convertir-en-factura` (el libro de lo
// facturado) o en una recapitulativa (`Albaran.invoiceId`)—, el parte no se entera y se factura OTRA VEZ.
// El propio `albaranDesdeParte.ts` lo dice: «La factura sale del albarán y el parte no se entera».
//
// Se mide por las RUTAS REALES (app compilada) contra el banco desechable: alta del albarán por
// `POST /admin/jobs/:id/albaranes` (es la que escribe `parteId`), `convertir-en-factura` y
// `POST /admin/partes/:id/facturar`. Lo único de fixture: enlazar la línea del albarán a la del
// presupuesto y firmarlo, que en la pantalla hace el profesional y el cliente.
//
// ③ ④ ⑤ son la mitad S1, la de los albaranes (GO del fundador, SCRUM-1986 c.23258). Rojos MEDIDOS
// antes del arreglo, el 8-dic-2026 en banco: los tres daban 201 con una segunda factura. Verdes desde
// `partesYaFacturados` (`albaranDesdeParte.ts`), en `convertir-en-factura`, `facturar-parcial` y
// `consolidar`. ① ② son la mitad del PARTE (`facturaDesdeParte.ts`, carril J1) y se SALTAN
// con su motivo hasta que llegue su arreglo.
import './_staging-db.mjs'; // SCRUM-60: fuerza staging (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable; asigna DATABASE_URL antes de cualquier dist/
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

const ENABLED = URL_BANCO !== '';
// El `skip` va ESCRITO en cada caso, con su texto (lo lee por AST el censo de SCRUM-419/456).
const SALTO = !ENABLED;
// 🔴 ① ② · ROJO MEDIDO el 8-dic-2026 en banco desechable (201 y una segunda factura). Su arreglo es la
// mitad del PARTE, de J1 (`facturaDesdeParte.ts`). Hasta entonces se SALTAN con su motivo: un `todo` que
// cae sale en VERDE y lo prohíbe SCRUM-1520d; un salto se cuenta y se declara (SCRUM-419). El PR de J1
// quita el salto, y estos dos son su rojo-primero (como SCRUM-1871 C7 → SCRUM-1883).
const PENDIENTE = !SALTO && 'SCRUM-1986 (a): la mitad del parte, carril J1 (facturaDesdeParte.ts), todavía sin arreglar';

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

// Facturación ES encendida POR MERCHANT, como `scrum1871-caminos-11-en-banco`.
const COMERCIO = {
  country: 'ES', taxId: 'B12345678', llevaLibrosPorSii: false, defaultCurrency: 'EUR',
  iban: 'PT50000201231234567890154', bizumPhone: '+34600111222', connectStatus: 'none', stripeAccountId: null,
  flags: { INVOICING_ES_ENABLED: true, PAYMENTS_CONNECT_ENABLED: false, BIZUM_MANUAL_ENABLED: true, BIZUM_AUTO_ENABLED: false },
};
const LINEAS_QUOTE = [{ concept: 'Mano de obra fontanero', qty: 2, price: 38, tax: 0.21 }];
const LINEAS_PARTE = [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Mano de obra fontanero', precioUnitario: 38, tipoIva: 21 }];

const sello = () => `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

async function sesion(e, merchantId) {
  const token = 'qa1986-' + crypto.randomBytes(12).toString('hex');
  await e.prisma.authSession.create({ data: { merchantId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
  const r = await pedir(`${e.base}/auth/verify?token=${token}`);
  const cookie = r.cookie.split(';').find((c) => c.trim().startsWith('pf_session=')) || '';
  assert.ok(cookie, `no se obtuvo cookie de sesión (verify → ${r.status})`);
  return cookie.trim();
}
const post = (e, ruta, cookie, body) => pedir(`${e.base}${ruta}`, { method: 'POST', headers: { cookie }, body });
const facturasDe = (e, merchantId) => e.prisma.invoice.findMany({ where: { merchantId }, orderBy: { id: 'asc' }, select: { id: true, number: true, total: true } });

/**
 * Un Trabajo con presupuesto aceptado y su parte firmado; el albarán nace por la RUTA (precargado
 * desde el parte, con `parteId`), y el fixture enlaza su línea a la del presupuesto y lo firma.
 */
async function trabajoConParteYAlbaran(e, m, cliente, cookie) {
  const q = await e.prisma.quote.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'accepted', currency: 'EUR', total: '91.96', lines: LINEAS_QUOTE } });
  const job = await e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, status: 'terminado' } });
  const parte = await e.prisma.parteTrabajo.create({
    data: {
      merchantId: m.id, customerId: cliente.id, jobId: job.id, numero: `PT-1986-${sello()}`,
      fecha: new Date('2026-12-01T08:00:00Z'), lineas: LINEAS_PARTE, estado: 'firmado',
      firmadoAt: new Date(), firmadoPorNombre: 'Cliente 1986',
    },
  });
  const alta = await post(e, `/admin/jobs/${job.id}/albaranes`, cookie, {});
  assert.equal(alta.status, 201, `control: el alta crea el albarán (${alta.status} ${alta.texto.slice(0, 200)})`);
  const albaranId = alta.json.id;
  const fila = await e.prisma.albaran.findUnique({ where: { id: albaranId }, select: { parteId: true, lineas: true } });
  assert.equal(fila.parteId, parte.id, 'suelo: el albarán tiene que nacer precargado DESDE el parte (`parteId`), o no se mide nada');
  await e.prisma.albaran.update({
    where: { id: albaranId },
    data: { lineas: fila.lineas.map((l) => ({ ...l, quoteLineIndex: 0 })), estado: 'firmado', firmadoAt: new Date() },
  });
  return { q, job, parte, albaranId };
}

function conComercio(nombre, fn) {
  return async () => {
    const e = await arrancar();
    await withMerchant(e.prisma, { name: nombre, email: `qa1986-${sello()}@test.local`, ...COMERCIO }, async (m) => {
      const cliente = await e.prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1986' } });
      await fn({ e, m, cliente, cookie: await sesion(e, m.id) });
    });
  };
}

test('SCRUM-1986 · 🔴 el parte cuyo albarán ya se convirtió en factura NO se factura otra vez (409, sin segunda factura ni número)',
  { skip: (!ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md') || PENDIENTE }, conComercio('QA 1986 libro', async ({ e, m, cliente, cookie }) => {
    const { parte, albaranId } = await trabajoConParteYAlbaran(e, m, cliente, cookie);
    const conv = await post(e, `/admin/albaranes/${albaranId}/convertir-en-factura`, cookie);
    assert.ok(conv.status < 300, `control: el albarán firmado se convierte (${conv.status} ${conv.texto.slice(0, 300)})`);
    assert.equal((await facturasDe(e, m.id)).length, 1, 'control: una conversión, una factura');

    const r = await post(e, `/admin/partes/${parte.id}/facturar`, cookie);
    const facturas = await facturasDe(e, m.id);
    assert.equal(r.status, 409, `🔴 el parte se factura otra vez: ${r.status} ${r.texto.slice(0, 200)} · facturas ${JSON.stringify(facturas)}`);
    assert.equal(facturas.length, 1, `🔴 el mismo trabajo tiene ${facturas.length} facturas`);
  }));

test('SCRUM-1986 · 🔴 el parte cuyo albarán está en una recapitulativa (`Albaran.invoiceId`) NO se factura otra vez',
  { skip: (!ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md') || PENDIENTE }, conComercio('QA 1986 recap', async ({ e, m, cliente, cookie }) => {
    const { parte, albaranId } = await trabajoConParteYAlbaran(e, m, cliente, cookie);
    // La recapitulativa deja `Albaran.invoiceId`; aquí, con una factura de fixture (como SCRUM-1914 ④).
    const factura = await e.prisma.invoice.create({
      data: { merchantId: m.id, customerId: cliente.id, number: `QA1986-${sello()}`, total: '91.96', currency: 'EUR', pdfUrl: 'PENDING', qrData: 'QA1986' },
    });
    await e.prisma.albaran.update({ where: { id: albaranId }, data: { invoiceId: factura.id } });

    const r = await post(e, `/admin/partes/${parte.id}/facturar`, cookie);
    const facturas = await facturasDe(e, m.id);
    assert.equal(r.status, 409, `🔴 el parte se factura otra vez: ${r.status} ${r.texto.slice(0, 200)}`);
    assert.equal(facturas.length, 1, `🔴 el mismo trabajo tiene ${facturas.length} facturas`);
  }));

// El orden inverso: el albarán salió del parte ANTES de facturar el parte (la precarga de SCRUM-1914 solo
// frena lo que nace DESPUÉS), y luego se convierte el albarán.
test('SCRUM-1986 · 🔴 el albarán que salió de un parte YA facturado NO se convierte en otra factura',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1986 inverso', async ({ e, m, cliente, cookie }) => {
    const { parte, albaranId } = await trabajoConParteYAlbaran(e, m, cliente, cookie);
    const rp = await post(e, `/admin/partes/${parte.id}/facturar`, cookie);
    assert.equal(rp.status, 201, `control: el parte se factura (${rp.status} ${rp.texto.slice(0, 200)})`);

    const conv = await post(e, `/admin/albaranes/${albaranId}/convertir-en-factura`, cookie);
    const facturas = await facturasDe(e, m.id);
    assert.equal(conv.status, 409, `🔴 el albarán del parte facturado se convierte: ${conv.status} ${conv.texto.slice(0, 200)} · facturas ${JSON.stringify(facturas)}`);
    assert.equal(facturas.length, 1, `🔴 el mismo trabajo tiene ${facturas.length} facturas`);
  }));

// ④ y ⑤ · las otras dos rutas que facturan un albarán: la parcial y la recapitulativa. Las dos piden el
// albarán VALORADO (precio e IVA en sus líneas); el fixture se lo pone, como haría la pantalla al editarlo.
const valorar = (e, albaranId, lineas) => e.prisma.albaran.update({
  where: { id: albaranId },
  data: { modoValoracion: 'VALORADO', lineas: lineas.map((l) => ({ ...l, precioUnitario: 38, tipoIva: 21 })) },
});
async function albaranValoradoDeParte(e, m, cliente, cookie, { facturarElParte }) {
  const t = await trabajoConParteYAlbaran(e, m, cliente, cookie);
  const fila = await e.prisma.albaran.findUnique({ where: { id: t.albaranId }, select: { lineas: true } });
  await valorar(e, t.albaranId, fila.lineas);
  // La recapitulativa solo agrupa trabajos de operaciones sueltas: la obra única (el valor por defecto)
  // se descarta antes, con `obra_unica`, y entonces no se mide lo que se quiere medir.
  await e.prisma.job.update({ where: { id: t.job.id }, data: { tipoOperacion: 'OPERACIONES_SUELTAS' } });
  if (facturarElParte) {
    const rp = await post(e, `/admin/partes/${t.parte.id}/facturar`, cookie);
    assert.equal(rp.status, 201, `control: el parte se factura (${rp.status} ${rp.texto.slice(0, 200)})`);
  }
  return t;
}

test('SCRUM-1986 · 🔴 ④ el albarán de un parte YA facturado NO se factura por la parcial',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1986 parcial', async ({ e, m, cliente, cookie }) => {
    const { albaranId } = await albaranValoradoDeParte(e, m, cliente, cookie, { facturarElParte: true });
    const r = await post(e, `/admin/albaranes/${albaranId}/facturar-parcial`, cookie, { lineas: [{ index: 0, cantidad: 2 }] });
    const facturas = await facturasDe(e, m.id);
    assert.equal(r.status, 409, `🔴 la parcial factura el albarán de un parte facturado: ${r.status} ${r.texto.slice(0, 200)}`);
    assert.equal(r.json?.error, 'albaran_ya_facturado');
    assert.equal(facturas.length, 1, `🔴 el mismo trabajo tiene ${facturas.length} facturas`);
  }));

test('SCRUM-1986 · 🔴 ⑤ el albarán de un parte YA facturado NO entra en una recapitulativa',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1986 consolidar', async ({ e, m, cliente, cookie }) => {
    const { albaranId } = await albaranValoradoDeParte(e, m, cliente, cookie, { facturarElParte: true });
    const r = await post(e, '/admin/albaranes/consolidar', cookie, { customerId: cliente.id, albaranIds: [albaranId] });
    const facturas = await facturasDe(e, m.id);
    assert.equal(r.status, 409, `🔴 la recapitulativa mete el albarán de un parte facturado: ${r.status} ${r.texto.slice(0, 200)}`);
    assert.equal(r.json?.error, 'ya_facturado');
    assert.equal(facturas.length, 1, `🔴 el mismo trabajo tiene ${facturas.length} facturas`);
  }));

test('SCRUM-1986 · control ④⑤: con el parte SIN facturar, la parcial y la recapitulativa sí facturan su albarán',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1986 control parcial', async ({ e, m, cliente, cookie }) => {
    const a = await albaranValoradoDeParte(e, m, cliente, cookie, { facturarElParte: false });
    const rp = await post(e, `/admin/albaranes/${a.albaranId}/facturar-parcial`, cookie, { lineas: [{ index: 0, cantidad: 2 }] });
    assert.ok(rp.status < 300, `control: la parcial factura (${rp.status} ${rp.texto.slice(0, 300)})`);
    const b = await albaranValoradoDeParte(e, m, cliente, cookie, { facturarElParte: false });
    const rc = await post(e, '/admin/albaranes/consolidar', cookie, { customerId: cliente.id, albaranIds: [b.albaranId] });
    assert.ok(rc.status < 300, `control: la recapitulativa factura (${rc.status} ${rc.texto.slice(0, 300)})`);
  }));

test('SCRUM-1986 · control: el parte con su albarán SIN facturar sí se factura (201)',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' }, conComercio('QA 1986 control', async ({ e, m, cliente, cookie }) => {
    const { parte } = await trabajoConParteYAlbaran(e, m, cliente, cookie);
    const r = await post(e, `/admin/partes/${parte.id}/facturar`, cookie);
    assert.equal(r.status, 201, `control: el parte firmado, con su albarán sin facturar, se factura (${r.status} ${r.texto.slice(0, 300)})`);
    assert.equal((await facturasDe(e, m.id)).length, 1);
  }));
