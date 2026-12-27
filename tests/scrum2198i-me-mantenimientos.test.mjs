// SCRUM-2198i · `GET /admin/me` DICE SI ESTE NEGOCIO TIENE MANTENIMIENTOS.
//
// La app real de `dist/` por HTTP, con dos negocios en la misma base de mentira. El panel solo enseña el menú si llega
// `true`, así que un negocio que no lo tiene no puede recibirlo porque lo tenga otro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';

const APP = await montarAppReal();
test.after(() => APP.cerrar());

const [CON, SIN] = [2, 3];
/** Solo las columnas del `select`, como Prisma: si la ruta deja de pedir `flags`, aquí se nota. */
const columnas = (fila, select) => (select ? Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, fila[k] ?? null])) : fila);

async function loQueRecibe(merchantId, flagsDe, rol = 'PROPIETARIO') {
  const sesiones = sesionesDe(merchantId, { id: 9, name: 'T', role: 'tecnico', status: 'active' });
  bancoDePrisma().programar({
    authSession: sesiones.tabla,
    merchant: {
      findUnique: async ({ where, select }) => (flagsDe.has(where.id)
        ? columnas({ id: where.id, name: 'QA', email: 'qa2198@test.local', country: 'ES', timezone: 'Europe/Madrid', flags: flagsDe.get(where.id) }, select)
        : null),
    },
  });
  const r = await APP.pedir('/admin/me', { token: sesiones[rol] });
  assert.equal(r.status, 200, `🔴 CIEGO: contestó ${r.status}: ${r.texto.slice(0, 200)}`);
  assert.equal(r.json.merchantId, merchantId, '🔴 CIEGO: es la sesión de otro negocio');
  return r.json.maintenanceEnabled;
}

test('SCRUM-2198i · 🔴 /admin/me: mantenimientos apagado es false, y encendido en un negocio es true solo en ese', async () => {
  const previo = process.env.MAINTENANCE_ENABLED;
  delete process.env.MAINTENANCE_ENABLED;
  try {
    assert.equal(await loQueRecibe(CON, new Map([[CON, null], [SIN, null]])), false, '🔴 apagado y llega encendido');
    const base = new Map([[CON, { MAINTENANCE_ENABLED: true }], [SIN, null]]);
    assert.equal(await loQueRecibe(CON, base), true, '🔴 encendido en este negocio y no le llega: el menú no saldría');
    assert.equal(await loQueRecibe(SIN, base), false, '🔴 le llega encendido por tenerlo otro negocio');
  } finally {
    if (previo === undefined) delete process.env.MAINTENANCE_ENABLED; else process.env.MAINTENANCE_ENABLED = previo;
  }
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/app.ts',
    de: "    maintenanceEnabled: isFlagEnabled('MAINTENANCE_ENABLED', {\n      merchant: { id: session.merchantId, country: merchantFull?.country, flags: merchantFull?.flags },\n",
    a: "    maintenanceEnabled: isFlagEnabled('MAINTENANCE_ENABLED', {\n      merchant: { id: session.merchantId, country: merchantFull?.country },\n",
    cae: 'SCRUM-2198i · 🔴 /admin/me: mantenimientos apagado es false, y encendido en un negocio es true solo en ese',
  },
  {
    fichero: 'src/app.ts',
    de: "    maintenanceEnabled: isFlagEnabled('MAINTENANCE_ENABLED', {\n      merchant: { id: session.merchantId, country: merchantFull?.country, flags: merchantFull?.flags },\n    }),\n",
    a: '    maintenanceEnabled: true,\n',
    cae: 'SCRUM-2198i · 🔴 /admin/me: mantenimientos apagado es false, y encendido en un negocio es true solo en ese',
  },
];
