#!/usr/bin/env node
// SCRUM-2068 · Censo de las entradas HUÉRFANAS de la lista de silenciados, por comercio.
//
// La lista es `merchants.flags -> CLAVE_DE_SILENCIADOS`, `[{id, desde}]` (SCRUM-1915). Una entrada es
// huérfana cuando su `id` no es de ningún cliente de ESE comercio: un cliente borrado antes del arreglo de
// SCRUM-2041b, o uno que nunca fue suyo. Para los envíos es inocua (`estadoDeSilencio` lo comprueba); es
// ruido para cualquier pantalla, export o censo que liste silenciados.
//
// Uso (desde la raíz del árbol, con `npm run build` hecho: la lista se lee con `silenciadosDe()` de dist):
//   node scripts/censo-silenciados-huerfanos.mjs                       # mide staging (solo lectura)
//   node scripts/censo-silenciados-huerfanos.mjs --clave DATABASE_URL_DEV
//   node scripts/censo-silenciados-huerfanos.mjs --limpiar             # SOLO staging, con el turno tomado
//   node scripts/censo-silenciados-huerfanos.mjs --sql                 # imprime la consulta de recuento, no conecta
//
// Imprime SOLO ids de comercio y recuentos. Ningún id, nombre ni teléfono de cliente.
//
// Lo que NO hace, y por qué:
//   · No usa `quitarSilencio` (src/core/envios/silencio.ts): exige que el cliente SEA del comercio y, si
//     no, devuelve `{ ok: false, motivo: 'not_found' }`. Por diseño no sirve para una huérfana. Y
//     `src/core/envios/*` es carril S1.
//   · No lee la lista en Node para reescribirla entera: la limpieza es UNA sentencia `jsonb_set` por
//     comercio, con la misma forma que la de `quitarSilencio`, que filtra en la propia base.
//   · No mide producción. Llama a `comprobarCredencialDeProduccion`, que niega el host de producción
//     esté donde esté el script. Para medir producción, `--sql` imprime la consulta de recuento (solo
//     lectura) y la decisión de dónde correrla es del fundador.
//
// Salida: 0 medido (o limpiado) · 2 CIEGO, destino que no cuadra o clave que falta · 1 error inesperado.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cargarEnvDelEquipo, resumenDeEnv } from './_cargar-env.mjs';
import { exigirDestinoCorrecto, comprobarCredencialDeProduccion, OK } from './_clave-vs-destino.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OK_DESTINO = OK;
export const CLAVE_DE_STAGING = 'DATABASE_URL_STAGING';

export function puedeLimpiar(clave, veredictoDestino) {
  return clave === CLAVE_DE_STAGING && veredictoDestino === OK_DESTINO;
}

function morir(msg, codigo) {
  console.error(`🔴 ${msg}`);
  process.exit(codigo);
}

// La única puerta a la base: los dos guards de destino ANTES de abrir el cliente (SCRUM-383 y 418).
async function conectar(clave, limpiarPedido) {
  const informeEnv = cargarEnvDelEquipo();
  const url = process.env[clave];
  if (!url) morir(`no hay ${clave} en el entorno. (No se imprime ningún valor.)\n${resumenDeEnv(informeEnv, { conNombres: true })}`, 2);
  const WORKTREE = path.basename(RAIZ);
  try { exigirDestinoCorrecto(clave, url, WORKTREE); } catch (e) { morir(`el destino NO cuadra (SCRUM-383):\n   ${e.message}`, 2); }
  const prod = comprobarCredencialDeProduccion(clave, url, WORKTREE);
  if (prod.veredicto !== OK) morir(`SCRUM-418 no aprueba este destino:\n   ${prod.mensaje}`, 2);
  if (limpiarPedido && !puedeLimpiar(clave, prod.veredicto)) morir(`--limpiar solo escribe con ${CLAVE_DE_STAGING}; pediste ${clave}`, 2);
  const { PrismaClient } = await import('@prisma/client');
  return new PrismaClient({ datasourceUrl: url });
}

// El testigo SEMBRADO: un comercio que no existe (-1) con una entrada que no es de nadie (-1). Va dentro de
// la propia consulta de lectura (UNION ALL), así que no escribe nada. Si el recorrido no lo ve como
// «1 entrada, 1 huérfana», el instrumento no sabe contar y lo dice: CIEGO, no «0 huérfanas».
const TESTIGO = -1;

function claveSegura(clave) {
  if (!/^[A-Z_]+$/.test(String(clave))) throw new Error(`clave de flags inesperada: ${clave}`);
  return `'${clave}'`;
}

// La lista de un comercio, como array o como '[]' si no lo es (así jsonb_array_elements nunca lanza).
const comoLista = (expr, k) => `CASE WHEN jsonb_typeof(${expr} -> ${k}) = 'array' THEN ${expr} -> ${k} ELSE '[]'::jsonb END`;

/** Lectura: por comercio, sus flags y los ids de SUS clientes que aparecen en la lista. Con el testigo. */
export function sqlDeLectura(clave) {
  const k = claveSegura(clave);
  return `WITH m AS (
  SELECT id, flags FROM merchants
  UNION ALL
  SELECT ${TESTIGO}, jsonb_build_object(${k}, jsonb_build_array(jsonb_build_object('id', ${TESTIGO}, 'desde', '')))
)
SELECT m.id AS merchant_id,
       m.flags AS flags,
       COALESCE((SELECT array_agg(c.id) FROM customers c
                  WHERE c.merchant_id = m.id
                    AND c.id::text IN (SELECT e ->> 'id' FROM jsonb_array_elements(${comoLista('m.flags', k)}) e)),
                '{}') AS ids_de_clientes
  FROM m
 ORDER BY m.id`;
}

/** Recuento en SQL puro (segunda sonda, y lo que imprime `--sql`). No mira si cada id es entero. */
export function sqlDeRecuento(clave) {
  const k = claveSegura(clave);
  return `SELECT m.id AS comercio,
       CASE WHEN m.flags -> ${k} IS NULL THEN 'sin lista'
            WHEN jsonb_typeof(m.flags -> ${k}) <> 'array' THEN 'ilegible'
            ELSE 'legible' END AS estado,
       jsonb_array_length(${comoLista('m.flags', k)}) AS entradas,
       (SELECT count(*) FROM jsonb_array_elements(${comoLista('m.flags', k)}) e
         WHERE NOT EXISTS (SELECT 1 FROM customers c
                            WHERE c.merchant_id = m.id AND c.id::text = (e ->> 'id')))::int AS huerfanas
  FROM merchants m
 ORDER BY m.id;`;
}

/** Limpieza de UN comercio ($1): conserva solo las entradas cuyo id es de un cliente suyo. */
export function sqlDeLimpieza(clave) {
  const k = claveSegura(clave);
  return `UPDATE merchants
   SET flags = jsonb_set(flags, ARRAY[${k}]::text[],
         (SELECT COALESCE(jsonb_agg(e), '[]'::jsonb)
            FROM jsonb_array_elements(flags -> ${k}) e
           WHERE EXISTS (SELECT 1 FROM customers c
                          WHERE c.merchant_id = merchants.id
                            AND c.id::text = (e ->> 'id'))), false)
 WHERE id = $1::int
   AND jsonb_typeof(flags -> ${k}) = 'array'`;
}

/**
 * La lógica pura. `entradas` es lo que devuelve `silenciadosDe()` de la casa: un array, o `null` si la
 * lista no se puede leer. Una lista ilegible se DECLARA: no lleva recuento, para que nadie la sume como 0.
 */
export function clasificar(entradas, idsDeClientes) {
  if (entradas === null) return { legible: false };
  const huerfanas = entradas.filter((e) => !idsDeClientes.has(e.id)).length;
  return { legible: true, entradas: entradas.length, huerfanas };
}

export function resumir(filas) {
  const legibles = filas.filter((f) => f.legible);
  return {
    comercios: filas.length,
    entradas: legibles.reduce((s, f) => s + f.entradas, 0),
    huerfanas: legibles.reduce((s, f) => s + f.huerfanas, 0),
    ilegibles: filas.length - legibles.length,
    conHuerfanas: legibles.filter((f) => f.huerfanas > 0).map((f) => f.merchantId),
  };
}

const ciego = (motivo) => ({ estado: 'CIEGO', motivo });

/** Recorre los comercios con la consulta de lectura. `puerta` = { silenciadosDe, CLAVE_DE_SILENCIADOS }. */
export async function medir(cliente, puerta) {
  let filas;
  try {
    filas = await cliente.$queryRawUnsafe(sqlDeLectura(puerta.CLAVE_DE_SILENCIADOS));
  } catch (e) {
    return ciego(`la tabla no se pudo leer: ${String(e?.message ?? e).split('\n')[0]}`);
  }
  if (!Array.isArray(filas)) return ciego('la lectura no devolvió filas');
  const clasificadas = filas.map((f) => ({
    merchantId: Number(f.merchant_id),
    ...clasificar(puerta.silenciadosDe(f.flags), new Set((f.ids_de_clientes ?? []).map(Number))),
  }));
  const testigo = clasificadas.find((f) => f.merchantId === TESTIGO);
  if (!testigo || !testigo.legible || testigo.entradas !== 1 || testigo.huerfanas !== 1) {
    return ciego('el testigo sembrado (comercio -1, 1 entrada huérfana) no salió como 1 de 1: el instrumento no sabe contar');
  }
  const reales = clasificadas.filter((f) => f.merchantId !== TESTIGO);
  if (reales.length === 0) return ciego('0 comercios: no he mirado nada');
  return { estado: 'MEDIDO', filas: reales, resumen: resumir(reales) };
}

export function informe(r) {
  if (r.estado !== 'MEDIDO') return [`CIEGO · ${r.motivo}`];
  const lineas = r.filas
    .filter((f) => !f.legible || f.entradas > 0)
    .map((f) => (f.legible
      ? `comercio ${f.merchantId} · entradas ${f.entradas} · huérfanas ${f.huerfanas}`
      : `comercio ${f.merchantId} · ILEGIBLE: silenciadosDe() no sabe leer su lista; no se cuenta ni se limpia`));
  const s = r.resumen;
  const sinLista = r.filas.filter((f) => f.legible && f.entradas === 0).length;
  lineas.push(`(${sinLista} comercios con la lista vacía o sin lista; testigo sembrado visto: 1 de 1)`);
  lineas.push(`TOTAL · huérfanas ${s.huerfanas} sobre ${s.comercios} comercios y ${s.entradas} entradas · ilegibles ${s.ilegibles} · comercios con huérfanas: ${s.conHuerfanas.join(', ') || 'ninguno'}`);
  return lineas;
}

/** Una sentencia por comercio legible con huérfanas. Devuelve [{merchantId, filas}]. */
export async function limpiar(cliente, medido, clave) {
  if (medido.estado !== 'MEDIDO') throw new Error('no se limpia sobre una medición CIEGA');
  const sql = sqlDeLimpieza(clave);
  const hechas = [];
  for (const f of medido.filas) {
    if (!f.legible || f.huerfanas === 0 || f.merchantId <= 0) continue;
    hechas.push({ merchantId: f.merchantId, filas: Number(await cliente.$executeRawUnsafe(sql, f.merchantId)) });
  }
  return hechas;
}

// ─── Ejecución ────────────────────────────────────────────────────────────────────────────────────
function opcion(nombre) {
  const i = process.argv.indexOf(`--${nombre}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const puerta = await import(pathToFileURL(path.join(RAIZ, 'dist/core/envios/puertaDeEnvio.js')).href)
    .catch((e) => morir(`no pude cargar silenciadosDe() de dist (¿npm run build?): ${e.message}`, 2));
  if (process.argv.includes('--sql')) {
    console.log(sqlDeRecuento(puerta.CLAVE_DE_SILENCIADOS));
    return;
  }
  const limpiarPedido = process.argv.includes('--limpiar');
  const clave = opcion('clave') || CLAVE_DE_STAGING;
  const cliente = await conectar(clave, limpiarPedido);
  try {
    const [{ db }] = await cliente.$queryRawUnsafe('SELECT current_database() AS db');
    console.log(`base: ${db} · clave: ${clave} · modo: ${limpiarPedido ? 'LIMPIAR' : 'solo lectura'}`);
    const antes = await medir(cliente, puerta);
    console.log(informe(antes).map((l) => `  ${l}`).join('\n'));
    if (antes.estado !== 'MEDIDO') process.exitCode = 2;
    else {
      const sondaSql = await cliente.$queryRawUnsafe(sqlDeRecuento(puerta.CLAVE_DE_SILENCIADOS));
      const porComercio = new Map(sondaSql.map((f) => [Number(f.comercio), Number(f.huerfanas)]));
      const discrepan = antes.filas.filter((f) => f.legible && porComercio.get(f.merchantId) !== f.huerfanas);
      console.log(`  contraste con el recuento en SQL: ${discrepan.length === 0 ? 'coincide' : 'DISCREPA en ' + discrepan.map((f) => f.merchantId).join(', ')} (${antes.filas.filter((f) => f.legible).length} comercios legibles)`);
      if (limpiarPedido) {
        const hechas = await limpiar(cliente, antes, puerta.CLAVE_DE_SILENCIADOS);
        console.log(`LIMPIEZA · ${hechas.length} sentencias: ${hechas.map((h) => `comercio ${h.merchantId} → ${h.filas} fila`).join(' · ') || 'ninguna'}`);
        const despues = await medir(cliente, puerta);
        console.log('DESPUÉS:');
        console.log(informe(despues).map((l) => `  ${l}`).join('\n'));
        if (despues.estado !== 'MEDIDO' || despues.resumen.huerfanas !== 0) process.exitCode = 2;
      }
    }
  } finally {
    await cliente.$disconnect().catch(() => {});
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => morir(`error inesperado: ${e?.message ?? e}`, 1));
}
