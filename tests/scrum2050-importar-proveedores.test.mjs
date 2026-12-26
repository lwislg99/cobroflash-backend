// tests/scrum2050-importar-proveedores.test.mjs — SCRUM-2050 (parte A)
//
// Importar la lista de PROVEEDORES de un Excel o un CSV. Por HTTP contra `dist/app.js` entero, con
// sesión de verdad y la base doblada. `providers` no tiene índice único por nombre: lo que impide el
// duplicado es buscarlo DENTRO del cerrojo, y por eso el banco mira también que el cerrojo se tome. Que
// dos importaciones a la vez no duplican lo prueba, contra Postgres, `scrum2050-importar-en-base`.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/domain/importadorCatalogo/proveedores.ts',
    de: "if (claves(p).some((k) => puestos.has(k))) return 'ya_existe';",
    a: 'void puestos;',
    cae: 'el que ya está, por nombre o por NIF, se salta; y el de otro negocio no cuenta',
  },
  {
    fichero: 'src/modules/system/domain/importadorCatalogo/proveedores.ts',
    // SCRUM-2096: el NIF se lee con `nifDe` (quita «ES», puntos y guiones); la mutación sigue aceptando cualquiera.
    de: "siVale('nif', 'nif_no_valido', nifDe)",
    a: "siVale('nif', 'nif_no_valido', (v) => v)",
    cae: 'un NIF, un teléfono o un correo que no cuadra no se guarda, y se dice cuál era',
  },
  {
    fichero: 'src/modules/system/domain/importadorCatalogo/proveedores.ts',
    de: 'await tx.$executeRaw`SELECT pg_advisory_xact_lock(${PROVEEDORES_LOCK_NS}::int, ${merchantId}::int)`;',
    a: 'void PROVEEDORES_LOCK_NS;',
    cae: 'cada alta busca y crea dentro del cerrojo de su negocio',
  },
  {
    fichero: 'src/modules/providers/app/routes/providers.routes.ts',
    de: "router.post('/import/analizar', requireRole('admin'),",
    a: "router.post('/import/analizar',",
    cae: 'un técnico no puede ni analizar ni importar proveedores',
  },
];

const app = await montarAppReal();
after(() => app.cerrar());

const MERCHANT = 4242;
const OTRO = 4343;
const TECNICO = { id: 9, merchantId: MERCHANT, name: 'Eva', role: 'technician', isActive: true, status: 'active' };
const dni = (n) => `${String(n).padStart(8, '0')}${'TRWAGMYFPDXBNJZSQVHLCKE'[n % 23]}`;
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');

function base(previos = []) {
  const ses = sesionesDe(MERCHANT, TECNICO);
  const proveedores = previos.map((p, i) => ({ id: i + 1, ...p }));
  const apuntes = [];
  const pasos = [];
  const casa = (p, cond) => Object.entries(cond).every(([k, v]) => String(p[k] ?? '').toLowerCase() === v.equals.toLowerCase());
  const doble = bancoDePrisma().programar({
    authSession: ses.tabla,
    merchant: { findUnique: async () => ses.merchant },
    teamMember: { findUnique: async () => TECNICO, findFirst: async () => TECNICO },
    provider: {
      findMany: async ({ where }) => proveedores.filter((p) => p.merchantId === where.merchantId).map(({ name, taxId = null }) => ({ name, taxId })),
      findFirst: async ({ where }) => { pasos.push('busca'); return proveedores.find((p) => p.merchantId === where.merchantId && where.OR.some((c) => casa(p, c))) ?? null; },
      create: async ({ data }) => { pasos.push('crea'); proveedores.push({ id: proveedores.length + 1, ...data }); return { id: proveedores.length }; },
    },
    auditLog: { create: async ({ data }) => { apuntes.push(data); return { id: 1 }; } },
  });
  doble.$executeRaw = async (trozos, ...valores) => { if (trozos.join('').includes('pg_advisory_xact_lock')) pasos.push(`cerrojo:${valores.at(-1)}`); return 1; };
  return { proveedores, apuntes, pasos, jefe: ses.PROPIETARIO, tecnico: ses.TECNICO };
}
const analizar = (token, cuerpo) => app.pedir('/admin/providers/import/analizar', { token, metodo: 'POST', cuerpo });
const ejecutar = (token, cuerpo) => app.pedir('/admin/providers/import/ejecutar', { token, metodo: 'POST', cuerpo });
async function importar(b, texto) {
  const plan = await analizar(b.jefe, { fichero: b64(texto) });
  assert.equal(plan.status, 200, plan.texto);
  const r = await ejecutar(b.jefe, { fichero: b64(texto), huella: plan.json.huella, mapeo: plan.json.mapeo });
  assert.equal(r.status, 200, r.texto);
  return { plan: plan.json, r: r.json };
}

const LISTA = [
  'Proveedor;Razón social;CIF/NIF;Teléfono;E-mail;Observaciones',
  `Fontasur;Fontanería del Sur, S.L.;${dni(1)};+34 000 000 041;pedidos@ejemplo.es;paga a 30 días`,
  `;Maderas Ejemplo, S.A.;${dni(2)};;;`,
  'fontasur;;;;;',
  ';;;000 000 042;;',
].join('\n');

test('una lista de proveedores entra completa, y lo que no entra sale con su motivo', async () => {
  const b = base();
  const { plan, r } = await importar(b, LISTA);
  assert.deepEqual(plan.mapeo, { filaCabecera: 1, columnas: ['nombre', 'razon_social', 'nif', 'telefono', 'correo', 'notas'] });
  assert.deepEqual(r.recuento, { entrada: 4, creadas: 2, rechazadas: 1, ignoradas: 1 });
  assert.deepEqual(r.porMotivo, { cabecera: 1, duplicada_en_el_fichero: 1, sin_nombre: 1 });
  assert.deepEqual(b.proveedores.map(({ id: _id, ...p }) => p), [
    { merchantId: MERCHANT, name: 'Fontasur', legalName: 'Fontanería del Sur, S.L.', taxId: dni(1), phone: '+34 000 000 041', email: 'pedidos@ejemplo.es', notes: 'paga a 30 días' },
    { merchantId: MERCHANT, name: 'Maderas Ejemplo, S.A.', legalName: 'Maderas Ejemplo, S.A.', taxId: dni(2), phone: null, email: null, notes: null },
  ]);
  assert.deepEqual(b.apuntes.map((a) => [a.action, a.entityType, a.meta]), [
    ['importacion_ejecutada', 'provider', { huella: plan.huella, entrada: 4, creadas: 2, rechazadas: 1, ignoradas: 1, lote: null }],
  ]);
});

test('el que ya está, por nombre o por NIF, se salta; y el de otro negocio no cuenta', async () => {
  const b = base([
    { merchantId: MERCHANT, name: 'FONTASUR', taxId: null, phone: '+34 000 000 099' },
    { merchantId: MERCHANT, name: 'Maderas de siempre', taxId: dni(2) },
    { merchantId: MERCHANT, name: 'Electricidad LEÓN', taxId: null },
    { merchantId: OTRO, name: 'Pinturas Ejemplo', taxId: dni(3) },
  ]);
  const { r } = await importar(b, `${LISTA}\nPinturas Ejemplo;;${dni(3)};;;\nelectricidad leon;;;;;`);
  assert.equal(r.porMotivo.ya_existe, 3);
  assert.equal(r.recuento.creadas, 1);
  assert.equal(b.proveedores[0].phone, '+34 000 000 099', 'lo que tenía el profesional no se pisa');
  assert.deepEqual(b.proveedores.filter((p) => p.merchantId === MERCHANT).map((p) => p.name), ['FONTASUR', 'Maderas de siempre', 'Electricidad LEÓN', 'Pinturas Ejemplo']);
});

test('cada alta busca y crea dentro del cerrojo de su negocio', async () => {
  const b = base();
  await importar(b, LISTA);
  assert.deepEqual(b.pasos, [`cerrojo:${MERCHANT}`, 'busca', 'crea', `cerrojo:${MERCHANT}`, 'busca', 'crea']);
});

test('un NIF, un teléfono o un correo que no cuadra no se guarda, y se dice cuál era', async () => {
  const b = base();
  const { plan } = await importar(b, 'Nombre;NIF;Teléfono;Correo\nFontasur;12345678A;12;no es un correo');
  assert.deepEqual(plan.filas[1].dudas, [
    { motivo: 'nif_no_valido', valor: '12345678A' },
    { motivo: 'telefono_no_valido', valor: '12' },
    { motivo: 'correo_no_valido', valor: 'no es un correo' },
  ]);
  const [p] = b.proveedores;
  assert.deepEqual([p.name, p.taxId, p.phone, p.email], ['Fontasur', null, null, null]);
});

test('sin nombre ni razón social no hay nada que importar', async () => {
  const b = base();
  const f = b64('NIF;Teléfono\n00000001R;000000041');
  const { json: plan } = await analizar(b.jefe, { fichero: f });
  assert.equal(plan.recuento.importar, 0);
  const r = await ejecutar(b.jefe, { fichero: f, huella: plan.huella, mapeo: plan.mapeo });
  assert.deepEqual([r.status, r.json.error, b.proveedores.length], [400, 'mapeo_no_valido', 0]);
});

test('un técnico no puede ni analizar ni importar proveedores', async () => {
  const b = base();
  const { huella, mapeo } = (await analizar(b.jefe, { fichero: b64(LISTA) })).json;
  assert.ok(huella, 'CIEGO: el propietario tampoco puede');
  assert.equal((await analizar(b.tecnico, { fichero: b64(LISTA) })).status, 403);
  assert.equal((await ejecutar(b.tecnico, { fichero: b64(LISTA), huella, mapeo })).status, 403);
  assert.equal(b.proveedores.length, 0);
});
