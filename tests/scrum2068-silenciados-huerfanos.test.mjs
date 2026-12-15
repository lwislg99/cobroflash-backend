// SCRUM-2068 · el censo de las entradas huérfanas de la lista de silenciados (`merchants.flags`).
//
// Una entrada es huérfana cuando su `id` no es de ningún cliente de ESE comercio. El instrumento es
// `scripts/censo-silenciados-huerfanos.mjs`: lee, cuenta por comercio y, con `--limpiar` y la clave de
// staging, quita las huérfanas con UNA sentencia `jsonb_set` por comercio.
//
// Aquí se prueba sin Postgres: la lógica pura, el recorrido entero con el doble de la casa
// (`tests/_envio-doblado.mjs`) y la forma de la sentencia de limpieza. La lista se lee con
// `silenciadosDe()` de la casa (dist), no con una copia: lo que la casa llama ilegible, aquí también.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dobleDeLaBase } from './_envio-doblado.mjs';

const { silenciadosDe, CLAVE_DE_SILENCIADOS } = await import('../dist/core/envios/puertaDeEnvio.js');
const censo = await import('../scripts/censo-silenciados-huerfanos.mjs');
const puerta = { silenciadosDe, CLAVE_DE_SILENCIADOS };

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Nadie es huérfano: el censo diría «0» siempre.
    fichero: 'scripts/censo-silenciados-huerfanos.mjs',
    de: '  const huerfanas = entradas.filter((e) => !idsDeClientes.has(e.id)).length;\n',
    a: '  const huerfanas = 0;\n',
    cae: 'SCRUM-2068 · clasificar: cuenta como huérfana solo la entrada cuyo id no es de un cliente del comercio',
  },
  {
    // La lista ilegible se suma como vacía: el defecto que el control declara.
    fichero: 'scripts/censo-silenciados-huerfanos.mjs',
    de: '  if (entradas === null) return { legible: false };\n',
    a: '  if (entradas === null) return { legible: true, entradas: 0, huerfanas: 0 };\n',
    cae: 'SCRUM-2068 · clasificar: una lista ilegible se DECLARA, no se cuenta como 0',
  },
  {
    // Sin mirar el testigo sembrado: un instrumento que no ve sale verde.
    fichero: 'scripts/censo-silenciados-huerfanos.mjs',
    de: '  if (!testigo || !testigo.legible || testigo.entradas !== 1 || testigo.huerfanas !== 1) {\n',
    a: '  if (false) {\n',
    cae: 'SCRUM-2068 · medir: sin el testigo sembrado el instrumento dice CIEGO, no verde',
  },
];

const lista = (...ids) => ({ [CLAVE_DE_SILENCIADOS]: ids.map((id) => ({ id, desde: '2026-12-11T00:00:00.000Z' })) });

// Filas como las devuelve la lectura: el testigo sembrado (comercio -1) va dentro de la propia consulta.
const TESTIGO = { merchant_id: -1, flags: lista(-1), ids_de_clientes: [] };
const filasDeStaging = () => [
  TESTIGO,
  { merchant_id: 1, flags: null, ids_de_clientes: [] },
  { merchant_id: 2, flags: lista(3967, 10, 11), ids_de_clientes: [10, 11] },
  { merchant_id: 3, flags: { [CLAVE_DE_SILENCIADOS]: 'no-es-una-lista' }, ids_de_clientes: [] },
];

test('SCRUM-2068 · clasificar: cuenta como huérfana solo la entrada cuyo id no es de un cliente del comercio', () => {
  const r = censo.clasificar(silenciadosDe(lista(5, 6, 7)), new Set([5, 7]));
  assert.deepEqual(r, { legible: true, entradas: 3, huerfanas: 1 });
});

test('SCRUM-2068 · clasificar: una lista vacía o sin clave es legible y da 0 sobre 0 entradas', () => {
  assert.deepEqual(censo.clasificar(silenciadosDe(null), new Set()), { legible: true, entradas: 0, huerfanas: 0 });
  assert.deepEqual(censo.clasificar(silenciadosDe(lista()), new Set([1])), { legible: true, entradas: 0, huerfanas: 0 });
});

test('SCRUM-2068 · clasificar: una lista ilegible se DECLARA, no se cuenta como 0', () => {
  const r = censo.clasificar(silenciadosDe({ [CLAVE_DE_SILENCIADOS]: { id: 1 } }), new Set());
  assert.equal(r.legible, false, '🔴 una lista que silenciadosDe no sabe leer salió como legible');
  assert.equal(r.huerfanas, undefined, '🔴 una lista ilegible lleva un recuento: se leería como «0 huérfanas»');
});

test('SCRUM-2068 · medir con el doble: recuento por comercio, ilegible declarado y población en el total', async () => {
  const cliente = dobleDeLaBase({ $queryRawUnsafe: () => filasDeStaging() });
  const r = await censo.medir(cliente, puerta);
  assert.equal(r.estado, 'MEDIDO', r.motivo);
  assert.deepEqual(
    r.filas.map((f) => [f.merchantId, f.legible, f.entradas, f.huerfanas]),
    [[1, true, 0, 0], [2, true, 3, 1], [3, false, undefined, undefined]],
  );
  assert.deepEqual(r.resumen, { comercios: 3, entradas: 3, huerfanas: 1, ilegibles: 1, conHuerfanas: [2] });
  const texto = censo.informe(r).join('\n');
  assert.match(texto, /sobre 3 comercios y 3 entradas/);
  assert.match(texto, /comercio 3 · ILEGIBLE/);
  assert.doesNotMatch(texto, /3967/, '🔴 el informe imprime un id de cliente');
});

test('SCRUM-2068 · medir: sin el testigo sembrado el instrumento dice CIEGO, no verde', async () => {
  const sinTestigo = dobleDeLaBase({ $queryRawUnsafe: () => filasDeStaging().slice(1) });
  const r = await censo.medir(sinTestigo, puerta);
  assert.equal(r.estado, 'CIEGO');
  const vacia = dobleDeLaBase({ $queryRawUnsafe: () => [TESTIGO] });
  assert.equal((await censo.medir(vacia, puerta)).estado, 'CIEGO', '🔴 0 comercios salió como medido');
  const rota = dobleDeLaBase({ $queryRawUnsafe: () => { throw new Error('relation "merchants" does not exist'); } });
  const rr = await censo.medir(rota, puerta);
  assert.equal(rr.estado, 'CIEGO');
  assert.match(rr.motivo, /no se pudo leer/);
});

test('SCRUM-2068 · la lectura siembra el testigo en la propia consulta y no escribe', () => {
  const sql = censo.sqlDeLectura(CLAVE_DE_SILENCIADOS);
  assert.match(sql, /UNION ALL/);
  assert.match(sql, /-1/);
  assert.doesNotMatch(sql, /\b(UPDATE|INSERT|DELETE)\b/i);
});

test('SCRUM-2068 · limpiar: una sentencia jsonb_set por comercio con huérfanas, nunca flags entero desde Node', async () => {
  const sql = censo.sqlDeLimpieza(CLAVE_DE_SILENCIADOS);
  assert.match(sql, /SET flags = jsonb_set\(flags,/);
  assert.match(sql, /jsonb_array_elements\(flags -> /);
  assert.match(sql, /c\.merchant_id = merchants\.id/);
  assert.match(sql, /jsonb_typeof\(flags -> '[A-Z_]+'\) = 'array'/);
  assert.match(sql, /WHERE id = \$1::int/);
  assert.doesNotMatch(sql, /SET flags = \$/);

  const llamadas = [];
  const cliente = dobleDeLaBase({
    $queryRawUnsafe: () => filasDeStaging(),
    $executeRawUnsafe: (texto, ...params) => { llamadas.push(params); return 1; },
  });
  const medido = await censo.medir(cliente, puerta);
  const hechas = await censo.limpiar(cliente, medido, CLAVE_DE_SILENCIADOS);
  assert.deepEqual(llamadas, [[2]], '🔴 limpió un comercio sin huérfanas, uno ilegible o el testigo');
  assert.deepEqual(hechas, [{ merchantId: 2, filas: 1 }]);
});

test('SCRUM-2068 · limpiar solo escribe con la clave de staging y el destino en OK', () => {
  assert.equal(censo.puedeLimpiar('DATABASE_URL_STAGING', censo.OK_DESTINO), true);
  assert.equal(censo.puedeLimpiar('DATABASE_URL', censo.OK_DESTINO), false);
  assert.equal(censo.puedeLimpiar('DATABASE_URL_DEV', censo.OK_DESTINO), false);
  assert.equal(censo.puedeLimpiar('DATABASE_URL_STAGING', 'no_cuadra'), false);
});
