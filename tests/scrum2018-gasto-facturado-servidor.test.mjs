// tests/scrum2018-gasto-facturado-servidor.test.mjs — SCRUM-2018 (carril S1) · la segunda barrera contra cobrar un
// gasto dos veces, EN EL SERVIDOR.
//
// SCRUM-2017 arregló la pantalla: el panel ya no ofrece un gasto con `invoiceId`. Pero una línea con `gastoId` de un
// gasto YA FACTURADO podía llegar por otro camino (una pestaña vieja, un presupuesto guardado antes, una llamada
// directa) y el servidor la guardaba y la emitía. Aquí se monta la app compilada contra el banco desechable y se
// mide, por HTTP, lo que contesta cada puerta:
//   ① C4 (`/admin/quotes/:id/invoice-manual`): 409 `gasto_ya_facturado`, sin factura y SIN consumir número.
//      Control positivo: el mismo presupuesto con el gasto libre SÍ emite; y un gasto facturado de OTRO comercio no
//      cuenta (regla 2: la barrera solo mira los gastos de este comercio).
//   ② C1 pública (el cliente acepta): no emite nada y no consume número.
//   ③ R1: rectificar una factura que llevaba ese gasto emite IGUAL (la R1 copia sus líneas a propósito).
//   ④ Guardar (`POST /quote/create`): 409 con el texto firmado, y el presupuesto no nace.
//
// Regla 38: SOLO LEE el camino de emisión: monta `dist/` y pregunta por HTTP.
import './_staging-db.mjs'; // SCRUM-60: fuerza staging (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable; asigna DATABASE_URL antes de cualquier dist/
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs';

const ENABLED = URL_BANCO !== '';

// Lo que me tumba (meta-guard, SCRUM-1387): el catálogo vive en la mitad DETERMINISTA,
// scrum2018-gasto-facturado-servidor-determinista.test.mjs. Aquí, con los casos SALTADOS en la pasada limpia,
// las mutaciones saldrían CIEGAS (#3544).

// El texto FIRMADO (orquestador por delegación del fundador, 15-dic-2026: SCRUM-1656 y SCRUM-2018).
const TEXTO_FIRMADO = 'No se puede guardar: este gasto ya está facturado. Quítalo del presupuesto para no cobrarlo dos veces.';

// `node:http` sin agente (SCRUM-1218g / SCRUM-560), como `scrum1871-caminos-11-en-banco`.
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

// El comercio de `scrum1871`: facturación ES encendida POR MERCHANT, sin Connect.
const COMERCIO = {
  country: 'ES', taxId: 'B12345678', llevaLibrosPorSii: false, defaultCurrency: 'EUR',
  iban: 'PT50000201231234567890154', bizumPhone: '+34600111222', connectStatus: 'none', stripeAccountId: null,
  flags: { INVOICING_ES_ENABLED: true, PAYMENTS_CONNECT_ENABLED: false, BIZUM_MANUAL_ENABLED: true, BIZUM_AUTO_ENABLED: false },
};
const PLAN = [{ label: 'Anticipo', percentage: 0.5 }, { label: 'Final', percentage: 0.5 }];
const BASE = { concept: 'Cambio de bajante', qty: 1, price: 100, tax: 0.21 };
const conGasto = (gastoId) => ({ concept: 'Tubería cobre 22 mm', qty: 1, price: 60, tax: 0.21, gastoId });

const sello = () => `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
const numeroFinal = (n) => Number(String(n).match(/(\d+)$/)?.[1] ?? NaN);

async function sesion(e, merchantId) {
  const token = 'qa2018-' + crypto.randomBytes(12).toString('hex');
  await e.prisma.authSession.create({ data: { merchantId, teamMemberId: null, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
  const r = await pedir(`${e.base}/auth/verify?token=${token}`);
  const cookie = r.cookie.split(';').find((c) => c.trim().startsWith('pf_session=')) || '';
  assert.ok(cookie, `no se obtuvo cookie de sesión (verify → ${r.status})`);
  return cookie.trim();
}
const post = (e, ruta, cookie, body) => pedir(`${e.base}${ruta}`, { method: 'POST', headers: cookie ? { cookie } : {}, body });
const facturasDe = (e, quoteId) => e.prisma.invoice.findMany({ where: { quoteId }, orderBy: { id: 'asc' } });
const presupuesto = (e, m, cliente, lines, extra = {}) => e.prisma.quote.create({
  data: { merchantId: m.id, customerId: cliente.id, status: 'accepted', paymentTerms: 'MANUAL', currency: 'EUR', total: '193.60', lines, ...extra },
});
const gasto = (e, merchantId, invoiceId = null) => e.prisma.expense.create({
  data: { merchantId, concept: 'Tubería cobre 22 mm', amount: '46.00', invoiceId },
});

/** Una factura de verdad (C4 sobre un presupuesto sin gastos), para tener un `invoiceId` que poner en un gasto. */
async function facturaPrevia(e, m, cliente, cookie) {
  const q = await presupuesto(e, m, cliente, [BASE]);
  const r = await post(e, `/admin/quotes/${q.id}/invoice-manual`, cookie);
  assert.equal(r.status, 201, `SUELO: la factura previa debía emitirse: ${r.status} ${r.texto.slice(0, 200)}`);
  const [f] = await facturasDe(e, q.id);
  return f;
}

function conComercio(nombre, fn) {
  return async () => {
    const e = await arrancar();
    await withMerchant(e.prisma, { name: nombre, email: `qa2018-${sello()}@test.local`, ...COMERCIO }, async (m) => {
      await withMerchant(e.prisma, { name: `${nombre} (otro)`, email: `qa2018-otro-${sello()}@test.local`, ...COMERCIO }, async (otro) => {
        const cliente = await e.prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 2018' } });
        const cookie = await sesion(e, m.id);
        await fn({ e, m, otro, cliente, cookie });
      });
    });
  };
}

test('SCRUM-2018 · ① C4 rechaza una línea con un gasto YA facturado: 409 gasto_ya_facturado, sin factura y sin consumir número',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2018 C4', async ({ e, m, otro, cliente, cookie }) => {
    const previa = await facturaPrevia(e, m, cliente, cookie);
    const facturado = await gasto(e, m.id, previa.id);

    const q = await presupuesto(e, m, cliente, [BASE, conGasto(facturado.id)]);
    const r = await post(e, `/admin/quotes/${q.id}/invoice-manual`, cookie);
    assert.equal(r.status, 409, `🔴 un gasto ya facturado se ha vuelto a emitir: ${r.status} ${r.texto.slice(0, 200)}`);
    assert.equal(r.json?.error, 'gasto_ya_facturado', r.texto);
    assert.deepEqual(r.json?.gastoIds, [facturado.id], 'dice CUÁL');
    assert.equal((await facturasDe(e, q.id)).length, 0, '🔴 el rechazo ha dejado una factura');

    // Control positivo: con el gasto LIBRE, el mismo presupuesto SÍ emite, y con el número siguiente al de la previa
    // (el 409 de arriba no consumió ninguno).
    const libre = await gasto(e, m.id);
    const q2 = await presupuesto(e, m, cliente, [BASE, conGasto(libre.id)]);
    const r2 = await post(e, `/admin/quotes/${q2.id}/invoice-manual`, cookie);
    assert.equal(r2.status, 201, `con el gasto libre debía emitirse: ${r2.status} ${r2.texto.slice(0, 200)}`);
    const [f2] = await facturasDe(e, q2.id);
    assert.equal(numeroFinal(f2.number), numeroFinal(previa.number) + 1, `🔴 el 409 consumió número: ${previa.number} → ${f2.number}`);

    // Regla 2: un gasto facturado de OTRO comercio no es de este; su id en una línea no bloquea (ni se filtra nada).
    const cOtro = await e.prisma.customer.create({ data: { merchantId: otro.id, name: 'Cliente del otro' } });
    const cookieOtro = await sesion(e, otro.id);
    const previaOtro = await facturaPrevia(e, otro, cOtro, cookieOtro);
    const ajeno = await gasto(e, otro.id, previaOtro.id);
    const q3 = await presupuesto(e, m, cliente, [BASE, conGasto(ajeno.id)]);
    const r3 = await post(e, `/admin/quotes/${q3.id}/invoice-manual`, cookie);
    assert.equal(r3.status, 201, `🔴 el gasto de OTRO comercio bloquea a este: ${r3.status} ${r3.texto.slice(0, 200)}`);
  }));

test('SCRUM-2018 · ② C1 pública: aceptar un presupuesto con un gasto ya facturado no emite nada ni consume número',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2018 C1', async ({ e, m, cliente, cookie }) => {
    const previa = await facturaPrevia(e, m, cliente, cookie);
    const facturado = await gasto(e, m.id, previa.id);
    const q = await presupuesto(e, m, cliente, [BASE, conGasto(facturado.id)], {
      status: 'sent', paymentTerms: null, decisionToken: crypto.randomBytes(16).toString('hex'), customBillingPlan: PLAN,
    });
    const r = await post(e, `/quote/${q.decisionToken}/decision`, null, { decision: 'accept' });
    assert.equal((await facturasDe(e, q.id)).length, 0, '🔴 el cliente ha aceptado y se ha emitido un gasto ya facturado');
    // Lo que ve el cliente es el camino que C1 YA tenía cuando su emisión falla (sin texto nuevo): la aceptación
    // queda y la factura «está en proceso». El profesional la emite luego por C3/C4, donde la barrera dice cuál es.
    assert.equal(r.status, 200, r.texto.slice(0, 200));
    assert.equal(r.json?.facturaPendiente, true, `la aceptación debía quedar con la factura pendiente: ${r.texto.slice(0, 200)}`);

    // El número no se consumió: la siguiente factura del comercio es la de después de la previa.
    const siguiente = await facturaPrevia(e, m, cliente, cookie);
    assert.equal(numeroFinal(siguiente.number), numeroFinal(previa.number) + 1, `🔴 la C1 rechazada consumió número: ${previa.number} → ${siguiente.number}`);
  }));

test('SCRUM-2018 · ③ R1: rectificar la factura que llevaba el gasto emite IGUAL (copia sus líneas a propósito)',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2018 R1', async ({ e, m, cliente, cookie }) => {
    const g = await gasto(e, m.id);
    const q = await presupuesto(e, m, cliente, [BASE, conGasto(g.id)]);
    const r = await post(e, `/admin/quotes/${q.id}/invoice-manual`, cookie);
    assert.equal(r.status, 201, `SUELO: la factura con el gasto libre debía emitirse: ${r.status} ${r.texto.slice(0, 200)}`);
    const [original] = await facturasDe(e, q.id);
    await e.prisma.expense.update({ where: { id: g.id }, data: { invoiceId: original.id } }); // facturado con ELLA

    const rr = await post(e, `/admin/invoices/${original.id}/rectify`, cookie, { reason: 'Error en el importe' });
    assert.equal(rr.status < 300, true, `🔴 la barrera ha roto la rectificativa: ${rr.status} ${rr.texto.slice(0, 200)}`);
    const r1 = await e.prisma.invoice.findMany({ where: { rectifiesId: original.id } });
    assert.equal(r1.length, 1, '🔴 no nació la R1');
    assert.ok((r1[0].lines ?? []).some((l) => l.gastoId === g.id), 'control: la R1 SÍ lleva la línea del gasto (si no, este caso no probaría la excepción)');
  }));

test('SCRUM-2018 · ④ guardar un presupuesto con un gasto ya facturado: 409 con el texto firmado, y el presupuesto no nace',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): emite facturas de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 2018 guardar', async ({ e, m, cliente, cookie }) => {
    const previa = await facturaPrevia(e, m, cliente, cookie);
    const facturado = await gasto(e, m.id, previa.id);
    const antes = await e.prisma.quote.count({ where: { merchantId: m.id } });
    const cuerpo = (gastoId) => ({ merchant_id: m.id, customer_id: cliente.id, currency: 'EUR', lines: [BASE, conGasto(gastoId)] });

    const r = await post(e, '/quote/create', cookie, cuerpo(facturado.id));
    assert.equal(r.status, 409, `🔴 se ha guardado un presupuesto con un gasto ya facturado: ${r.status} ${r.texto.slice(0, 200)}`);
    assert.deepEqual([r.json?.error, r.json?.message], ['gasto_ya_facturado', TEXTO_FIRMADO]);
    assert.deepEqual(r.json?.gastoIds, [facturado.id]);
    assert.equal(await e.prisma.quote.count({ where: { merchantId: m.id } }), antes, '🔴 el rechazo ha dejado un presupuesto');

    // Control positivo: con el gasto libre, se guarda.
    const libre = await gasto(e, m.id);
    const r2 = await post(e, '/quote/create', cookie, cuerpo(libre.id));
    assert.equal(r2.status, 201, `con el gasto libre debía guardarse: ${r2.status} ${r2.texto.slice(0, 200)}`);
  }));
