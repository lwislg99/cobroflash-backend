// tests/scrum1898-gastos-del-trabajo-servidor.test.mjs — SCRUM-1898, tramo SERVIDOR (S1)
//
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// EL GASTO ES DEL TRABAJO, NO DEL PRESUPUESTO (decisión del fundador, SCRUM-1898 c.23115)
//
// Medido sobre main `cefeaa2a9` antes de tocar nada (maqueta MAQUETA-GASTOS-OPERARIO.md §①):
//   · `Expense` no tenía `jobId`: el gasto llegaba al Trabajo SOLO por `Job.quoteId`, así que una
//     avería sin presupuesto devolvía `[]` siempre en `GET /admin/jobs/:id/gastos`;
//   · `GET /admin/expenses/:id/foto` era solo admin: el operario no veía la foto de SU ticket;
//   · `PUT`/`DELETE` eran solo admin con un motivo que ya no era cierto («Expense NO tiene campo de
//     autoría»: `teamMemberId` existe desde SCRUM-109).
//
// ── LAS CUATRO PIEZAS ───────────────────────────────────────────────────────────────────────────
//   ① ALTA con `jobId`, con EL MISMO CANDADO que la ficha del trabajo (autor o asignado). 🔴 Un
//     técnico NO cuelga un gasto en el trabajo de otro — ni por `jobId` ni por el presupuesto.
//   ② LISTA del trabajo = gastos con `jobId` ∪ los del camino viejo (sus presupuestos).
//   ③ FOTO abierta al técnico con el candado del trabajo del gasto (el ajeno: 404, como no existir).
//   ④ CORREGIR/BORRAR el propio gasto MIENTRAS NO ESTÉ VALORADO. «Valorado» = su id aparece como
//     `gastoId` en una línea de un presupuesto (`lines` o las de un `tiers`). Si no se puede medir,
//     cuenta como valorado (fail-closed) y se contesta lo mismo que antes: 403 `forbidden`.
//
// ── EL BANCO ────────────────────────────────────────────────────────────────────────────────────
// · Las RUTAS y los SERVICIOS reales de `dist/`, con la base doblada por `_envio-doblado.mjs`.
// · Se corre la PILA ENTERA de cada ruta (gates incluidos): si una ruta sigue con
//   `requireRole('admin')`, el técnico recibe el 403 de verdad, que es lo que mide el ④.
// · El doble entiende SOLO las formas de consulta que usa este código; una forma nueva lanza, para
//   que no se lea como «no hay nada» (A3: un cero es «no he mirado»).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(path.join(RAIZ, 'package.json'));
const RUTAS_GASTOS = '../dist/modules/expenses/app/routes/expenses.routes.js';
const RUTAS_TRABAJOS = '../dist/modules/jobs/app/routes/jobs.routes.js';

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/expenses/domain/accesoAlGasto.ts',
    de: 'return esSuyoElTrabajo(job, quien.teamMemberId);', a: 'return true;',
    cae: 'SCRUM-1898 · ① 🔴 un técnico NO cuelga un gasto en el trabajo de otro (jobId)' },
  { fichero: 'src/modules/expenses/domain/accesoAlGasto.ts',
    de: '} catch (err) {\n    console.error(\'[estaValorado]\'', a: '} catch (err) { return false;\n    console.error(\'[estaValorado]\'',
    cae: 'SCRUM-1898 · ④ fail-closed: si no se puede medir «valorado», no se deja corregir ni borrar' },
  // SCRUM-1898c · la segunda línea con el mismo gasto pisa a la primera (el importe ya no es el de «la primera»).
  { fichero: 'src/modules/expenses/domain/accesoAlGasto.ts',
    de: 'if (id != null && buscados.has(id) && !salida.has(id)) {', a: 'if (id != null && buscados.has(id)) {',
    cae: 'SCRUM-1898c · ② valoradoEn lleva el importe (qty × price, sin IVA) de la línea que valora el gasto' },
  // SCRUM-1898c · el importe con IVA: no es lo que pide el pie.
  { fichero: 'src/modules/expenses/domain/accesoAlGasto.ts',
    de: 'const importe = Math.round(l.qty * precioConDto(l.price, l.dto) * 100) / 100;', a: 'const importe = Math.round(l.qty * precioConDto(l.price, l.dto) * 121) / 100;',
    cae: 'SCRUM-1898c · ② valoradoEn lleva el importe (qty × price, sin IVA) de la línea que valora el gasto' },
  // SCRUM-1898c · el importe a tarifa, sin el dto de la línea: el pie mentiría al alza.
  { fichero: 'src/modules/expenses/domain/accesoAlGasto.ts',
    de: 'const importe = Math.round(l.qty * precioConDto(l.price, l.dto) * 100) / 100;', a: 'const importe = Math.round(l.qty * l.price * 100) / 100;',
    cae: 'SCRUM-1898c · ② valoradoEn lleva el importe (qty × price, sin IVA) de la línea que valora el gasto' },
];

const OTRO_MERCHANT = 9999;
const TEC_A = 11;   // el operario que llama
const TEC_B = 12;   // su compañero
const FOTO = 'data:image/png;base64,iVBORw0KGgo=';

// ── EL DOBLE ────────────────────────────────────────────────────────────────────────────────────
function contiene(lineas, marca) {
  return Array.isArray(lineas) && lineas.some((l) => l && typeof l === 'object'
    && Object.entries(marca).every(([k, v]) => l[k] === v));
}

/** `array_contains` de Prisma sobre jsonb (`@>`), solo en las dos formas que usa `estaValorado`. */
function cumpleValorado(q, cond) {
  if (cond.lines?.array_contains) {
    return cond.lines.array_contains.every((m) => contiene(q.lines, m));
  }
  if (cond.tiers?.array_contains) {
    return cond.tiers.array_contains.every((t) => {
      const marcas = t.lines;
      return Array.isArray(q.tiers) && q.tiers.some((tier) => marcas.every((m) => contiene(tier?.lines, m)));
    });
  }
  throw new Error(`el doble no entiende esta condición de quote.findFirst: ${JSON.stringify(cond)}`);
}

function cumpleExpense(f, where) {
  for (const [k, v] of Object.entries(where)) {
    if (k === 'OR') { if (!v.some((w) => cumpleExpense(f, w))) return false; continue; }
    if (v && typeof v === 'object' && 'in' in v) { if (!v.in.includes(f[k])) return false; continue; }
    if (v && typeof v === 'object' && 'not' in v) { if (f[k] === v.not) return false; continue; }
    if (v && typeof v === 'object') throw new Error(`el doble no entiende expense.${k}: ${JSON.stringify(v)}`);
    if (f[k] !== v) return false;
  }
  return true;
}

function banco({ jobs = [], quotes = [], gastos = [], valoradoRompe = false } = {}) {
  const filas = gastos.map((g) => ({
    merchantId: MERCHANT, quoteId: null, jobId: null, providerId: null, teamMemberId: null,
    receiptData: null, concept: 'x', amount: 1, date: new Date('2026-12-01'), ...g,
  }));
  const trabajos = jobs.map((j) => ({ merchantId: MERCHANT, quoteId: null, operarioId: null,
    assignedUserId: null, assignees: [], titulo: `T${j.id}`, customerId: 1, ...j }));
  const presupuestos = quotes.map((q) => ({ merchantId: MERCHANT, jobId: null, lines: [], tiers: null,
    quoteNumber: q.id, revision: 0, ...q }));
  let siguiente = 5000;
  const llamadas = { valorado: 0 };

  inyectarBase({
    'job.findFirst': ({ where }) => {
      const j = trabajos.find((x) => x.merchantId === where.merchantId
        && (where.id === undefined || x.id === where.id)
        && (where.quoteId === undefined || x.quoteId === where.quoteId));
      return j ? structuredClone(j) : null;
    },
    'job.findMany': ({ where }) => trabajos.filter((x) => x.merchantId === where.merchantId
      && (where.id?.in ? where.id.in.includes(x.id) : true)
      && (where.quoteId?.in ? where.quoteId.in.includes(x.quoteId) : true)).map((x) => structuredClone(x)),
    'quote.findFirst': ({ where }) => {
      if (where.OR) {
        llamadas.valorado++;
        if (valoradoRompe) throw new Error('base caída (simulada)');
        const q = presupuestos.find((x) => x.merchantId === where.merchantId && where.OR.some((c) => cumpleValorado(x, c)));
        return q ? { id: q.id } : null;
      }
      const q = presupuestos.find((x) => x.id === where.id && x.merchantId === where.merchantId);
      return q ? { id: q.id } : null;
    },
    // SCRUM-1898b · «dónde está valorado» cada gasto de la lista: la misma condición que `estaValorado`.
    'quote.findMany': ({ where, select }) => (where.OR
      ? presupuestos.filter((x) => x.merchantId === where.merchantId && where.OR.some((c) => cumpleValorado(x, c)))
        .sort((a, b) => a.id - b.id)
        .map((x) => Object.fromEntries(Object.keys(select).map((k) => [k, structuredClone(x[k])])))
      : null) ?? presupuestos.filter((x) => x.merchantId === where.merchantId
      && (where.id?.in ? where.id.in.includes(x.id) : true)
      && (where.jobId !== undefined ? x.jobId === where.jobId : true)).map((x) => ({ id: x.id, jobId: x.jobId })),
    'customer.findMany': () => [],
    'provider.findFirst': () => null,
    'provider.updateMany': () => ({ count: 0 }),
    'expense.create': ({ data }) => { const f = { id: siguiente++, ...data }; filas.push(f); return { ...f }; },
    'expense.findFirst': ({ where }) => { const f = filas.find((x) => cumpleExpense(x, where)); return f ? { ...f } : null; },
    'expense.findMany': ({ where }) => filas.filter((x) => cumpleExpense(x, where)).map((f) => ({ ...f })),
    'expense.update': ({ where, data }) => { const f = filas.find((x) => x.id === where.id); Object.assign(f, data); return { ...f }; },
    'expense.delete': ({ where }) => { const i = filas.findIndex((x) => x.id === where.id); const [f] = filas.splice(i, 1); return f; },
    // SCRUM-2013 · el cerrojo del trabajo (`FOR KEY SHARE`) al colgar un gasto de él: devuelve la fila si el
    // trabajo es de ESE comercio. Cualquier otra consulta cruda no la sabe imitar y lo dice.
    '$queryRaw': (sql) => {
      if (!/FOR KEY SHARE/.test(sql.strings.join('?'))) throw new Error(`🔴 el doble no sabe imitar este $queryRaw: ${sql.strings.join('?')}`);
      const [id, merchantId] = sql.values;
      return trabajos.filter((j) => j.id === id && j.merchantId === merchantId).map((j) => ({ id: j.id }));
    },
  });
  // Todo lo de `dist/` que capturó el `prisma` bueno se relee: así ningún módulo nuevo se escapa.
  const doble = requiere.resolve('./dist/core/db/prisma.js');
  for (const k of Object.keys(requiere.cache)) {
    if (k !== doble && k.includes(`${path.sep}dist${path.sep}`)) delete requiere.cache[k];
  }

  const llamar = async (routerRel, metodo, ruta, { rol, tm = null, body, params = {} }) => {
    const router = moduloDeDist(routerRel).default;
    const capa = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[metodo]);
    assert.ok(capa, `el banco no encuentra ${metodo} ${ruta}`);
    const r = { status: 200, data: undefined, headers: {}, bytes: null };
    const res = {
      status(s) { r.status = s; return res; },
      json(j) { r.data = JSON.parse(JSON.stringify(j)); r.fin = true; return res; },
      setHeader(k, v) { r.headers[k.toLowerCase()] = v; },
      end(b) { r.bytes = b; r.fin = true; return res; },
    };
    const req = reqDeSesion({ rol, merchantId: MERCHANT, teamMemberId: tm, body, params, query: {} });
    for (const capaDeLaPila of capa.route.stack) {
      let siguio = false;
      await capaDeLaPila.handle(req, res, () => { siguio = true; });
      if (!siguio || r.fin) break;
    }
    return r;
  };
  const gastos_ = (rol, tm, jobId) => llamar(RUTAS_TRABAJOS, 'get', '/:id/gastos', { rol, tm, params: { id: String(jobId) } });
  const alta = (rol, tm, body) => llamar(RUTAS_GASTOS, 'post', '/', { rol, tm, body });
  const foto = (rol, tm, id) => llamar(RUTAS_GASTOS, 'get', '/:id/foto', { rol, tm, params: { id: String(id) } });
  const corregir = (rol, tm, id, body) => llamar(RUTAS_GASTOS, 'put', '/:id', { rol, tm, body, params: { id: String(id) } });
  const borrar = (rol, tm, id) => llamar(RUTAS_GASTOS, 'delete', '/:id', { rol, tm, params: { id: String(id) } });
  return { filas, llamadas, gastos: gastos_, alta, foto, corregir, borrar };
}

// Trabajos de la obra de prueba:
//   500 · de A (autor), SIN presupuesto — la avería del piloto
//   600 · de B, con presupuesto 60
//   700 · de B como autor, ASIGNADO a A
//   800 · de A, con presupuesto 80 (original, `Job.quoteId`) y 81 (adicional, `Quote.jobId`)
const OBRA = {
  jobs: [
    { id: 500, operarioId: TEC_A },
    { id: 600, operarioId: TEC_B, quoteId: 60 },
    { id: 700, operarioId: TEC_B, assignedUserId: TEC_A },
    { id: 800, operarioId: TEC_A, quoteId: 80 },
    { id: 900, merchantId: OTRO_MERCHANT, operarioId: TEC_A },
  ],
  quotes: [{ id: 60, jobId: 600 }, { id: 80, jobId: null }, { id: 81, jobId: 800 }],
};

// ── ① ALTA ──────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1898 · ① el técnico apunta un gasto en SU trabajo SIN presupuesto: se guarda con jobId y su autoría', async () => {
  const b = banco(OBRA);
  const r = await b.alta('tecnico', TEC_A, { concept: 'codo PVC 32', amount: 12.1, jobId: 500 });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(b.filas.length, 1);
  assert.equal(b.filas[0].jobId, 500);
  assert.equal(b.filas[0].teamMemberId, TEC_A);
});

test('SCRUM-1898 · ① 🔴 un técnico NO cuelga un gasto en el trabajo de otro (jobId)', async () => {
  const b = banco(OBRA);
  const r = await b.alta('tecnico', TEC_A, { concept: 'gasoil', amount: 40, jobId: 600 });
  assert.equal(r.status, 400, JSON.stringify(r.data));
  assert.equal(r.data.error, 'job_not_found');
  assert.equal(b.filas.length, 0, 'el gasto en el trabajo ajeno NO se guarda');
});

test('SCRUM-1898 · ① 🔴 …ni por el camino del presupuesto (quoteId del trabajo ajeno)', async () => {
  const b = banco(OBRA);
  const r = await b.alta('tecnico', TEC_A, { concept: 'gasoil', amount: 40, quoteId: 60 });
  assert.equal(r.status, 400, JSON.stringify(r.data));
  assert.equal(r.data.error, 'quote_not_found');
  assert.equal(b.filas.length, 0);
});

test('SCRUM-1898 · ① el trabajo que le ASIGNARON cuenta como suyo (mismo candado que la ficha, SCRUM-1706)', async () => {
  const b = banco(OBRA);
  const r = await b.alta('tecnico', TEC_A, { concept: 'termo', amount: 189, jobId: 700 });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(b.filas[0].jobId, 700);
});

test('SCRUM-1898 · ① un trabajo que no existe o es de otro negocio: 400 job_not_found, el mismo que el ajeno', async () => {
  for (const jobId of [123456, 900]) {
    const b = banco(OBRA);
    for (const [rol, tm] of [['tecnico', TEC_A], ['admin', null]]) {
      const r = await b.alta(rol, tm, { concept: 'x', amount: 1, jobId });
      assert.equal(r.status, 400, `${rol} jobId ${jobId}`);
      assert.equal(r.data.error, 'job_not_found');
    }
    assert.equal(b.filas.length, 0);
  }
});

test('SCRUM-1898 · ① el admin apunta en cualquier trabajo de su negocio', async () => {
  const b = banco(OBRA);
  const r = await b.alta('admin', null, { concept: 'x', amount: 1, jobId: 600 });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(b.filas[0].jobId, 600);
});

test('SCRUM-1898 · ① jobId y quoteId que se contradicen (presupuesto de OTRO trabajo): 400 quote_not_found', async () => {
  const b = banco(OBRA);
  const r = await b.alta('admin', null, { concept: 'x', amount: 1, jobId: 500, quoteId: 60 });
  assert.equal(r.status, 400, JSON.stringify(r.data));
  assert.equal(r.data.error, 'quote_not_found');
  // …y los que casan, sí: el presupuesto 81 (adicional) y el 80 (original, camino viejo) son del 800.
  for (const quoteId of [80, 81]) {
    const r2 = await b.alta('tecnico', TEC_A, { concept: 'x', amount: 1, jobId: 800, quoteId });
    assert.equal(r2.status, 201, `quote ${quoteId}: ${JSON.stringify(r2.data)}`);
  }
});

test('SCRUM-1898 · ① jobId fuera de la columna Int → 400 invalid_id (SCRUM-1379)', async () => {
  const b = banco(OBRA);
  const r = await b.alta('admin', null, { concept: 'x', amount: 1, jobId: 2 ** 31 });
  assert.equal(r.status, 400);
  assert.equal(r.data.error, 'invalid_id');
});

// ── ② LISTA ─────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1898 · ② la avería sin presupuesto ya tiene lista: sale el gasto con jobId', async () => {
  const b = banco({ ...OBRA, gastos: [{ id: 1, jobId: 500, concept: 'codo' }, { id: 2, jobId: 600 }] });
  const r = await b.gastos('tecnico', TEC_A, 500);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.gastos.map((g) => g.id), [1]);
  assert.equal(r.data.gastos[0].jobId, 500);
  assert.equal(r.data.gastos[0].job?.id, 500, 'la fila dice a qué Trabajo pertenece');
});

test('SCRUM-1898 · ② une los dos caminos: jobId + presupuesto original + adicional, sin los de otros', async () => {
  const b = banco({ ...OBRA, gastos: [
    { id: 1, jobId: 800 },                 // nuevo
    { id: 2, quoteId: 80 },                // histórico, presupuesto original (Job.quoteId)
    { id: 3, quoteId: 81 },                // histórico, presupuesto adicional (Quote.jobId)
    { id: 4, quoteId: 60 },                // de otro trabajo
    { id: 5, jobId: 500 },                 // de otro trabajo
    { id: 6, jobId: 800, merchantId: OTRO_MERCHANT }, // de otro negocio (regla 2)
  ] });
  const r = await b.gastos('tecnico', TEC_A, 800);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.gastos.map((g) => g.id).sort(), [1, 2, 3]);
});

test('SCRUM-1898 · ② el trabajo ajeno sigue dando 404 (el candado de SCRUM-147 no se mueve)', async () => {
  const b = banco({ ...OBRA, gastos: [{ id: 1, jobId: 600 }] });
  const r = await b.gastos('tecnico', TEC_A, 600);
  assert.equal(r.status, 404);
});

// ── ②b DÓNDE ESTÁ VALORADO (SCRUM-1898b, encargo del orquestador: S2 lo pinta) ──────────────────
test('SCRUM-1898b · ② el admin ve en cada fila dónde está valorado el gasto; sin valorar → null', async () => {
  const b = banco({ ...OBRA,
    quotes: [...OBRA.quotes,
      { id: 70, quoteNumber: 42, revision: 1, lines: [{ concept: 'codo', price: 15, gastoId: 1 }] },
      { id: 71, quoteNumber: 43, tiers: [{ id: 'a', lines: [{ concept: 'gasoil', gastoId: '2' }] }] }],
    gastos: [{ id: 1, jobId: 800 }, { id: 2, jobId: 800 }, { id: 3, jobId: 800 }] });
  const r = await b.gastos('admin', null, 800);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const porId = Object.fromEntries(r.data.gastos.map((g) => [g.id, g.valoradoEn]));
  assert.deepEqual(porId, {
    1: { quoteId: 70, numeroVisible: '#42.1', importe: null },   // en `lines`, con su revisión (sin qty: sin importe)
    2: { quoteId: 71, numeroVisible: '#43', importe: null },     // en las líneas de un tier, con el id como texto
    3: null,                                                     // sin valorar: null, no ausente
  });
});

// SCRUM-1898c (añadido del orquestador, pedido por S2 para el pie nº36 «Coste {X} · Valorado {Y}»):
// `importe` = qty × price de LA línea que valora el gasto, sin IVA, en número. Sin un número que
// calcular, `null` — S2 no pinta el pie (fail-closed). Dos líneas con el mismo gasto: la PRIMERA.
test('SCRUM-1898c · ② valoradoEn lleva el importe (qty × price, sin IVA) de la línea que valora el gasto', async () => {
  const b = banco({ ...OBRA,
    quotes: [...OBRA.quotes,
      { id: 70, quoteNumber: 42, lines: [
        { concept: 'otra', qty: 9, price: 9, tax: 0.21 },
        { concept: 'codo', qty: 3, price: 4.1, tax: 0.21, gastoId: 1 },     // 12,3 (no 12,299999…)
        { concept: 'codo bis', qty: 1, price: 999, tax: 0.21, gastoId: 1 }, // segunda: no manda
      ] },
      // con el dto de la línea: lo que el cliente va a pagar (2 × 20,5 × 0,9 = 36,9), no la tarifa (41)
      { id: 71, quoteNumber: 43, tiers: [{ id: 'a', lines: [{ concept: 'gasoil', qty: 2, price: 20.5, dto: 10, gastoId: '2' }] }] },
      { id: 72, quoteNumber: 44, lines: [{ concept: 'cabecera rota', gastoId: 4 }] }],
    gastos: [{ id: 1, jobId: 800 }, { id: 2, jobId: 800 }, { id: 3, jobId: 800 }, { id: 4, jobId: 800 }] });
  const r = await b.gastos('admin', null, 800);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const porId = Object.fromEntries(r.data.gastos.map((g) => [g.id, g.valoradoEn]));
  assert.deepEqual(porId, {
    1: { quoteId: 70, numeroVisible: '#42', importe: 12.3 },   // la primera línea con el gasto, sin IVA
    2: { quoteId: 71, numeroVisible: '#43', importe: 36.9 },   // en un tier, con su dto del 10 %
    3: null,
    4: { quoteId: 72, numeroVisible: '#44', importe: null },   // sin qty/price: sin número que inventar
  });
  assert.equal(typeof porId[1].importe, 'number');
});

test('SCRUM-1898b · ② 🔴 al técnico se le OMITE el campo (la veta de dinero), aunque esté valorado', async () => {
  const b = banco({ ...OBRA,
    quotes: [...OBRA.quotes, { id: 70, quoteNumber: 42, lines: [{ gastoId: 1 }] }],
    gastos: [{ id: 1, jobId: 800 }, { id: 2, jobId: 800 }] });
  const r = await b.gastos('tecnico', TEC_A, 800);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.gastos.length, 2, 'suelo: la lista trae filas');
  for (const g of r.data.gastos) assert.ok(!('valoradoEn' in g), `la fila ${g.id} lleva valoradoEn al técnico`);
});

// ── ③ FOTO ──────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-1898 · ③ el técnico abre la foto de un gasto de SU trabajo (por jobId y por el camino viejo)', async () => {
  const b = banco({ ...OBRA, gastos: [
    { id: 1, jobId: 500, receiptData: FOTO, teamMemberId: TEC_A },
    { id: 2, quoteId: 80, receiptData: FOTO },          // histórico de su trabajo 800, apuntado por el jefe
    { id: 3, jobId: 700, receiptData: FOTO, teamMemberId: TEC_B }, // trabajo asignado: lo apuntó B
  ] });
  for (const id of [1, 2, 3]) {
    const r = await b.foto('tecnico', TEC_A, id);
    assert.equal(r.status, 200, `gasto ${id}: ${JSON.stringify(r.data)}`);
    assert.equal(r.headers['content-type'], 'image/png');
  }
});

test('SCRUM-1898 · ③ 🔴 la foto de un gasto de OTRO trabajo, o sin trabajo, da 404 al técnico', async () => {
  const b = banco({ ...OBRA, gastos: [
    { id: 1, jobId: 600, receiptData: FOTO },
    { id: 2, quoteId: 60, receiptData: FOTO },
    { id: 3, receiptData: FOTO, teamMemberId: TEC_A }, // suyo pero sin trabajo: no está en ninguna lista
  ] });
  for (const id of [1, 2, 3]) {
    const r = await b.foto('tecnico', TEC_A, id);
    assert.equal(r.status, 404, `gasto ${id}`);
    assert.equal(r.bytes, null, 'no sale ni un byte');
  }
  // El admin la sigue viendo como siempre.
  assert.equal((await b.foto('admin', null, 1)).status, 200);
});

// ── ④ CORREGIR / BORRAR ─────────────────────────────────────────────────────────────────────────
const SUYO = { id: 1, jobId: 500, teamMemberId: TEC_A, concept: 'codo', amount: 12 };

test('SCRUM-1898 · ④ el autor corrige su gasto sin valorar', async () => {
  const b = banco({ ...OBRA, gastos: [SUYO] });
  const r = await b.corregir('tecnico', TEC_A, 1, { concept: 'codo PVC 32', amount: 12.1 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(b.filas[0].concept, 'codo PVC 32');
  assert.equal(Number(b.filas[0].amount), 12.1);
  assert.equal(b.llamadas.valorado, 1, 'se miró si estaba valorado ANTES de escribir');
});

test('SCRUM-1898 · ④ el autor borra su gasto sin valorar', async () => {
  const b = banco({ ...OBRA, gastos: [SUYO] });
  const r = await b.borrar('tecnico', TEC_A, 1);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(b.filas.length, 0);
});

test('SCRUM-1898 · ④ 🔴 el gasto de OTRO (o del jefe, o que no existe): 403 forbidden, como antes', async () => {
  const b = banco({ ...OBRA, gastos: [
    { id: 1, jobId: 700, teamMemberId: TEC_B },   // de B, en un trabajo que A SÍ ve
    { id: 2, jobId: 500, teamMemberId: null },    // del jefe, en el trabajo de A
  ] });
  for (const id of [1, 2, 424242]) {
    const r1 = await b.corregir('tecnico', TEC_A, id, { concept: 'pisado' });
    const r2 = await b.borrar('tecnico', TEC_A, id);
    for (const r of [r1, r2]) {
      assert.equal(r.status, 403, `gasto ${id}`);
      assert.equal(r.data.error, 'forbidden');
    }
  }
  assert.deepEqual(b.filas.map((f) => [f.id, f.concept]), [[1, 'x'], [2, 'x']], 'nada cambió');
});

test('SCRUM-1898 · ④ 🔴 VALORADO (gastoId en una línea de presupuesto, o en las de un tier): el autor ya no lo toca', async () => {
  const conLinea = { id: 70, lines: [{ concept: 'otra' }, { concept: 'codo', price: 15, gastoId: 1 }] };
  const enTier = { id: 71, tiers: [{ id: 'a', lines: [{ concept: 'codo', gastoId: '1' }] }] };
  for (const q of [conLinea, enTier]) {
    const b = banco({ ...OBRA, quotes: [...OBRA.quotes, q], gastos: [SUYO] });
    const r1 = await b.corregir('tecnico', TEC_A, 1, { amount: 99 });
    const r2 = await b.borrar('tecnico', TEC_A, 1);
    for (const r of [r1, r2]) {
      assert.equal(r.status, 403, `presupuesto ${q.id}`);
      assert.equal(r.data.error, 'forbidden');
    }
    assert.equal(b.filas.length, 1);
    assert.equal(b.filas[0].amount, 12);
  }
});

test('SCRUM-1898 · ④ el gastoId de OTRO gasto en el presupuesto no bloquea éste', async () => {
  const b = banco({ ...OBRA, quotes: [...OBRA.quotes, { id: 70, lines: [{ gastoId: 2 }, { gastoId: 11 }] }], gastos: [SUYO] });
  const r = await b.corregir('tecnico', TEC_A, 1, { concept: 'codo PVC' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
});

test('SCRUM-1898 · ④ fail-closed: si no se puede medir «valorado», no se deja corregir ni borrar', async () => {
  const b = banco({ ...OBRA, gastos: [SUYO], valoradoRompe: true });
  const r1 = await b.corregir('tecnico', TEC_A, 1, { amount: 99 });
  const r2 = await b.borrar('tecnico', TEC_A, 1);
  for (const r of [r1, r2]) assert.equal(r.status, 403);
  assert.equal(b.filas.length, 1);
  assert.equal(b.filas[0].amount, 12);
});

test('SCRUM-1898 · ④ el autor no se lleva su gasto al trabajo de otro (mismo candado que el alta)', async () => {
  const b = banco({ ...OBRA, gastos: [SUYO] });
  const r1 = await b.corregir('tecnico', TEC_A, 1, { jobId: 600 });
  assert.equal(r1.status, 400);
  assert.equal(r1.data.error, 'job_not_found');
  const r2 = await b.corregir('tecnico', TEC_A, 1, { quoteId: 60 });
  assert.equal(r2.status, 400);
  assert.equal(r2.data.error, 'quote_not_found');
  assert.equal(b.filas[0].jobId, 500);
  assert.equal(b.filas[0].quoteId, null);
  // A un trabajo suyo, sí.
  const r3 = await b.corregir('tecnico', TEC_A, 1, { jobId: 700 });
  assert.equal(r3.status, 200, JSON.stringify(r3.data));
  assert.equal(b.filas[0].jobId, 700);
});

test('SCRUM-1898 · ④ el admin sigue como estaba: corrige y borra cualquiera, valorado o no, sin preguntar', async () => {
  const b = banco({ ...OBRA, quotes: [...OBRA.quotes, { id: 70, lines: [{ gastoId: 1 }] }],
    gastos: [SUYO, { id: 2, jobId: 600, teamMemberId: TEC_B }] });
  assert.equal((await b.corregir('admin', null, 1, { amount: 13 })).status, 200);
  assert.equal((await b.borrar('admin', null, 2)).status, 200);
  assert.equal(b.llamadas.valorado, 0, 'el admin no paga la consulta de «valorado»');
  assert.deepEqual(b.filas.map((f) => [f.id, Number(f.amount)]), [[1, 13]]);
});

// ── LAS DECLARACIONES (red fail-closed de SCRUM-55) ─────────────────────────────────────────────
test('SCRUM-1898 · PUT, DELETE y la foto se declaran del técnico CON motivo, y salen de ADMIN_ONLY_ROUTES', async () => {
  const { TECNICO_ALLOWED } = requiere('./dist/core/http/adminRouteDeclarations.js');
  const { ADMIN_ONLY_ROUTES } = requiere('./dist/core/http/adminOnlyRoutes.js');
  // La misma normalización que la red de SCRUM-55: `:id` y `999999` son el mismo hueco.
  const forma = (p) => p.split('/').map((s) => (s.startsWith(':') || /^\d+$/.test(s) ? ':p' : s)).join('/');
  for (const [method, p] of [['PUT', '/admin/expenses/:id'], ['DELETE', '/admin/expenses/:id'], ['GET', '/admin/expenses/:id/foto']]) {
    const d = TECNICO_ALLOWED.find((r) => r.method === method && r.path === p);
    assert.ok(d, `${method} ${p} no está declarada en TECNICO_ALLOWED`);
    assert.match(d.why, /SCRUM-1898/);
    assert.ok(!ADMIN_ONLY_ROUTES.some((r) => r.method === method && forma(r.path) === forma(p)),
      `${method} ${p} sigue en ADMIN_ONLY_ROUTES: su test de staging le exigiría 403 al autor`);
  }
});

test('SCRUM-1898 · el comentario que decía «Expense NO tiene campo de autoría» ya no está', () => {
  // El comentario se parte en varias líneas: se le quitan los `//` de cabeza y los saltos antes de
  // buscar. Sin regex de comentario propia (SCRUM-700): aquí se BUSCA dentro del comentario, no se
  // filtra código, así que el filtro común no sirve; basta con quitar el marcador por texto.
  const fuente = fs.readFileSync(path.join(RAIZ, 'src/modules/expenses/app/routes/expenses.routes.ts'), 'utf8')
    .split(/\r?\n/)
    .map((l) => { const t = l.trimStart(); return t.startsWith('//') ? t.slice(2) : l; })
    .join(' ').replace(/\s+/g, ' ');
  assert.ok(fuente.includes('SCRUM-107'), 'suelo: el texto aplanado sigue siendo el fichero de rutas');
  assert.ok(!fuente.includes('Expense NO tiene campo de autoría'),
    'el motivo viejo de cerrar PUT/DELETE es falso desde SCRUM-109 (teamMemberId)');
});
