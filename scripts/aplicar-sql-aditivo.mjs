#!/usr/bin/env node
// scripts/aplicar-sql-aditivo.mjs — SCRUM-2005 (fase 1)
//
// UNA SESIÓN APLICA UN ALTER ADITIVO EN DEV O EN STAGING, SIN QUE EL FUNDADOR PEGUE NADA.
//
// Orden del fundador, 10-dic-2026, en el chat del orquestador (literal, con sus erratas; registro
// y localizador en `docs/master/SCRUM-2005.md`): «quiero que hagas eso ya que lances tyu klas sqls».
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// LO QUE HACE, EN ORDEN, Y CADA PASO PARA SI NO CUADRA
//
//   1 · DESTINO. Sólo dos bases, cada una con SU clave y SU nombre de base: `dev` →
//       `DATABASE_URL_DEV` → `yaqu_dev_javier`; `staging` → `DATABASE_URL_STAGING` → `railway`.
//       Se exigen las dos preguntas de la casa: la clave apunta a donde promete (SCRUM-383) y no
//       es producción (SCRUM-418, por DESTINO). Y una tercera, al servidor: `current_database()`.
//       PRODUCCIÓN NO EXISTE AQUÍ: no hay `--base produccion`, y la fase 2 la aplica Railway por
//       dentro, sin que la llave salga de allí.
//   2 · FILTRO ESTRICTO (`_filtro-sql-aditivo.mjs`): guarda de dev ∩ consejero ∩ lista del
//       ticket, con gramática cerrada. Lo desconocido se rechaza.
//   3 · TURNO (sólo staging): se toma el de `--base staging` (el marcador YAQU_STAGING, que de
//       paso certifica que la base ES staging) y se suelta al acabar, pase lo que pase.
//   4 · ESTADO PREVIO en el catálogo: lo que ya está se salta y se dice (idempotente); lo que
//       está a medias PARA.
//   5 · PREVIEW (`preview-migracion.mjs`, con su control positivo): cada sentencia pendiente
//       tiene que estar en el diff «base → schema.prisma». Si el esquema no la pide, no se aplica
//       (A5: el DDL sale de `prisma migrate diff`).
//   6 · APLICAR, sólo con `--go`, en UNA transacción (`BEGIN … COMMIT`): todo o nada.
//   7 · COMPROBAR, leyendo la base y no este mensaje: dos controles de tipos DISTINTOS por objeto
//       (el catálogo, y una consulta que lo USA) más `current_database()`, y el preview otra vez:
//       lo aplicado ya no puede salir en el diff.
//
// Regla 9: la URL nunca se imprime ni va en argv; viaja en el entorno del hijo.
//
// USO:
//   node scripts/aplicar-sql-aditivo.mjs --base staging --file <x.sql> [--schema <schema.prisma>]        → ENSAYO
//   node scripts/aplicar-sql-aditivo.mjs --base staging --file <x.sql> [--schema <schema.prisma>] --go   → aplica
//   (las credenciales, por YAQU_ENV_FILE: `_cargar-env.mjs`)
//
// Salidas: 0 hecho (o nada que hacer, comprobado) · 1 rechazado o fallido · 2 entorno/destino ·
//          5 turno de staging ocupado.

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cargarEnvDelEquipo, resumenDeEnv } from './_cargar-env.mjs';
import { describirBD, parseBDSegura, redactarSecretos, assertSafeStagingUrl } from './_db-guard.mjs';
import { exigirDestinoCorrecto, comprobarCredencialDeProduccion, OK } from './_clave-vs-destino.mjs';
import { filtrarEstricto, cotejarConPreview, planificar, FORMAS_DEL_TICKET } from './_filtro-sql-aditivo.mjs';
import { previewMigracion, rutaCliLocal } from './preview-migracion.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const BASES = Object.freeze({
  dev: { clave: 'DATABASE_URL_DEV', base: 'yaqu_dev_javier', turno: false },
  staging: { clave: 'DATABASE_URL_STAGING', base: 'railway', turno: true },
});

function morir(mensaje, codigo = 1) {
  console.error(`\n🔴 ${redactarSecretos(mensaje)}\n`);
  process.exit(codigo);
}

const args = process.argv.slice(2);
const opcion = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null; };
const GO = args.includes('--go');
const nombreBase = opcion('base');
const ruta = opcion('file');
const schema = path.resolve(opcion('schema') || path.join(RAIZ, 'prisma', 'schema.prisma'));

if (!nombreBase || !Object.hasOwn(BASES, nombreBase)) {
  morir(`--base tiene que ser ${Object.keys(BASES).join(' o ')}. Producción NO se aplica desde un árbol: ` +
    'la llave no sale de Railway (SCRUM-2005, fase 2).', 2);
}
if (!ruta) morir('falta `--file <ruta.sql>`', 2);
if (!fs.existsSync(ruta)) morir(`no existe el fichero: ${ruta}`, 2);
if (!fs.existsSync(schema)) morir(`no existe el schema: ${schema}`, 2);
const { clave, base: baseEsperada, turno } = BASES[nombreBase];

// ── 1 · DESTINO ─────────────────────────────────────────────────────────────────────────────
const informeEnv = cargarEnvDelEquipo();
const url = process.env[clave];
if (!url) morir(`no hay ${clave} en el entorno. (No se imprime ningún valor.)\n${resumenDeEnv(informeEnv, { conNombres: true })}`, 2);
const WORKTREE = path.basename(RAIZ);
console.log('── 1 · DESTINO ─────────────────────────────────────────────');
console.log(`   --base ${nombreBase} · clave ${clave} · worktree ${WORKTREE}`);
try { exigirDestinoCorrecto(clave, url, WORKTREE); } catch (e) { morir(`el destino NO cuadra (SCRUM-383):\n   ${e.message}`, 2); }
{
  const r = comprobarCredencialDeProduccion(clave, url, WORKTREE);
  if (r.veredicto !== OK) morir(`SCRUM-418 no aprueba este destino:\n   ${r.mensaje}`, 2);
}
const bd = parseBDSegura(url);
if (!bd || bd.base !== baseEsperada) morir(`${clave} apunta a «${bd?.base ?? 'ilegible'}», y --base ${nombreBase} es «${baseEsperada}».`, 2);
if (nombreBase === 'staging') {
  const chk = assertSafeStagingUrl(url, process.env.DATABASE_URL);
  if (!chk.safe) morir(`no es una URL de staging segura (${chk.reason}).`, 2);
}
console.log(`   destino: ${describirBD(url)}`);

// ── 2 · FILTRO ESTRICTO, antes de conectar con nada ──────────────────────────────────────────
const sql = fs.readFileSync(ruta, 'utf8');
const huellaFichero = crypto.createHash('sha256').update(sql).digest('hex');
console.log(`\n── 2 · SQL (${ruta}) · sha256 ${huellaFichero} ──`);
sql.split(/\r?\n/).forEach((l, i) => console.log(`   ${String(i + 1).padStart(3)} │ ${l}`));
const filtro = filtrarEstricto(sql, { ruta });
if (!filtro.ok) morir(`FILTRO ESTRICTO: no se aplica NADA.\n${filtro.mensaje}`);
console.log(`\n   ✅ ${filtro.sentencias.length} sentencia(s) dentro del filtro estricto (${FORMAS_DEL_TICKET.join(' · ')}):`);
for (const s of filtro.sentencias) console.log(`      línea ${s.linea}: ${s.forma} → ${s.objetos.map(etiqueta).join(', ')}`);

function etiqueta(o) {
  return o.tipo === 'columna' ? `columna ${o.tabla}.${o.columna}` : o.tipo === 'indice' ? `índice ${o.indice}` : `tabla ${o.tabla} (${o.columnas.length} col.)`;
}

// ── conexión ───────────────────────────────────────────────────────────────────────────────
const { PrismaClient } = await import('@prisma/client');
const cliente = new PrismaClient({ datasourceUrl: url });
const qi = (n) => `"${String(n).replace(/"/g, '""')}"`;

async function existe(o) {
  if (o.tipo === 'columna') {
    const r = await cliente.$queryRawUnsafe('SELECT 1 FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 AND column_name = $3', o.esquema, o.tabla, o.columna);
    return r.length > 0;
  }
  if (o.tipo === 'tabla') {
    const r = await cliente.$queryRawUnsafe("SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = $2 AND table_type = 'BASE TABLE'", o.esquema, o.tabla);
    return r.length > 0;
  }
  const r = await cliente.$queryRawUnsafe('SELECT 1 FROM pg_indexes WHERE schemaname = $1 AND indexname = $2', o.esquema, o.indice);
  return r.length > 0;
}

/** Dos controles de tipos DISTINTOS: el catálogo, y una operación que USA el objeto. */
async function comprobar(o) {
  const catalogo = await existe(o);
  let uso = false, detalle = '';
  try {
    if (o.tipo === 'columna') {
      await cliente.$queryRawUnsafe(`SELECT ${qi(o.columna)} FROM ${qi(o.esquema)}.${qi(o.tabla)} LIMIT 0`);
      const [c] = await cliente.$queryRawUnsafe('SELECT data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 AND column_name = $3', o.esquema, o.tabla, o.columna);
      detalle = c ? `${c.data_type}, nullable=${c.is_nullable}, default=${c.column_default ?? '—'}` : '';
      uso = true;
    } else if (o.tipo === 'tabla') {
      await cliente.$queryRawUnsafe(`SELECT ${o.columnas.map(qi).join(', ')} FROM ${qi(o.esquema)}.${qi(o.tabla)} LIMIT 0`);
      const cols = await cliente.$queryRawUnsafe('SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2', o.esquema, o.tabla);
      const vistas = new Set(cols.map((c) => c.column_name));
      const faltan = o.columnas.filter((c) => !vistas.has(c));
      detalle = `${cols.length} columnas en el catálogo${faltan.length ? ` · FALTAN: ${faltan.join(', ')}` : ''}`;
      uso = faltan.length === 0;
    } else {
      const [r] = await cliente.$queryRawUnsafe('SELECT i.indisvalid AS valido, i.indisunique AS unico FROM pg_index i WHERE i.indexrelid = to_regclass($1)', `${qi(o.esquema)}.${qi(o.indice)}`);
      detalle = r ? `pg_index: válido=${r.valido}, único=${r.unico}` : 'pg_index: no está';
      uso = Boolean(r?.valido) && r.unico === o.unico;
    }
  } catch (e) {
    detalle = `la consulta que lo usa FALLÓ: ${redactarSecretos(e.message).split('\n')[0]}`;
  }
  return { ok: catalogo && uso, catalogo, uso, detalle };
}

function ejecutorContra(urlBase) {
  return (argsCli) => {
    const bin = rutaCliLocal(RAIZ);
    if (!bin) return { ok: false, salida: '', error: 'no encuentro el CLI local de Prisma' };
    const r = spawnSync(process.execPath, [bin, ...argsCli], { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, DATABASE_URL: urlBase } });
    if (r.error) return { ok: false, salida: '', error: r.error.message };
    return { ok: r.status === 0, salida: r.stdout || '', error: redactarSecretos((r.stderr || '').trim()) };
  };
}

let lock = null;
let codigo = 1;
try {
  const [{ db }] = await cliente.$queryRawUnsafe('SELECT current_database() AS db');
  console.log(`\n   current_database() = ${db}`);
  if (db !== baseEsperada) throw new Error(`el servidor dice «${db}», y se esperaba «${baseEsperada}»`);

  // ── 3 · TURNO ────────────────────────────────────────────────────────────────────────────
  if (turno) {
    const { adquirirLock, TTL_POR_DEFECTO_MS, CODIGO_SALIDA_LOCK_AJENO } = await import('./_staging-lock.mjs');
    const { dueñoActual } = await import('./_identidad-sesion.mjs');
    const dueño = dueñoActual();
    const fin = Date.now() + 15 * 60 * 1000;
    const r = await adquirirLock(cliente, { dueño, ttlMs: TTL_POR_DEFECTO_MS, tipo: 'suelto', ref: 'aplicar-sql-aditivo', finPrevistoMs: fin, señalAntesDeMs: fin });
    console.log('\n── 3 · TURNO DE STAGING ────────────────────────────────────');
    if (!r.ok && r.motivo === 'no-es-staging') throw new Error(`la base «${r.db}» NO lleva el marcador de staging: no es staging`);
    if (!r.ok && r.motivo === 'ocupado') {
      console.error(`   🔒 TOMADO por «${r.lock.dueño}» desde ${r.lock.desdeIso}. No se toca; se espera o se mira \`turno:estado -- --base staging\`.`);
      codigo = CODIGO_SALIDA_LOCK_AJENO;
      throw Object.assign(new Error('turno ocupado'), { silencioso: true });
    }
    if (!r.ok) throw new Error(`no se pudo tomar el turno: ${r.motivo}`);
    lock = { marca: r.marca, dueño, adoptado: r.adoptado };
    console.log(`   ✅ ${r.adoptado ? 'ya era mío (adoptado)' : 'tomado'} sobre «${r.db}» por «${dueño}»`);
  }

  // ── 4 · ESTADO PREVIO ────────────────────────────────────────────────────────────────────
  const vistos = new Map();
  for (const s of filtro.sentencias) for (const o of s.objetos) vistos.set(o, await existe(o));
  const { plan, aMedias, pendientes, yaEstan } = planificar(filtro.sentencias, (o) => vistos.get(o));
  console.log('\n── 4 · ESTADO PREVIO EN EL CATÁLOGO ────────────────────────');
  for (const p of plan) console.log(`   ${p.estado === 'falta' ? '·' : p.estado === 'ya_esta' ? '=' : '?'} línea ${p.linea}: ${p.estado} — ${p.objetos.map(etiqueta).join(', ')}`);
  if (aMedias.length) throw new Error(`${aMedias.length} sentencia(s) A MEDIAS (parte de sus objetos ya está): no se entiende el estado y no se aplica nada`);

  // ── 5 · PREVIEW ──────────────────────────────────────────────────────────────────────────
  console.log(`\n── 5 · PREVIEW (base → ${path.relative(RAIZ, schema) || schema}) ──`);
  const ejecutor = ejecutorContra(url);
  const antes = previewMigracion({ ejecutor, schema });
  if (!antes.ok) throw new Error(antes.control.ok ? `el diff falló: ${antes.error}` : antes.control.motivo);
  console.log(`   ✔ control positivo: la herramienta responde (${antes.control.tablas} tablas)`);
  const cotejo = cotejarConPreview(pendientes, antes.clase === 'sin_cambios' ? '' : antes.sql);
  console.log(`   diff: ${antes.clase} · deriva ajena al fichero: ${cotejo.ajenas.length} sentencia(s) (se enseñan, NO se tocan)`);
  for (const a of cotejo.ajenas.slice(0, 12)) console.log(`      ~ ${a.slice(0, 120)}`);
  if (cotejo.ajenas.length > 12) console.log(`      ~ … y ${cotejo.ajenas.length - 12} más`);
  if (!cotejo.ok) {
    throw new Error(`${cotejo.faltanEnDiff.length} sentencia(s) pendientes que el ESQUEMA no pide (no están en el diff):\n` +
      cotejo.faltanEnDiff.map((s) => `      línea ${s.linea}: ${s.sql.slice(0, 110)}`).join('\n') +
      '\n   O el schema no es el de la rama que trae el cambio (`--schema`), o el SQL no salió de `prisma migrate diff`.');
  }
  if (pendientes.length) console.log(`   ✔ las ${pendientes.length} pendientes están en el diff, tal cual`);

  if (!pendientes.length) {
    console.log('\n   = NADA QUE APLICAR: todo lo del fichero ya está en la base. Se comprueba igual:');
  } else if (!GO) {
    console.log('\n── ENSAYO ──────────────────────────────────────────────────');
    console.log(`   NO se ha tocado la base. Se aplicarían ${pendientes.length} sentencia(s)` + (yaEstan.length ? ` y se saltarían ${yaEstan.length} que ya están.` : '.'));
    console.log('   Para aplicar, repite con `--go`.\n');
    codigo = 0;
    throw Object.assign(new Error('ensayo'), { silencioso: true });
  } else {
    // ── 6 · APLICAR, todo o nada ─────────────────────────────────────────────────────────
    console.log('\n── 6 · APLICANDO (una transacción) ─────────────────────────');
    const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-2005-')), 'aplicar.sql');
    fs.writeFileSync(tmp, `BEGIN;\n${pendientes.map((p) => `${p.crudo};`).join('\n')}\nCOMMIT;\n`);
    try {
      // `spawnSync` a la vista (no a través de `ejecutor`): así el censo de suelos (SCRUM-1179-B)
      // puede leer qué devuelve y si este `status` puede saltar. La URL va en el ENTORNO del hijo.
      const bin = rutaCliLocal(RAIZ);
      if (!bin) throw new Error('no encuentro el CLI local de Prisma');
      const r = spawnSync(process.execPath, [bin, 'db', 'execute', '--file', tmp, '--schema', schema], {
        cwd: RAIZ, encoding: 'utf8', env: { ...process.env, DATABASE_URL: url },
      });
      if (r.error) throw new Error(`no se pudo lanzar Prisma: ${r.error.message}`);
      if (r.status !== 0) {
        throw new Error(`\`prisma db execute\` terminó con código ${r.status}; la transacción NO se confirmó:\n   ` +
          redactarSecretos(r.stderr || '').split('\n').slice(0, 4).join('\n   '));
      }
    } finally {
      fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
    }
    console.log(`   ✔ prisma db execute terminó bien (${pendientes.length} sentencia(s)). Eso NO es la prueba: la prueba es el paso 7.`);
  }

  // ── 7 · COMPROBAR ────────────────────────────────────────────────────────────────────────
  console.log('\n── 7 · COMPROBACIÓN (leyendo la base) ──────────────────────');
  const [{ db: db2 }] = await cliente.$queryRawUnsafe('SELECT current_database() AS db');
  console.log(`   current_database() = ${db2}`);
  let malos = db2 === baseEsperada ? 0 : 1;
  for (const s of filtro.sentencias) {
    for (const o of s.objetos) {
      const c = await comprobar(o);
      if (!c.ok) malos++;
      console.log(`   ${c.ok ? '✅' : '🔴'} ${etiqueta(o)} · catálogo=${c.catalogo} · uso=${c.uso} · ${c.detalle}`);
    }
  }
  const despues = previewMigracion({ ejecutor, schema });
  if (!despues.ok) { malos++; console.log('   🔴 el preview de después no respondió'); }
  else {
    const queda = cotejarConPreview(filtro.sentencias, despues.clase === 'sin_cambios' ? '' : despues.sql);
    const siguen = filtro.sentencias.length - queda.faltanEnDiff.length;
    if (siguen) malos++;
    console.log(`   ${siguen ? '🔴' : '✅'} preview de después: ${siguen} sentencia(s) del fichero siguen en el diff (deben ser 0)`);
  }
  if (malos) throw new Error(`${malos} comprobación(es) en rojo después de aplicar`);
  console.log(`\n   ✅ ${nombreBase.toUpperCase()} · ${db2} · fichero sha256 ${huellaFichero.slice(0, 16)}… · aplicadas ${GO ? pendientes.length : 0} · ya estaban ${yaEstan.length}\n`);
  codigo = 0;
} catch (e) {
  if (!e.silencioso) console.error(`\n🔴 ${redactarSecretos(e.message)}\n`);
} finally {
  if (lock && !lock.adoptado) {
    const { soltarLock } = await import('./_staging-lock.mjs');
    const r = await soltarLock(cliente, { marcaPropia: lock.marca, dueño: lock.dueño }).catch((e) => ({ soltado: false, motivo: e.message }));
    console.log(r.soltado ? '   turno de staging SOLTADO' : `   ⚠️ el turno NO se soltó (${r.motivo}); vence solo por TTL`);
  }
  await cliente.$disconnect().catch(() => {});
}
process.exit(codigo);
