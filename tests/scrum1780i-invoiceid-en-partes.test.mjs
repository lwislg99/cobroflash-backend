// tests/scrum1780i-invoiceid-en-partes.test.mjs — SCRUM-1780 · tramo SERVIDOR (S1), medido por S2
//
// UN PARTE FACTURADO NO SE REVALORA, Y LA PANTALLA SABE A QUÉ FACTURA FUE.
//
// Desde SCRUM-1780c (B1, c.22252) facturar un parte escribe `partes_trabajo.invoice_id` y ya NO pone
// el estado `facturado`. Pero `puedeEditarPrecios` solo cerraba con `estado === 'facturado'`, así que
// un parte YA FACTURADO seguía con los precios editables: por el indicador que viaja a la pantalla y
// por el PATCH (`permisoDeCampos`). Pariente de la regla 29: los importes los fija la factura.
// Y ninguno de los dos serializadores mandaba `invoiceId`, que es lo que S2 necesita para el botón.
//
// Por el router REAL de `dist` (GET /:id y GET /:id/oficina, con toda su pila: `requireRole`
// incluido) y `prisma` doblado sin puerto, como SCRUM-1187. El doble solo contesta si la consulta
// pide el parte para SU merchant (regla 2).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = pathToFileURL(path.join(RAIZ, 'dist')).href + '/';
const moduloPrisma = await import(DIST + 'core/db/prisma.js');
const { puedeEditarPrecios, permisoDeCampos } = await import(DIST + 'modules/jobs/domain/parteTrabajo.js');
const modRutas = await import(DIST + 'modules/jobs/app/routes/partes.routes.js');
const router = modRutas.default?.stack ? modRutas.default : modRutas.default?.default;

// Mutaciones del catálogo (meta-guard).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El candado de precios vuelve a mirar solo el estado: un parte facturado se revalora.
    fichero: 'src/modules/jobs/domain/parteTrabajo.ts',
    de: "  if (estado === 'facturado' || (invoiceId !== null && invoiceId !== undefined)) {",
    a: "  if (estado === 'facturado') {",
    cae: 'un parte FACTURADO (invoiceId) no deja editar precios',
  },
  {
    // El PATCH deja de pasar el invoiceId al permiso: la API vuelve a aceptar precios de un parte facturado.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: 'permisoDeCampos(parte.estado as EstadoParte, pedidos, parte.invoiceId)',
    a: 'permisoDeCampos(parte.estado as EstadoParte, pedidos)',
    cae: 'PATCH de precio sobre un parte FACTURADO (invoiceId)',
  },
  {
    // El dominio recibe invoiceId en el permiso pero no lo pasa al candado de precios.
    fichero: 'src/modules/jobs/domain/parteTrabajo.ts',
    de: '  const precios = puedeEditarPrecios(estado, invoiceId);',
    a: '  const precios = puedeEditarPrecios(estado);',
    cae: 'PATCH de precio sobre un parte FACTURADO (invoiceId)',
  },
  {
    // La vista de la oficina deja de mandar a qué factura fue.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: '    invoiceId: parte.invoiceId ?? null, // SCRUM-1780i (oficina)',
    a: '',
    cae: 'GET /:id/oficina y GET /:id (admin) mandan invoiceId',
  },
  {
    // La lista deja de añadir los datos de oficina al admin: la fila no sabría si ofrecer «Facturar».
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: 'partes.map((p) => ({ ...serializeParteParaElTecnico(p), ...datosDeOficina(p, req.userRole) }))',
    a: 'partes.map((p) => ({ ...serializeParteParaElTecnico(p) }))',
    cae: 'la LISTA como admin lleva invoiceId y sinValorar',
  },
  {
    // El reverso: los datos de oficina se le escapan al técnico.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: '  if (!seesAllJobs(rol as any)) return {};',
    a: '',
    cae: 'control: la LISTA como técnico NO lleva invoiceId ni sinValorar',
  },
];

const MERCHANT = 7;
const parte = (id, { estado = 'firmado', invoiceId = null } = {}) => ({
  id, merchantId: MERCHANT, jobId: null, customerId: null, numero: id, fecha: new Date('2026-11-20T09:00:00Z'),
  obra: 'C/ Mayor 3', referencia: null, tipo: null, tecnicos: [], notas: null, estado, invoiceId,
  lineas: [{ id: 'l1', concepto: 'Revisión caldera', cantidad: 1, unidad: 'ud', precio: 80 }],
  firmadoAt: new Date('2026-11-20T10:00:00Z'), firmadoPorNombre: 'Cliente', firmadoPorCalidad: null,
  firmadoTecnicoAt: null, firmadoTecnicoNombre: null, contenidoHash: 'h', contenidoVersion: 1,
  entrada: null, salida: null, desplazamientos: null, kilometros: null,
  createdAt: new Date('2026-11-20T09:00:00Z'), updatedAt: new Date('2026-11-20T10:00:00Z'),
});

function instalarDoble(p, lista = [p]) {
  const nada = { findFirst: async () => null, findMany: async () => [], findUnique: async () => null, count: async () => 0 };
  Object.assign(moduloPrisma.prisma, {
    parteTrabajo: {
      ...nada,
      findFirst: async (a) => (a?.where?.id === p.id && a?.where?.merchantId === p.merchantId ? p : null),
      findMany: async (a) => (a?.where?.merchantId === MERCHANT ? lista : []),
    },
    // El técnico solo ve los partes de sus trabajos: el doble le da el trabajo 5 como suyo.
    job: { ...nada, findMany: async () => [{ id: 5 }] },
    customer: nada, albaran: nada, invoice: nada,
  });
}

/** Ejecuta la pila ENTERA de la ruta (middlewares incluidos) y devuelve lo que sale por el cable. */
function pedir(ruta, p, rol = 'admin', lista, { metodo = 'get', body, update, albaran } = {}) {
  instalarDoble(p, lista);
  if (albaran) moduloPrisma.prisma.albaran = albaran;
  if (update) moduloPrisma.prisma.parteTrabajo.update = update;
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route?.methods?.[metodo]);
  assert.ok(capa, `🔴 CIEGO: no encuentro ${metodo.toUpperCase()} ${ruta} en partes.routes`);
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(c) { this.statusCode = c; return this; }, set() { return this; }, setHeader() { return this; },
      json(b) { resolve({ status: this.statusCode, body: JSON.parse(JSON.stringify(b)) }); return this; },
    };
    const req = reqDeSesion({ rol, merchantId: MERCHANT, params: { id: String(p.id) }, query: {}, headers: {}, body });
    const pila = capa.route.stack.map((l) => l.handle);
    const siguiente = (i) => (err) => {
      if (err) return reject(err);
      if (i >= pila.length) return reject(new Error('la pila terminó sin responder'));
      Promise.resolve(pila[i](req, res, siguiente(i + 1))).catch(reject);
    };
    siguiente(0)();
  });
}

test('SCRUM-1780i · 🔴 un parte FACTURADO (invoiceId) no deja editar precios', () => {
  assert.equal(puedeEditarPrecios('firmado', 77).ok, false,
    '🔴 un parte con factura (invoiceId) sigue con los precios editables: los importes los fija la factura');
  assert.ok(puedeEditarPrecios('firmado', 77).motivo, '🔴 el candado cierra sin decir por qué');
});

test('SCRUM-1780i · control: un parte SIN facturar decide igual que hoy', () => {
  assert.equal(puedeEditarPrecios('firmado', null).ok, true, '🔴 un parte firmado sin factura ya no se puede valorar');
  assert.equal(puedeEditarPrecios('firmado').ok, true, '🔴 sin pasar invoiceId cambia la decisión de siempre');
  assert.equal(puedeEditarPrecios('facturado').ok, false, '🔴 el estado facturado ya no cierra');
  assert.equal(permisoDeCampos('firmado', ['precios']).ok, true, '🔴 el PATCH de precios ya no entra en un parte firmado');
  assert.equal(permisoDeCampos('firmado', ['precios'], null).ok, true, '🔴 sin factura el PATCH de precios ya no entra');
});

// SCRUM-1780i · el PATCH (permisoDeCampos) — FIRMADO en SCRUM-1656, registro nº19: la UI vetaba los
// precios de un parte facturado pero la API los aceptaba. Por la pila REAL del PATCH.
const PRECIO = { precios: [{ indice: 0, precioUnitario: 95 }] };
/** PATCH de precio como admin. Si el PATCH llega a escribir, el doble lo apunta y contesta con el
 *  parte actualizado: así el rojo es un 200 de verdad, no un 500 del doble. */
async function patchDePrecio(p, albaran) {
  const apunte = { escrito: false };
  const r = await pedir('/:id', p, 'admin', undefined, {
    metodo: 'patch', body: PRECIO, albaran,
    update: async (a) => { apunte.escrito = true; return { ...p, ...a.data }; },
  });
  return { ...r, escrito: apunte.escrito };
}

test('SCRUM-1780i · 🔴 PATCH de precio sobre un parte FACTURADO (invoiceId) → 409 con el motivo de siempre', async () => {
  const { status, body, escrito } = await patchDePrecio(parte(921, { invoiceId: 77 }));
  assert.equal(status, 409,
    `🔴 LA API ACEPTA PRECIOS EN UN PARTE YA FACTURADO (${status}). La pantalla lo veta, pero el PATCH `
    + 'los escribe: los importes los fija la factura, y una factura emitida no se edita (espíritu regla 29).');
  assert.equal(escrito, false, '🔴 el PATCH rechazado ha llegado a escribir');
  assert.equal(body.error, 'parte_locked');
  assert.equal(body.grupo, 'precios');
  assert.equal(body.campo, 'precios');
  // Sin texto nuevo: el motivo es el MISMO que el del estado `facturado`.
  assert.equal(body.message, puedeEditarPrecios('facturado').motivo, '🔴 el rechazo trae un motivo distinto del de siempre');

  // SCRUM-2141 · el PATCH tiene desde entonces una SEGUNDA barrera (¿está en un albarán?) que también mira la factura
  // y tapaba el defecto de ésta. Con los albaranes sin poder leerse sólo queda la primera: si pierde el invoiceId, la
  // petición pasa de largo y revienta en la segunda.
  let leidos = 0;
  const ilegible = { findMany: async () => { leidos += 1; throw new Error('albaranes ilegibles (a propósito)'); } };
  const error = console.error;
  console.error = () => {};
  try {
    const sinFactura = await patchDePrecio(parte(923), ilegible);
    assert.deepEqual([sinFactura.status, leidos], [500, 1], '🔴 CIEGO: el PATCH ya no lee los albaranes; lo de abajo no mide nada');
    const facturado = await patchDePrecio(parte(921, { invoiceId: 77 }), ilegible);
    assert.deepEqual([facturado.status, leidos, facturado.escrito], [409, 1, false],
      '🔴 la factura ya no cierra los precios por sí sola: el rechazo depende de poder leer los albaranes');
  } finally {
    console.error = error;
  }
});

test('SCRUM-1780i · control: PATCH de precio sobre un parte firmado SIN facturar → se aplica, como hoy', async () => {
  const { status, escrito } = await patchDePrecio(parte(922));
  assert.equal(status, 200, `🔴 un parte firmado sin factura ya no se puede valorar por el PATCH (${status})`);
  assert.equal(escrito, true, '🔴 CIEGO: el PATCH contestó 200 sin escribir; el control no mide nada');
});

test('SCRUM-1780i · 🔴 la LISTA como admin lleva invoiceId y sinValorar', async () => {
  const facturado = parte(911, { invoiceId: 77 });
  const sinPrecio = parte(912);
  const { status, body } = await pedir('/', facturado, 'admin', [facturado, sinPrecio]);
  assert.equal(status, 200, `🔴 CIEGO: GET / no contesta 200 (${status})`);
  assert.deepEqual(body.partes?.map((x) => x.id), [911, 912], '🔴 CIEGO: la lista no trae los partes sembrados');
  const [a, b] = body.partes;
  assert.equal(a.invoiceId, 77, '🔴 la fila de un parte facturado no dice a qué factura fue');
  assert.equal(b.invoiceId, null, '🔴 la fila de un parte sin facturar no trae invoiceId null');
  // Las líneas sembradas no llevan `precioUnitario`: las dos están sin valorar.
  assert.equal(a.sinValorar, true, '🔴 la fila no trae sinValorar: la pantalla no sabe si puede facturar');
  assert.equal(a.puedeEditarPrecios?.ok, false, '🔴 la fila de un parte facturado dice que deja editar precios');
});

test('SCRUM-1780i · control: la LISTA como técnico NO lleva invoiceId ni sinValorar', async () => {
  const p = { ...parte(913, { invoiceId: 77 }), jobId: 5 };
  const { status, body } = await pedir('/', p, 'tecnico', [p]);
  assert.equal(status, 200, `🔴 CIEGO: GET / del técnico no contesta 200 (${status})`);
  assert.equal(body.partes?.[0]?.id, 913, '🔴 CIEGO: el técnico no ve su parte; el control no mide nada');
  for (const k of ['invoiceId', 'sinValorar']) {
    assert.equal(Object.prototype.hasOwnProperty.call(body.partes[0], k), false,
      `🔴 la lista del TÉCNICO lleva «${k}»: su vista no cuenta nada de facturas ni de dinero`);
  }
});

test('SCRUM-1780i · 🔴 GET /:id/oficina y GET /:id (admin) mandan invoiceId, y el candado de precios va cerrado', async () => {
  for (const ruta of ['/:id/oficina', '/:id']) {
    const { status, body } = await pedir(ruta, parte(901, { invoiceId: 77 }));
    assert.equal(status, 200, `🔴 CIEGO: GET ${ruta} no contesta 200 (${status}: ${JSON.stringify(body)})`);
    assert.equal(body.id, 901, `🔴 CIEGO: GET ${ruta} no es el parte pedido`);
    assert.equal(body.invoiceId, 77, `🔴 GET ${ruta} no manda a qué factura fue el parte (${JSON.stringify(body.invoiceId)})`);
    assert.equal(body.puedeEditarPrecios?.ok, false, `🔴 GET ${ruta} dice que un parte FACTURADO deja editar precios`);
  }
});

test('SCRUM-1780i · control: un parte sin facturar sale con invoiceId null y precios abiertos', async () => {
  for (const ruta of ['/:id/oficina', '/:id']) {
    const { status, body } = await pedir(ruta, parte(902));
    assert.equal(status, 200, `🔴 CIEGO: GET ${ruta} no contesta 200 (${status})`);
    assert.equal(Object.prototype.hasOwnProperty.call(body, 'invoiceId'), true, `🔴 GET ${ruta}: sin factura la clave desaparece`);
    assert.equal(body.invoiceId, null, `🔴 GET ${ruta}: un parte sin factura no devuelve invoiceId null`);
    assert.equal(body.puedeEditarPrecios?.ok, true, `🔴 GET ${ruta}: un parte firmado sin factura ya no se puede valorar`);
  }
});
