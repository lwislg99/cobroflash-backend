// tests/scrum2027-el-buscador-encuentra-trabajos-partes-gastos-y-telefono.test.mjs — SCRUM-2027
//
// `GET /admin/search` sólo conocía clientes, presupuestos y facturas. Buscar «bañera», «PT-2026-020»,
// «cemento», «Plato de ducha» o el móvil del cliente contestaba «Sin resultados».
//
// CON BASE (`LIBRO_PG_URL`, banco desechable; corre en el check obligatorio): la app REAL por HTTP
// contra Prisma y Postgres de verdad. Hace falta: los conceptos viven en JSON y se buscan con SQL.
// SIN BASE: las dos piezas puras (cómo se lee un teléfono y un número de parte tecleados).
//
// ── LO QUE ESTE TEST NO DICE ── No mira la pantalla (`globalSearch.js`).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const URL_BANCO = process.env.LIBRO_PG_URL || '';
if (URL_BANCO) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO;
}
const CON_BASE = URL_BANCO !== '';

const { prisma } = await import('../dist/core/db/prisma.js');
after(async () => { if (CON_BASE) await prisma.$disconnect(); });

// El catálogo juzga SIN base: cada mutación nombra un caso que corre sin ella. El caso con base también cae con las cuatro del recorte y del móvil.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/search/app/routes/search.routes.ts',
    de: 'AND: soloSusTrabajos,',
    a: 'AND: undefined,',
    cae: 'SCRUM-2027 · 🔴 las consultas de trabajos, partes y gastos llevan el recorte del Técnico, el admin no lleva ninguno, y el móvil se pregunta en su columna', // sin el recorte, el Técnico encuentra los trabajos de sus compañeros
  },
  {
    fichero: 'src/modules/search/app/routes/search.routes.ts',
    de: 'AND: soloSusPartes,',
    a: 'AND: undefined,',
    cae: 'SCRUM-2027 · 🔴 las consultas de trabajos, partes y gastos llevan el recorte del Técnico, el admin no lleva ninguno, y el móvil se pregunta en su columna', // sin el recorte, el Técnico encuentra los partes de sus compañeros
  },
  {
    fichero: 'src/modules/search/app/routes/search.routes.ts',
    de: 'AND: soloSusGastos,',
    a: 'AND: undefined,',
    cae: 'SCRUM-2027 · 🔴 las consultas de trabajos, partes y gastos llevan el recorte del Técnico, el admin no lleva ninguno, y el móvil se pregunta en su columna', // sin el recorte, el Técnico encuentra los gastos de sus compañeros, con su importe
  },
  {
    fichero: 'src/modules/search/domain/terminoBuscado.ts',
    de: "{ mobile: { contains: trozo, mode: 'insensitive' as const } },",
    a: "{ phone: { contains: trozo, mode: 'insensitive' as const } },",
    cae: 'SCRUM-2027 · 🔴 las consultas de trabajos, partes y gastos llevan el recorte del Técnico, el admin no lleva ninguno, y el móvil se pregunta en su columna', // el móvil del cliente vuelve a no encontrarse
  },
  {
    fichero: 'src/modules/search/domain/terminoBuscado.ts',
    de: 'if (tanda.length < TANDA_PARTES) return encontrados;',
    a: 'return encontrados;',
    cae: 'SCRUM-2027 · los partes se leen por tandas: salen todos los que casan, del más reciente al más antiguo, y como mucho 5000', // sólo se mira la primera tanda: los partes antiguos dejan de encontrarse
  },
  {
    fichero: 'src/modules/search/domain/terminoBuscado.ts',
    de: 'if (casa && encontrados.push(id) === MAX_IDS) return encontrados;',
    a: 'if (casa) encontrados.push(id);',
    cae: 'SCRUM-2027 · los partes se leen por tandas: salen todos los que casan, del más reciente al más antiguo, y como mucho 5000', // sin tope, la lista de ids puede pasar de lo que Postgres admite
  },
];

const pedir = (port, token, q) => new Promise((ok, mal) => {
  http.get({ host: '127.0.0.1', port, path: `/admin/search?q=${encodeURIComponent(q)}`, headers: { cookie: `pf_session=${token}` }, agent: false }, (r) => {
    let s = '';
    r.setEncoding('utf8');
    r.on('data', (t) => { s += t; });
    r.on('end', () => { try { ok({ status: r.statusCode, cuerpo: JSON.parse(s) }); } catch (e) { mal(e); } });
  }).on('error', mal);
});
const ids = (filas) => (filas ?? []).map((f) => f.id).sort((a, b) => a - b);

test('SCRUM-2027 · un teléfono tecleado se lee sin separadores y con o sin el 34; lo que no es teléfono, no', async () => {
  const { trozosDeTelefono } = (await import('../dist/modules/search/domain/terminoBuscado.js')).default;
  assert.deepEqual(trozosDeTelefono('012 345 678'), ['012 345 678', '012345678']);
  assert.deepEqual(trozosDeTelefono('+34 012-345-678'), ['+34 012-345-678', '34012345678', '012345678']);
  assert.deepEqual(trozosDeTelefono('0034012345678'), ['0034012345678', '34012345678', '012345678']);
  assert.deepEqual(trozosDeTelefono('012345678'), ['012345678']);
  assert.deepEqual(trozosDeTelefono('Ana 12'), ['Ana 12'], 'un nombre con cifras no es un teléfono');
  assert.deepEqual(trozosDeTelefono('--'), ['--'], 'sin cifras no puede quedar un trozo vacío: casaría con todos');
});

test('SCRUM-2027 · «PT-020» es la forma corta de «PT-2026-020»', async () => {
  const { finDelNumeroDeParte } = (await import('../dist/modules/search/domain/terminoBuscado.js')).default;
  assert.equal(finDelNumeroDeParte('PT-020'), '-020');
  assert.equal(finDelNumeroDeParte('pt 20'), '-020');
  assert.equal(finDelNumeroDeParte('PT-1234'), '-1234');
  assert.equal(finDelNumeroDeParte('PT-2026-020'), null, 'el número entero ya lo encuentra el `contains`');
  assert.equal(finDelNumeroDeParte('puerta'), null);
});

test('SCRUM-2027 · los partes se leen por tandas: salen todos los que casan, del más reciente al más antiguo, y como mucho 5000', async () => {
  const { partesPorConcepto } = (await import('../dist/modules/search/domain/terminoBuscado.js')).default;
  // Doble de la tabla: 12.000 partes; los de id par llevan cemento.
  const tabla = Array.from({ length: 12000 }, (_, i) => ({
    id: i + 1, lineas: [{ descripcion: 'Mano de obra', precioUnitario: 7731 }, { descripcion: (i + 1) % 2 ? 'Yeso' : 'Saco de CEMENTO' }],
  })).reverse();
  let desde = 0;
  const original = prisma.parteTrabajo.findMany;
  prisma.parteTrabajo.findMany = async ({ where, orderBy, take }) => {
    assert.equal(where.merchantId, 7, '🔴 una tanda se lee sin el negocio (regla 2)');
    assert.deepEqual(orderBy, { id: 'desc' });
    return tabla.filter((p) => p.id > desde && (where.id.lt === undefined || p.id < where.id.lt)).slice(0, take);
  };
  try {
    const pares = (de) => tabla.map((p) => p.id).filter((id) => id % 2 === 0 && id > de);
    assert.deepEqual(await partesPorConcepto(7, 'cemento'), pares(2000), '🔴 con más de 5000 que casan, no salen los 5000 más recientes');
    desde = 9000;
    assert.deepEqual(await partesPorConcepto(7, 'Cemento'), pares(9000), '🔴 faltan partes de las tandas siguientes');
    assert.deepEqual(await partesPorConcepto(7, '7731'), [], '🔴 un precio no es un concepto');
    desde = 12000;
    assert.deepEqual(await partesPorConcepto(7, 'cemento'), []);
  } finally {
    prisma.parteTrabajo.findMany = original;
  }
});

test('SCRUM-2027 · 🔴 las consultas de trabajos, partes y gastos llevan el recorte del Técnico, el admin no lleva ninguno, y el móvil se pregunta en su columna', async () => {
  const router = (await import('../dist/modules/search/app/routes/search.routes.js')).default.default;
  const ruta = router.stack.find((l) => l.route?.path === '/' && l.route.methods.get)?.route;
  assert.ok(ruta, '🔴 CIEGO: no encuentro GET / en el router de la búsqueda');
  const TABLAS = ['customer', 'quote', 'invoice', 'job', 'parteTrabajo', 'expense', 'albaran', 'albaranLineaFacturada'];

  /** Las consultas que hace la ruta para esa sesión. La Técnica 5 tiene un trabajo, el 900, abierto por el presupuesto 101. */
  const consultasDe = async (sesion) => {
    const consultas = [];
    const originales = TABLAS.map((t) => prisma[t].findMany);
    const [sql, negocio] = [prisma.$queryRaw, prisma.merchant.findUnique];
    prisma.$queryRaw = async () => [];
    prisma.merchant.findUnique = async () => ({ timezone: null });
    for (const t of TABLAS) {
      prisma[t].findMany = async ({ where, take }) => {
        consultas.push({ tabla: t, where });
        return t === 'job' && take === undefined ? [{ id: 900, quoteId: 101 }] : []; // sin `take`: las puertas leen SUS trabajos
      };
    }
    let estado = 200;
    const res = { status(c) { estado = c; return res; }, json() { return res; } };
    try {
      await ruta.stack[ruta.stack.length - 1].handle(reqDeSesion({ merchantId: 7, query: { q: '012 345 678' }, ...sesion }), res);
    } finally {
      TABLAS.forEach((t, i) => { prisma[t].findMany = originales[i]; });
      prisma.$queryRaw = sql;
      prisma.merchant.findUnique = negocio;
    }
    assert.equal(estado, 200);
    for (const c of consultas) assert.equal(c.where.merchantId, 7, `🔴 una consulta de ${c.tabla} sin el negocio (regla 2)`);
    // La que da los resultados de un grupo es la que declara `AND`, valga lo que valga.
    const and = (t) => {
      const suyas = consultas.filter((c) => c.tabla === t && 'AND' in c.where);
      assert.equal(suyas.length, 1, `🔴 CIEGO: ${suyas.length} consultas de resultados en ${t}`);
      return suyas[0].where.AND;
    };
    return { and, clientes: consultas.filter((c) => c.tabla === 'customer') };
  };

  const tecnica = await consultasDe({ rol: 'tecnico', teamMemberId: 5 });
  assert.deepEqual(tecnica.and('job'), [{ OR: [{ operarioId: 5 }, { assignedUserId: 5 }, { assignees: { some: { teamMemberId: 5 } } }] }], '🔴 la Técnica encuentra trabajos de sus compañeros');
  assert.deepEqual(tecnica.and('parteTrabajo'), [{ jobId: { in: [900] } }], '🔴 la Técnica encuentra partes de sus compañeros');
  assert.deepEqual(tecnica.and('expense'), [{ OR: [{ jobId: { in: [900] } }, { quoteId: { in: [101] } }, { quote: { jobId: { in: [900] } } }] }], '🔴 la Técnica encuentra gastos de sus compañeros, con su importe');

  const admin = await consultasDe({ rol: 'admin', teamMemberId: null });
  for (const t of ['job', 'parteTrabajo', 'expense']) assert.equal(admin.and(t), undefined, `🔴 al admin se le recortan los resultados de ${t}`);
  assert.equal(admin.clientes.length, 2, 'población: los clientes que salen y los que dan sus trabajos y partes');
  for (const { where } of admin.clientes) {
    assert.ok(where.OR.some((o) => o.mobile?.contains === '012345678'), '🔴 el móvil del cliente no se busca');
  }
});

test('SCRUM-2027 · 🔴 CON BASE: el admin encuentra por concepto, parte, gasto, trabajo y teléfono; el Técnico, sólo lo de sus obras; otro negocio, nada', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { app } = await import('../dist/app.js');
  const sello = Date.now();
  const nuevoNegocio = (n, fn) => withMerchant(prisma, { name: `QA SCRUM-2027 ${n}`, email: `qa-2027-${n}-${sello}@test.local` }, fn);

  await nuevoNegocio('uno', (m) => nuevoNegocio('otro', async (otro) => {
    const merchantId = m.id;
    const miembro = (mid, name, role) => prisma.teamMember.create({
      data: { merchantId: mid, name, email: `qa2027-${name.toLowerCase()}-${sello}@test.local`, role, status: 'active' },
    });
    const ana = await miembro(merchantId, 'Ana', 'tecnico');
    const blas = await miembro(merchantId, 'Blas', 'tecnico');
    const jefa = await miembro(merchantId, 'Jefa', 'admin');
    const ajena = await miembro(otro.id, 'Ajena', 'admin');

    // Dos obras iguales palabra por palabra: una de Ana y otra de Blas.
    let n = 0;
    const obra = async (operario, movil) => {
      n += 1;
      const c = await prisma.customer.create({ data: { merchantId, name: `Clienta ${operario.name} Lopezosa`, mobile: movil } });
      const q = await prisma.quote.create({ data: {
        merchantId, customerId: c.id, total: '900', currency: 'EUR', quoteNumber: n, status: 'accepted', teamMemberId: operario.id,
        lines: [{ concept: '1. BAÑO' }, { concept: 'Desmontaje de bañera antigua', qty: 1, price: 7731 }],
        tiers: [{ lines: [{ concept: 'Alicatado porcelánico', qty: 1, price: 10 }] }],
      } });
      const j = await prisma.job.create({ data: {
        merchantId, customerId: c.id, quoteId: q.id, operarioId: operario.id,
        titulo: 'Reforma del aseo', queHayQueHacer: 'Cambiar la mampara', notes: 'Ojo: moroso',
      } });
      const p = await prisma.parteTrabajo.create({ data: {
        merchantId, jobId: j.id, customerId: c.id, numero: `PT-2026-0${19 + n}`, fecha: new Date('2026-12-11T10:00:00Z'),
        lineas: [{ bloque: 'material', unds: 2, descripcion: 'Saco de cemento cola', precioUnitario: 7731 }],
      } });
      const g = await prisma.expense.create({ data: { merchantId, jobId: j.id, concept: 'Plato de ducha 120x80', amount: '120' } });
      // El histórico: sin `jobId`, colgado del presupuesto.
      const gViejo = await prisma.expense.create({ data: { merchantId, quoteId: q.id, concept: 'Plato de ducha viejo', amount: '80' } });
      return { c, q, j, p, g, gViejo };
    };
    const deAna = await obra(ana, '34012345678');
    const deBlas = await obra(blas, '34087654321');
    const gSuelto = await prisma.expense.create({ data: { merchantId, concept: 'Plato de ducha suelto', amount: '5' } });

    const sesionDe = async (mid, teamMemberId) => {
      const token = crypto.randomBytes(32).toString('hex');
      await prisma.authSession.create({ data: { merchantId: mid, teamMemberId, token, type: 'session', expiresAt: new Date(Date.now() + 3600e3) } });
      return token;
    };
    const server = http.createServer(app).listen(0);
    await new Promise((r) => server.once('listening', r));
    try {
      const { port } = server.address();
      const [tAna, tJefa, tOtro] = [await sesionDe(merchantId, ana.id), await sesionDe(merchantId, jefa.id), await sesionDe(otro.id, ajena.id)];
      const buscar = async (token, q) => {
        const r = await pedir(port, token, q);
        assert.equal(r.status, 200, `«${q}» contestó ${r.status}`);
        return r.cuerpo;
      };

      // [lo que se teclea, el grupo, lo de Ana, lo de Blas, lo que sólo ve la jefa]
      const casos = [
        ['bañera', 'quotes', [deAna.q], [deBlas.q], []],
        ['BAÑERA', 'quotes', [deAna.q], [deBlas.q], []],
        ['alicatado', 'quotes', [deAna.q], [deBlas.q], []],
        ['aseo', 'jobs', [deAna.j], [deBlas.j], []],
        ['mampara', 'jobs', [deAna.j], [deBlas.j], []],
        ['bañera', 'jobs', [deAna.j], [deBlas.j], []],
        ['Lopezosa', 'jobs', [deAna.j], [deBlas.j], []],
        ['PT-2026-02', 'partes', [deAna.p], [deBlas.p], []],
        ['cemento', 'partes', [deAna.p], [deBlas.p], []],
        ['Lopezosa', 'partes', [deAna.p], [deBlas.p], []],
        ['plato de ducha', 'expenses', [deAna.g, deAna.gViejo], [deBlas.g, deBlas.gViejo], [gSuelto]],
      ];
      for (const [q, grupo, suyo, ajeno, soloJefa] of casos) {
        assert.deepEqual(ids((await buscar(tJefa, q))[grupo]), ids([...suyo, ...ajeno, ...soloJefa]), `🔴 el admin busca «${q}» y no encuentra sus ${grupo}`);
        assert.deepEqual(ids((await buscar(tAna, q))[grupo]), ids(suyo), `🔴 la Técnica busca «${q}» y en ${grupo} no sale exactamente lo de SUS obras`);
        assert.deepEqual(ids((await buscar(tOtro, q))[grupo]), [], `🔴 «${q}» le enseña a OTRO negocio ${grupo} que no son suyos (regla 2)`);
      }

      // Un solo documento, por su número, entero y corto.
      for (const q of ['PT-2026-021', 'PT-021', 'pt-21']) {
        assert.deepEqual(ids((await buscar(tJefa, q)).partes), [deBlas.p.id], `🔴 «${q}» no encuentra ese parte`);
        assert.deepEqual(ids((await buscar(tAna, q)).partes), [], `🔴 «${q}» le enseña a la Técnica el parte de su compañero`);
      }

      // El teléfono: como lo escribe cada uno. Y con él, el trabajo de esa clienta.
      for (const q of ['34012345678', '012345678', '012 345 678', '+34 012 34 56 78']) {
        const r = await buscar(tJefa, q);
        assert.deepEqual(ids(r.customers), [deAna.c.id], `🔴 «${q}» no encuentra a la clienta por su móvil`);
        assert.equal(r.customers[0].phone, '34012345678', '🔴 la fila no enseña el número por el que se ha encontrado');
        assert.deepEqual(ids(r.jobs), [deAna.j.id], `🔴 «${q}» no encuentra el trabajo de esa clienta`);
        assert.deepEqual(ids((await buscar(tOtro, q)).customers), []);
      }

      // Un precio no es un concepto, y las notas del jefe no se delatan por el buscador (SCRUM-1662).
      for (const [t, q] of [[tJefa, '7731'], [tAna, '7731'], [tAna, 'moroso'], [tJefa, '100%']]) {
        const r = await buscar(t, q);
        assert.deepEqual([r.quotes, r.jobs, r.partes, r.expenses], [[], [], [], []], `🔴 «${q}» encuentra algo que no debería`);
      }

      // Lo que viaja: ni notas ni dinero del trabajo; el gasto lleva el trabajo al que ir.
      const r = await buscar(tAna, 'aseo');
      assert.deepEqual(Object.keys(r.jobs[0]).sort(), ['customer', 'id', 'status', 'titulo']);
      const { expenses } = await buscar(tAna, 'plato de ducha');
      assert.deepEqual(expenses.map((e) => e.jobId), [deAna.j.id, deAna.j.id], '🔴 el gasto (también el histórico, por su presupuesto) no dice a qué trabajo ir');
      assert.deepEqual(Object.keys(expenses[0]).sort(), ['amount', 'concept', 'currency', 'date', 'id', 'jobId']);
      assert.deepEqual(await buscar(tJefa, 'a'), { customers: [], quotes: [], invoices: [], jobs: [], partes: [], expenses: [] });
    } finally {
      await new Promise((r) => server.close(r));
    }
  }));
});
