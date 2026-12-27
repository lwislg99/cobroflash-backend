// tests/scrum1986i-la-factura-del-trabajo-relee.test.mjs — SCRUM-1986 (i)
//
// LA FACTURA DE UN TRABAJO SALE CON LO QUE SUS PARTES DICEN AHORA, O NO SALE. La gemela de 1986g para
// `POST /admin/jobs/:id/facturar`, por el router REAL y con `emitInvoice` DE VERDAD (`dist/`), sobre el banco
// con estado de la casa. Corre siempre, sin base.
//
// Son DOS momentos, y se miran los dos:
//   · mientras se emite: lo leído fuera de la transacción contra lo que hay con las filas ya enlazadas;
//   · con el editor abierto: las líneas las trae la pantalla, así que manda también con qué partes las hizo
//     (`partesVistos`). Sin ese campo (una pestaña vieja) se queda el primero.
//
// 🔴 LO QUE NO PRUEBA: que Postgres deshaga la factura y su número (este banco no deshace una tx que lanza),
// ni dos peticiones a la vez de verdad. Se midió aparte: `docs/master/SCRUM-1986.md`, tramo 1986i.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Prisma } from '@prisma/client';
import { banco, reiniciar, requiere, rutaDe, M_ES, asentar, prisma as prismaDelBanco } from './_banco-emision-con-estado.mjs';
import { casa } from './_where-como-prisma.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

/** Lo que el meta-guard muta (scripts/meta-guard-mutaciones.mjs, `aplicarUna`). `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Se releen los partes y no se hace caso.
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'if (!ahora || ahora.customerId !== customerId || huellaDeLineas(lineasDelParteEnOrden(ahora.lineas)) !== leidas.get(id)) throw',
    a: 'if (false) throw',
    cae: 'SCRUM-1986i · de siempre: cambia el precio de un parte → 409 trabajo_cambiado',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'if (!ahora || ahora.customerId !== customerId ||',
    a: 'if (!ahora ||',
    cae: 'SCRUM-1986i · cambia el cliente de un parte → 409 trabajo_cambiado',
  },
  {
    // Se relee fuera de la transacción: no vería lo que hay con las filas ya cerradas.
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'const releidos = await tx.parteTrabajo.findMany',
    a: 'const releidos = await prisma.parteTrabajo.findMany',
    cae: 'SCRUM-1986i · control: nada cambia → la factura de siempre, y se releyó detrás del enlace',
  },
  {
    // El gasto cambia de concepto y sale con el viejo.
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'if (gastosAhora.some((g) => String(g.concept ??',
    a: 'if (gastosAhora.some((g) => false && String(g.concept ??',
    cae: 'SCRUM-1986i · de siempre: cambia el concepto de un gasto → 409 trabajo_cambiado',
  },
  {
    // Lo que el editor traía puesto deja de compararse.
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'if (vistos && vistos.get(id) !== leidas.get(id)) return',
    a: 'if (false) return',
    cae: 'SCRUM-1986i · editor: el parte cambió con el editor abierto → 409 trabajo_cambiado, sin pedir número',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'if (esCerrojoSaturado(err)) return',
    a: 'if (false) return',
    cae: 'SCRUM-1986i · la espera del número vence → 503 con el texto firmado, y nada emitido',
  },
];

const CLIENTE = 7996;
const OTRO_CLIENTE = 7997;
const JOB = 1996;
let T;
let alAbrirLaTx = null; // lo que otra petición confirma entre nuestra lectura y nuestra transacción
let pasos = [];

const sel = (f, select) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, structuredClone(f[k] ?? null)])) : structuredClone(f));
const tabla = (nombre, donde) => {
  const filas = (a) => T[nombre].filter((x) => casa(x, a?.where));
  const apunta = (que) => { if (nombre === 'parte') pasos.push(`${que}:${donde}`); };
  return {
    findFirst: async (a) => { const f = filas(a)[0]; return f ? sel(f, a?.select) : null; },
    findMany: async (a) => { apunta('lee'); return filas(a).map((x) => sel(x, a?.select)); },
    count: async (a) => filas(a).length,
    updateMany: async (a) => { apunta('enlaza'); const ff = filas(a); for (const f of ff) Object.assign(f, a.data); return { count: ff.length }; },
  };
};
const MODELOS = { job: 'job', parteTrabajo: 'parte', albaran: 'albaran', albaranLineaFacturada: 'libro', expense: 'gasto' };
const envolver = (base, donde) => new Proxy({}, {
  get: (_t, prop) => {
    if (MODELOS[prop]) return tabla(MODELOS[prop], donde);
    if (prop === 'quote') return { findMany: async () => [], findFirst: async () => null, count: async () => 0 };
    if (prop === '$transaction') {
      const tr = base.$transaction;
      return tr === undefined ? undefined : (cb) => tr((tx) => { alAbrirLaTx?.(); return cb(envolver(tx, 'tx')); });
    }
    return base[prop];
  },
});
const fPrisma = rutaDe('dist/core/db/prisma.js');
requiere.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma: envolver(prismaDelBanco, 'fuera') } };
const router = requiere(rutaDe('dist/modules/jobs/app/routes/jobs.routes.js')).default;

async function llamar(metodo, ruta, body) {
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route?.methods?.[metodo]);
  assert.ok(capa, `🔴 el router de trabajos no tiene ${metodo} ${ruta}`);
  let salida = null;
  const res = {
    status(c) { this._c = c; return this; },
    json(b) { salida = { code: this._c ?? 200, body: JSON.parse(JSON.stringify(b)) }; return this; },
    setHeader() { return this; },
  };
  const req = reqDeSesion({ rol: 'admin', merchantId: M_ES, params: { id: String(JOB) }, query: {}, body, headers: {} });
  for (const l of capa.route.stack) {
    let siguio = false;
    await l.handle(req, res, () => { siguio = true; });
    if (!siguio || salida) break;
  }
  await asentar();
  return salida;
}
const facturar = (body, entreMedias = null) => { alAbrirLaTx = entreMedias; pasos = []; return llamar('post', '/:id/facturar', body); };
const facturas = () => banco.tablas.invoice;
const parte = (id) => T.parte.find((p) => p.id === id);
const L = (bloque, descripcion, unds, precioUnitario) => ({ bloque, descripcion, unds, precioUnitario, tipoIva: 21 });

test.beforeEach(() => {
  reiniciar();
  alAbrirLaTx = null;
  banco.tablas.merchant.find((m) => m.id === M_ES).llevaLibrosPorSii = false; // como scrum1980b
  for (const id of [CLIENTE, OTRO_CLIENTE]) banco.tablas.customer.push({ id, merchantId: M_ES, name: `Cliente ${id}`, legalName: null, taxId: null, email: null, phone: null });
  const p = (id, lineas) => ({ id, merchantId: M_ES, jobId: JOB, customerId: CLIENTE, numero: `PT-${id}`, fecha: new Date('2026-12-0' + id), estado: 'firmado', invoiceId: null, notas: null, lineas });
  T = {
    job: [{ id: JOB, merchantId: M_ES, quoteId: null, customerId: CLIENTE, operarioId: null }],
    parte: [
      p(1, [L('materiales', 'Grifo', 1, 60), L('mano_obra', 'Mano de obra', 2, 38)]),
      p(2, [L('mano_obra', 'Revisión', 1, 50)]),
      p(3, [L('mano_obra', 'No elegido', 1, 10)]),
    ],
    albaran: [], libro: [],
    gasto: [{ id: 17, merchantId: M_ES, jobId: JOB, quoteId: null, concept: 'Sumidero', amount: 12, baseAmount: 10, vatRate: 21, date: new Date('2026-12-05'), invoiceId: null }],
  };
});

const DE_SIEMPRE = { parteIds: [1, 2], gastos: [{ id: 17, precio: 20, tipoIva: 21 }] };
/** Lo que manda el editor: las líneas que cargó de `GET …/facturable`, y con qué partes las hizo. */
async function delEditor(parteIds = [1, 2]) {
  const r = await llamar('get', '/:id/facturable');
  const elegidos = r.body.partes.filter((p) => parteIds.includes(p.id));
  return {
    parteIds, gastoIds: [], customerId: CLIENTE,
    lines: elegidos.flatMap((p) => p.lineas.map((l) => ({ ...l }))),
    partesVistos: elegidos.map((p) => ({ id: p.id, lineas: p.lineas })),
  };
}
async function cambiado(cuerpo, entreMedias) {
  assert.deepEqual(await facturar(cuerpo, entreMedias), { code: 409, body: { error: 'trabajo_cambiado' } });
}
const cambiaElPrecio = () => { parte(2).lineas[0].precioUnitario = 95; };

test('SCRUM-1986i · de siempre: cambia el precio de un parte → 409 trabajo_cambiado', () => cambiado(DE_SIEMPRE, cambiaElPrecio));
test('SCRUM-1986i · de siempre: cambia el concepto de un gasto → 409 trabajo_cambiado', () => cambiado(DE_SIEMPRE, () => { T.gasto[0].concept = 'Otra cosa'; }));
test('SCRUM-1986i · cambia el cliente de un parte → 409 trabajo_cambiado', () => cambiado(DE_SIEMPRE, () => { parte(1).customerId = OTRO_CLIENTE; }));
test('SCRUM-1986i · un parte se queda sin precio → 409 trabajo_cambiado', () => cambiado(DE_SIEMPRE, () => { parte(1).lineas[0].precioUnitario = null; }));
test('SCRUM-1986i · editor: cambia el precio mientras se emite → 409 trabajo_cambiado', async () => cambiado(await delEditor(), cambiaElPrecio));
test('SCRUM-1986i · editor de una pestaña vieja, sin `partesVistos`: mientras se emite también se mira', async () => {
  const { partesVistos: _, ...viejo } = await delEditor();
  await cambiado(viejo, cambiaElPrecio);
});

test('SCRUM-1986i · editor: el parte cambió con el editor abierto → 409 trabajo_cambiado, sin pedir número', async () => {
  const cuerpo = await delEditor();
  cambiaElPrecio();
  await cambiado(cuerpo);
  assert.equal(facturas().length, 0);
  assert.equal(parte(2).invoiceId, null);
  assert.ok(!pasos.some((p) => p.endsWith(':tx')), '🔴 abre la transacción para algo que ya sabe que no sale');
});

test('SCRUM-1986i · después del aviso, el editor abierto otra vez emite con el precio nuevo', async () => {
  const viejo = await delEditor();
  cambiaElPrecio();
  await cambiado(viejo);
  const r = await facturar(await delEditor());
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(Number(r.body.factura.total), 279.51); // (60 + 76 + 95) × 1,21
});

test('SCRUM-1986i · control: nada cambia → la factura de siempre, y se releyó detrás del enlace', async () => {
  const r = await facturar(DE_SIEMPRE);
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(Number(r.body.factura.total), 249.26); // (76 + 60 + 50 + 20) × 1,21
  assert.equal(facturas().length, 1);
  assert.deepEqual(facturas()[0].lines, [
    { concept: 'Mano de obra', qty: 2, price: 38, tax: 0.21 }, { concept: 'Grifo', qty: 1, price: 60, tax: 0.21 },
    { concept: 'Revisión', qty: 1, price: 50, tax: 0.21 }, { concept: 'Sumidero', qty: 1, price: 20, tax: 0.21 },
  ]);
  assert.deepEqual([1, 2, 3].map((id) => parte(id).invoiceId), [facturas()[0].id, facturas()[0].id, null]);
  assert.deepEqual(pasos, ['lee:fuera', 'enlaza:tx', 'lee:tx']);
});

test('SCRUM-1986i · control: el editor cambia sus líneas a mano y se respetan; el parte no ha cambiado', async () => {
  const cuerpo = await delEditor();
  cuerpo.lines[0].price = 40;
  cuerpo.lines.pop();
  const r = await facturar(cuerpo);
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(Number(r.body.factura.total), 169.4); // (80 + 60) × 1,21
});

test('SCRUM-1986i · control: cambia algo que no va a la factura, o un parte no elegido → se emite igual', async () => {
  const r = await facturar(await delEditor(), () => { parte(1).notas = 'Falta una junta'; parte(3).lineas[0].precioUnitario = 999; });
  assert.equal(r.code, 201, JSON.stringify(r.body));
});

test('SCRUM-1986i · control: otro lo factura entre medias → sigue siendo 409 trabajo_algo_ya_facturado', async () => {
  const r = await facturar(DE_SIEMPRE, () => { parte(2).invoiceId = 4242; cambiaElPrecio(); });
  assert.deepEqual(r, { code: 409, body: { error: 'trabajo_algo_ya_facturado' } });
});

test('SCRUM-1986i · `partesVistos` mal formado o sin alguno de los elegidos → 400, nada emitido', async () => {
  const bueno = await delEditor();
  for (const partesVistos of ['todos', [{ id: 1 }], [{ id: 'x', lineas: [] }], bueno.partesVistos.slice(0, 1), [...bueno.partesVistos, bueno.partesVistos[0]]]) {
    assert.deepEqual(await facturar({ ...bueno, partesVistos }), { code: 400, body: { error: 'invalid_body' } }, JSON.stringify(partesVistos));
  }
  assert.equal(facturas().length, 0);
});

const deLaBase = (code) => () => { throw new Prisma.PrismaClientKnownRequestError('de la base', { code, clientVersion: 'x' }); };

test('SCRUM-1986i · la espera del número vence → 503 con el texto firmado, y nada emitido', async () => {
  const r = await facturar(DE_SIEMPRE, deLaBase('P2028'));
  assert.deepEqual(r, { code: 503, body: { error: 'serie_ocupada', message: 'No hemos podido crear el documento. Inténtalo otra vez en unos segundos.' } });
  assert.equal(facturas().length, 0);
  assert.equal(parte(1).invoiceId, null);
});

test('SCRUM-1986i · control: otro fallo de la base sigue siendo un 500', async () => {
  assert.deepEqual(await facturar(DE_SIEMPRE, deLaBase('P2002')), { code: 500, body: { error: 'internal_error' } });
});
