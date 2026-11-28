// tests/scrum1797a-docfields-en-detalle.test.mjs — SCRUM-1797 punto 2, mitad de SERVIDOR (S1)
//
// ═════════════════════════════════════════════════════════════════════════════════════════════
// EL DETALLE DEL PRESUPUESTO DEVUELVE `docFields`
//
// `docFields` (A20.4) es la elección del profesional de qué datos del cliente salen en el documento
// (nombre, teléfono, NIF, email, y desde SCRUM-589 si se usa la razón social). El servidor la guarda
// (`quotes.routes.ts`) y el PDF la obedece (`presupuestoParaPdf.ts`). Pero `GET /admin/quotes/:id`
// sirve `getQuoteDetailAdmin`, una proyección EXPLÍCITA, y no la traía: «⎘ Duplicar» copia lo que
// devuelve ese GET, así que el duplicado salía con TODAS las casillas marcadas (SCRUM-1785 c.22265).
// Mismo defecto, cuarta vez, que SCRUM-888d (descuento global), SCRUM-1187 (cabecera y pie) y
// SCRUM-1180 (cláusulas excluidas). El editor que la APLICA al duplicar es de S2 (la otra mitad).
//
// ⚠️ POR LA RUTA REAL Y CONTRA POSTGRES DE VERDAD. Se carga el router de `dist` y se ejecuta el
// handler de `GET /:id` con una sesión de propietario (`reqDeSesion`): la puerta de visibilidad
// (`puedeVerElPresupuesto`), la proyección y el resto del handler hablan con la base desechable.
// Un `Json` que sale de Postgres no es el objeto que metió el test: es lo que devuelve el motor.
//
// Corre contra el banco local desechable (crea y BORRA filas; exige loopback y base `_test`):
//   LIBRO_PG_URL="postgresql://postgres@127.0.0.1:55432/yaqu_libro_test" node --test <este fichero>
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

// Mutaciones del catálogo (meta-guard): la proyección del detalle deja de traer `docFields`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/quoteAdmin.ts',
    de: '    docFields: quote.docFields ?? null,',
    a: '',
    cae: 'GET /admin/quotes/:id devuelve la elección docFields que guardó el profesional',
  },
];

const URL_BANCO = process.env.LIBRO_PG_URL || '';
const ENABLED = URL_BANCO !== '';
const PROHIBIDAS = ['railway', 'yaqu_dev', 'yaqu_dev_javier', 'postgres', 'staging', 'prod'];
const SELLO = `d${process.pid}`;

function exigirBancoDesechable(url) {
  const p = parseBDSegura(url);
  assert.ok(p, '🔴 LIBRO_PG_URL no es una URL legible.');
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(p.host),
    `🔴 «${p.host}» no es loopback y este test crea y borra filas.`);
  assert.ok(p.base.endsWith('_test'), `🔴 la base «${p.base}» no termina en «_test».`);
  assert.ok(!PROHIBIDAS.includes(p.base), `🔴 «${p.base}» es una base del proyecto.`);
  return `${p.host}:${p.puerto}/${p.base}`;
}

/** El router REAL de presupuestos del panel. `dist` es CJS: el default queda anidado desde ESM. */
async function routerDePresupuestos() {
  const mod = await import('../dist/modules/system/app/routes/quotesAdmin.routes.js');
  const r = mod.default?.stack ? mod.default : mod.default?.default;
  assert.ok(r?.stack, '🔴 CIEGO: no he podido cargar el router de quotesAdmin.routes.');
  return r;
}

/** `GET /:id` tal y como sale por el cable (pasado por JSON, igual que `res.json`). */
function pedirDetalle(router, merchantId, id) {
  const capa = router.stack.find((l) => l.route?.path === '/:id' && l.route?.methods?.get);
  assert.ok(capa, '🔴 CIEGO: GET /:id ya no existe en quotesAdmin.routes.');
  // Si alguien le pone un middleware (un `requireRole`) a la ruta, ejecutar solo el último se lo
  // saltaría y este test mediría una ruta que no es la de producción (SCRUM-1344).
  assert.equal(capa.route.stack.length, 1,
    '🔴 GET /:id tiene ahora middlewares propios: este arnés se los saltaría. Pásalo por el router.');
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(c) { this.statusCode = c; return this; },
      set() { return this; }, setHeader() { return this; },
      json(b) { resolve({ status: this.statusCode, body: JSON.parse(JSON.stringify(b)) }); return this; },
    };
    Promise.resolve(capa.route.stack[0].handle(
      reqDeSesion({ rol: 'admin', merchantId, params: { id: String(id) }, query: {}, headers: {} }),
      res, reject,
    )).catch(reject);
  });
}

async function conBanco(fn) {
  const { PrismaClient } = await import('@prisma/client');
  // El handler usa el `prisma` singleton, que lee DATABASE_URL: se apunta al banco YA validado
  // ANTES de cargar `dist`. Sin esto iría a donde dijera el entorno.
  process.env.DATABASE_URL = URL_BANCO;
  const prisma = new PrismaClient({ datasourceUrl: URL_BANCO });
  try { return await fn(prisma); } finally { await prisma.$disconnect(); }
}

async function sembrarPresupuesto(prisma, merchantId, customerId, n, docFields) {
  return prisma.quote.create({
    data: {
      merchantId, customerId, quoteNumber: n, status: 'sent', total: '121.00', currency: 'EUR',
      lines: [{ concept: `Revisión caldera ${SELLO}`, qty: 1, price: 100, tax: 0.21 }],
      ...(docFields === undefined ? {} : { docFields }),
    },
  });
}

const ELECCION = Object.freeze({ name: true, phone: false, taxId: true, email: false, usarRazonSocial: true });

test('SCRUM-1797a · 🔴 GET /admin/quotes/:id devuelve la elección docFields que guardó el profesional',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco local)' },
  async (t) => {
    t.diagnostic(`banco: ${exigirBancoDesechable(URL_BANCO)}`);
    await conBanco(async (prisma) => {
      await withMerchant(prisma, { name: `QA 1797a ${SELLO}`, email: `q1797a.${SELLO}@qa.invalid` }, async (m) => {
        const cli = await prisma.customer.create({
          data: { merchantId: m.id, name: 'Cliente 1797a', phone: `+34655${String(m.id).padStart(6, '0')}` },
        });
        const q = await sembrarPresupuesto(prisma, m.id, cli.id, 1, ELECCION);
        const { status, body } = await pedirDetalle(await routerDePresupuestos(), m.id, q.id);

        // SUELO: es el detalle del presupuesto pedido, servido de verdad. Sin esto, un 404 o un
        // objeto de otra cosa no tendría `docFields` por motivos que no son el defecto.
        assert.equal(status, 200, `🔴 CIEGO: el GET no ha contestado 200 (${status}: ${JSON.stringify(body)})`);
        assert.equal(body.id, q.id, '🔴 CIEGO: el detalle no es el del presupuesto pedido');
        assert.equal(body.lines?.[0]?.concept, `Revisión caldera ${SELLO}`, '🔴 CIEGO: el detalle ya no trae las líneas');

        assert.deepEqual(body.docFields, ELECCION,
          `🔴 el detalle no trae la elección docFields: «Duplicar» la perdería (${JSON.stringify(body.docFields)})`);
      });
    });
  });

test('SCRUM-1797a · control: un presupuesto SIN docFields devuelve la clave con null (forma estable)',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco local)' },
  async (t) => {
    t.diagnostic(`banco: ${exigirBancoDesechable(URL_BANCO)}`);
    await conBanco(async (prisma) => {
      await withMerchant(prisma, { name: `QA 1797b ${SELLO}`, email: `q1797b.${SELLO}@qa.invalid` }, async (m) => {
        const cli = await prisma.customer.create({
          data: { merchantId: m.id, name: 'Cliente 1797b', phone: `+34656${String(m.id).padStart(6, '0')}` },
        });
        const q = await sembrarPresupuesto(prisma, m.id, cli.id, 1, undefined);
        const fila = await prisma.quote.findUnique({ where: { id: q.id }, select: { docFields: true } });
        assert.equal(fila.docFields, null, '🔴 CIEGO: el presupuesto sembrado SÍ tiene docFields; el control no mide nada');

        const { status, body } = await pedirDetalle(await routerDePresupuestos(), m.id, q.id);
        assert.equal(status, 200, `🔴 CIEGO: el GET no ha contestado 200 (${status}: ${JSON.stringify(body)})`);
        assert.equal(body.id, q.id, '🔴 CIEGO: el detalle no es el del presupuesto pedido');
        assert.equal(Object.prototype.hasOwnProperty.call(body, 'docFields'), true,
          '🔴 sin docFields la clave desaparece: la pantalla no distingue «sin elección» de «no me lo han mandado»');
        assert.equal(body.docFields, null, '🔴 un presupuesto sin docFields tiene que devolver null, no {} ni otra forma');
      });
    });
  });

test('SCRUM-1797a · regla 2: otro comercio no recibe el detalle (ni la elección) de un presupuesto ajeno',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco local)' },
  async (t) => {
    t.diagnostic(`banco: ${exigirBancoDesechable(URL_BANCO)}`);
    await conBanco(async (prisma) => {
      await withMerchant(prisma, { name: `QA 1797c ${SELLO}`, email: `q1797c.${SELLO}@qa.invalid` }, async (mio) => {
        await withMerchant(prisma, { name: `QA 1797d ${SELLO}`, email: `q1797d.${SELLO}@qa.invalid` }, async (otro) => {
          const cli = await prisma.customer.create({
            data: { merchantId: mio.id, name: 'Cliente 1797c', phone: `+34657${String(mio.id).padStart(6, '0')}` },
          });
          const q = await sembrarPresupuesto(prisma, mio.id, cli.id, 1, ELECCION);
          const router = await routerDePresupuestos();
          // Control positivo: el dueño SÍ lo ve. Sin él, un 404 para todos pasaría por tenencia.
          const delDueno = await pedirDetalle(router, mio.id, q.id);
          assert.equal(delDueno.status, 200, '🔴 CIEGO: ni el dueño ve su presupuesto; el 404 de abajo no mediría tenencia');
          const ajeno = await pedirDetalle(router, otro.id, q.id);
          assert.equal(ajeno.status, 404, `🔴 otro comercio ha recibido el detalle de un presupuesto ajeno (${ajeno.status})`);
          assert.equal(ajeno.body.docFields, undefined, '🔴 la respuesta al ajeno lleva la elección docFields');
        });
      });
    });
  });
