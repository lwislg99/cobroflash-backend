// SCRUM-2190j · LA LISTA DE TRABAJOS Y LA FICHA DE LA FACTURA dicen `rectificadaPorElTotal`, como ya lo decía la
// ficha del trabajo (2190f): así ninguna de las tres ofrece cobrar lo que ya no se debe. La regla es la de
// `rectificadasSinCobrar`, no una copia, y la lista la pregunta UNA vez, no una por fila.
// Rutas REALES de `dist/`; la base es un doble y solo se lee.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { casaFactura, conFacturas, original, r1, pedir, MODULOS } from './_banco-rectificada.mjs';
import { dobleDeLaBase, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'rectificadaPorElTotal: yaNoSeDeben.has(inv.id), // SCRUM-2190j', a: 'rectificadaPorElTotal: false,', cae: 'SCRUM-2190j · la lista: la rectificada por el total lo dice' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'const yaNoSeDeben = refs ? refs.rectificadas :', a: 'const yaNoSeDeben =', cae: 'SCRUM-2190j · la lista pregunta una sola vez' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'originalesRectificadas(merchantsDeJobs)', a: 'originalesRectificadas([])', cae: 'SCRUM-2190j · la lista: la rectificada por el total lo dice' },
  { fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts', de: "const rectificadaPorElTotal = invoice.status !== 'paid' && (await rectificadasSinCobrar([req.merchantId!], id)).length > 0;", a: 'const rectificadaPorElTotal = false;', cae: 'SCRUM-2190j · la ficha de la factura lo dice' },
];

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(import.meta.url);
const rutaDe = (r) => requiere.resolve(path.join(RAIZ, 'dist', `${r}.js`));

/** GET /admin/jobs con un trabajo por cada grupo de facturas. Devuelve lo que dice de cada una y cuántas veces preguntó. */
async function lista(grupos, ajenas = []) {
  const todas = [...grupos.flat(), ...ajenas];
  const preguntas = [];
  const jobs = grupos.map((_, i) => ({ id: 90 + i, merchantId: MERCHANT, customerId: 55, quoteId: 70 + i, status: 'en_curso', titulo: 'ZZ', createdAt: new Date() }));
  const quotes = grupos.map((fs, i) => ({
    id: 70 + i, jobId: 90 + i, merchantId: MERCHANT, status: 'accepted', total: '500.00', currency: 'EUR', lines: [], revision: 0, quoteNumber: 70 + i,
    paymentTerms: null, customBillingPlan: null, discountGlobalAmount: null, Invoice: fs.map((f) => ({ ...f })),
  }));
  const vacio = () => [];
  const doble = dobleDeLaBase({
    'job.findMany': () => jobs, 'job.count': () => jobs.length,
    'quote.findMany': () => quotes,
    'customer.findMany': () => [{ id: 55, name: 'ZZ', phone: null, mobile: null }],
    'merchant.findUnique': () => ({ id: MERCHANT, country: 'ES', flags: {} }),
    'invoice.findMany': (a) => {
      if (a?.where?.type !== 'R1') return [];
      preguntas.push(a.where);
      return todas.filter((f) => casaFactura(f, a.where, todas)).map((f) => ({ ...f, rectifies: todas.find((x) => x.id === f.rectifiesId) }));
    },
    'teamMember.findMany': vacio, 'jobAssignee.findMany': vacio, 'albaran.findMany': vacio, 'albaranLineaFacturada.findMany': vacio,
    'parteTrabajo.findMany': vacio, 'expense.findMany': vacio,
  });
  requiere.cache[rutaDe('core/db/prisma')] = { id: rutaDe('core/db/prisma'), filename: rutaDe('core/db/prisma'), loaded: true, exports: { prisma: doble } };
  for (const k of Object.keys(requiere.cache)) if (/[\\/]dist[\\/]modules[\\/]/.test(k)) delete requiere.cache[k];
  const router = requiere(rutaDe('modules/jobs/app/routes/jobs.routes')).default;
  const capa = router.stack.find((c) => c.route?.path === '/' && c.route.methods.get);
  assert.ok(capa, '🔴 CIEGO: no existe GET /admin/jobs');
  let cuerpo; let estado = 200;
  const res = { status(n) { estado = n; return res; }, json(j) { cuerpo = j; return res; }, setHeader() {}, set() { return res; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', params: {}, merchantId: MERCHANT, query: {}, headers: {} }), res, (e) => { if (e) throw e; });
  assert.equal(estado, 200, JSON.stringify(cuerpo));
  const filas = Array.isArray(cuerpo) ? cuerpo : (cuerpo.data ?? cuerpo.jobs ?? cuerpo.items);
  assert.equal(filas?.length, grupos.length, '🔴 CIEGO: la lista no trae los trabajos');
  const dice = Object.fromEntries(filas.flatMap((j) => j.invoices).map((i) => [i.id, i.rectificadaPorElTotal]));
  assert.equal(Object.keys(dice).length, grupos.flat().length, '🔴 CIEGO: faltan facturas en la lista');
  return { dice, preguntas };
}

const casos = () => [
  [original(), r1()],
  [original({ id: 3 }), r1({ id: 4, rectifiesId: 3, total: '-60.50' })],
  [original({ id: 5, status: 'paid' }), r1({ id: 6, rectifiesId: 5 })],
  [original({ id: 7 })],
];

test('SCRUM-2190j · la lista: la rectificada por el total lo dice; la parcial, la cobrada y la normal, no', async () => {
  const { dice } = await lista(casos());
  assert.deepEqual(dice, { 1: true, 2: false, 3: false, 4: false, 5: false, 6: false, 7: false });
});

test('SCRUM-2190j · la lista pregunta una sola vez, haya un trabajo o cuatro', async () => {
  assert.equal((await lista([casos()[0]])).preguntas.length, 1);
  assert.equal((await lista(casos())).preguntas.length, 1);
});

test('SCRUM-2190j · la lista: la R1 de otro negocio no cuenta', async () => {
  const { dice, preguntas } = await lista([[original()]], [r1({ merchantId: 999 })]);
  assert.deepEqual(dice, { 1: false });
  assert.deepEqual(preguntas.map((w) => w.merchantId), [MERCHANT], '🔴 la consulta no va atada al negocio');
});

test('SCRUM-2190j · la ficha de la factura lo dice; con la parcial, la cobrada o ninguna R1, no', async () => {
  const vacio = () => [];
  const ficha = async (facturas) => {
    conFacturas(facturas, { ademas: {
      'whatsAppMessage.findFirst': () => null, 'whatsAppMessage.findMany': vacio, 'emailMessage.findMany': vacio,
      'documentAssignee.findMany': vacio, 'invoiceAssignee.findMany': vacio, 'invoiceEvent.findMany': vacio,
    } });
    const x = await pedir(MODULOS.facturas, 'get', '/:id', { params: { id: '1' } });
    assert.equal(x.estado, 200, `🔴 CIEGO: ${JSON.stringify(x.cuerpo)}`);
    assert.equal(x.cuerpo.id, 1, '🔴 CIEGO: no es la factura pedida');
    return x.cuerpo.rectificadaPorElTotal;
  };
  assert.equal(await ficha([original(), r1()]), true);
  assert.equal(await ficha([original(), r1({ total: '-60.50' })]), false);
  assert.equal(await ficha([original({ status: 'paid' }), r1()]), false);
  assert.equal(await ficha([original()]), false);
});
