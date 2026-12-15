// tests/scrum2050-importar-deja-apunte.test.mjs — SCRUM-2050 (parte A)
//
// Importar clientes crea cientos de fichas de golpe y no dejaba rastro en AuditLog: ni quién, ni
// cuándo, ni con qué fichero. La acción `importacion_ejecutada` está APROBADA (regla 5, lista
// cerrada) en SCRUM-2050 comentario 23490: una fila por importación, sin datos personales.
//
// Por HTTP contra `dist/app.js` entero, con sesión de verdad y la base doblada.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/app/routes/customersAdmin.routes.ts',
    de: "    apuntarImportacion(req, 'customer', huellaDe(bytes), r);\n",
    a: '',
    cae: 'importar clientes deja UNA fila con el recuento, la huella y el lote',
  },
  {
    fichero: 'src/modules/system/domain/apunteDeImportacion.ts',
    de: 'teamMemberId: req.teamMemberId ?? null,',
    a: 'teamMemberId: null,',
    cae: 'la fila dice quién importó cuando es alguien del equipo',
  },
];

const app = await montarAppReal();
const { apuntarImportacion } = createRequire(import.meta.url)('../dist/modules/system/domain/apunteDeImportacion.js');
after(() => app.cerrar());

const MERCHANT = 4242;
const JEFE_DE_EQUIPO = { id: 9, merchantId: MERCHANT, name: 'Eva', role: 'admin', isActive: true, status: 'active' };
const CSV = 'Nombre;Teléfono;Notas\nAna Reservada;000000041;portal 3\nLuis Reservado;000000042;\nSin Llave;;\n';
const FICHERO = Buffer.from(CSV, 'utf8').toString('base64');

async function importar({ quien = 'PROPIETARIO', conFallo = false, huella } = {}) {
  const ses = sesionesDe(MERCHANT, JEFE_DE_EQUIPO);
  let siguiente = 1;
  bancoDePrisma().programar({
    authSession: ses.tabla,
    merchant: { findUnique: async () => ses.merchant, update: async () => ({ nextCustomerNumber: ++siguiente }) },
    teamMember: { findUnique: async () => JEFE_DE_EQUIPO, findFirst: async () => JEFE_DE_EQUIPO },
    customer: { findFirst: async () => null, create: async () => ({ id: siguiente }) },
    auditLog: { create: async (a) => { if (conFallo) throw new Error('2050: el registro no se puede escribir'); return { id: 1, ...a.data }; } },
  });
  const token = ses[quien];
  const plan = await app.pedir('/admin/customers/import/analizar', { token, metodo: 'POST', cuerpo: { fichero: FICHERO } });
  assert.equal(plan.status, 200, `CIEGO: no se pudo analizar: ${plan.texto.slice(0, 200)}`);
  const trasAnalizar = filas().length;
  const error = console.error; console.error = () => {};
  try {
    const r = await app.pedir('/admin/customers/import/ejecutar', {
      token, metodo: 'POST', cuerpo: { fichero: FICHERO, huella: huella ?? plan.json.huella, mapeo: plan.json.mapeo },
    });
    return { r, huella: plan.json.huella, trasAnalizar, filas: filas() };
  } finally { console.error = error; }
}
const filas = () => bancoDePrisma().escrituras
  .filter((e) => e.modelo === 'auditLog' && e.args.data.action === 'importacion_ejecutada').map((e) => e.args.data);

test('importar clientes deja UNA fila con el recuento, la huella y el lote', async () => {
  const { r, huella, trasAnalizar, filas: f } = await importar();
  assert.equal(r.status, 200, r.texto);
  assert.equal(r.json.recuento.creadas, 2, 'CIEGO: la importación no creó los dos clientes');
  assert.equal(trasAnalizar, 0, 'mirar la vista previa no es importar');
  assert.equal(f.length, 1);
  assert.equal(f[0].merchantId, MERCHANT, 'el negocio sale de la sesión');
  assert.equal(f[0].entityType, 'customer');
  assert.equal(f[0].teamMemberId, null, 'null = el propietario');
  assert.deepEqual(f[0].meta, { huella, ...r.json.recuento, lote: r.json.lote });
  assert.ok(f[0].meta.lote, 'sin el lote no se sabe qué importación deshacer');
});

test('la fila no lleva ningún dato de los clientes', async () => {
  const { filas: f } = await importar();
  assert.equal(f.length, 1);
  const texto = JSON.stringify(f[0]);
  for (const dato of ['Ana', 'Luis', 'Reservad', '000000041', '000000042', 'portal 3']) assert.ok(!texto.includes(dato), `lleva «${dato}»`);
});

test('la fila dice quién importó cuando es alguien del equipo', async () => {
  const { r, filas: f } = await importar({ quien: 'TECNICO' });
  assert.equal(r.status, 200, r.texto);
  assert.equal(f.length, 1);
  assert.equal(f[0].teamMemberId, JEFE_DE_EQUIPO.id);
});

test('si el apunte falla, la importación ya hecha se contesta bien', async () => {
  const { r, filas: f } = await importar({ conFallo: true });
  assert.equal(f.length, 1, 'CIEGO: ni se intentó apuntar');
  assert.equal(r.status, 200, r.texto);
  assert.equal(r.json.recuento.creadas, 2);
});

test('si no se puede ni montar el apunte, tampoco lanza', () => {
  const error = console.error; const dicho = []; console.error = (...a) => dicho.push(a.join(' '));
  try {
    apuntarImportacion({ merchantId: MERCHANT }, 'customer', 'h', { recuento: { entrada: 1, creadas: 1, rechazadas: 0, ignoradas: 0 } });
  } finally { console.error = error; }
  assert.equal(dicho.length, 1, 'se calla: nadie sabría que falta la fila');
});

test('CONTROL · una importación rechazada no deja fila', async () => {
  const { r, filas: f } = await importar({ huella: 'otra' });
  assert.equal(r.status, 409);
  assert.equal(f.length, 0);
});
