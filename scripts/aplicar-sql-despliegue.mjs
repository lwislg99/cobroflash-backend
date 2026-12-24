#!/usr/bin/env node
// scripts/aplicar-sql-despliegue.mjs — SCRUM-2005 (fase 2)
//
// EL SQL ADITIVO SE APLICA AL DESPLEGAR, DENTRO DE RAILWAY, SIN QUE LA LLAVE SALGA DE ALLÍ.
//
// Orden del fundador, 10-dic-2026 (literal y localizador en `docs/master/SCRUM-2005.md`): «quiero
// que hagas eso ya que lances tyu klas sqls». La fase 1 aplica en dev y staging desde un árbol. Ésta
// es la de producción: corre como «Pre-deploy Command» de Railway (se pone en la PANTALLA del
// servicio, no en railway.json), antes de que arranque la versión nueva. Si sale con un código
// distinto de 0, Railway NO despliega y la versión de antes sigue sirviendo.
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// EN ORDEN, Y CADA PASO PARA SI NO CUADRA
//
//   0 · INTERRUPTOR. `SQL_AL_DESPLEGAR` APAGADO por defecto: sólo `on` exacto lo enciende.
//       Apagado, no lee nada, no conecta con nada y sale 0 (el despliegue sigue como hoy).
//   1 · FICHEROS (`docs/sql/despliegue/`), con el filtro estricto de la fase 1, ANTES de conectar.
//       Uno que no lo pasa → sale 1 sin haber buscado siquiera la llave.
//   2 · DESTINO. Sin argumentos, SÓLO dentro de Railway (un Linux con
//       `RAILWAY_PROJECT_ID` o `RAILWAY_ENVIRONMENT_ID`; SCRUM-2082) y con el `DATABASE_URL` del propio servicio. Desde un árbol
//       sólo existe `--base staging`, con las comprobaciones de la casa (SCRUM-383/418, el marcador
//       YAQU_STAGING) y el turno. `--dir` sólo con `--base staging`: en Railway el directorio no se
//       elige.
//   3 · UNA TRANSACCIÓN (`_sql-despliegue.mjs`): timeouts, cerrojo, registro, huellas, catálogo.
//   4 · COMPROBACIÓN después de confirmar: cada objeto, en el catálogo Y usado por una consulta.
//
// La URL nunca se imprime (regla 9). `--ensayo` hace todo y deshace la transacción al final.
//
// Salidas: 0 hecho, nada que hacer o apagado · 1 rechazado, parada o fallo · 2 entorno/destino ·
//          5 turno de staging ocupado.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DIR_DESPLIEGUE, INTERRUPTOR, Parada, aplicarEnTransaccion, dentroDeRailway, existeObjeto, interruptorEncendido, leerFicheros,
} from './_sql-despliegue.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opcion = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null; };
const ENSAYO = args.includes('--ensayo');

// Lo único que se usa antes de cargar nada: quitar de un texto lo que parezca una URL con llave.
const tapar = (t) => String(t ?? '').replace(/[a-z][a-z0-9+.-]*:\/\/[^\s'"]+/gi, '«url tapada»');
function morir(mensaje, codigo) {
  console.error(`\n🔴 ${tapar(mensaje)}\n`);
  process.exit(codigo);
}

// ── 0 · INTERRUPTOR ────────────────────────────────────────────────────────────────────────
if (!interruptorEncendido(process.env)) {
  console.log(`[sql-al-desplegar] APAGADO (${INTERRUPTOR} no es «on»): no se lee ni se aplica nada. El despliegue sigue.`);
  process.exit(0);
}

const nombreBase = opcion('base');
if (args.includes('--base') && nombreBase !== 'staging') morir('--base sólo admite «staging». Producción se aplica DENTRO de Railway, sin argumentos.', 2);
if (opcion('dir') && nombreBase !== 'staging') morir('--dir sólo con --base staging: en Railway el directorio no se elige.', 2);
const dir = path.resolve(RAIZ, opcion('dir') || DIR_DESPLIEGUE);

// ── 1 · FICHEROS, antes de conectar ────────────────────────────────────────────────────────
console.log(`── 1 · FICHEROS (${path.relative(RAIZ, dir) || dir}) ──`);
const lectura = leerFicheros(dir);
if (!lectura.ok) morir(`NO SE CONECTA: los ficheros no pasan, antes de conectar con nada.\n   ${lectura.errores.join('\n   ')}`, 1);
for (const f of lectura.ficheros) console.log(`   ${f.nombre} · sha256 ${f.sha.slice(0, 16)}… · ${f.sentencias.length} sentencia(s): ${f.sentencias.map((s) => s.forma).join(' · ')}`);

// ── 2 · DESTINO ────────────────────────────────────────────────────────────────────────────
let url, redactar = tapar, describir = () => '(Railway)', baseEsperada = null;
if (nombreBase === 'staging') {
  const { cargarEnvDelEquipo, resumenDeEnv } = await import('./_cargar-env.mjs');
  const { describirBD, parseBDSegura, redactarSecretos, assertSafeStagingUrl } = await import('./_db-guard.mjs');
  const { exigirDestinoCorrecto, comprobarCredencialDeProduccion, OK } = await import('./_clave-vs-destino.mjs');
  redactar = (t) => tapar(redactarSecretos(t));
  describir = describirBD;
  const informe = cargarEnvDelEquipo();
  url = process.env.DATABASE_URL_STAGING;
  if (!url) morir(`no hay DATABASE_URL_STAGING en el entorno. (No se imprime ningún valor.)\n${resumenDeEnv(informe, { conNombres: true })}`, 2);
  const wt = path.basename(RAIZ);
  try { exigirDestinoCorrecto('DATABASE_URL_STAGING', url, wt); } catch (e) { morir(`el destino NO cuadra (SCRUM-383):\n   ${e.message}`, 2); }
  const r418 = comprobarCredencialDeProduccion('DATABASE_URL_STAGING', url, wt);
  if (r418.veredicto !== OK) morir(`SCRUM-418 no aprueba este destino:\n   ${r418.mensaje}`, 2);
  if (parseBDSegura(url)?.base !== 'railway') morir('DATABASE_URL_STAGING no apunta a la base «railway» de staging.', 2);
  const chk = assertSafeStagingUrl(url, process.env.DATABASE_URL);
  if (!chk.safe) morir(`no es una URL de staging segura (${chk.reason}).`, 2);
  baseEsperada = 'railway';
} else {
  if (!dentroDeRailway(process.env)) {
    morir('fuera de Railway no se aplica nada sin `--base staging`: producción se aplica DENTRO de Railway, como Pre-deploy Command.', 2);
  }
  url = process.env.DATABASE_URL;
  if (!url) morir('dentro de Railway pero sin DATABASE_URL en el servicio.', 2);
}
console.log(`\n── 2 · DESTINO ──\n   ${nombreBase === 'staging' ? `--base staging · ${describir(url)}` : `Railway · entorno ${process.env.RAILWAY_ENVIRONMENT_NAME ?? '(sin nombre)'}`}`);

// ── conexión ───────────────────────────────────────────────────────────────────────────────
const { PrismaClient } = await import('@prisma/client');
const cliente = new PrismaClient({ datasourceUrl: url });
const qi = (n) => `"${String(n).replace(/"/g, '""')}"`;
const etiqueta = (o) => (o.tipo === 'columna' ? `columna ${o.tabla}.${o.columna}` : o.tipo === 'indice' ? `índice ${o.indice}` : `tabla ${o.tabla}`);

/** Dos controles de tipos DISTINTOS: el catálogo, y una operación que USA el objeto. */
async function comprobar(o) {
  const catalogo = await existeObjeto(cliente, o);
  let uso = false;
  try {
    if (o.tipo === 'columna') { await cliente.$queryRawUnsafe(`SELECT ${qi(o.columna)} FROM ${qi(o.esquema)}.${qi(o.tabla)} LIMIT 0`); uso = true; }
    else if (o.tipo === 'tabla') { await cliente.$queryRawUnsafe(`SELECT ${o.columnas.map(qi).join(', ')} FROM ${qi(o.esquema)}.${qi(o.tabla)} LIMIT 0`); uso = true; }
    else {
      const [r] = await cliente.$queryRawUnsafe('SELECT i.indisvalid AS valido, i.indisunique AS unico FROM pg_index i WHERE i.indexrelid = to_regclass($1)', `${qi(o.esquema)}.${qi(o.indice)}`);
      uso = Boolean(r?.valido) && r.unico === o.unico;
    }
  } catch { uso = false; }
  return { ok: catalogo && uso, catalogo, uso };
}

class Ensayo extends Error {}

let lock = null;
let codigo = 1;
try {
  const [{ db }] = await cliente.$queryRawUnsafe('SELECT current_database() AS db');
  console.log(`   current_database() = ${db}`);
  if (baseEsperada && db !== baseEsperada) throw new Error(`el servidor dice «${db}», y se esperaba «${baseEsperada}»`);

  if (nombreBase === 'staging') {
    const { adquirirLock, TTL_POR_DEFECTO_MS, CODIGO_SALIDA_LOCK_AJENO } = await import('./_staging-lock.mjs');
    const { dueñoActual } = await import('./_identidad-sesion.mjs');
    const dueño = dueñoActual();
    const fin = Date.now() + 15 * 60 * 1000;
    const r = await adquirirLock(cliente, { dueño, ttlMs: TTL_POR_DEFECTO_MS, tipo: 'suelto', ref: 'aplicar-sql-despliegue', finPrevistoMs: fin, señalAntesDeMs: fin });
    if (!r.ok && r.motivo === 'no-es-staging') throw new Error(`la base «${r.db}» NO lleva el marcador de staging: no es staging`);
    if (!r.ok && r.motivo === 'ocupado') {
      console.error(`   🔒 turno TOMADO por «${r.lock.dueño}» desde ${r.lock.desdeIso}. No se toca.`);
      codigo = CODIGO_SALIDA_LOCK_AJENO;
      throw Object.assign(new Error('turno ocupado'), { silencioso: true });
    }
    if (!r.ok) throw new Error(`no se pudo tomar el turno: ${r.motivo}`);
    lock = { marca: r.marca, dueño, adoptado: r.adoptado };
    console.log(`   turno de staging ${r.adoptado ? 'adoptado' : 'tomado'} por «${dueño}»`);
  }

  // ── 3 · UNA TRANSACCIÓN ───────────────────────────────────────────────────────────────────
  console.log(`\n── 3 · UNA TRANSACCIÓN${ENSAYO ? ' (ENSAYO: se deshace al final)' : ''} ──`);
  let salida = null;
  try {
    await cliente.$transaction(async (tx) => {
      salida = await aplicarEnTransaccion(tx, lectura.ficheros, (m) => console.log(`   ${m}`));
      if (ENSAYO) throw new Ensayo();
    }, { maxWait: 10_000, timeout: 120_000 });
  } catch (e) {
    if (!(e instanceof Ensayo)) throw e;
  }
  for (const r of salida.resultado) console.log(`   ${r.estado === 'aplicado' ? '+' : '='} ${r.nombre}: ${r.estado}`);
  if (salida.huerfanos.length) console.log(`   ⚠️ registrados que ya no están en el directorio (no se tocan): ${salida.huerfanos.join(', ')}`);
  if (ENSAYO) {
    console.log('\n   ENSAYO: la transacción se ha DESHECHO. La base está como antes.\n');
    codigo = 0;
    throw Object.assign(new Error('ensayo'), { silencioso: true });
  }

  // ── 4 · COMPROBACIÓN, ya confirmada ────────────────────────────────────────────────────────
  console.log('\n── 4 · COMPROBACIÓN (leyendo la base) ──');
  let malos = 0;
  for (const f of lectura.ficheros) {
    for (const s of f.sentencias) {
      for (const o of s.objetos) {
        const c = await comprobar(o);
        if (!c.ok) malos++;
        console.log(`   ${c.ok ? '✅' : '🔴'} ${f.nombre} · ${etiqueta(o)} · catálogo=${c.catalogo} · uso=${c.uso}`);
      }
    }
  }
  if (malos) throw new Error(`${malos} comprobación(es) en rojo después de confirmar`);
  const n = (e) => salida.resultado.filter((r) => r.estado === e).length;
  console.log(`\n   ✅ ${db} · aplicados ${n('aplicado')} · ya estaban ${n('ya_estaba')} · registrados de antes ${n('registrado')}\n`);
  codigo = 0;
} catch (e) {
  if (e instanceof Parada) console.error(`\n🔴 PARADA: ${redactar(e.message)}\n   La transacción se ha deshecho: no se ha aplicado NADA.\n`);
  else if (!e.silencioso) console.error(`\n🔴 ${redactar(e.message)}\n`);
} finally {
  if (lock && !lock.adoptado) {
    const { soltarLock } = await import('./_staging-lock.mjs');
    const r = await soltarLock(cliente, { marcaPropia: lock.marca, dueño: lock.dueño }).catch((err) => ({ soltado: false, motivo: err.message }));
    console.log(r.soltado ? '   turno de staging SOLTADO' : `   ⚠️ el turno NO se soltó (${r.motivo}); vence solo por TTL`);
  }
  await cliente.$disconnect().catch(() => {});
}
process.exit(codigo);
