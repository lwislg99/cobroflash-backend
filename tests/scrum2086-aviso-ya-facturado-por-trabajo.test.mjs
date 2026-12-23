// tests/scrum2086-aviso-ya-facturado-por-trabajo.test.mjs — SCRUM-2086
//
// 🔴 EL AVISO «ESTE TRABAJO YA TIENE X € FACTURADOS» CUENTA, DE UNA RECAPITULATIVA, SOLO LA PARTE DE ESTE
// TRABAJO. Sumaba la factura ENTERA en cada uno: con una de 300 € repartida en 3 trabajos, los tres decían 300 €.
//
// Se arregla en la RUTA que lee la pantalla (`GET /admin/jobs/:id/facturable`), con el reparto de
// `facturasDeAlbaran.ts`. `facturableDelTrabajo()` no se toca: la llama el emisor de la factura del trabajo
// (`facturaDelTrabajo.ts`), y eso es camino de emisión (regla 40; decisión en SCRUM-2086 c.23996). El último
// test vigila esa frontera.
//
// El banco: la ruta y los servicios reales de `dist/` con la base doblada, que EVALÚA cada `where` y LANZA ante
// una forma que no sabe leer (A3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/jobs.routes.js';
const DOMINIO = '../dist/modules/jobs/domain/facturableDelTrabajo.js';
const REPARTO = '../dist/modules/jobs/domain/facturasDeAlbaran.js';
const OTRO = MERCHANT + 1;
const dia = (n) => new Date(Date.UTC(2026, 11, n, 9, 0, 0));

// SCRUM-1731 · cada mutación, aplicada SOLA, tumba el test que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2086 · 🔴 una recapitulativa de 300 € en 3 trabajos: cada uno ve 100,00 €',
    de: 'if (f.rectifiesId == null) return s.plus(f.parteDelTrabajo).minus(f.total);', a: 'if (f.rectifiesId == null) return s;' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2086 · una anulada no se cuenta, y tampoco resta',
    de: "const vivas = suyas.filter((f) => f.status !== 'annulled');", a: 'const vivas = suyas;' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2134 · 🔴 una recapitulativa rectificada ENTERA',
    de: 'return contadas.has(f.rectifiesId) ? s.plus(f.parteDelTrabajo) : s;', a: 'return s;' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    cae: 'SCRUM-2134 · la rectificativa de una factura ANULADA no resta',
    de: 'return contadas.has(f.rectifiesId) ? s.plus(f.parteDelTrabajo) : s;', a: 'return s.plus(f.parteDelTrabajo);' },
];

const linea = (precioUnitario) => ({ concepto: 'Mano de obra', cantidad: 1, unidad: 'h', precioUnitario, tipoIva: 21 });
const albaran = (id, jobId, precio, invoiceId, extra = {}) => ({
  id, merchantId: MERCHANT, jobId, parteId: null, numero: `ALB-${id}`, invoiceId, lineas: [linea(precio)], ...extra,
});
const factura = (id, total, extra = {}) => ({
  id, merchantId: MERCHANT, number: `F-${id}`, total, status: 'pending', quoteId: null, rectifiesId: null, createdAt: dia(1), ...extra,
});

function casa(fila, where) {
  for (const [k, v] of Object.entries(where ?? {})) {
    if (k === 'OR') { if (!v.some((w) => casa(fila, w))) return false; continue; }
    if (!(k in fila)) throw new Error(`🔴 EL DOBLE NO SABE LEER \`${k}\` en ${JSON.stringify(where)}`);
    if (v !== null && typeof v === 'object') {
      const ops = Object.keys(v);
      if (ops.length !== 1 || ops[0] !== 'in') throw new Error(`🔴 EL DOBLE NO SABE LEER ${k}: ${JSON.stringify(v)}`);
      if (!v.in.includes(fila[k])) return false;
    } else if (fila[k] !== v) return false;
  }
  return true;
}

function banco({ albaranes = [], libro = [], facturas = [], quotes = [], jobs = [] }) {
  const consultas = [];
  const de = (nombre, tabla) => ({ where }) => {
    consultas.push({ nombre, where });
    return tabla.filter((f) => casa(f, where)).map((f) => ({ ...f }));
  };
  inyectarBase({
    'job.findFirst': ({ where }) => jobs.find((j) => casa(j, where)) ?? null,
    'parteTrabajo.findMany': () => [],
    'expense.findMany': () => [],
    'quote.findMany': de('quote', quotes),
    'albaran.findMany': de('albaran', albaranes),
    'albaranLineaFacturada.findMany': de('libro', libro),
    'invoice.findMany': de('invoice', facturas),
  }, [RUTAS, DOMINIO, REPARTO]);
  return consultas;
}
const JOB = (id, extra = {}) => ({ id, merchantId: MERCHANT, quoteId: null, customerId: 3, ...extra });

async function aviso(datos, jobId) {
  const consultas = banco(datos);
  const capa = moduloDeDist(RUTAS).default.stack.find((l) => l.route?.path === '/:id/facturable' && l.route.methods.get);
  assert.ok(capa, '🔴 CIEGO: no encuentro GET /:id/facturable');
  const r = { status: 200 };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = j; return res; } };
  const errores = [];
  const callar = console.error; console.error = (...a) => errores.push(a.join(' '));
  try {
    await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: String(jobId) }, teamMemberId: null }), res);
  } finally { console.error = callar; }
  assert.equal(r.status, 200, `🔴 CIEGO: la ruta da ${r.status}: ${errores.join(' | ')}`);
  return { ya: r.data.yaFacturadoDelTrabajo, consultas };
}
const centimos = (xs) => xs.reduce((s, x) => s + Math.round(x * 100), 0);

test('SCRUM-2086 · 🔴 una recapitulativa de 300 € en 3 trabajos: cada uno ve 100,00 €', async () => {
  const datos = {
    jobs: [JOB(1), JOB(2), JOB(3)],
    albaranes: [albaran(11, 1, 100, 500), albaran(12, 2, 100, 500), albaran(13, 3, 100, 500)],
    facturas: [factura(500, '300.00')],
  };
  const vistos = [];
  for (const id of [1, 2, 3]) vistos.push((await aviso(datos, id)).ya);
  assert.deepEqual(vistos, [1, 2, 3].map(() => ({ importe: 100, n: 1 })), '🔴 el aviso suma en un trabajo el dinero de otros');
});

test('SCRUM-2086 · 🔴 un reparto que no es exacto: los céntimos de los tres avisos suman la factura', async () => {
  const datos = {
    jobs: [JOB(1), JOB(2), JOB(3)],
    albaranes: [albaran(11, 1, 100, 500), albaran(12, 2, 100, 500), albaran(13, 3, 100, 500)],
    facturas: [factura(500, '100.00')],
  };
  const vistos = [];
  for (const id of [1, 2, 3]) vistos.push((await aviso(datos, id)).ya.importe);
  assert.deepEqual(vistos, [33.34, 33.33, 33.33]);
  assert.equal(centimos(vistos), 10000, '🔴 se pierde o se inventa un céntimo');

  // Pesos distintos, y dos albaranes de la misma factura en el mismo trabajo.
  const otros = {
    jobs: [JOB(1), JOB(2), JOB(3)],
    albaranes: [albaran(11, 1, 17.35, 501), albaran(12, 2, 41.2, 501), albaran(13, 3, 9.99, 501), albaran(14, 1, 3.33, 501)],
    facturas: [factura(501, '86.96')],
  };
  const partes = [];
  for (const id of [1, 2, 3]) partes.push((await aviso(otros, id)).ya.importe);
  assert.equal(centimos(partes), 8696, `🔴 los avisos no suman la factura: ${JSON.stringify(partes)}`);
  assert.ok(partes[1] > partes[0] && partes[0] > partes[2], '🔴 el reparto no sigue el peso de cada trabajo');
});

test('SCRUM-2086 · CONTROL: lo que es entero del trabajo sigue contando entero, junto a su parte de la recapitulativa', async () => {
  const datos = {
    jobs: [JOB(1, { quoteId: 60 }), JOB(2)],
    quotes: [{ id: 60, merchantId: MERCHANT, jobId: null, status: 'sent' }],
    albaranes: [albaran(11, 1, 100, 500), albaran(12, 2, 200, 500), albaran(13, 1, 20, null)],
    libro: [{ albaranId: 13, merchantId: MERCHANT, invoiceId: 502 }],
    facturas: [
      factura(500, '363.00'),                  // recapitulativa: 121 de este trabajo
      factura(502, '24.20'),                   // parcial de un albarán: entera
      factura(503, '1000.00', { quoteId: 60 }), // la señal del presupuesto: entera
    ],
  };
  assert.deepEqual((await aviso(datos, 1)).ya, { importe: 1145.2, n: 3 });
  assert.deepEqual((await aviso(datos, 2)).ya, { importe: 242, n: 1 });
});

test('SCRUM-2086 · una anulada no se cuenta, y tampoco resta', async () => {
  const datos = {
    jobs: [JOB(1)],
    albaranes: [albaran(11, 1, 100, 500), albaran(12, 2, 100, 500), albaran(13, 1, 50, 501)],
    facturas: [factura(500, '242.00', { status: 'annulled' }), factura(501, '60.50')],
  };
  assert.deepEqual((await aviso(datos, 1)).ya, { importe: 60.5, n: 1 });
});

// ── SCRUM-2134 · la rectificativa de una factura de albarán ────────────────────────────────────────
// Hasta aquí el aviso no la restaba, y un caso de este fichero fijaba ese 121. Ahora cuenta el NETO.
const r1 = (id, total, rectifiesId, extra = {}) => factura(id, total, { rectifiesId, status: 'paid', ...extra });

test('SCRUM-2134 · 🔴 una recapitulativa rectificada ENTERA deja el aviso de cada trabajo en 0', async () => {
  const datos = {
    jobs: [JOB(1), JOB(2)],
    albaranes: [albaran(11, 1, 100, 500), albaran(12, 2, 100, 500)],
    facturas: [factura(500, '242.00'), r1(504, '-242.00', 500)],
  };
  assert.deepEqual((await aviso(datos, 1)).ya, { importe: 0, n: 1 }, '🔴 el aviso no resta la rectificativa');
  assert.deepEqual((await aviso(datos, 2)).ya, { importe: 0, n: 1 });
});

test('SCRUM-2134 · 🔴 una PARCIAL de albarán rectificada en parte: el aviso dice lo que queda', async () => {
  const datos = {
    jobs: [JOB(1)],
    albaranes: [albaran(13, 1, 100, null)],
    libro: [{ albaranId: 13, merchantId: MERCHANT, invoiceId: 502 }],
    facturas: [factura(502, '121.00'), r1(505, '-36.30', 502)],
  };
  assert.deepEqual((await aviso(datos, 1)).ya, { importe: 84.7, n: 1 });
});

test('SCRUM-2134 · 🔴 los céntimos: lo que dicen los tres avisos suma la factura menos su rectificativa', async () => {
  const datos = {
    jobs: [JOB(1), JOB(2), JOB(3)],
    albaranes: [albaran(11, 1, 17.35, 501), albaran(12, 2, 41.2, 501), albaran(13, 3, 9.99, 501)],
    facturas: [factura(501, '82.93'), r1(506, '-20.02', 501), r1(507, '-0.01', 501)],
  };
  const partes = [];
  for (const id of [1, 2, 3]) partes.push((await aviso(datos, id)).ya.importe);
  assert.equal(centimos(partes), 8293 - 2002 - 1, `🔴 se pierde o se inventa un céntimo: ${JSON.stringify(partes)}`);
  assert.ok(partes.every((p) => p > 0), `🔴 un trabajo queda en negativo: ${JSON.stringify(partes)}`);
});

test('SCRUM-2134 · la rectificativa de una factura ANULADA no resta: la original no se cuenta', async () => {
  const datos = {
    jobs: [JOB(1)],
    albaranes: [albaran(11, 1, 100, 500), albaran(13, 1, 50, 501)],
    facturas: [factura(500, '121.00', { status: 'annulled' }), r1(504, '-121.00', 500), factura(501, '60.50')],
  };
  assert.deepEqual((await aviso(datos, 1)).ya, { importe: 60.5, n: 1 }, '🔴 resta algo que nunca sumó');
});

test('SCRUM-2134 · una rectificativa ANULADA tampoco resta', async () => {
  const datos = {
    jobs: [JOB(1)],
    albaranes: [albaran(11, 1, 100, 500)],
    facturas: [factura(500, '121.00'), r1(504, '-121.00', 500, { status: 'annulled' })],
  };
  assert.deepEqual((await aviso(datos, 1)).ya, { importe: 121, n: 1 });
});

test('SCRUM-2134 · CONTROL: la rectificativa de una factura del PRESUPUESTO se resta una vez, no dos', async () => {
  const datos = {
    jobs: [JOB(1, { quoteId: 60 })],
    quotes: [{ id: 60, merchantId: MERCHANT, jobId: null, status: 'sent' }],
    // La de un albarán con presupuesto: lleva `quoteId` ella y su rectificativa, y el albarán va marcado.
    albaranes: [albaran(11, 1, 100, 503)],
    facturas: [factura(503, '121.00', { quoteId: 60 }), r1(508, '-21.00', 503, { quoteId: 60 })],
  };
  assert.deepEqual((await aviso(datos, 1)).ya, { importe: 100, n: 2 });
});

test('SCRUM-2134 · 🔴 regla 2: la rectificativa de otro negocio no resta', async () => {
  const datos = {
    jobs: [JOB(1)],
    albaranes: [albaran(11, 1, 100, 500)],
    facturas: [factura(500, '121.00'), r1(509, '-121.00', 500, { merchantId: OTRO })],
  };
  assert.deepEqual((await aviso(datos, 1)).ya, { importe: 121, n: 1 });
});

test('SCRUM-2086 · 🔴 regla 2: el albarán de otro negocio no cambia el reparto, y toda lectura va acotada', async () => {
  const datos = {
    jobs: [JOB(1)],
    albaranes: [albaran(11, 1, 100, 500), albaran(12, 2, 100, 500), albaran(99, 1, 800, 500, { merchantId: OTRO })],
    facturas: [factura(500, '242.00')],
  };
  const { ya, consultas } = await aviso(datos, 1);
  assert.deepEqual(ya, { importe: 121, n: 1 });
  assert.ok(consultas.length >= 4, `🔴 CIEGO: ${consultas.length} consultas`);
  for (const c of consultas) assert.ok(c.where?.merchantId !== undefined, `🔴 ${c.nombre} sin merchantId: ${JSON.stringify(c.where)}`);
});

test('SCRUM-2086 · 🔴 la frontera: `facturableDelTrabajo()`, que corre al emitir, no lee el reparto; la ruta sí', async () => {
  const datos = {
    jobs: [JOB(1)],
    albaranes: [albaran(11, 1, 100, 500), albaran(12, 2, 100, 500)],
    facturas: [factura(500, '242.00')],
  };
  const reparte = (consultas) => consultas.some((c) => c.nombre === 'invoice' && JSON.stringify(c.where).includes('rectifiesId'));
  assert.ok(reparte((await aviso(datos, 1)).consultas), '🔴 CIEGO: la ruta no reparte, y el «no» de abajo no diría nada');
  const consultas = banco(datos);
  await moduloDeDist(DOMINIO).facturableDelTrabajo(MERCHANT, JOB(1));
  assert.ok(consultas.length >= 2, '🔴 CIEGO: la función no ha consultado nada');
  assert.ok(!reparte(consultas), '🔴 el reparto se ha metido en la función que corre al emitir (regla 40)');
});
