// tests/scrum2198d-revision-sin-presupuesto.test.mjs — SCRUM-2198
//
// UN PLAN DE REVISIÓN VENCIDO NO MANDA NADA A NADIE. El ciclo diario crea un presupuesto y un WhatsApp al
// profesional por cada plan vencido. Los planes de revisión (`proposeQuote: false`) sólo se miran en la agenda:
// ni presupuesto, ni WhatsApp, ni aviso en la ficha. Los de siempre (`true`, el valor con que nacen) siguen igual.
//
// El ciclo es el REAL de `dist/`. La base doblada lleva estado y EVALÚA el `where` que le piden; WhatsApp, en dry-run.
process.env.WHATSAPP_DRY_RUN = '1';
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide el negocio del banco
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // la consulta deja de mirar si el plan propone: la revisión vuelve a crear un presupuesto.
    fichero: 'src/modules/maintenance/domain/maintenance.service.ts',
    de: 'const queProponen = { ...vencidos, proposeQuote: true };',
    a: 'const queProponen = { ...vencidos };',
    cae: 'una revisión vencida no crea presupuesto ni WhatsApp',
  },
  { // sólo el lote de propuestas lo mira: el cliente sin canal recibe un aviso de algo que nadie iba a proponer.
    fichero: 'src/modules/maintenance/domain/maintenance.service.ts',
    de: 'where: { ...queProponen, ...deTurno, customerId: { in: idsSinCanal } },',
    a: 'where: { ...vencidos, ...deTurno, customerId: { in: idsSinCanal } },',
    cae: 'una revisión de un cliente sin canal no deja aviso en su ficha',
  },
  { // al revés: los planes de siempre dejan de proponerse.
    fichero: 'src/modules/maintenance/domain/maintenance.service.ts',
    de: 'const queProponen = { ...vencidos, proposeQuote: true };',
    a: 'const queProponen = { ...vencidos, proposeQuote: false };',
    cae: 'un plan de siempre se propone igual que antes',
  },
];

const AHORA = new Date('2026-12-10T10:00:00Z'); // 11:00 en Madrid
const MID = 4242;
const TEL_PRO = '34000002198'; // rango imposible (SCRUM-262)
let planes; let presupuestos; let eventos; let sinCanal;

/** Evalúa el `where` de Prisma que usa este ciclo. Una clave `undefined` no filtra, como en Prisma. */
const casa = (fila, where) => Object.entries(where).every(([k, v]) => {
  if (v === undefined) return true;
  if (v === null || typeof v !== 'object') return fila[k] === v;
  if ('lte' in v) return fila[k] <= v.lte;
  if ('in' in v) return v.in.includes(fila[k]);
  if ('notIn' in v) return !v.notIn.includes(fila[k]);
  throw new Error(`CIEGO: el doble no sabe evaluar ${k}: ${JSON.stringify(v)}`);
});

inyectarBase({
  'merchant.findUnique': () => ({ id: MID, name: 'Alarmas QA', country: 'ES', timezone: 'Europe/Madrid', trade: 'electricista',
    whatsappPhone: TEL_PRO, flags: { MAINTENANCE_ENABLED: true }, nextQuoteNumber: 1, quoteSeriesYear: 2026 }),
  'customer.findMany': () => sinCanal.map((id) => ({ id, merchantId: MID })),
  'customer.findUnique': ({ where }) => ({ id: where.id, name: `Cliente ${where.id}`, phone: '34000002199', waOptOut: false, merchantId: MID }),
  'maintenancePlan.findMany': ({ where, take }) => planes.filter((p) => casa(p, where)).slice(0, take).map((p) => ({ ...p })),
  'maintenancePlan.aggregate': () => ({ _max: { lastProposedAt: null } }),
  'maintenancePlan.update': ({ where, data }) => Object.assign(planes.find((p) => p.id === where.id), data),
  'quote.create': ({ data }) => { presupuestos.push(data); return { id: 900 + presupuestos.length, ...data }; },
  'whatsAppMessage.create': () => ({ id: 1 }),
  'customerEvent.create': ({ data }) => { eventos.push(data); return { id: 1 }; },
}, ['../dist/modules/maintenance/domain/maintenance.service.js', '../dist/modules/messaging/domain/whatsappLog.service.js',
  '../dist/modules/system/customerEvents.service.js', '../dist/core/envios/puertaDeEnvio.js']);
const { runMaintenanceProposals } = moduloDeDist('../dist/modules/maintenance/domain/maintenance.service.js');

const plan = (id, proposeQuote) => ({ id, merchantId: MID, customerId: id, quoteId: null, title: `Plan ${id}`, intervalMonths: 12,
  active: true, nextDueAt: new Date('2026-12-01T00:00:00Z'), lastProposedAt: null, rejectedStreak: 0, proposeQuote });

/** Una pasada. Devuelve el resumen del ciclo y los WhatsApp que habrían salido. */
async function pasada(filas, { sinCanal: mudos = [] } = {}) {
  planes = filas; presupuestos = []; eventos = []; sinCanal = mudos;
  globalThis.__waDryRunOutbox = [];
  const log = console.log; console.log = () => {};
  try {
    const resumen = await runMaintenanceProposals(AHORA);
    await new Promise((r) => setImmediate(r)); // el evento de la propuesta sale sin `await`
    return { resumen, wa: globalThis.__waDryRunOutbox.map((m) => JSON.stringify(m)) };
  } finally { console.log = log; delete globalThis.__waDryRunOutbox; }
}

test('una revisión vencida no crea presupuesto ni WhatsApp, y su plan no se toca', async () => {
  const antes = plan(1, false);
  const { resumen, wa } = await pasada([{ ...antes }]);
  assert.deepEqual({ presupuestos, wa, eventos }, { presupuestos: [], wa: [], eventos: [] });
  assert.deepEqual(resumen, { due: 0, proposed: 0, skipped: [] });
  assert.deepEqual(planes, [antes], 'sigue vencido: es lo que la agenda tiene que enseñar');
});

test('un plan de siempre se propone igual que antes: un presupuesto, un WhatsApp al profesional y su próxima fecha', async () => {
  const { resumen, wa } = await pasada([plan(1, false), plan(2, true)]);
  assert.deepEqual(resumen, { due: 1, proposed: 1, skipped: [] });
  assert.deepEqual(presupuestos.map((p) => [p.customerId, p.status, p.origin]), [[2, 'draft', 'maintenance']]);
  assert.equal(wa.length, 1);
  assert.ok(wa[0].includes(TEL_PRO) && wa[0].includes('mant_ok_2_'), wa[0]);
  assert.deepEqual(eventos.map((e) => [e.customerId, e.type]), [[2, 'maintenance_proposed']]);
  assert.equal(planes[1].lastProposedAt, AHORA);
  assert.equal(planes[1].nextDueAt.toISOString(), '2027-03-10T10:00:00.000Z', '90 días después');
});

test('60 revisiones vencidas no le quitan el sitio a un plan de siempre', async () => {
  const { resumen } = await pasada([...Array.from({ length: 60 }, (_, i) => plan(100 + i, false)), plan(2, true)]);
  assert.equal(resumen.proposed, 1);
});

test('una revisión de un cliente sin canal no deja aviso en su ficha; un plan de siempre, sí', async () => {
  const { resumen } = await pasada([plan(1, false), plan(2, true)], { sinCanal: [1, 2] });
  assert.deepEqual(eventos.map((e) => e.customerId), [2]);
  assert.deepEqual(resumen.skipped, ['plan 2: wa_opt_out']);
});
