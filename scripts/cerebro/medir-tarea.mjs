#!/usr/bin/env node
// scripts/cerebro/medir-tarea.mjs — SCRUM-1950 · EL ÚNICO QUE ESCRIBE `ultimaMedida`.
//
// Mide con el BANCO DE LA SUITE (SCRUM-1949: `tests/_banco-ia-importador.mjs`, holdouts congelados
// y cintas de Qwen contra el `motor.ts` REAL de `dist/`) y escribe dos cosas:
//   ① el ACTA, en docs/cerebro/medidas/<tarea>.v<version>.json: solo cifras por juego (ni una celda,
//      ni un nombre), el sha256 de cada fichero del banco y del programa medido, y dónde se comprobó
//      que el prompt del repo es el que grabó las cintas;
//   ② src/core/cerebro/medidas.generado.ts, REGENERADO entero desde todas las actas, con cada medida
//      SELLADA (`selloDeMedida` de dist/core/cerebro/cerebro.js).
// El test de SCRUM-1950 regenera el fichero desde las actas y exige los MISMOS bytes, y compara las
// cifras del acta con lo que el banco mide HOY: una cifra escrita a mano (en el generado, en el acta o
// en el registro) no sobrevive al CI.
//
// Se niega (y no escribe nada) si:
//   · el prompt de la tarea en el repo no aparece LITERAL en el fichero de `--prompt-en` (el runner
//     que grabó las cintas): sin eso, la medida no es del prompt del repo;
//   · ya hay un acta de la MISMA versión con OTRO prompt (cambiar el prompt obliga a subir la versión);
//   · el banco no mide (un holdout que no es el congelado, una cinta que no se sirvió…).
//
// Uso (desde la raíz del repo, con `npm run build` hecho antes):
//   node scripts/cerebro/medir-tarea.mjs --tarea importador.mapeo_columnas \
//     --prompt-en <ruta>/banco-cerebro/hibrido/v4.mjs \
//     --fuente "SCRUM-<n> c.<comentario>" --nota "..." [--prueba-real "SCRUM-1879 c.23151:0/192:192"]

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DIR_ACTAS = 'docs/cerebro/medidas';
export const FICHERO_MEDIDAS = 'src/core/cerebro/medidas.generado.ts';
export const METRICAS = Object.freeze(['puntos_aceptando_sugerencias']);

/** Lo que se mide de cada tarea: el banco, sus juegos, la variante y el programa medido. */
export const BANCOS = Object.freeze({
  'importador.mapeo_columnas': Object.freeze({
    modulo: 'tests/_banco-ia-importador.mjs',
    fixtures: 'tests/fixtures/banco-ia-importador',
    // El ancla es lo que el trinquete de SCRUM-1949 espera, no parte del banco.
    fueraDelBanco: Object.freeze(['ancla.json']),
    cintas: 'tests/fixtures/banco-ia-importador/cintas-qwen.json',
    programa: Object.freeze(['src/modules/system/domain/importadorClientes/motor.ts']),
    variante: 'talCual',
  }),
});

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const porRuta = (a, b) => (a.ruta < b.ruta ? -1 : a.ruta > b.ruta ? 1 : 0);

/** La huella del banco: sha256 de las líneas `sha256  ruta`, ordenadas por ruta. */
export function huellaDeBanco(ficheros) {
  return sha256([...ficheros].sort(porRuta).map((f) => `${f.sha256}  ${f.ruta}`).join('\n'));
}

/** Los ficheros del banco y del programa medido, con su sha256 (rutas del repo, con «/»). */
export function ficherosDelBanco(tarea, raiz = RAIZ) {
  const b = BANCOS[tarea];
  if (!b) throw new Error(`la tarea ${tarea} no tiene banco en scripts/cerebro/medir-tarea.mjs`);
  const rutas = [
    b.modulo,
    ...readdirSync(path.join(raiz, b.fixtures)).filter((f) => !b.fueraDelBanco.includes(f)).map((f) => `${b.fixtures}/${f}`),
    ...b.programa,
  ];
  return rutas.map((ruta) => ({ ruta, sha256: sha256(readFileSync(path.join(raiz, ruta))) })).sort(porRuta);
}

/**
 * Las cifras de cada juego que cuenta para el registro, tal cual las da el banco de SCRUM-1949.
 * Solo números: el banco trae nombres de clientes (ficticios) y aquí no entra ninguno.
 */
export function runsDelBanco(tarea, medida, juegosDelRegistro) {
  const b = BANCOS[tarea];
  const res = medida?.res?.[b.variante];
  if (!res) throw new Error(`el banco no trae la variante ${b.variante}`);
  return juegosDelRegistro.map((juego) => {
    const c = res[juego]?.cifras;
    if (!c) throw new Error(`el banco no trae el juego ${juego}`);
    const r = { juego, total: c.total, puntos0: c.puntos0, puntosCinta: c.puntosCinta, puntos1: c.puntos1,
      sobrantesCinta: c.sobrantesCinta, perdidasEnSilencio0: c.perdidasEnSilencio0 };
    for (const [k, v] of Object.entries(r)) if (k !== 'juego' && (!Number.isInteger(v) || v < 0)) throw new Error(`${juego}: \`${k}\` no es un entero ≥ 0`);
    return r;
  });
}

/** La medida que sale de un acta (sin sello). */
export function medidaDeActa(acta, rutaActa) {
  if (!METRICAS.includes(acta.metrica)) throw new Error(`métrica desconocida: ${acta.metrica}`);
  if (!Array.isArray(acta.runs) || acta.runs.length === 0) throw new Error(`${rutaActa}: sin juegos`);
  const suma = (k) => acta.runs.reduce((s, r) => s + r[k], 0);
  const aciertos = suma('puntosCinta');
  const de = suma('total');
  if (!(de > 0)) throw new Error(`${rutaActa}: el banco no tiene ningún punto`);
  const m = {
    tarea: acta.tarea,
    version: acta.version,
    huellaPrompt: acta.huellaPrompt,
    metrica: acta.metrica,
    fecha: acta.fecha,
    fuente: acta.fuente,
    acierto: aciertos / de,
    aciertos,
    de,
    perdidasEnSilencio: suma('perdidasEnSilencio0'),
    conUnaEdicion: { aciertos: suma('puntos1'), de },
    nota: acta.nota,
    resultados: { fichero: acta.cintas.fichero, sha256: acta.cintas.sha256, modelo: acta.cintas.modelo },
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
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith('--')) throw new Error(`argumento suelto: ${k}`);
    const v = argv[++i];
    if (v === undefined) throw new Error(`${k} sin valor`);
    o[k.slice(2)] = v;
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
  for (const k of ['tarea', 'prompt-en', 'fuente', 'nota']) if (!o[k]) throw new Error(`falta --${k}`);
  if (!/^SCRUM-\d+ c\.\d+$/.test(o.fuente)) throw new Error('--fuente va así: "SCRUM-<n> c.<comentario>"');
  const b = BANCOS[o.tarea];
  if (!b) throw new Error(`la tarea ${o.tarea} no tiene banco en este script`);

  const dist = path.join(RAIZ, 'dist/core/cerebro/cerebro.js');
  if (!existsSync(dist)) throw new Error('falta dist/: corre `npm run build` antes');
  const cerebro = await import(pathToFileURL(dist).href);
  const { PROMPTS } = await import(pathToFileURL(path.join(RAIZ, 'dist/core/cerebro/prompts.js')).href);
  const def = cerebro.definicionDeTarea(o.tarea);
  if (!def) throw new Error(`la tarea ${o.tarea} no está en el registro`);
  if (!METRICAS.includes(def.metrica)) throw new Error(`el registro pide la métrica ${def.metrica} y este script no la sabe medir`);
  const huellaPrompt = cerebro.huellaDelPrompt(o.tarea);
  if (!huellaPrompt) throw new Error(`la tarea ${o.tarea} no tiene prompt en src/core/cerebro/prompts.ts`);

  // Las cintas se grabaron con un prompt: tiene que ser EL del repo, letra por letra.
  const bufPrompt = readFileSync(o['prompt-en']);
  if (!bufPrompt.toString('utf8').includes(PROMPTS[o.tarea].sistema)) {
    throw new Error(`NO MIDO: el prompt de ${o.tarea} del repo no está, literal, en ${o['prompt-en']}`);
  }

  const banco = await import(pathToFileURL(path.join(RAIZ, b.modulo)).href);
  const medida = await banco.medirBanco();
  for (const j of medida.juegos) {
    if (j.shaMedido !== j.sha256) throw new Error(`NO MIDO: el holdout ${j.id} no es el congelado`);
  }
  const runs = runsDelBanco(o.tarea, medida, banco.JUEGOS_DEL_REGISTRO);
  const bufCintas = readFileSync(path.join(RAIZ, b.cintas));
  const acta = {
    tarea: o.tarea, version: def.version, huellaPrompt, metrica: def.metrica,
    fecha: new Date().toISOString().slice(0, 10), fuente: o.fuente, nota: o.nota,
    promptVerificadoEn: { fichero: path.basename(o['prompt-en']), sha256: sha256(bufPrompt) },
    cintas: { fichero: b.cintas, sha256: sha256(bufCintas), modelo: String(medida.cintas.modelo ?? '') },
    variante: b.variante,
    banco: ficherosDelBanco(o.tarea),
    runs,
  };
  if (o['prueba-real']) acta.pruebaReal = pruebaRealDe(o['prueba-real']);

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
  console.log(`acta ${DIR_ACTAS}/${nombre} · ${o.tarea} v${def.version} · ${def.metrica} ${m.aciertos}/${m.de} = ${(100 * m.acierto).toFixed(1)} % (umbral ${(100 * def.umbral).toFixed(1)} %) · perdidas en silencio ${m.perdidasEnSilencio} · con 1 edición ${m.conUnaEdicion.aciertos}/${m.de}`);
  console.log(`regenerado ${FICHERO_MEDIDAS} · ahora: npm run build y los tests de SCRUM-1949 y SCRUM-1950`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
