// tests/scrum2198d-borrar-tapar-exportar.test.mjs — SCRUM-2198
//
// LO QUE CUELGA DE LAS TABLAS DE MANTENIMIENTOS: borrar una instalación, borrar la empresa, tapar sus datos y
// llevárselos.
//   · borrar una instalación se lleva sus detectores (`equipments.parent_id`, sin FK) y no deja ninguno suelto;
//   · borrar la empresa se lleva sus listas de comprobación, y los trabajos caen antes que el plan al que apuntan;
//   · tapar sus datos alcanza el DNI de sus técnicos, el nº de contrato, el sitio y la referencia de cada aparato, y su
//     nº de autorización;
//   · la descarga completa SÍ lleva el DNI: es sólo de administrador, y el cliente de Prisma lo omite por defecto.
//
// Sin base: corre siempre.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { destinoDesechable } from '../scripts/_db-guard.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // la instalación se borra y sus detectores se quedan apuntando a nada.
    fichero: 'src/modules/system/customerAdmin.ts',
    de: '  for (const d of detectores) await desligarYBorrarEquipo(tx, merchantId, customerId, d.id);\n',
    a: '',
    cae: 'borrar una instalación se lleva sus detectores',
  },
  { // sin la empresa en el filtro, se lleva el detector de otra (regla 2).
    fichero: 'src/modules/system/customerAdmin.ts',
    de: 'where: { merchantId, customerId, parentId: equipoId }, select: { id: true } });\n  for (const d of detectores) await desligarYBorrarEquipo(tx, merchantId, customerId, d.id);',
    a: 'where: { parentId: equipoId }, select: { id: true, merchantId: true, customerId: true } });\n  for (const d of detectores as any[]) await desligarYBorrarEquipo(tx, d.merchantId, d.customerId, d.id);',
    cae: 'borrar una instalación se lleva sus detectores',
  },
  { // las listas de la empresa sobreviven a su borrado.
    fichero: 'src/modules/system/domain/borradoMerchant.ts',
    de: "'job', 'maintenancePlan', 'maintenanceChecklist',",
    a: "'job', 'maintenancePlan',",
    cae: 'el orden del borrado de la empresa',
  },
  { // el DNI sobrevive a la supresión.
    fichero: 'src/modules/system/domain/anonimizarMerchant.ts',
    de: "teamMember: ['name', 'email', 'identityDoc'],",
    a: "teamMember: ['name', 'email'],",
    cae: 'tapar los datos alcanza',
  },
  { // el nº de contrato y el sitio sobreviven a la supresión.
    fichero: 'src/modules/system/domain/anonimizarMerchant.ts',
    de: "equipment: ['name', 'serialNumber', 'contractRef', 'location', 'externalRef'],",
    a: "equipment: ['name', 'serialNumber', 'externalRef'],",
    cae: 'tapar los datos alcanza',
  },
  { // la referencia lleva el mismo texto en todas: la segunda instalación choca y la supresión no sale.
    fichero: 'src/modules/system/domain/anonimizarMerchant.ts',
    de: "  equipment: ['externalRef'],\n",
    a: '',
    cae: 'tapar los datos alcanza',
  },
  { // el nº de autorización de la empresa sobrevive a la supresión.
    fichero: 'src/modules/system/domain/anonimizarMerchant.ts',
    de: ", 'slug', 'licenseNumber'],",
    a: ", 'slug'],",
    cae: 'tapar los datos alcanza',
  },
  { // la columna del DNI sale en la descarga, y vacía.
    fichero: 'src/modules/exports/domain/portabilidadCompleta.ts',
    de: 'findMany({ where: { [CAMPO_TENENCIA]: merchantId }, select });',
    a: 'findMany({ where: { [CAMPO_TENENCIA]: merchantId } });',
    cae: 'la descarga completa pide todas las columnas por su nombre',
  },
];

// Una URL que no lleva a ningún sitio: aquí no se abre ninguna conexión.
process.env.DATABASE_URL = 'postgresql://nadie@127.0.0.1:1/nada_test';
// Y se comprueba antes de cargar la aplicación (SCRUM-1575b): si alguien cambia la URL, no pasa de aquí.
assert.ok(destinoDesechable(process.env.DATABASE_URL).ok, 'el destino de esta prueba no es desechable');
const { prisma } = await import('../dist/core/db/prisma.js');
const { desligarYBorrarEquipo } = await import('../dist/modules/system/customerAdmin.js');
const { ORDEN_BORRADO_MERCHANT } = await import('../dist/modules/system/domain/borradoMerchant.js');
const { REDACTADO, redaccionesPara } = await import('../dist/modules/system/domain/anonimizarMerchant.js');
const { construirPaquete, modelosAExportar, camposDe } = await import('../dist/modules/exports/domain/portabilidadCompleta.js');
after(() => prisma.$disconnect());

const DOCS = ['job', 'maintenancePlan', 'albaran', 'parteTrabajo'];

test('borrar una instalación se lleva sus detectores, suelta sus documentos y no toca lo de otros', async () => {
  const A = 7; const B = 8; const CLI = 31;
  const db = {
    equipment: [
      { id: 1, merchantId: A, customerId: CLI, parentId: null }, // la instalación
      { id: 2, merchantId: A, customerId: CLI, parentId: 1 }, { id: 3, merchantId: A, customerId: CLI, parentId: 1 },
      { id: 4, merchantId: A, customerId: CLI, parentId: null }, { id: 5, merchantId: A, customerId: CLI, parentId: 4 }, // otra instalación
      { id: 6, merchantId: B, customerId: 32, parentId: 1 }, // de otra empresa, con el mismo número
    ],
    ...Object.fromEntries(DOCS.map((d) => [d, [{ merchantId: A, equipmentId: 1 }, { merchantId: A, equipmentId: 3 }, { merchantId: A, equipmentId: 5 }, { merchantId: B, equipmentId: 3 }]])),
    maintenanceFee: [], maintenanceFeePeriod: [], // SCRUM-2198ak
  };
  const casa = (where) => (f) => Object.entries(where).every(([k, v]) => f[k] === v);
  const tx = Object.fromEntries(Object.keys(db).map((t) => [t, {
    findFirst: async ({ where }) => db[t].find(casa(where)) ?? null,
    findMany: async ({ where }) => db[t].filter(casa(where)),
    updateMany: async ({ where, data }) => { const f = db[t].filter(casa(where)); f.forEach((x) => Object.assign(x, data)); return { count: f.length }; },
    deleteMany: async ({ where }) => { const f = db[t].filter(casa(where)); db[t] = db[t].filter((x) => !f.includes(x)); return { count: f.length }; },
  }]));

  assert.equal(await desligarYBorrarEquipo(tx, A, CLI, 1), true);
  assert.deepEqual(db.equipment.map((e) => e.id), [4, 5, 6]);
  for (const d of DOCS) assert.deepEqual(db[d].map((f) => f.equipmentId), [null, null, 5, 3], d);

  assert.equal(await desligarYBorrarEquipo(tx, A, CLI, 5), true, 'borrar un solo detector');
  assert.deepEqual(db.equipment.map((e) => e.id), [4, 6], 'su instalación se queda');
});

test('el orden del borrado de la empresa: los trabajos antes que el plan, y el plan antes que su lista', () => {
  const orden = ['job', 'maintenancePlan', 'maintenanceChecklist'];
  assert.deepEqual(ORDEN_BORRADO_MERCHANT.filter((m) => orden.includes(m)), orden);
});

test('tapar los datos alcanza el DNI, el nº de contrato, el sitio, la referencia y el nº de autorización', () => {
  assert.equal(redaccionesPara('teamMember').identityDoc, REDACTADO);
  assert.equal(redaccionesPara('merchant').licenseNumber, REDACTADO);
  const { contractRef, location, externalRef } = redaccionesPara('equipment');
  assert.deepEqual({ contractRef, location, externalRef }, { contractRef: REDACTADO, location: REDACTADO, externalRef: null },
    'la referencia se vacía: es única por empresa');
});

test('la descarga completa pide todas las columnas por su nombre, también las que el cliente omite', async () => {
  const pedidas = {};
  const cliente = new Proxy({}, { get: (_t, m) => ({ findMany: async (args) => { pedidas[m] = args; return []; } }) });
  await construirPaquete(cliente, 7);
  assert.equal(pedidas.teamMember.select.identityDoc, true);
  assert.ok(pedidas.maintenanceChecklist, 'las listas de comprobación van en la descarga');
  for (const { modelo, delegado } of modelosAExportar()) {
    assert.deepEqual(pedidas[delegado].where, { merchantId: 7 }, modelo);
    assert.deepEqual(Object.keys(pedidas[delegado].select), camposDe(modelo), modelo);
  }
});
