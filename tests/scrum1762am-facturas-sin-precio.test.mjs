// SCRUM-1762am · EL OPERARIO VE SUS FACTURAS SIN PRECIO Y SIN PDF (fundador, 27-dic-2026, SCRUM-1656; propuesta en
// SCRUM-1762 c.25191). Número, fecha, cliente, conceptos y cantidades; y también las de los presupuestos que tiene
// asignados y sus revisiones. El administrador recibe lo de siempre.
//
// Se mira LA RESPUESTA EN CRUDO, el texto que sale por la red, y no los campos que pinta la pantalla: un importe que
// viaja y no se pinta sigue estando al alcance. Los importes sembrados son cifras que no salen de ningún otro sitio.
//
// ⚠️ Los casos con base piden el banco DESECHABLE (`LIBRO_PG_URL`: loopback y nombre acabado en `_test`). Los de abajo
// corren siempre: el meta-guard no tiene Postgres, y a ellos apunta el catálogo.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const RUTAS = 'src/modules/system/app/routes/';
const LISTA_CERRADA = 'src/core/documentos/facturaParaElRol.ts';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // El total vuelve a viajar en todas las bocas a la vez.
    fichero: 'src/core/documentos/facturaParaElRol.ts',
    de: "anulada: f.status === 'annulled' };",
    a: "anulada: f.status === 'annulled', total: f.total };",
    cae: 'SCRUM-1762am · 🔴 la lista de lo que sale es cerrada',
  },
  { // El precio de cada línea.
    fichero: 'src/core/documentos/facturaParaElRol.ts',
    de: '{ concept: l.concept, qty: l.qty }',
    a: '{ ...l }',
    cae: 'SCRUM-1762am · 🔴 la lista de lo que sale es cerrada',
  },
  { // El descuento sale como un trabajo más.
    fichero: 'src/core/documentos/facturaParaElRol.ts',
    de: "if (concepto === 'Descuento global') return true;",
    a: '',
    cae: 'SCRUM-1762am · 🔴 la lista de lo que sale es cerrada',
  },
  { // En la rectificativa, lo que restaba suma: sin darle la vuelta, el descuento sale como trabajo.
    fichero: 'src/core/documentos/facturaParaElRol.ts',
    de: 'Number(l.price) * (esRectificativa ? -1 : 1) > 0',
    a: 'Number(l.price) > 0',
    cae: 'SCRUM-1762am · 🔴 de las líneas que solo restan dinero no sale ninguna',
  },
  { // Y mirando solo el texto, desaparece la que alguien escribió a mano.
    fichero: 'src/core/documentos/facturaParaElRol.ts',
    de: 'if (suma) return false;',
    a: '',
    cae: 'SCRUM-1762am · 🔴 de las líneas que solo restan dinero no sale ninguna',
  },
  { // El número de la original, en el concepto de su rectificativa.
    fichero: 'src/core/documentos/facturaParaElRol.ts',
    de: "if (esRectificativa && concepto.startsWith('Rectificación de la factura ')) return true;",
    a: '',
    cae: 'SCRUM-1762am · 🔴 de las líneas que solo restan dinero no sale ninguna',
  },
  { // El estado tal cual: dice también si está cobrada.
    fichero: 'src/core/documentos/facturaParaElRol.ts',
    de: "anulada: f.status === 'annulled'",
    a: 'anulada: f.status',
    cae: 'SCRUM-1762am · 🔴 dice qué documento es y si está anulada, y nada del cobro',
  },
  { // La rectificativa vuelve a parecer otro trabajo.
    fichero: 'src/core/documentos/facturaParaElRol.ts',
    de: "if (f.type === 'R1') return 'rectificativa';",
    a: '',
    cae: 'SCRUM-1762am · 🔴 dice qué documento es y si está anulada, y nada del cobro',
  },
  { // La lista de facturas, entera para todos.
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: 'res.json(veEconomiaDelNegocio(req.userRole) ? invoices : invoices.map(facturaDeListaSinDinero));',
    a: 'res.json(invoices);',
    cae: 'SCRUM-1762am · 🔴 cada boca pasa por la lista cerrada',
  },
  { // El PDF, abierto por URL.
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: "router.get('/:id/pdf', requireRole('admin'), ",
    a: "router.get('/:id/pdf', ",
    cae: 'SCRUM-1762am · 🔴 el PDF es del administrador',
  },
  { // La ficha pintaría «0,00 €» donde no hay importe.
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: 'const sinDinero = invoice.total === undefined;',
    a: 'const sinDinero = false;',
    cae: 'SCRUM-1762am · 🔴 las pantallas del operario',
  },
  {
    fichero: 'public/dashboard/js/invoicesView.js',
    de: 'if (traidas.some((f) => f.total === undefined)) quitarElDinero();',
    a: '',
    cae: 'SCRUM-1762am · la pantalla obedece a lo que manda el servidor, no al rol',
  },
  { // Y al administrador no se le quita nada.
    fichero: 'public/dashboard/js/invoicesView.js',
    de: 'if (restringido) quitarElDinero();',
    a: 'quitarElDinero();',
    cae: 'SCRUM-1762am · CONTROL: el administrador ve los importes en las mismas pantallas',
  },
];

const URL_BANCO = process.env.LIBRO_PG_URL || '';
if (URL_BANCO) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO;
}
const SALTO = { skip: URL_BANCO === '' && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' };
after(async () => {
  if (!URL_BANCO) return;
  const { prisma } = await import('../dist/core/db/prisma.js');
  await prisma.$disconnect();
});

const leer = (ruta) => fs.readFileSync(path.join(RAIZ, ruta), 'utf8');

// ── LA LISTA CERRADA, leída del `.ts` ────────────────────────────────────────────────────────────

/** El módulo de verdad, compilado aquí: así lo caza el meta-guard, que no compila `dist/`. */
function listaCerrada() {
  const m = { exports: {} };
  vm.runInNewContext(ts.transpileModule(leer(LISTA_CERRADA), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { module: m, exports: m.exports });
  return m.exports;
}
const plano = (v) => JSON.parse(JSON.stringify(v)); // lo que viaja: un `undefined` no cruza la red

const LINEAS = [
  { concept: 'BAÑO', apartado: true, price: 0, qty: 0 },
  { concept: 'Alicatado', qty: 12, price: 4321.09, tax: 0.21, coste: 7, descuento: { tipo: 'percent', valor: 10 } },
  { concept: 'Descuento global', qty: 1, price: -4321.09, tax: 0.21 },
  { concept: 'Menos anticipo facturado F-1 (2026-12-01) — IVA 21 %', qty: 1, price: -4321.09, tax: 0.21 },
];
const VISIBLES = [{ concept: 'BAÑO', apartado: true }, { concept: 'Alicatado', qty: 12 }];

test('SCRUM-1762am · 🔴 la lista de lo que sale es cerrada: una columna nueva de la factura nace tapada', () => {
  const { facturaEnUnaFila, facturaDeListaSinDinero, facturaDeFichaSinDinero } = listaCerrada();
  const f = {
    id: 5, number: 'F-5', createdAt: 'AYER', customerName: 'Pepa', customerPhone: '600', customerEmail: 'p@x.test',
    customer: { id: 9, name: 'Pepa', phone: '600', email: 'p@x.test', totalDebido: 7654.32 }, demo: true, asignados: [{ id: 1, name: 'Ana' }], lines: LINEAS,
    total: 7654.32, currency: 'EUR', status: 'paid', paidAt: 'HOY', dueDate: 'MAÑANA', qrData: 'importe=7654.32', payToken: 'tok', pdfUrl: 'x', retencion: 15, quote: { total: 7654.32 }, columnaDeMañana: 7654.32,
  };
  const fila = { id: 5, number: 'F-5', createdAt: 'AYER', documento: 'factura', anulada: false };
  const lista = { ...fila, customerName: 'Pepa', customerPhone: '600', customerEmail: 'p@x.test', customer: { id: 9, name: 'Pepa', phone: '600', email: 'p@x.test' } };
  assert.deepEqual(plano(facturaEnUnaFila(f)), fila);
  assert.deepEqual(plano(facturaDeListaSinDinero(f)), lista);
  assert.deepEqual(plano(facturaDeFichaSinDinero(f)), { ...lista, demo: true, asignados: [{ id: 1, name: 'Ana' }], lines: VISIBLES });
  assert.deepEqual(plano(facturaDeFichaSinDinero({ ...f, lines: null, customer: null }).lines), []);
});

/** Las líneas de la rectificativa, como las escribe `POST /:id/rectify`: el precio del revés y la cantidad igual. */
const delReves = (lineas) => lineas.map((l) => ({ ...l, price: -(Number(l.price) || 0) }));

test('SCRUM-1762am · 🔴 de las líneas que solo restan dinero no sale ninguna, y las escritas a mano se quedan', () => {
  const { facturaDeFichaSinDinero } = listaCerrada();
  const salen = (type, lines) => plano(facturaDeFichaSinDinero({ type, lines }).lines);
  // SUELO: es lo que escribe la rectificación de verdad.
  assert.match(ruta('invoicesAdmin.routes.ts', '/:id/rectify', 'post').texto, /\{ \.\.\.l, price: -\(Number\(l\.price\) \|\| 0\) \}[\s\S]*concept: `Rectificación de la factura \$\{original\.number\}`/, '🔴 CIEGO: la rectificativa ya no se escribe así');
  assert.deepEqual([salen('F1', LINEAS), salen('R1', delReves(LINEAS))], [VISIBLES, VISIBLES]);
  // Escritas a mano: suman, o no llevan número y fecha de factura.
  const aMano = [{ concept: 'Descuento global', qty: 1, price: 30, tax: 0.21 }, { concept: 'Menos anticipo facturado por error', qty: 2, price: -30, tax: 0.21 }];
  const visibles = aMano.map(({ concept, qty }) => ({ concept, qty }));
  assert.deepEqual([salen('F1', aMano), salen('R1', delReves(aMano))], [visibles, visibles]);
  // Límite declarado: a mano y restando, «Descuento global» es igual a la de YaQu.
  assert.deepEqual(salen('F1', [{ concept: 'Descuento global', qty: 1, price: -30, tax: 0.21 }]), []);
  // La de una factura sin líneas: solo el total y el número de la original.
  assert.deepEqual(salen('R1', [{ concept: 'Rectificación de la factura F-1', qty: 1, price: -4321.09, tax: 0 }]), []);
});

test('SCRUM-1762am · 🔴 dice qué documento es y si está anulada, y nada del cobro', () => {
  const { facturaEnUnaFila } = listaCerrada();
  const dice = (f) => { const { documento, anulada } = plano(facturaEnUnaFila({ number: 'F-1', type: 'F1', status: 'paid', ...f })); return [documento, anulada]; };
  assert.deepEqual(dice({ type: 'R1' }), ['rectificativa', false]);
  assert.deepEqual([dice({ type: 'JUST' }), dice({ number: 'J-0001' })], [['justificante', false], ['justificante', false]]);
  assert.deepEqual(dice({ status: 'annulled' }), ['factura', true]);
  // Cobrada, por cobrar o vencida: la misma respuesta.
  for (const status of ['paid', 'pending', 'expired', 'uno_nuevo', undefined]) assert.deepEqual(dice({ status }), ['factura', false], String(status));
});

/** El texto de `router.<metodo>('<ruta>', …)`: por AST, para que un comentario no cuente. */
function ruta(fichero, direccion, metodo = 'get') {
  const sf = ts.createSourceFile(fichero, leer(RUTAS + fichero), ts.ScriptTarget.Latest, true);
  let nodo = null;
  const visita = (n) => {
    if (ts.isCallExpression(n) && n.expression.getText(sf) === `router.${metodo}` && n.arguments[0]?.text === direccion) nodo = n;
    ts.forEachChild(n, visita);
  };
  visita(sf);
  assert.ok(nodo, `🔴 CIEGO: no encuentro router.${metodo}('${direccion}') en ${fichero}`);
  return { argumentos: nodo.arguments.map((a) => a.getText(sf)), texto: ts.createPrinter({ removeComments: true }).printNode(ts.EmitHint.Unspecified, nodo, sf) };
}

test('SCRUM-1762am · 🔴 cada boca pasa por la lista cerrada', () => {
  assert.match(ruta('invoicesAdmin.routes.ts', '/').texto, /res\.json\(veEconomiaDelNegocio\(req\.userRole\) \? invoices : invoices\.map\(facturaDeListaSinDinero\)\)/, 'la lista');
  assert.match(ruta('invoicesAdmin.routes.ts', '/:id').texto, /veEconomiaDelNegocio\(req\.userRole\) \? cuerpo : facturaDeFichaSinDinero\(/, 'la ficha');
  assert.match(ruta('customersAdmin.routes.ts', '/:id/detail').texto, /invoices: sinDinero \? invoices\.map\(facturaEnUnaFila\) : invoices/, 'la ficha del cliente');
  assert.match(leer('src/modules/search/app/routes/search.routes.ts'), /soloLoSuyo \? facturaEnUnaFila\(resto\) : resto/, 'el buscador');
});

test('SCRUM-1762am · 🔴 el PDF es del administrador', () => {
  assert.equal(ruta('invoicesAdmin.routes.ts', '/:id/pdf').argumentos[1], "requireRole('admin')");
});

// ── LAS PANTALLAS ────────────────────────────────────────────────────────────────────────────────

const DIA = '2026-09-20T10:00:00.000Z';
const CLIENTE = { id: 1, name: 'ZZCLIENTE', phone: '34000000001', email: 'zz@ejemplo.test' };
const ENTERA = {
  id: 1, number: 'F-0001', createdAt: DIA, customerName: 'ZZCLIENTE', customerPhone: null, customerEmail: null, customer: CLIENTE, demo: false, asignados: [], lines: LINEAS,
  total: '7654.32', currency: 'EUR', status: 'paid', paidAt: DIA, paidVia: 'bizum', type: 'F1', tags: null, pdfUrl: 'x', vale: true,
};

/** La lista y la ficha de una factura, con lo que el servidor manda (`conDinero`) y el rol que sabe el panel. */
async function pantalla(vista, rol, conDinero, ...argumentos) {
  const { facturaDeListaSinDinero, facturaDeFichaSinDinero } = listaCerrada();
  const datos = (u) => {
    const url = String(u);
    if (/\/admin\/invoices\/1$/.test(url)) return conDinero ? ENTERA : plano(facturaDeFichaSinDinero(ENTERA));
    if (/\/admin\/invoices(\?|$)/.test(url)) return conDinero ? [ENTERA] : [plano(facturaDeListaSinDinero(ENTERA))];
    return [];
  };
  const banco = cargarDashboard(RAIZ, { rol, datos });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.location.hash = '#invoice-detail/1';
  const r = await pintarVista(banco, vista, ...argumentos);
  assert.equal(r.error, null, `🔴 CIEGO: ${vista} revienta: ${r.error && r.error.message}`);
  const nodos = todos(r.contenedor);
  return {
    nodos, columnas: nodos.filter((n) => n.tagName === 'TH').map((n) => String(n.textContent).trim()),
    // Lo que se lee o se oye, nodo a nodo.
    dicho: nodos.flatMap((n) => [n.hijos.length ? '' : n.textContent, n.title, n.getAttribute && n.getAttribute('aria-label')]).filter(Boolean).map(String),
  };
}
const DINERO = /€|EUR|7\.?654|4\.?321/;
const COBRO = /cobrad[oa]|por cobrar|pagad[oa]|pendiente|vencid|anulad|bizum/i;
const ACCIONES = /PDF|CSV|Descargar|Enviar|Rectific|Anular|Nueva factura/i;

async function sinDineroEnPantalla(rol) {
  const lista = await pantalla('renderInvoicesView', rol, false);
  assert.ok(lista.dicho.some((t) => t.includes('F-0001')), '🔴 CIEGO: la lista no pinta la factura');
  assert.equal(lista.columnas.length, 4, `las columnas de la lista: ${lista.columnas.join(' | ')}`);
  const fila = lista.nodos.find((n) => n.tagName === 'TR' && n.hijos.some((h) => h.tagName === 'TD'));
  assert.equal(fila.hijos.length, 4, '🔴 la fila y la cabecera no tienen las mismas celdas');
  for (const r of [DINERO, /CSV|Nueva factura/i]) assert.deepEqual(lista.dicho.filter((t) => r.test(t)), [], `la lista: ${r}`);

  const ficha = await pantalla('renderInvoiceDetailView', rol, false, 1);
  assert.ok(ficha.dicho.some((t) => t.includes('Alicatado')), '🔴 CIEGO: la ficha no pinta los conceptos');
  assert.deepEqual(ficha.columnas, ['Concepto', 'Cant.']);
  for (const r of [DINERO, COBRO, ACCIONES]) assert.deepEqual(ficha.dicho.filter((t) => r.test(t)), [], `la ficha: ${r}`);
}

test('SCRUM-1762am · 🔴 las pantallas del operario: sin importe, sin estado de cobro, sin PDF y sin huecos', () => sinDineroEnPantalla('tecnico'));
test('SCRUM-1762am · 🔴 un rol que no se conoce ve lo mismo que el operario', () => sinDineroEnPantalla('contable'));

test('SCRUM-1762am · la pantalla obedece a lo que manda el servidor, no al rol', async () => {
  // El panel aún no sabe quién es: sin importe en la respuesta, no se inventa un «0,00 €».
  const lista = await pantalla('renderInvoicesView', null, false);
  assert.equal(lista.columnas.length, 4, `las columnas de la lista: ${lista.columnas.join(' | ')}`);
  assert.deepEqual(lista.dicho.filter((t) => DINERO.test(t)), []);
});

test('SCRUM-1762am · CONTROL: el administrador ve los importes en las mismas pantallas', async () => {
  const lista = await pantalla('renderInvoicesView', 'admin', true);
  assert.equal(lista.columnas.length, 9, `las columnas de la lista: ${lista.columnas.join(' | ')}`);
  for (const r of [/7\.654,32/, /CSV/]) assert.ok(lista.dicho.some((t) => r.test(t)), `la lista: ${r}`);
  const ficha = await pantalla('renderInvoiceDetailView', 'admin', true, 1);
  assert.deepEqual(ficha.columnas, ['Concepto', 'Cant.', 'Precio', 'IVA', 'Total']);
  for (const r of [/7\.654,32/, COBRO, /PDF/]) assert.ok(ficha.dicho.some((t) => r.test(t)), `la ficha: ${r}`);
});

// ── CON BASE · la app real, por HTTP ─────────────────────────────────────────────────────────────

const pedir = (port, token, direccion, method = 'GET') => new Promise((ok, mal) => {
  const req = http.request({ host: '127.0.0.1', port, path: direccion, method, headers: { cookie: `pf_session=${token}` }, agent: false }, (r) => {
    let crudo = ''; r.setEncoding('utf8');
    r.on('data', (t) => { crudo += t; });
    r.on('end', () => { let cuerpo = null; try { cuerpo = JSON.parse(crudo); } catch { /* no es JSON */ } ok({ status: r.statusCode, crudo, cuerpo }); });
  });
  req.on('error', mal);
  req.end();
});

/** Las claves de dinero o de cobro que hay en una factura, a cualquier profundidad. */
const PROHIBIDAS = /total|subtotal|price|precio|importe|amount|tax|iva|desc[ou]|retenc|currency|status|paid|due|vence|token|qr|pdf|charge|quote|stage|type|recti|coste|saldo|pend/i;
const clavesDe = (v) => (Array.isArray(v) ? v.flatMap(clavesDe) : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => [k, ...clavesDe(x)]) : []);

async function negocio(cuerpoDelCaso, ficha = {}) {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  await withMerchant(prisma, { name: 'QA SCRUM-1762am', email: `qa-1762am-${Date.now()}@test.local`, ...ficha }, async (merchant) => {
    const m = merchant.id;
    const miembro = (name, role) => prisma.teamMember.create({ data: { merchantId: m, name, email: `qa1762am-${name}-${Date.now()}@test.local`, role, status: 'active' } });
    const cliente = await prisma.customer.create({ data: { merchantId: m, name: 'Cliente QA 1762am' } });
    let n = 0;
    const presupuesto = (extra = {}) => prisma.quote.create({ data: { merchantId: m, customerId: cliente.id, total: '121', currency: 'EUR', lines: [], quoteNumber: ++n, status: 'accepted', ...extra } });
    const factura = (number, extra = {}) => prisma.invoice.create({
      data: {
        merchantId: m, customerId: cliente.id, number, total: '7654.32', currency: 'EUR', pdfUrl: 'PENDING_PDF', qrData: 'https://qr.test/?importe=7654.32', type: 'F1', vfEstado: 'no_aplica',
        status: 'paid', paidAt: new Date(), lines: LINEAS, ...extra,
      },
    });
    const server = http.createServer(app).listen(0);
    await new Promise((r) => server.once('listening', r));
    const port = server.address().port;
    const sesion = async (teamMemberId) => {
      const token = crypto.randomBytes(32).toString('hex');
      await prisma.authSession.create({ data: { merchantId: m, teamMemberId, token, type: 'session', expiresAt: new Date(Date.now() + 3600e3) } });
      return (direccion, metodo) => pedir(port, token, direccion, metodo);
    };
    try { await cuerpoDelCaso({ prisma, m, miembro, cliente, presupuesto, factura, sesion }); } finally {
      await new Promise((r) => server.close(r));
      for (const f of await prisma.invoice.findMany({ where: { merchantId: m }, select: { number: true } })) fs.rmSync(path.join(RAIZ, 'storage', 'invoices', `${m}-${f.number}.pdf`), { force: true });
    }
  });
}

test('SCRUM-1762am · 🔴 por cada boca, la respuesta en crudo no lleva ni un importe ni un estado de cobro', SALTO, () => negocio(async (e) => {
  const roles = [await e.miembro('Ana', 'tecnico'), await e.miembro('Rara', 'contable')];
  const q = await e.presupuesto({ asignados: { create: roles.map((p) => ({ teamMemberId: p.id })) } });
  const f = await e.factura('ZZ-PAGADA', { quoteId: q.id });
  await e.factura('ZZ-DEBE', { quoteId: q.id, status: 'pending', paidAt: null });
  const BOCAS = {
    lista: ['/admin/invoices', (c) => c],
    ficha: [`/admin/invoices/${f.id}`, (c) => [c]],
    cliente: [`/admin/customers/${e.cliente.id}/detail`, (c) => c.invoices],
    buscador: ['/admin/search?q=ZZ-', (c) => c.invoices],
  };
  const jefa = await e.sesion((await e.miembro('Jefa', 'admin')).id);
  for (const persona of roles) {
    const como = await e.sesion(persona.id);
    for (const [boca, [direccion, facturas]] of Object.entries(BOCAS)) {
      const donde = `${persona.role} · ${boca}`;
      const r = await como(direccion);
      assert.equal(r.status, 200, donde);
      const suyas = facturas(r.cuerpo);
      assert.deepEqual(suyas.map((x) => x.number).sort(), boca === 'ficha' ? ['ZZ-PAGADA'] : ['ZZ-DEBE', 'ZZ-PAGADA'], donde);
      for (const cifra of ['7654', '4321', 'qr.test']) assert.ok(!r.crudo.includes(cifra), `🔴 ${donde}: viaja «${cifra}»`);
      assert.deepEqual(clavesDe(suyas).filter((k) => PROHIBIDAS.test(k)), [], `🔴 ${donde}`);
      // Y las dos, la pagada y la que se debe, se distinguen solo por el número.
      if (boca !== 'ficha') assert.deepEqual(Object.keys(suyas[0]), Object.keys(suyas[1]), donde);
      // SUELO: por la misma boca, el administrador sí lee el importe.
      assert.ok((await jefa(direccion)).crudo.includes('7654'), `🔴 CIEGO: ${boca}: tampoco le llega al administrador`);
    }
    const ficha = (await como(`/admin/invoices/${f.id}`)).cuerpo;
    assert.deepEqual([ficha.number, ficha.lines], ['ZZ-PAGADA', VISIBLES], 'lo que sí ve: el número, los conceptos y las cantidades');
    const pdf = await como(`/admin/invoices/${f.id}/pdf`);
    assert.deepEqual([pdf.status, pdf.crudo.includes('%PDF')], [403, false], `🔴 ${persona.role} baja el PDF`);
  }
}));

test('SCRUM-1762am · 🔴 abre las facturas de sus presupuestos asignados y de sus revisiones, y ninguna otra', SALTO, () => negocio(async (e) => {
  const ana = await e.miembro('Ana', 'tecnico');
  const blas = await e.miembro('Blas', 'tecnico');
  const deAna = await e.presupuesto({ asignados: { create: [{ teamMemberId: ana.id }] } });
  const revision = await e.presupuesto({ quoteNumber: deAna.quoteNumber, seriesYear: deAna.seriesYear, revision: 1 });
  const deBlas = await e.presupuesto({ asignados: { create: [{ teamMemberId: blas.id }] } });
  const otroAnio = await e.presupuesto({ quoteNumber: deAna.quoteNumber, seriesYear: 2020, createdAt: new Date('2020-05-05T10:00:00Z') });
  const suyas = [await e.factura('ZZ-ASIGNADO', { quoteId: deAna.id }), await e.factura('ZZ-REVISION', { quoteId: revision.id })];
  const ajenas = [await e.factura('ZZ-DE-BLAS', { quoteId: deBlas.id }), await e.factura('ZZ-OTRO-ANIO', { quoteId: otroAnio.id }), await e.factura('ZZ-SUELTA')];
  const como = await e.sesion(ana.id);
  assert.deepEqual((await como('/admin/invoices')).cuerpo.map((f) => f.number).sort(), ['ZZ-ASIGNADO', 'ZZ-REVISION']);
  for (const f of suyas) assert.equal((await como(`/admin/invoices/${f.id}`)).status, 200, `🔴 no abre ${f.number}`);
  for (const f of ajenas) assert.equal((await como(`/admin/invoices/${f.id}`)).status, 404, `🔴 abre ${f.number}, que no es suya`);
}));

test('SCRUM-1762am · 🔴 abrir la factura de un presupuesto asignado no da el enlace del portal, que la enseña con su importe', SALTO, () => negocio(async (e) => {
  const ana = await e.miembro('Ana', 'tecnico');
  const como = await e.sesion(ana.id);
  const suya = await e.presupuesto({ teamMemberId: ana.id });
  const enlace = () => como(`/admin/customers/${e.cliente.id}/portal-url`);
  assert.equal((await enlace()).status, 200, '🔴 el que ya se llevaba (es la autora, y sin facturas) deja de llevárselo');
  // SCRUM-1762as · con una factura, aunque sea suya, el portal la enseña con su importe y su cobro.
  await e.factura('ZZ-AUTORA', { quoteId: suya.id });
  assert.equal((await enlace()).status, 404, '🔴 el portal se le da a la autora con una factura dentro');
  // El mismo cliente gana una factura de un presupuesto que solo tiene asignado: la abre, y el enlace se le cierra.
  const q = await e.presupuesto({ asignados: { create: [{ teamMemberId: ana.id }] } });
  const f = await e.factura('ZZ-ASIGNADO', { quoteId: q.id });
  assert.equal((await como(`/admin/invoices/${f.id}`)).status, 200);
  assert.equal((await enlace()).status, 404, '🔴 el portal se le da en un cliente más que antes');
  const ficha = (await como(`/admin/customers/${e.cliente.id}/detail`)).cuerpo.customer;
  assert.deepEqual([ficha.portalUrl, ficha.portalToken], [null, null], '🔴 la ficha del cliente le da el enlace');
}));

test('SCRUM-1762am · 🔴 la rectificativa que emite YaQu y la factura anulada se distinguen por cada boca, sin decir nada del cobro', SALTO, () => negocio(async (e) => {
  const ana = await e.miembro('Ana', 'tecnico');
  const q = await e.presupuesto({ asignados: { create: [{ teamMemberId: ana.id }] } });
  const vieja = await e.factura('ZZ-ORIGINAL', { quoteId: q.id });
  await e.factura('ZZ-ANULADA', { quoteId: q.id, status: 'annulled', paidAt: null });
  // La original sin líneas, que ella NO abre; su rectificativa sí, porque se la han asignado aparte.
  const ajena = await e.factura('ZZ-AJENA', { lines: [] });
  const jefa = await e.sesion((await e.miembro('Jefa', 'admin')).id);
  const emitida = await jefa(`/admin/invoices/${vieja.id}/rectify`, 'POST');
  assert.equal(emitida.status, 201, `🔴 CIEGO: no se rectifica: ${emitida.crudo}`);
  const r1 = emitida.cuerpo;
  const guardada = await e.prisma.invoice.findUnique({ where: { id: r1.id } });
  assert.deepEqual([guardada.type, guardada.status, guardada.lines[1].qty, guardada.lines[1].price], ['R1', 'paid', 12, -4321.09], '🔴 CIEGO: la rectificativa ya no se emite así');
  const suelta = (await jefa(`/admin/invoices/${ajena.id}/rectify`, 'POST')).cuerpo;
  await e.prisma.invoiceAssignee.create({ data: { invoiceId: suelta.id, teamMemberId: ana.id } });

  const como = await e.sesion(ana.id);
  const ESPERADO = { 'ZZ-ORIGINAL': ['factura', false], 'ZZ-ANULADA': ['factura', true], [r1.number]: ['rectificativa', false], [suelta.number]: ['rectificativa', false] };
  const BOCAS = { lista: ['/admin/invoices', (c) => c], cliente: [`/admin/customers/${e.cliente.id}/detail`, (c) => c.invoices], buscador: ['/admin/search?q=Cliente', (c) => c.invoices] };
  for (const [boca, [direccion, facturas]] of Object.entries(BOCAS)) {
    const suyas = facturas((await como(direccion)).cuerpo);
    assert.deepEqual(Object.fromEntries(suyas.map((f) => [f.number, [f.documento, f.anulada]])), ESPERADO, boca);
    assert.deepEqual(clavesDe(suyas).filter((k) => PROHIBIDAS.test(k)), [], `🔴 ${boca}`);
    // Al administrador no le llega ninguna clave nueva.
    assert.deepEqual(clavesDe(facturas((await jefa(direccion)).cuerpo)).filter((k) => k === 'documento' || k === 'anulada'), [], `🔴 ${boca}: administrador`);
  }
  const ficha = await como(`/admin/invoices/${r1.id}`);
  assert.deepEqual([ficha.cuerpo.documento, ficha.cuerpo.anulada, ficha.cuerpo.lines], ['rectificativa', false, VISIBLES]);
  for (const cifra of ['4321', 'ZZ-ORIGINAL']) assert.ok(!ficha.crudo.includes(cifra), `🔴 la ficha de la rectificativa dice «${cifra}»`);
  const aparte = await como(`/admin/invoices/${suelta.id}`);
  assert.deepEqual([(await como(`/admin/invoices/${ajena.id}`)).status, aparte.status, aparte.cuerpo.lines, aparte.crudo.includes('ZZ-AJENA')], [404, 200, [], false], '🔴 nombra una factura que no puede abrir');
}, { country: 'ES', taxId: 'B12345678', flags: { INVOICING_ES_ENABLED: true }, llevaLibrosPorSii: false }));
