// tests/scrum2036e-tope-de-elementos.test.mjs — SCRUM-2036e
//
// El tope general de elementos por petición: qué cuenta, dónde está puesto (la app REAL, por HTTP), que ningún importador
// lo roza en su máximo y que el aviso llega a la pantalla. Sin base: el banco de `_banco-camino-real.mjs`.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import v8 from 'node:v8';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';
import { cargarDashboard } from './_banco-vistas.mjs';

const requiere = createRequire(import.meta.url);
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { pasaDelTope, TOPE_DE_ELEMENTOS: TOPE, CLAVES_DE_UNA_FICHA } = requiere('../dist/core/http/topeDeElementos.js');
const AVISO = 'Has enviado demasiados datos de una vez. Divídelo en partes más pequeñas.';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/core/http/topeDeElementos.ts', de: 'cuenta > tope', a: 'cuenta >= tope', cae: 'SCRUM-2036e T1' },
  { fichero: 'src/core/http/topeDeElementos.ts', de: '    for (const v of dentro) apuntar(v);\n', a: '', cae: 'SCRUM-2036e T1' },
  { fichero: 'src/core/http/topeDeElementos.ts', de: ' || dentro.length > CLAVES_DE_UNA_FICHA', a: '', cae: 'SCRUM-2036e T1' },
  { fichero: 'src/core/http/topeDeElementos.ts', de: 'dentro === actual || dentro.length > CLAVES_DE_UNA_FICHA', a: 'true', cae: 'SCRUM-2036e T1' },
  { fichero: 'src/core/http/topeDeElementos.ts', de: ' && !ArrayBuffer.isView(v)', a: '', cae: 'SCRUM-2036e T1' },
  { fichero: 'src/app.ts', de: 'app.use(topeDeElementos);', a: '', cae: 'SCRUM-2036e T2' },
  { fichero: 'src/core/http/topeDeElementos.ts', de: '(req as { rawBody?: unknown }).rawBody !== undefined || ', a: '', cae: 'SCRUM-2036e T3' },
  { fichero: 'src/core/http/topeDeElementos.ts', de: 'TOPE_DE_ELEMENTOS = 20_000', a: 'TOPE_DE_ELEMENTOS = 10_000', cae: 'SCRUM-2036e T4' },
  { fichero: 'src/core/http/topeDeElementos.ts', de: '    message:', a: '    mensaje:', cae: 'SCRUM-2036e T6' },
];

// ── por HTTP, contra la app real. Antes del primer test: con `--test-force-exit`, un `await` entre dos deja sin correr los de abajo ──
const app = await montarAppReal();
after(() => app.cerrar());
const ses = sesionesDe(7, { id: 5, merchantId: 7, role: 'tecnico', status: 'active' });
const comercio = { ...ses.merchant, country: 'ES', timezone: null, flags: { MAINTENANCE_ENABLED: true } };
bancoDePrisma().programar({ authSession: ses.tabla, merchant: { findUnique: async () => comercio } });
// SCRUM-2036f · un error enorme se resume: sin el tope son miles de avisos, y pintar la diferencia en `deepEqual` agota la memoria en vez de dar rojo.
const ERROR_QUE_CABE = 10_000;
const mandar = async (ruta, cuerpo, metodo = 'POST') => {
  const r = await app.pedir(ruta, { token: ses.PROPIETARIO, metodo, cuerpo });
  return r.status >= 400 && r.texto.length > ERROR_QUE_CABE ? { ...r, json: `error de ${Buffer.byteLength(r.texto)} bytes, resumido` } : r;
};
const RECHAZO = { error: 'demasiados_elementos', message: AVISO };

const lista = (n, v = 0) => Array(n).fill(v);
const claves = (n) => Object.fromEntries(lista(n).map((v, i) => [`k${i}`, v]));

test('SCRUM-2036e T1 · qué cuenta: todas las listas sumadas; el tope justo entra y uno más no', () => {
  const casos = [
    ['vacío', undefined, false],
    ['una lista en el tope', { l: lista(TOPE) }, false],
    ['una lista en el tope + 1', { l: lista(TOPE + 1) }, true],
    ['el cuerpo entero es la lista', lista(TOPE + 1), true],
    ['repartido en dos, en el tope', { a: lista(TOPE / 2), b: { c: lista(TOPE / 2) } }, false],
    ['repartido en dos, en el tope + 1', { a: lista(TOPE / 2), b: { c: lista(TOPE / 2 + 1) } }, true],
    ['listas dentro de listas', lista(100, lista(TOPE / 100)), true],
    ['listas dentro de fichas', { l: lista(100, { m: lista(TOPE / 100) }) }, true],
    ['las claves de una ficha no cuentan', { l: lista(TOPE / 2, { a: 1, b: 2, c: 3 }) }, false],
    ['un objeto en el límite de ficha no cuenta', { a: claves(CLAVES_DE_UNA_FICHA), l: lista(TOPE) }, false],
    ['un objeto con miles de claves es una lista', { a: claves(TOPE + 1) }, true],
    ['un texto largo no es una lista', { fichero: 'A'.repeat(TOPE * 5) }, false],
    ['un cuerpo crudo no es una lista', Buffer.alloc(TOPE + 1), false],
  ];
  for (const [que, cuerpo, pasa] of casos) assert.equal(pasaDelTope(cuerpo), pasa, `🔴 ${que}`);
  // Muy anidado: recursivo reventaría la pila.
  const hondo = (n) => JSON.parse('{"a":'.repeat(n) + '1' + '}'.repeat(n));
  assert.equal(pasaDelTope(hondo(200_000)), false);
  assert.equal(pasaDelTope(JSON.parse('['.repeat(200_000) + ']'.repeat(200_000))), true);
});

test('SCRUM-2036e T2 · 🔴 está puesto en la app, delante de todas las rutas; en el tope justo no actúa', async () => {
  for (const [ruta, metodo] of [['/quote/create'], ['/admin/customers'], ['/admin/merchant', 'PUT'], ['/admin/templates'], ['/charges'], ['/invoice/issue'], ['/admin/albaranes/1/fotos']]) {
    const demas = await mandar(ruta, { l: lista(TOPE + 1) }, metodo);
    assert.deepEqual([demas.status, demas.json], [413, RECHAZO], `🔴 ${ruta} deja pasar uno más que el tope`);
    const justo = await mandar(ruta, { l: lista(TOPE) }, metodo);
    assert.notEqual(justo.status, 413, `🔴 ${ruta} rechaza el tope justo`);
  }
});

/** Un POST con el cuerpo y las cabeceras tal cual, sin sesión. */
const crudo = (ruta, texto, cabeceras) => new Promise((ok, ko) => {
  const p = http.request(`${app.base}${ruta}`, { method: 'POST', agent: false, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(texto), ...cabeceras } },
    (r) => { let t = ''; r.on('data', (c) => { t += c; }); r.on('end', () => ok({ status: r.statusCode, texto: t })); });
  p.on('error', ko); p.end(texto);
});

test('SCRUM-2036e T3 · los avisos firmados de fuera no pasan por el tope: contestan lo mismo con uno que con miles', async () => {
  for (const [ruta, firma] of [['/webhooks/stripe', 'stripe-signature'], ['/webhooks/stripe-connect', 'stripe-signature'], ['/webhooks/resend', 'svix-signature'], ['/webhooks/whatsapp', 'x-hub-signature-256']]) {
    const con = (n) => crudo(ruta, JSON.stringify({ entry: lista(n) }), { [firma]: 'no-vale' });
    const pocos = await con(1), muchos = await con(TOPE + 1);
    assert.notEqual(pocos.status, 404, `SUELO: ${ruta} no existe`);
    assert.deepEqual(muchos, pocos, `🔴 ${ruta} contesta distinto cuando el aviso es grande`);
  }
});

test('SCRUM-2036e T4 · 🔴 cada importador, con el fichero más grande que admite y TODAS las filas en sus listas, no lo roza', async () => {
  const fila = (cabecera, n, f) => Buffer.from([cabecera, ...lista(n).map((_, i) => f(i))].join('\n'));
  const todas = (n) => lista(n).map((_, i) => i + 1);
  const FICHEROS = {
    // 5.000 filas contando la cabecera, que es el tope de los tres.
    customers: [fila('nombre;telefono', 4999, (i) => `Cliente ${i};6${String(i).padStart(8, '0')}`), 5000],
    products: [fila('nombre;precio', 4999, (i) => `Pieza ${i};1,50`), 5000],
    providers: [fila('nombre;telefono', 4999, (i) => `Proveedor ${i};6${String(i).padStart(8, '0')}`), 5000],
    // 2.500 filas y 15.000 detectores: los detectores van dentro del fichero, no en una lista del cuerpo.
    maintenance: [fila('cliente;detectores', 2499, (i) => `Cliente ${i};6 PIR`), 2500],
  };
  for (const [cual, [bytes, filas]] of Object.entries(FICHEROS)) {
    const base = { fichero: bytes.toString('base64'), huella: createHash('sha256').update(bytes).digest('hex') };
    const visto = await mandar(`/admin/${cual}/import/analizar`, { fichero: base.fichero });
    assert.equal(visto.status, 200, `🔴 ${cual}: no analiza su máximo: ${visto.texto.slice(0, 200)}`);
    // Todas las filas en `excluidas` es lo más que puede mandar la pantalla, y así no se crea nada.
    const cuerpo = { ...base, codificacion: visto.json.codificacion, mapeo: visto.json.mapeo, excluidas: todas(filas), marcados: todas(filas).map((id) => ({ id })) };
    const hecho = await mandar(`/admin/${cual}/import/ejecutar`, cuerpo);
    assert.notEqual(hecho.status, 413, `🔴 ${cual}: el tope general corta una importación legítima`);
    assert.ok(hecho.status === 200 || hecho.status === 409, `SUELO: ${cual} no ha llegado al importador: ${hecho.status} ${hecho.texto.slice(0, 200)}`);
  }
  // La única ruta con DOS listas a la vez: precios marcados y filas quitadas.
  const [bytes, filas] = FICHEROS.products;
  const dos = await mandar('/admin/products/import/actualizar', { fichero: bytes.toString('base64'), huella: 'otra', excluidas: todas(filas), marcados: todas(filas).map((id) => ({ id })) });
  assert.deepEqual([dos.status, dos.json], [409, { error: 'fichero_distinto' }], 'ha llegado al importador, que mira la huella');
});

test('SCRUM-2036e T5 · lo que pasa del tope se rechaza una vez y no llega a validarse', async () => {
  const esquemas = requiere('../dist/core/validation/schemas.js');
  const cuerpo = { name: 'A', tags: lista(100_000) };
  v8.setFlagsFromString('--expose_gc');
  const gc = vm.runInNewContext('gc');
  const retiene = (f) => { gc(); const antes = process.memoryUsage().heapUsed; const r = f(); gc(); return [r, (process.memoryUsage().heapUsed - antes) / 2 ** 20]; };
  const [sin, megasSin] = retiene(() => esquemas.customerCreateSchema.safeParse(cuerpo));
  assert.equal(sin.error.issues.length, 100_000, 'SUELO: el esquema a secas ya no guarda un error por elemento; este test ha dejado de medir');
  const [corta, megasCon] = retiene(() => pasaDelTope(cuerpo));
  assert.equal(corta, true);
  assert.ok(megasSin > 30 && megasCon < 5, `🔴 memoria: ${megasSin.toFixed(1)} MB validando, ${megasCon.toFixed(1)} MB con el tope`);

  const deVerdad = esquemas.customerCreateSchema.parse;
  let validadas = 0;
  esquemas.customerCreateSchema.parse = (...a) => { validadas += 1; return deVerdad(...a); };
  try {
    await mandar('/admin/customers', { name: 1 });
    assert.equal(validadas, 1, 'SUELO: el contador no ve validar a la ruta');
    const r = await mandar('/admin/customers', cuerpo);
    assert.deepEqual([r.status, r.json, validadas], [413, RECHAZO, 1], '🔴 el cuerpo ha llegado a la validación');
  } finally { esquemas.customerCreateSchema.parse = deVerdad; }
});

test('SCRUM-2036e T6 · 🔴 el aviso llega a la persona: la respuesta REAL, por el `apiRequest` y el `mensajeParaPersona` del panel', async () => {
  const r = await mandar('/quote/create', { lines: lista(TOPE + 1) });
  const { ctx } = cargarDashboard(RAIZ, { red: { fetch: async () => ({
    ok: false, status: r.status, statusText: 'Payload Too Large', headers: { get: () => 'application/json' }, json: async () => r.json, text: async () => r.texto,
  }) } });
  const err = await ctx.apiRequest('/quote/create', { method: 'POST', body: '{}' }).then(() => null, (e) => e);
  assert.equal(ctx.mensajeParaPersona(err, 'respaldo'), AVISO);
});
