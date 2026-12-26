// tests/scrum1986d-el-albaran-mira-su-parte-en-la-tx.test.mjs — SCRUM-1986
//
// EL ALBARÁN NO SE FACTURA SI SU PARTE SE FACTURÓ, TAMPOCO SI FUE ENTRE MEDIAS. Los handlers REALES de
// las cuatro rutas que facturan albaranes, con `emitInvoice` de verdad (`dist/`), sobre el banco con
// estado de la casa. Corre siempre, sin base. Es la gemela de `scrum1986c`, que mira desde el parte.
//
// 🔴 LO QUE NO PRUEBA: que Postgres deshaga la factura y su número cuando salta la segunda comprobación
// (este banco no deshace una tx que lanza), ni dos peticiones a la vez de verdad. Eso está medido aparte,
// en `docs/master/evidencias/SCRUM-1986/`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Prisma } from '@prisma/client';
import { banco, reiniciar, requiere, rutaDe, M_ES, M_PT, asentar, prisma as prismaDelBanco } from './_banco-emision-con-estado.mjs';
import { casa } from './_where-como-prisma.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

/** Lo que el meta-guard muta (scripts/meta-guard-mutaciones.mjs, `aplicarUna`). `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La parcial deja de volver a mirar el parte dentro de su transacción.
    fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts',
    de: "if (parteEntreMedias.size > 0) throw new Error(PARTE_FACTURADO_EN_LA_TX);\n\n      // El libro se escribe",
    a: "if (false) throw new Error(PARTE_FACTURADO_EN_LA_TX);\n\n      // El libro se escribe",
    cae: 'facturar-parcial: el parte se factura entre medias → 409 y el libro sin tocar',
  },
  {
    // Y la conversión.
    fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts',
    de: "if (parteEntreMedias.size > 0) throw new Error(PARTE_FACTURADO_EN_LA_TX);\n\n      // El libro, DENTRO",
    a: "if (false) throw new Error(PARTE_FACTURADO_EN_LA_TX);\n\n      // El libro, DENTRO",
    cae: 'convertir-en-factura: el parte se factura entre medias → 409 y el libro sin tocar',
  },
  {
    // La emisión que comparten las dos que consolidan.
    fichero: 'src/modules/jobs/domain/recapitulativa.service.ts',
    de: 'if (partesFacturados.size > 0) throw',
    a: 'if (false) throw',
    cae: 'consolidar: el parte se factura entre medias → 409 consolidacion_concurrente',
  },
  {
    fichero: 'src/modules/jobs/domain/recapitulativa.service.ts',
    de: 'if (partesFacturados.size > 0) throw',
    a: 'if (false) throw',
    cae: 'consolidar-albaranes: el parte se factura entre medias → 409 consolidacion_concurrente',
  },
  {
    // La comprobación de antes de emitir, en la ruta del trabajo.
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: 'parteFacturado: a.parteId != null && partesFacturados.has(a.parteId),',
    a: 'parteFacturado: false,',
    cae: 'consolidar-albaranes: el parte YA facturado → 409 y nada emitido',
  },
  {
    fichero: 'src/modules/jobs/domain/albaran.service.ts',
    de: 'if (a.invoiceId != null || a.parteFacturado) {',
    a: 'if (a.invoiceId != null) {',
    cae: 'consolidar-albaranes: el parte YA facturado → 409 y nada emitido',
  },
  // ── SCRUM-1986f · el propio albarán, facturado entre medias por otra petición.
  {
    fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts',
    de: 'if (ahora?.invoiceId != null) throw',
    a: 'if (false) throw',
    cae: 'SCRUM-1986f · facturar-parcial: el albarán entra entero en otra factura entre medias → 409',
  },
  {
    fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts',
    de: 'if (!cabe.ok) {',
    a: 'if (false) {',
    cae: 'SCRUM-1986f · facturar-parcial: lo pedido se factura entre medias → 409 y ningún apunte suyo',
  },
  {
    fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts',
    de: 'if (ahora.enRecapitulativa || ahora.apuntesPropios !== apuntesPropios || !mismoReparto) {',
    a: 'if (ahora.apuntesPropios !== apuntesPropios || !mismoReparto) {',
    cae: 'SCRUM-1986f · convertir-en-factura: el albarán entra entero en otra factura entre medias → 409',
  },
  {
    fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts',
    de: 'if (ahora.enRecapitulativa || ahora.apuntesPropios !== apuntesPropios || !mismoReparto) {',
    a: 'if (ahora.enRecapitulativa || !mismoReparto) {',
    cae: 'SCRUM-1986f · convertir-en-factura: con el presupuesto sin cantidad, el apunte ajeno también lo para',
  },
  {
    fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts',
    de: 'if (ahora.enRecapitulativa || ahora.apuntesPropios !== apuntesPropios || !mismoReparto) {',
    a: 'if (ahora.enRecapitulativa || ahora.apuntesPropios !== apuntesPropios) {',
    cae: 'SCRUM-1986f · convertir-en-factura: otro albarán del trabajo se lleva esa línea entre medias → 409',
  },
  {
    fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts',
    de: 'if (quedaAlgo) rechazo =',
    a: 'if (false) rechazo =',
    cae: 'SCRUM-1986f · convertir-en-factura: se factura la mitad entre medias → 409 y se pide volver a intentarlo',
  },
  {
    fichero: 'src/modules/jobs/domain/recapitulativa.service.ts',
    de: 'if (apuntes.length > 0) throw',
    a: 'if (false) throw',
    cae: 'SCRUM-1986f · consolidar: una línea suya se factura entre medias → 409 consolidacion_concurrente',
  },
  {
    fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts',
    de: 'if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());\n    console.error(\'[POST /admin/albaranes/consolidar]\'',
    a: '    console.error(\'[POST /admin/albaranes/consolidar]\'',
    cae: 'SCRUM-1986f · consolidar: la serie ocupada contesta 503 y no emite nada',
  },
  {
    fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts',
    de: 'if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());\n    console.error(\'[POST /admin/albaranes/:id/facturar-parcial]\'',
    a: '    console.error(\'[POST /admin/albaranes/:id/facturar-parcial]\'',
    cae: 'SCRUM-1986f · facturar-parcial: la serie ocupada contesta 503 y no emite nada',
  },
  {
    fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts',
    de: 'if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());\n    console.error(\'[POST /admin/albaranes/:id/convertir-en-factura]\', err',
    a: '    console.error(\'[POST /admin/albaranes/:id/convertir-en-factura]\', err',
    cae: 'SCRUM-1986f · convertir-en-factura: la serie ocupada contesta 503 y no emite nada',
  },
  {
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: 'if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json(cuerpoCerrojoSaturado());\n    console.error(\'[POST /admin/jobs/:id/consolidar-albaranes]\'',
    a: '    console.error(\'[POST /admin/jobs/:id/consolidar-albaranes]\'',
    cae: 'SCRUM-1986f · consolidar-albaranes: la serie ocupada contesta 503 y no emite nada',
  },
];

const CLIENTE = 7987;
const TRABAJO = 31;
const PARTE = 1987;
const ALBARAN = 56;
let tablas = {};
let alAbrirLaTx = null; // lo que otra petición confirma justo al abrirse nuestra transacción
let alcance = [];       // qué cliente preguntó por los partes: 'fuera' o 'tx'

const modelos = (donde) => ({
  job: {
    findFirst: async (a) => { const f = tablas.job.find((x) => casa(x, a?.where)); return f ? { ...f } : null; },
    findMany: async (a) => tablas.job.filter((x) => casa(x, a?.where)).map((x) => ({ ...x })),
  },
  parteTrabajo: {
    findMany: async (a) => { alcance.push(donde); return tablas.parte.filter((x) => casa(x, a?.where)).map((x) => ({ ...x })); },
  },
  albaran: {
    findFirst: async (a) => { const f = tablas.albaran.find((x) => casa(x, a?.where)); return f ? { ...f } : null; },
    findMany: async (a) => tablas.albaran.filter((x) => casa(x, a?.where)).map((x) => ({ ...x })),
    updateMany: async (a) => {
      const filas = tablas.albaran.filter((x) => casa(x, a?.where));
      for (const f of filas) Object.assign(f, a.data ?? {});
      return { count: filas.length };
    },
  },
  albaranLineaFacturada: {
    findMany: async (a) => tablas.libro.filter((x) => casa(x, a?.where)).map((x) => ({ ...x })),
    createMany: async (a) => { tablas.libro.push(...a.data); return { count: a.data.length }; },
  },
});
const envolver = (base, donde) => {
  const propios = modelos(donde);
  return new Proxy({}, {
    get: (_t, prop) => {
      if (Object.hasOwn(propios, prop)) return propios[prop];
      if (prop === '$transaction') {
        const tr = base.$transaction;
        return tr === undefined ? undefined : (cb) => tr((tx) => { alAbrirLaTx?.(); return cb(envolver(tx, 'tx')); });
      }
      return base[prop];
    },
  });
};
const fPrisma = rutaDe('dist/core/db/prisma.js');
requiere.cache[fPrisma] = { id: fPrisma, filename: fPrisma, loaded: true, exports: { prisma: envolver(prismaDelBanco, 'fuera') } };

const DIST = pathToFileURL(path.resolve(import.meta.dirname, '../dist/')).href + '/';
const routerDe = (mod) => mod.default?.default ?? mod.default;
const albaranes = routerDe(await import(DIST + 'modules/jobs/app/routes/albaranes.routes.js'));
const trabajos = routerDe(await import(DIST + 'modules/jobs/app/routes/jobs.routes.js'));

async function invocar(router, ruta, id, body) {
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route?.methods?.post);
  assert.ok(capa, `🔴 no existe POST ${ruta}: este test no comprobaría nada`);
  let salida = null;
  const res = {
    status(c) { this._c = c; return this; },
    json(b) { salida = { code: this._c ?? 200, body: b }; return this; },
    setHeader() { return this; },
  };
  const req = reqDeSesion({ rol: 'admin', params: id === undefined ? {} : { id: String(id) }, body, query: {}, merchantId: M_ES, teamMemberId: null, user: { id: 1 } });
  await capa.route.stack.at(-1).handle(req, res, () => {});
  await asentar();
  return salida;
}

const NUMERO = 'AB260056';
const CAMINOS = [
  {
    nombre: 'convertir-en-factura', modo: 'SIN_VALORAR',
    ir: () => invocar(albaranes, '/:id/convertir-en-factura', ALBARAN, {}),
    previo: { error: 'albaran_ya_facturado', message: 'Este parte ya está facturado entero.' },
  },
  {
    nombre: 'facturar-parcial', modo: 'VALORADO',
    ir: () => invocar(albaranes, '/:id/facturar-parcial', ALBARAN, { lineas: [{ index: 0, cantidad: 2 }] }),
    previo: { error: 'albaran_ya_facturado', message: `El parte ${NUMERO} ya está facturado entero.` },
  },
  {
    nombre: 'consolidar', modo: 'VALORADO',
    ir: () => invocar(albaranes, '/consolidar', undefined, { customerId: CLIENTE, albaranIds: [ALBARAN] }),
    previo: { error: 'ya_facturado', message: `El parte ${NUMERO} ya está facturado.` },
  },
  {
    nombre: 'consolidar-albaranes', modo: 'VALORADO',
    ir: () => invocar(trabajos, '/:id/consolidar-albaranes', TRABAJO, { albaranIds: [ALBARAN] }),
    previo: { error: 'albaran_ya_facturado', message: `El parte ${NUMERO} ya está facturado.` },
  },
];
const CONCURRENTE = { error: 'consolidacion_concurrente', message: 'Alguno de los partes se facturó a la vez desde otra sesión. Vuelve a intentarlo.' };

function sembrar(modo) {
  reiniciar();
  alAbrirLaTx = null;
  alcance = [];
  banco.tablas.customer.push({ id: CLIENTE, merchantId: M_ES, name: 'Cliente 1986', legalName: null, taxId: null, email: null, phone: null });
  Object.assign(banco.tablas.merchant.find((m) => m.id === M_ES), { llevaLibrosPorSii: false, defaultCurrency: 'EUR' });
  banco.tablas.quote.push({ id: 9, merchantId: M_ES, quoteNumber: 1, lines: [{ concept: 'Mano de obra', qty: 2, price: 38, tax: 0.21 }], discountGlobalAmount: null, payMethods: null });
  const precio = modo === 'VALORADO' ? { precioUnitario: 38, tipoIva: 21 } : {};
  tablas = {
    job: [{ id: TRABAJO, merchantId: M_ES, customerId: CLIENTE, quoteId: 9, tipoOperacion: 'OPERACIONES_INDEPENDIENTES' }],
    parte: [{ id: PARTE, merchantId: M_ES, estado: 'firmado', invoiceId: null }],
    albaran: [{
      id: ALBARAN, merchantId: M_ES, jobId: TRABAJO, parteId: PARTE, numero: NUMERO, fecha: new Date('2026-12-01T10:00:00Z'),
      estado: 'firmado', modoValoracion: modo, invoiceId: null,
      lineas: [{ concepto: 'Mano de obra', cantidad: 2, unidad: '', quoteLineIndex: 0, ...precio }],
    }],
    libro: [],
  };
}
const facturas = () => banco.tablas.invoice;

async function casoControl({ modo, ir }) {
  sembrar(modo);
  const r = await ir();
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(facturas().length, 1);
  assert.deepEqual(alcance, ['fuera', 'tx'], 'el parte se mira antes de emitir y otra vez con el cliente de la transacción');
}

async function casoYaFacturado({ modo, ir, previo }) {
  sembrar(modo);
  tablas.parte[0].invoiceId = 4242;
  const r = await ir();
  assert.equal(r.code, 409, JSON.stringify(r.body));
  assert.deepEqual({ error: r.body.error, message: r.body.message }, previo);
  assert.equal(facturas().length, 0, 'se para ANTES de emitir');
  assert.equal(tablas.albaran[0].invoiceId, null);
}

async function casoEntreMedias({ modo, ir }, esperado) {
  sembrar(modo);
  alAbrirLaTx = () => { tablas.parte[0].invoiceId = 4242; };
  const r = await ir();
  assert.equal(r.code, 409, JSON.stringify(r.body));
  assert.deepEqual(r.body, esperado);
  assert.deepEqual(tablas.libro, []);
}

async function casoAjeno({ modo, ir }) {
  sembrar(modo);
  tablas.albaran[0].parteId = null;
  assert.equal((await ir()).code, 201);
  sembrar(modo);
  tablas.parte[0] = { id: PARTE, merchantId: M_PT, estado: 'firmado', invoiceId: 4242 };
  assert.equal((await ir()).code, 201);
}

const [CONVERTIR, PARCIAL, CONSOLIDAR, CONSOLIDAR_TRABAJO] = CAMINOS;

test('SCRUM-1986d · convertir-en-factura: control, el parte SIN facturar → se factura, y se miró dentro de la transacción', () => casoControl(CONVERTIR));
test('SCRUM-1986d · convertir-en-factura: el parte YA facturado → 409 y nada emitido', () => casoYaFacturado(CONVERTIR));
test('SCRUM-1986d · convertir-en-factura: el parte se factura entre medias → 409 y el libro sin tocar', () => casoEntreMedias(CONVERTIR, CONVERTIR.previo));
test('SCRUM-1986d · convertir-en-factura: albarán sin parte, y parte facturado de OTRO comercio → se factura (regla 2)', () => casoAjeno(CONVERTIR));

test('SCRUM-1986d · facturar-parcial: control, el parte SIN facturar → se factura, y se miró dentro de la transacción', () => casoControl(PARCIAL));
test('SCRUM-1986d · facturar-parcial: el parte YA facturado → 409 y nada emitido', () => casoYaFacturado(PARCIAL));
test('SCRUM-1986d · facturar-parcial: el parte se factura entre medias → 409 y el libro sin tocar', () => casoEntreMedias(PARCIAL, PARCIAL.previo));
test('SCRUM-1986d · facturar-parcial: albarán sin parte, y parte facturado de OTRO comercio → se factura (regla 2)', () => casoAjeno(PARCIAL));

test('SCRUM-1986d · consolidar: control, el parte SIN facturar → se factura, y se miró dentro de la transacción', () => casoControl(CONSOLIDAR));
test('SCRUM-1986d · consolidar: el parte YA facturado → 409 y nada emitido', () => casoYaFacturado(CONSOLIDAR));
test('SCRUM-1986d · consolidar: el parte se factura entre medias → 409 consolidacion_concurrente', () => casoEntreMedias(CONSOLIDAR, CONCURRENTE));
test('SCRUM-1986d · consolidar: albarán sin parte, y parte facturado de OTRO comercio → se factura (regla 2)', () => casoAjeno(CONSOLIDAR));

test('SCRUM-1986d · consolidar-albaranes: control, el parte SIN facturar → se factura, y se miró dentro de la transacción', () => casoControl(CONSOLIDAR_TRABAJO));
test('SCRUM-1986d · consolidar-albaranes: el parte YA facturado → 409 y nada emitido', () => casoYaFacturado(CONSOLIDAR_TRABAJO));
test('SCRUM-1986d · consolidar-albaranes: el parte se factura entre medias → 409 consolidacion_concurrente', () => casoEntreMedias(CONSOLIDAR_TRABAJO, CONCURRENTE));
test('SCRUM-1986d · consolidar-albaranes: albarán sin parte, y parte facturado de OTRO comercio → se factura (regla 2)', () => casoAjeno(CONSOLIDAR_TRABAJO));

test('SCRUM-1986d · consolidar-albaranes: la obra única sigue sin agruparse, con el mismo 409', async () => {
  sembrar('VALORADO');
  tablas.job[0].tipoOperacion = 'TRABAJO_UNICO';
  const r = await CONSOLIDAR_TRABAJO.ir();
  assert.equal(r.code, 409);
  assert.equal(r.body.error, 'consolidacion_no_aplica');
  assert.equal(facturas().length, 0);
});

// ── SCRUM-1986f · EL MISMO ALBARÁN, facturado por otra petición entre la primera mirada y la transacción.
const apunte = (cantidad, albaranId = ALBARAN) => ({ merchantId: M_ES, albaranId, lineaIndex: 0, invoiceId: 4243, cantidad });
async function alaVez({ modo, ir }, pasa, esperado, preparar) {
  sembrar(modo);
  preparar?.();
  alAbrirLaTx = pasa;
  const r = await ir();
  assert.equal(r.code, 409, JSON.stringify(r.body));
  assert.deepEqual(r.body, esperado);
  assert.deepEqual(tablas.libro.filter((l) => l.invoiceId !== 4243), [], 'ningún apunte de la factura que no sale');
}
const SIN_CANTIDAD = () => { delete banco.tablas.quote[0].lines[0].qty; };
const enteroEnOtra = () => { tablas.albaran[0].invoiceId = 4243; };

test('SCRUM-1986f · convertir-en-factura: lo mismo se factura entre medias → 409 y ningún apunte suyo', () => alaVez(CONVERTIR, () => { tablas.libro.push(apunte(2)); }, CONVERTIR.previo));
test('SCRUM-1986f · convertir-en-factura: el albarán entra entero en otra factura entre medias → 409', () => alaVez(CONVERTIR, enteroEnOtra, CONVERTIR.previo));
test('SCRUM-1986f · convertir-en-factura: se factura la mitad entre medias → 409 y se pide volver a intentarlo', () => alaVez(CONVERTIR, () => { tablas.libro.push(apunte(1)); }, CONCURRENTE));
test('SCRUM-1986f · convertir-en-factura: otro albarán del trabajo se lleva esa línea entre medias → 409', () => alaVez(CONVERTIR, () => {
  tablas.albaran.push({ ...tablas.albaran[0], id: 57, parteId: null });
  tablas.libro.push(apunte(2, 57));
}, CONCURRENTE));
test('SCRUM-1986f · convertir-en-factura: con el presupuesto sin cantidad, el apunte ajeno también lo para', () => alaVez(CONVERTIR, () => { tablas.libro.push(apunte(2)); }, CONCURRENTE, SIN_CANTIDAD));

test('SCRUM-1986f · facturar-parcial: lo pedido se factura entre medias → 409 y ningún apunte suyo', () => alaVez(PARCIAL, () => { tablas.libro.push(apunte(2)); },
  { error: 'cantidad_excede_pendiente', message: 'De "Mano de obra" solo quedan 0 por facturar.' }));
test('SCRUM-1986f · facturar-parcial: el albarán entra entero en otra factura entre medias → 409', () => alaVez(PARCIAL, enteroEnOtra, PARCIAL.previo));
test('SCRUM-1986f · facturar-parcial: control, dos parciales a la vez que caben salen las dos', async () => {
  sembrar('VALORADO');
  alAbrirLaTx = () => { tablas.libro.push(apunte(1)); };
  const r = await invocar(albaranes, '/:id/facturar-parcial', ALBARAN, { lineas: [{ index: 0, cantidad: 1 }] });
  assert.equal(r.code, 201, JSON.stringify(r.body));
  assert.equal(tablas.libro.length, 2);
});

test('SCRUM-1986f · consolidar: una línea suya se factura entre medias → 409 consolidacion_concurrente', () => alaVez(CONSOLIDAR, () => { tablas.libro.push(apunte(1)); }, CONCURRENTE));
test('SCRUM-1986f · consolidar-albaranes: una línea suya se factura entre medias → 409 consolidacion_concurrente', () => alaVez(CONSOLIDAR_TRABAJO, () => { tablas.libro.push(apunte(1)); }, CONCURRENTE));

// La espera del número no cupo en la transacción: el mismo 503, con su texto, que ya dan las demás rutas que numeran.
async function serieOcupada({ modo, ir }) {
  sembrar(modo);
  alAbrirLaTx = () => { throw new Prisma.PrismaClientKnownRequestError('Transaction already closed', { code: 'P2028', clientVersion: 'x' }); };
  const r = await ir();
  assert.equal(r.code, 503, JSON.stringify(r.body));
  assert.deepEqual(r.body, { error: 'serie_ocupada', message: 'No hemos podido crear el documento. Inténtalo otra vez en unos segundos.' });
  assert.equal(facturas().length, 0);
  assert.deepEqual(tablas.libro, []);
}
test('SCRUM-1986f · consolidar: la serie ocupada contesta 503 y no emite nada', () => serieOcupada(CONSOLIDAR));
test('SCRUM-1986f · facturar-parcial: la serie ocupada contesta 503 y no emite nada', () => serieOcupada(PARCIAL));
test('SCRUM-1986f · convertir-en-factura: la serie ocupada contesta 503 y no emite nada', () => serieOcupada(CONVERTIR));
test('SCRUM-1986f · consolidar-albaranes: la serie ocupada contesta 503 y no emite nada', () => serieOcupada(CONSOLIDAR_TRABAJO));
