#!/usr/bin/env node
// scripts/cerebro/medir-tarea.mjs — SCRUM-1950 · EL ÚNICO QUE ESCRIBE `ultimaMedida`.
//
// Lee el fichero de RESULTADOS que dejó el banco del cerebro (fuera del repo), cuenta el primer
// intento, y escribe dos cosas:
//   ① el ACTA, en docs/cerebro/medidas/<tarea>.v<version>.json: solo cifras (ni una celda, ni un
//      nombre), el sha256 del fichero de resultados y el de cada fichero del banco que se usó;
//   ② src/core/cerebro/medidas.generado.ts, REGENERADO entero desde todas las actas, con cada
//      medida SELLADA (`selloDeMedida` de dist/core/cerebro/cerebro.js).
// El test de SCRUM-1950 hace lo mismo desde las actas y exige el MISMO fichero, byte a byte: una
// cifra escrita a mano en el generado (o en el registro) no sobrevive al CI.
//
// Se niega (y no escribe nada) si:
//   · el prompt de la tarea en el repo no aparece LITERAL en ninguno de los ficheros del banco
//     (el banco no midió el prompt del repo);
//   · ya hay un acta de la MISMA versión con OTRO prompt (cambiar el prompt obliga a subir la versión);
//   · el fichero de resultados no trae ninguna ejecución de primer intento (rep 0).
//
// Uso (desde la raíz del repo, con `npm run build` hecho antes):
//   node scripts/cerebro/medir-tarea.mjs --tarea importador.mapeo_columnas \
//     --resultados <ruta>/h4-ciego-qwen2.5_7b-instruct.json \
//     --raiz-banco <ruta>/banco-cerebro --banco hibrido/v4.mjs --banco hibrido/h4.mjs ... \
//     --fuente "SCRUM-1879 c.23167" --nota "..." [--prueba-real "SCRUM-1879 c.23151:0/192:192"]

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DIR_ACTAS = 'docs/cerebro/medidas';
export const FICHERO_MEDIDAS = 'src/core/cerebro/medidas.generado.ts';
export const METRICAS = Object.freeze(['puntos_0_ediciones']);

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

/** La huella del banco: sha256 de las líneas `sha256  ruta`, ordenadas por ruta. */
export function huellaDeBanco(banco) {
  const lineas = [...banco].sort((a, b) => (a.ruta < b.ruta ? -1 : a.ruta > b.ruta ? 1 : 0)).map((f) => `${f.sha256}  ${f.ruta}`);
  return sha256(lineas.join('\n'));
}

/**
 * El acta: lo mínimo para volver a calcular la medida. Solo cifras por ejecución: el fichero de
 * resultados trae nombres de clientes (ficticios en los ciegos) y aquí no entra ninguno.
 */
export function actaDeResultados({ tarea, version, huellaPrompt, metrica, fuente, nota, pruebaReal, resultados, ficheroResultados, shaResultados, banco }) {
  if (!METRICAS.includes(metrica)) throw new Error(`métrica desconocida: ${metrica}`);
  if (!resultados || !Array.isArray(resultados.runs)) throw new Error('el fichero de resultados no trae `runs`');
  const runs = resultados.runs.map((r) => ({
    juego: String(r.juego),
    rep: r.rep,
    ok: r.nota?.ok,
    total: r.nota?.total,
    unaEdicion: r.vistaPrevia?.e1?.ok,
    perdidasEnSilencio: r.recuento?.perdidasEnSilencio,
  }));
  for (const r of runs) {
    for (const k of ['rep', 'ok', 'total', 'unaEdicion', 'perdidasEnSilencio']) {
      if (!Number.isInteger(r[k]) || r[k] < 0) throw new Error(`ejecución ${r.juego} rep ${r.rep}: \`${k}\` no es un entero ≥ 0`);
    }
  }
  if (!runs.some((r) => r.rep === 0)) throw new Error('no hay ninguna ejecución de primer intento (rep 0)');
  if (typeof resultados.inicio !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(resultados.inicio)) throw new Error('el fichero de resultados no trae `inicio`');
  const acta = {
    tarea, version, huellaPrompt, metrica, fuente, nota,
    resultados: { fichero: ficheroResultados, sha256: shaResultados, modelo: String(resultados.modelo ?? ''), inicio: resultados.inicio },
    banco: [...banco].sort((a, b) => (a.ruta < b.ruta ? -1 : 1)),
    runs,
  };
  if (pruebaReal) acta.pruebaReal = pruebaReal;
  return acta;
}

/** La medida que sale de un acta (sin sello). Cuenta SOLO el primer intento (rep 0): el de producción. */
export function medidaDeActa(acta, rutaActa) {
  if (!METRICAS.includes(acta.metrica)) throw new Error(`métrica desconocida: ${acta.metrica}`);
  const primeros = acta.runs.filter((r) => r.rep === 0);
  if (primeros.length === 0) throw new Error(`${rutaActa}: sin ejecuciones de primer intento`);
  const suma = (k) => primeros.reduce((s, r) => s + r[k], 0);
  const aciertos = suma('ok');
  const de = suma('total');
  if (!(de > 0)) throw new Error(`${rutaActa}: el banco no tiene ningún punto`);
  const m = {
    tarea: acta.tarea,
    version: acta.version,
    huellaPrompt: acta.huellaPrompt,
    metrica: acta.metrica,
    fecha: acta.resultados.inicio.slice(0, 10),
    fuente: acta.fuente,
    acierto: aciertos / de,
    aciertos,
    de,
    perdidasEnSilencio: suma('perdidasEnSilencio'),
    conUnaEdicion: { aciertos: suma('unaEdicion'), de },
    nota: acta.nota,
    resultados: { fichero: acta.resultados.fichero, sha256: acta.resultados.sha256, modelo: acta.resultados.modelo },
    huellaBanco: huellaDeBanco(acta.banco),
    acta: rutaActa,
  };
  if (acta.pruebaReal) m.pruebaReal = acta.pruebaReal;
  return m;
}

/** Todas las actas del repo, ordenadas por nombre. */
export function leerActas(raiz = RAIZ) {
  const dir = path.join(raiz, DIR_ACTAS);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
    .map((f) => ({ ruta: `${DIR_ACTAS}/${f}`, acta: JSON.parse(readFileSync(path.join(dir, f), 'utf8')) }));
}

/** De cada tarea, la medida de su versión MÁS ALTA (las versiones son enteros, como en el registro). */
export function ultimasMedidas(actas, selloDeMedida) {
  const porTarea = new Map();
  for (const { ruta, acta } of actas) {
    const previa = porTarea.get(acta.tarea);
    if (!previa || Number(acta.version) > Number(previa.acta.version)) porTarea.set(acta.tarea, { ruta, acta });
  }
  const salida = {};
  for (const tarea of [...porTarea.keys()].sort()) {
    const { ruta, acta } = porTarea.get(tarea);
    const m = medidaDeActa(acta, ruta);
    salida[tarea] = { ...m, sello: selloDeMedida(m) };
  }
  return salida;
}

/** El texto EXACTO de medidas.generado.ts. */
export function ficheroDeMedidas(medidas) {
  return [
    '// src/core/cerebro/medidas.generado.ts — GENERADO por scripts/cerebro/medir-tarea.mjs (SCRUM-1950).',
    '// 🔴 NO SE EDITA A MANO: cada medida va sellada (`selloDeMedida`) y el test de SCRUM-1950 la regenera',
    '// desde su acta (docs/cerebro/medidas/). Una cifra tocada aquí rompe el sello y la tarea deja de servirse.',
    "import type { MedidaDeBanco } from './cerebro';",
    '',
    `export const MEDIDAS: Readonly<Record<string, MedidaDeBanco | undefined>> = ${JSON.stringify(medidas, null, 2)};`,
    '',
  ].join('\n');
}

/** Pares (tarea, versión) medidos con MÁS de un prompt: cada uno es una versión que había que subir. */
export function versionesConDosPrompts(actas) {
  const vistos = new Map();
  const malos = [];
  for (const { acta } of actas) {
    const k = `${acta.tarea} v${acta.version}`;
    const h = vistos.get(k);
    if (h === undefined) vistos.set(k, acta.huellaPrompt);
    else if (h !== acta.huellaPrompt) malos.push(k);
  }
  return malos;
}

// ── la línea de órdenes ──────────────────────────────────────────────────────────────────────

function args(argv) {
  const o = { banco: [] };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith('--')) throw new Error(`argumento suelto: ${k}`);
    const v = argv[++i];
    if (v === undefined) throw new Error(`${k} sin valor`);
    const clave = k.slice(2);
    if (clave === 'banco') o.banco.push(v);
    else o[clave] = v;
  }
  return o;
}

function pruebaRealDe(texto) {
  const m = /^(SCRUM-\d+ c\.\d+):(\d+)\/(\d+):(\d+)$/.exec(texto);
  if (!m) throw new Error('--prueba-real va así: "SCRUM-<n> c.<c>:<aciertos>/<de>:<conUnaEdicion>"');
  return { fuente: m[1], aciertos: Number(m[2]), de: Number(m[3]), conUnaEdicion: Number(m[4]) };
}

async function main() {
  const o = args(process.argv.slice(2));
  for (const k of ['tarea', 'resultados', 'raiz-banco', 'fuente', 'nota']) if (!o[k]) throw new Error(`falta --${k}`);
  if (o.banco.length === 0) throw new Error('falta al menos un --banco');
  if (!/^SCRUM-\d+ c\.\d+$/.test(o.fuente)) throw new Error('--fuente va así: "SCRUM-<n> c.<comentario>"');

  const dist = path.join(RAIZ, 'dist/core/cerebro/cerebro.js');
  if (!existsSync(dist)) throw new Error('falta dist/: corre `npm run build` antes');
  const cerebro = await import(pathToFileURL(dist).href);
  const { PROMPTS } = await import(pathToFileURL(path.join(RAIZ, 'dist/core/cerebro/prompts.js')).href);
  const def = cerebro.definicionDeTarea(o.tarea);
  if (!def) throw new Error(`la tarea ${o.tarea} no está en el registro`);
  const huellaPrompt = cerebro.huellaDelPrompt(o.tarea);
  if (!huellaPrompt) throw new Error(`la tarea ${o.tarea} no tiene prompt en src/core/cerebro/prompts.ts`);

  const banco = o.banco.map((rel) => {
    const buf = readFileSync(path.join(o['raiz-banco'], rel));
    return { ruta: rel.replace(/\\/g, '/'), sha256: sha256(buf), texto: buf.toString('utf8') };
  });
  // El banco tiene que haber medido EL prompt del repo, letra por letra.
  const sistema = PROMPTS[o.tarea].sistema;
  if (!banco.some((f) => f.texto.includes(sistema))) {
    throw new Error(`NO MIDO: el prompt de ${o.tarea} del repo no está, literal, en ningún fichero del banco (${banco.map((f) => f.ruta).join(', ')})`);
  }

  const bufRes = readFileSync(o.resultados);
  const acta = actaDeResultados({
    tarea: o.tarea, version: def.version, huellaPrompt, metrica: def.metrica,
    fuente: o.fuente, nota: o.nota, pruebaReal: o['prueba-real'] ? pruebaRealDe(o['prueba-real']) : undefined,
    resultados: JSON.parse(bufRes.toString('utf8')), ficheroResultados: path.basename(o.resultados), shaResultados: sha256(bufRes),
    banco: banco.map(({ ruta, sha256: s }) => ({ ruta, sha256: s })),
  });

  const nombre = `${o.tarea}.v${def.version}.json`;
  const otras = leerActas().filter((a) => a.ruta !== `${DIR_ACTAS}/${nombre}`);
  if (versionesConDosPrompts([...otras, { ruta: nombre, acta }]).length) {
    throw new Error(`NO MIDO: ${o.tarea} v${def.version} ya se midió con otro prompt. Sube la versión en el registro y vuelve a medir.`);
  }
  mkdirSync(path.join(RAIZ, DIR_ACTAS), { recursive: true });
  writeFileSync(path.join(RAIZ, DIR_ACTAS, nombre), `${JSON.stringify(acta, null, 2)}\n`);
  const medidas = ultimasMedidas(leerActas(), cerebro.selloDeMedida);
  writeFileSync(path.join(RAIZ, FICHERO_MEDIDAS), ficheroDeMedidas(medidas));
  const m = medidas[o.tarea];
  console.log(`acta ${DIR_ACTAS}/${nombre} · ${o.tarea} v${def.version} · ${m.aciertos}/${m.de} = ${(100 * m.acierto).toFixed(1)} % (umbral ${(100 * def.umbral).toFixed(1)} %, ${def.metrica}) · perdidas en silencio ${m.perdidasEnSilencio}`);
  console.log(`regenerado ${FICHERO_MEDIDAS} · ahora: npm run build y el test de SCRUM-1950`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
