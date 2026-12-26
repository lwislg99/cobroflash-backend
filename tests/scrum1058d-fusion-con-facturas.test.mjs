// tests/scrum1058d-fusion-con-facturas.test.mjs — SCRUM-1058d (carril J2)
//
// FUSIONAR DOS CLIENTES CUANDO EL QUE DESAPARECE YA TIENE FACTURAS EMITIDAS (opción A).
//
// Decisión del fundador (SCRUM-1058 c.20474): cambiar a qué cliente ENLAZA una factura emitida «no es
// editarla»: el documento guarda su propio nombre y NIF (`clienteCongelado.ts`). Criterio (c.20493):
// sólo bloquea una factura del cliente que DESAPARECE con `customerName IS NULL`.
//
// 🔴 POR LA RUTA MONTADA: `dist/app.js` entero con el banco de SCRUM-597, pasando por `requireAuth` y
// `requireRole('admin')`. El libro de expedidas se pide por la suya, antes y después de la MISMA
// fusión, sobre el mismo estado.
//
// ⚠️ EL BANCO HACE CUMPLIR LA FK: borrar un cliente con una factura enganchada lanza P2003, como el
// RESTRICT real. Sin eso, quitar la reasignación dejaría una factura huérfana y el test seguiría verde.
// La mitad con Postgres de verdad vive en `scrum1057b-fusion-clientes-postgres.test.mjs`.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';

const require = createRequire(import.meta.url);
const app = await montarAppReal();
after(() => app.cerrar());

const { congelarDesdeFicha, CAMPOS_CONGELADOS } = require('../dist/modules/invoicing/domain/clienteCongelado.js');

const M = 1058;
const OTRO_M = 1059;
const QUEDA = 10;
const DESAPARECE = 20;
const ses = sesionesDe(M, { id: 9, role: 'tecnico', merchantId: M });
const LIBRO = '/admin/libros/expedidas.csv?a%C3%B1o=2026&trimestre=3';

/** El catálogo de SCRUM-745: sin la duodécima reasignación, la factura se queda en el borrado. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/domain/fusionClientes.ts',
    de: '    await tx.invoice.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });',
    a: '',
    cae: 'SCRUM-1058d · ① 🔴 el que desaparece tiene una factura CON sus datos guardados: se fusiona y la factura pasa al que se queda',
  },
  {
    fichero: 'src/modules/system/domain/fusionClientes.ts',
    de: "  if (datos.facturasSinCongelar > 0) return 'factura_sin_congelar';",
    a: '',
    cae: 'SCRUM-1058d · ② 🔴 el que desaparece tiene una factura SIN su nombre guardado: 409 factura_sin_congelar y no se escribe nada',
  },
];

const FICHAS = () => [
  { id: QUEDA, merchantId: M, name: 'Principal', legalName: 'Principal SA', taxId: 'B22222222', email: null, phone: null, tags: [], companyId: null },
  { id: DESAPARECE, merchantId: M, name: 'Fusionado', legalName: 'Fusionado SL', taxId: 'B11111111', email: null, phone: null, tags: [], companyId: null },
];

/** Una factura emitida; `ficha` la congela con la función de la casa, y `null` la deja sin congelar. */
const factura = (id, customerId, number, ficha, merchantId = M) => ({
  id, merchantId, customerId, number, type: 'F1', status: 'paid', currency: 'EUR', total: 121,
  createdAt: new Date('2026-08-10T10:00:00.000Z'), paidAt: new Date('2026-08-10T10:00:00.000Z'),
  quoteId: null, chargeId: null, albaranRefs: null, pdfUrl: '/x/' + number + '.pdf', qrData: 'qr-' + number,
  lines: [{ concept: 'Trabajo', qty: 1, price: 100, tax: 0.21 }],
  vfHash: 'huella-' + number,
  ...(ficha ? congelarDesdeFicha(ficha) : Object.fromEntries(CAMPOS_CONGELADOS.map((c) => [c, null]))),
});

const casa = (fila, where = {}) => Object.entries(where).every(([k, v]) => {
  if (v === undefined) return true;
  if (v === null || typeof v !== 'object') return (fila[k] ?? null) === v;
  if (Array.isArray(v.in)) return v.in.includes(fila[k]);
  throw new Error(`CIEGO: el banco no sabe evaluar ${k}: ${JSON.stringify(v)}`);
});
const proyectar = (f, select) => (f && select
  ? Object.fromEntries(Object.keys(select).filter((k) => select[k] && k in f).map((k) => [k, f[k]])) : f);

/** Estado vivo de clientes y facturas: lo que escribe la fusión lo lee después el libro. */
function montar(facturas) {
  const t = { customer: FICHAS(), invoice: structuredClone(facturas) };
  bancoDePrisma().programar({
    authSession: ses.tabla,
    merchant: { findUnique: async () => ({ ...ses.merchant, country: 'ES', taxId: 'B00000000', flags: null, criterioCaja: null }) },
    customer: {
      findFirst: async (a) => proyectar(t.customer.find((c) => casa(c, a?.where)) ?? null, a?.select),
      findMany: async (a) => t.customer.filter((c) => casa(c, a?.where)).map((c) => proyectar(c, a?.select)),
      updateMany: async (a) => {
        const van = t.customer.filter((c) => casa(c, a?.where));
        for (const c of van) Object.assign(c, a.data);
        return { count: van.length };
      },
      deleteMany: async (a) => {
        const van = t.customer.filter((c) => casa(c, a?.where));
        if (t.invoice.some((f) => van.some((c) => c.id === f.customerId && c.merchantId === f.merchantId))) {
          throw Object.assign(new Error('invoices_customer_id_fkey'), { code: 'P2003' });
        }
        t.customer = t.customer.filter((c) => !van.includes(c));
        return { count: van.length };
      },
    },
    invoice: {
      count: async (a) => t.invoice.filter((f) => casa(f, a?.where)).length,
      // El libro filtra además por fechas y serie; aquí sólo se respeta el comercio (todas son del 3T).
      findMany: async (a) => t.invoice.filter((f) => f.merchantId === a?.where?.merchantId).map((f) => proyectar(f, a?.select)),
      updateMany: async (a) => {
        const van = t.invoice.filter((f) => casa(f, a?.where));
        for (const f of van) Object.assign(f, a.data);
        return { count: van.length };
      },
    },
  });
  return t;
}

const fusionar = async () => {
  const r = await app.pedir(`/admin/customers/${QUEDA}/fusionar`, { token: ses.PROPIETARIO, metodo: 'POST', cuerpo: { con: DESAPARECE } });
  return { status: r.status, cuerpo: JSON.parse(r.texto) };
};
const previa = async () => JSON.parse((await app.pedir(`/admin/customers/${QUEDA}/fusion-preview?con=${DESAPARECE}`, { token: ses.PROPIETARIO })).texto);

/** La línea del libro de expedidas de UNA factura, tal cual sale por la ruta. */
async function lineaDelLibro(numero) {
  const r = await app.pedir(LIBRO, { token: ses.PROPIETARIO });
  assert.equal(r.status, 200, `CIEGO: el libro responde ${r.status}`);
  const lineas = r.texto.split(/\r?\n/).filter((l) => l.includes(numero));
  assert.equal(lineas.length, 1, `CIEGO: ${numero} sale ${lineas.length} veces en el libro`);
  return lineas[0];
}

const [, FICHA_DESAPARECE] = FICHAS();

test('SCRUM-1058d · ① 🔴 el que desaparece tiene una factura CON sus datos guardados: se fusiona y la factura pasa al que se queda', async () => {
  const t = montar([factura(1, DESAPARECE, 'F-MOV', FICHA_DESAPARECE)]);
  assert.equal((await previa()).bloqueada, null, '🔴 la previsualización bloquea una fusión permitida');
  const r = await fusionar();
  assert.equal(r.status, 200, `🔴 responde ${r.status} ${JSON.stringify(r.cuerpo)}`);
  assert.deepEqual(t.invoice.map((f) => [f.number, f.customerId]), [['F-MOV', QUEDA]], '🔴 la factura no quedó enlazada al que se queda');
  assert.deepEqual(t.customer.map((c) => c.id), [QUEDA], '🔴 el fusionado sigue existiendo');
});

test('SCRUM-1058d · ② 🔴 el que desaparece tiene una factura SIN su nombre guardado: 409 factura_sin_congelar y no se escribe nada', async () => {
  // Una congelada al lado: basta UNA sin congelar para que no se mueva ninguna.
  const t = montar([factura(1, DESAPARECE, 'F-CONG', FICHA_DESAPARECE), factura(2, DESAPARECE, 'F-ANTIGUA', null)]);
  const antes = structuredClone(t);
  assert.equal((await previa()).bloqueada, 'factura_sin_congelar');
  const r = await fusionar();
  assert.equal(r.status, 409, `🔴 responde ${r.status} ${JSON.stringify(r.cuerpo)}`);
  assert.deepEqual(r.cuerpo, { error: 'factura_sin_congelar' });
  assert.deepEqual(t, antes, '🔴 se movió algo pese al rechazo');
  assert.deepEqual(bancoDePrisma().escrituras, [], '🔴 se llegó a escribir pese al rechazo');
});

test('SCRUM-1058d · ③ NO bloquean: una factura antigua del que SE QUEDA, ni la de un particular sin NIF con su nombre guardado', async () => {
  const t = montar([
    factura(1, QUEDA, 'F-ANTIGUA', null),
    factura(2, DESAPARECE, 'F-PARTICULAR', { ...FICHA_DESAPARECE, legalName: null, taxId: null }),
  ]);
  const antigua = structuredClone(t.invoice[0]);
  assert.equal(t.invoice[1].customerTaxId, null, 'CIEGO: la factura del particular lleva NIF y no mide el criterio');
  const r = await fusionar();
  assert.equal(r.status, 200, `🔴 responde ${r.status} ${JSON.stringify(r.cuerpo)}`);
  assert.deepEqual(t.invoice[0], antigua, '🔴 se tocó la factura del que se queda');
  assert.equal(t.invoice[1].customerId, QUEDA);
});

test('SCRUM-1058d · ④ 🔴 REGLA 29: de la factura movida sólo cambia el enlace; número, huella, los cinco congelados y su línea del libro, byte a byte', async () => {
  const t = montar([
    factura(1, DESAPARECE, 'F-MOV', FICHA_DESAPARECE),
    factura(2, DESAPARECE, 'F-AJENA', { ...FICHA_DESAPARECE, taxId: 'B99999999' }, OTRO_M), // mismo id de cliente, otro comercio
  ]);
  const [filaAntes, ajenaAntes] = structuredClone(t.invoice);
  const lineaAntes = await lineaDelLibro('F-MOV');
  assert.ok(lineaAntes.includes('B11111111'), `CIEGO: la línea no lleva el NIF congelado: ${lineaAntes}`);
  bancoDePrisma().reiniciar();

  assert.equal((await fusionar()).status, 200);

  // Lo que se ESCRIBIÓ en facturas: una sola escritura, y su `data` sólo nombra el enlace.
  const escritas = bancoDePrisma().escrituras.filter((e) => e.modelo === 'invoice');
  assert.deepEqual(escritas.map((e) => [e.op, e.args]), [
    ['updateMany', { where: { merchantId: M, customerId: DESAPARECE }, data: { customerId: QUEDA } }],
  ], '🔴 la fusión escribe en la factura algo más que su enlace, o sin el comercio en el where');

  const { customerId: de, ...restoAntes } = filaAntes;
  const { customerId: a, ...restoDespues } = t.invoice[0];
  assert.deepEqual([de, a], [DESAPARECE, QUEDA]);
  for (const campo of ['number', 'vfHash', ...CAMPOS_CONGELADOS]) {
    assert.ok(campo in restoAntes, `CIEGO: la muestra no lleva ${campo}`);
  }
  assert.equal(JSON.stringify(restoDespues), JSON.stringify(restoAntes), '🔴 cambió una columna de una factura emitida');
  assert.equal(await lineaDelLibro('F-MOV'), lineaAntes, '🔴 la línea del libro de expedidas cambió con la fusión');
  assert.deepEqual(t.invoice[1], ajenaAntes, '🔴 se tocó la factura de OTRO comercio');
});
