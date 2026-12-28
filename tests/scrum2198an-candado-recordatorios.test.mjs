// tests/scrum2198an-candado-recordatorios.test.mjs — SCRUM-2198an
//
// 🔴 LA FACTURA DE UNA CUOTA NO SALE MIENTRAS LOS RECORDATORIOS AUTOMÁTICOS NO LA EXCLUYAN. El permiso es «sin recordatorios automáticos»,
// y `invoiceReminder.service.ts` (J2) manda a los 7 y a los 14 días de cualquier factura pendiente. El candado es una constante de
// `facturaDeLaCuota.ts`; aquí se mide que cierra con todo lo demás encendido, y que nadie la abre sin tocar los recordatorios.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { CLIENTE, NEGOCIO, base, empezar, pedir } from './_banco-volver-a-facturar.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: "if (!LOS_RECORDATORIOS_LAS_EXCLUYEN) return 'facturacion_no_disponible';", a: '', cae: 'SCRUM-2198an G1' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: 'const LOS_RECORDATORIOS_LAS_EXCLUYEN: boolean = false;', a: 'const LOS_RECORDATORIOS_LAS_EXCLUYEN: boolean = true;', cae: 'SCRUM-2198an G2' },
  { fichero: 'src/modules/invoicing/domain/facturaDeLaCuota.ts', de: 'const LOS_RECORDATORIOS_LAS_EXCLUYEN: boolean = false;', a: "const LOS_RECORDATORIOS_LAS_EXCLUYEN: boolean = process.env.CUOTAS === '1';", cae: 'SCRUM-2198an G2' },
];

const FACTURA = 'src/modules/invoicing/domain/facturaDeLaCuota.ts', RECORDATORIOS = 'src/modules/billing/domain/invoiceReminder.service.ts';
const leer = (f) => fs.readFileSync(path.resolve(import.meta.dirname, '..', f), 'utf8');

/** Lo que está mal entre el candado y los recordatorios; `null` si nada. Mira el código, no los comentarios. */
function loQueEstaMal(factura, recordatorios) {
  const valores = [];
  const lee = { maintenanceFeePeriod: false };
  const recorre = (texto, ver) => { const sf = ts.createSourceFile('x.ts', texto, ts.ScriptTarget.Latest, true); (function mira(n) { ver(n, sf); ts.forEachChild(n, mira); })(sf); };
  recorre(factura, (n, sf) => { if (ts.isVariableDeclaration(n) && n.name.getText(sf) === 'LOS_RECORDATORIOS_LAS_EXCLUYEN') valores.push(n.initializer.getText(sf)); });
  recorre(recordatorios, (n) => { if (ts.isPropertyAccessExpression(n) && n.name.text === 'maintenanceFeePeriod') lee.maintenanceFeePeriod = true; });
  if (valores.length !== 1) return 'no se encuentra el candado';
  if (!['true', 'false'].includes(valores[0])) return 'el candado depende de algo que no es este fichero';
  return valores[0] === 'true' && !lee.maintenanceFeePeriod ? 'abierto, y los recordatorios no miran si la factura es de una cuota' : null;
}

test('SCRUM-2198an G1 · 🔴 con todo encendido, tampoco sale: ni factura, ni número, ni periodo; y la lista dice por qué', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 28, 11) });
  empezar();
  base.tablas.merchant[0].flags = { INVOICING_ES_ENABLED: true, MAINTENANCE_ENABLED: true };
  base.tablas.equipment.push({ id: 31, merchantId: NEGOCIO, customerId: CLIENTE, parentId: null, name: 'Central', type: 'alarma' });
  const updatedAt = new Date();
  base.tablas.maintenanceFee.push({ id: 70, merchantId: NEGOCIO, equipmentId: 31, lines: [{ concept: 'Cuota', qty: 1, price: 100, tax: 0.21 }], intervalMonths: 12, firstPeriodStart: new Date('2026-01-01'), billWhen: 'al_empezar', endsOn: null, updatedAt });
  const RUTA = 'maintenance/app/routes/maintenance', params = { id: '31' };
  const { cuerpo } = await pedir(RUTA, 'get', '/instalaciones/:id/cuota/periodos', { params });
  assert.deepEqual([cuerpo.blockedBy, cuerpo.periods[0].state, cuerpo.amount.total], ['facturacion_no_disponible', 'toca', '121.00'], 'SUELO: lo demás está bien, y se ve');
  const r = await pedir(RUTA, 'post', '/instalaciones/:id/cuota/facturar', { params, body: { periodStart: '2026-01-01', periodEnd: '2026-12-31', total: '121.00', updatedAt: updatedAt.toISOString() } });
  assert.deepEqual([r.estado, r.cuerpo], [409, { error: 'facturacion_no_disponible' }]);
  assert.deepEqual([base.tablas.invoice, base.tablas.maintenanceFeePeriod, base.tablas.merchant[0].nextInvoiceNumber], [[], [], 1]);
});

test('SCRUM-2198an G2 · 🔴 el candado no se abre sin que los recordatorios miren `maintenanceFeePeriod`', () => {
  const mal = loQueEstaMal(leer(FACTURA), leer(RECORDATORIOS));
  assert.equal(mal, null, `🔴 ${mal}. Una factura de cuota no puede llevar recordatorios automáticos: se abre en el mismo cambio en que ${RECORDATORIOS} las deje fuera.`);

  const candado = (v) => `const LOS_RECORDATORIOS_LAS_EXCLUYEN: boolean = ${v};`;
  const casos = [
    ['cerrado', candado('false'), '', null], ['abierto, y los excluye', candado('true'), 'await prisma.maintenanceFeePeriod.findMany({});', null],
    ['abierto, y no', candado('true'), 'await prisma.invoice.findMany({});', /abierto/], ['abierto, y solo lo dice un comentario', candado('true'), '// prisma.maintenanceFeePeriod', /abierto/],
    ['del entorno', candado("process.env.X === '1'"), '', /depende/], ['sin candado', '', '', /no se encuentra/],
  ];
  for (const [que, factura, recordatorios, espera] of casos) {
    const dice = loQueEstaMal(factura, recordatorios);
    if (espera) assert.match(String(dice), espera, que); else assert.equal(dice, null, que);
  }
});
