// tests/scrum2169c-la-pregunta-del-albaran-ensena-el-movil.test.mjs — SCRUM-2169c
//
// 🔴 La pregunta de «Enviar para firmar» y «Enviar por WhatsApp» prometía «{nombre} · {móvil}» y en yaqu.app
// salía solo el nombre (SCRUM-2169 c.24600): `GET /admin/albaranes/:id` no mandaba el número. El test de 2169
// no lo vio porque escribía el móvil a mano en la respuesta. Aquí la respuesta la da la RUTA de verdad (`dist`,
// base doblada que proyecta el `select`) y la frase, la pieza de verdad de la pantalla.
//
// QUIÉN LO RECIBE: quien puede abrir ese albarán. Al técnico, el ajeno le da 404; y el número ya lo lee en la
// ficha del cliente (`GET /admin/customers/:id`, TECNICO_ALLOWED), que se comprueba aquí: si un día se la quitan,
// esto cae y hay que volver a decidir si el albarán puede seguir mandándolo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { reqDeSesion } from './_arnes-de-router.mjs';

const { prisma } = await import('../dist/core/db/prisma.js');
const deDist = async (ruta) => { const m = await import(ruta); return m.default?.default ?? m.default; };
const albaranes = await deDist('../dist/modules/jobs/app/routes/albaranes.routes.js');
const { TECNICO_ALLOWED } = await import('../dist/core/http/adminRouteDeclarations.js');
const { canalDeWhatsApp } = await import('../dist/core/contacto/canalDeWhatsApp.js');
const { numeroDeWhatsApp, fraseDeEnvio } = createRequire(import.meta.url)('../public/dashboard/js/confirmarEnvio.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts',
    busca: ', mobile: canalDeWhatsApp(cliente) || null',
    pon: '',
    porque: 'la ruta deja de mandar el número y la pregunta vuelve a decir solo el nombre' },
];

const MIO = 77;
const TECNICO = 5;
const MOVIL = '34000002169'; // rango imposible (SCRUM-262)
const FIJO = '34000002170';
const DIA = new Date('2026-12-01T10:00:00Z');
const ALBARAN = { id: 1, merchantId: MIO, jobId: 10, estado: 'emitido', numero: 'A-1', version: 1, lineas: [],
  modoValoracion: 'SIN_VALORAR', fecha: DIA, createdAt: DIA, updatedAt: DIA, customerName: 'Ana Ruiz',
  invoiceId: null, enviadoParaFirmaAt: null, firmaToken: null };
const proyecta = (fila, select) => (fila && select
  ? Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, fila[k]])) : fila);

/** Lo que contesta la ruta de verdad a esta sesión, con un cliente cuyos números se dicen aquí. */
async function detalle({ rol = 'admin', asignado = TECNICO, numeros = { phone: FIJO, mobile: MOVIL } } = {}) {
  const trabajo = { id: 10, merchantId: MIO, titulo: 'Baño', direccion: null, customerId: 3, quoteId: null,
    operarioId: asignado, assignedUserId: null, assignees: [] };
  const cliente = { id: 3, merchantId: MIO, name: 'Ana Ruiz', ...numeros };
  const dobles = [
    ['albaran', 'findFirst', async ({ where }) => (where.id === 1 && where.merchantId === MIO ? ALBARAN : null)],
    ['job', 'findFirst', async ({ where, select }) => (where.merchantId === MIO ? proyecta(trabajo, select) : null)],
    ['customer', 'findFirst', async ({ where, select }) => (where.id === 3 && where.merchantId === MIO ? proyecta(cliente, select) : null)],
    ['albaranLineaFacturada', 'findMany', async () => []],
    ['attachment', 'count', async () => 0],
  ];
  const antes = dobles.map(([m, f]) => prisma[m][f]);
  dobles.forEach(([m, f, doble]) => { prisma[m][f] = doble; });
  try {
    const capa = albaranes.stack.find((l) => l.route?.path === '/:id' && l.route.methods.get);
    assert.ok(capa, '🔴 CIEGO: no encuentro GET /:id en el router de albaranes');
    const r = { status: 200, data: undefined };
    const res = { status(s) { r.status = s; return res; }, json(j) { r.data = JSON.parse(JSON.stringify(j)); return res; } };
    await capa.route.stack.at(-1).handle(reqDeSesion({ rol, merchantId: MIO, teamMemberId: TECNICO, params: { id: '1' }, query: {} }), res);
    return r;
  } finally { dobles.forEach(([m, f], i) => { prisma[m][f] = antes[i]; }); }
}

/** La frase que pinta `albaranDetailView.js` (`confirmarA`) con lo que mandó la ruta. */
const pregunta = (cli) => fraseDeEnvio({ que: 'albaranAFirmar', canal: 'whatsapp', nombre: cli.name, contacto: numeroDeWhatsApp(cli) });

test('SCRUM-2169c · 🔴 con lo que manda la ruta, la pregunta dice el nombre Y el número', async () => {
  const { status, data } = await detalle();
  assert.equal(status, 200, '🔴 NO PUDE MIRAR: la ruta no respondió');
  assert.equal(pregunta(data.customer), `Vas a enviar el albarán para que lo firme por WhatsApp a Ana Ruiz · ${MOVIL}.`);
});

test('SCRUM-2169c · 🔴 el número que se enseña es AL QUE SALE, también si solo hay fijo', async () => {
  for (const numeros of [{ phone: FIJO, mobile: MOVIL }, { phone: FIJO, mobile: null }, { phone: FIJO, mobile: 'no tiene' }]) {
    const { data } = await detalle({ numeros });
    assert.equal(numeroDeWhatsApp(data.customer), canalDeWhatsApp(numeros), `🔴 con ${JSON.stringify(numeros)} se enseña un número y sale a otro`);
  }
});

test('SCRUM-2169c · solo viaja ese número: el fijo de quien tiene móvil no sale', async () => {
  const { data } = await detalle();
  assert.deepEqual(Object.keys(data.customer).sort(), ['id', 'mobile', 'name', 'puedeRecibirWhatsApp']);
  assert.equal(JSON.stringify(data).includes(FIJO), false);
});

test('SCRUM-2169c · sin número, la frase se queda sin contacto y no inventa nada', async () => {
  const { data } = await detalle({ numeros: { phone: null, mobile: null } });
  assert.equal(data.customer.mobile, null);
  assert.equal(pregunta(data.customer), 'Vas a enviar el albarán para que lo firme por WhatsApp a Ana Ruiz.');
});

test('SCRUM-2169c · 🔴 el técnico lo recibe en SU albarán, y del ajeno no recibe nada', async () => {
  const suyo = await detalle({ rol: 'tecnico' });
  assert.equal(suyo.status, 200, '🔴 NO PUDE MIRAR: el técnico no abre su propio albarán');
  assert.equal(suyo.data.customer.mobile, MOVIL);
  const ajeno = await detalle({ rol: 'tecnico', asignado: TECNICO + 1 });
  assert.deepEqual([ajeno.status, ajeno.data], [404, { error: 'not_found' }], '🔴 el albarán de otro técnico contesta algo más que «no existe»');
});

test('SCRUM-2169c · el técnico ya lee ese número hoy en la ficha del cliente (premisa de la decisión)', () => {
  assert.ok(TECNICO_ALLOWED.some((r) => r.method === 'GET' && r.path === '/admin/customers/:id'),
    '🔴 el técnico ya no abre la ficha del cliente: entonces el albarán tampoco debería mandarle el número');
});
