// scripts/trozos-de-la-tanda.mjs — SCRUM-1934 · LA TANDA DEL ROBOT EN TROZOS PARALELOS, Y UN AGREGADOR
// QUE CONSERVA EL CHECK OBLIGATORIO.
//
//   node scripts/trozos-de-la-tanda.mjs --lista <k>/<N>
//       Imprime, uno por línea, los `tests/*.test.mjs` que corre el trozo k de N. Sale 2 si k/N no
//       casa con TROZOS o si el trozo sale vacío: `node --test` SIN ficheros corre su patrón por
//       defecto, y eso no es «este trozo», es otra tanda.
//   node scripts/trozos-de-la-tanda.mjs --reparto
//       Cuántos ficheros caen en cada trozo (para medir el reparto; no decide nada).
//   node scripts/trozos-de-la-tanda.mjs --juntar <dir> --tap <salida.tap> --spec <salida.log>
//       El AGREGADOR. Lee `<dir>/tanda-trozo-<k>/{estado.json,tanda.tap,tanda-spec.log}` de los N
//       trozos, escribe UN TAP con UN resumen (el que leen el suelo, la señal de nombres y
//       «por qué cayó») y un log `spec` con UNA sección «✖ failing tests:» (la que lee
//       `intermitente-1281.mjs`). Con `RESULTADO_TROZOS` (= `needs.<job>.result`) cuenta también lo
//       que cayó en un trozo FUERA de la tanda (npm ci, Prisma, la carrera de tramos…).
//
// SALIDAS de --juntar (no se confunden):
//   0 — los N trozos llegaron, sus TAP se leen enteros y todos salieron 0.
//   1 — los N llegaron y se leen, y alguno salió en rojo (la tanda o un paso suyo). ROJO de verdad.
//   2 — FALTA un trozo, su estado o su TAP, o un TAP no se lee como el de UNA tanda. CIEGO:
//       «no pude mirar» no es «no hay nada», y en un check obligatorio sale ROJO.
//
// ── EL REPARTO ES POR LISTA, NO AL AZAR: el `--test-shard=k/N` del propio node ─────────────────
// `node --test` ORDENA los ficheros y el trozo k se queda con los de índice `i % N === k - 1`.
// Medido el 4-dic-2026 (node 26, ensayo con 7 ficheros pasados en dos órdenes distintos y por
// patrón): los tres dan el mismo reparto, así que no depende del orden en que llegan ni de la
// shell. Depende sólo de QUÉ ficheros hay: un fichero nuevo corre a los de detrás de trozo, nunca
// deja uno fuera ni lo cuenta dos veces. Un rojo se reproduce en local con
//     node --test --test-shard=k/N tests/*.test.mjs
// ⚠️ Antes de esto se probó a pasar la LISTA de cada trozo por argumentos (reparto por hash del
// nombre): en Windows, la mitad de la tanda revienta la línea de órdenes (`spawn ENAMETOOLONG`, medido).
// El trozo nativo no pasa listas: añade UN argumento.
//
// ── POR QUÉ N = 2 (la cuenta del techo, escrita) ───────────────────────────────────────────────
// Plan Free: 20 runners para TODA la cuenta (AUDITORIA-CI §1.4: con cola, 18/20/27 jobs corriendo).
// Un PR lanzaba 8 jobs a la vez: build + tests, navegador, meta-guard ×3, trinquete, vigía y
// constancia (los dos últimos, < 1 min). Los largos eran 6. Con N trozos la tanda pasa a N jobs, y el
// agregador corre DESPUÉS (no suma al pico): el pico de un PR es 7 + N.
//   · N = 2 → 9 a la vez (7 largos): dos PR simultáneos caben en 18 de 20. Tanda ≈ 12,9 / 2 + ~2 min
//     de npm ci, Prisma, tsc y banco ≈ 8,5 min. El navegador (12,8 min, sin partir) sigue siendo el
//     suelo del merge, así que un tercer trozo no se notaría en el merge y costaría un runner.
//   · N = 3 → 10 a la vez (8 largos): dos PR ya llenan los 20 y el tercero espera. Gana ~2 min de
//     tanda que sólo se verían con el navegador partido y meta-guard/trinquete fuera del PR (obra ②).
// Si cambia N: aquí, en la matriz de `ci.yml` y en `--juntar` (lo ata scrum1934-trozos-de-la-tanda).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { integridadTap } from './equipo/por-que-cayo.mjs';

export const TROZOS = 2;
export const SALIDA = { VERDE: 0, ROJO: 1, CIEGO: 2 };

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Los `tests/*.test.mjs` del árbol, ordenados como los ordena `node --test`. */
export function ficherosDeLaTanda(raiz = RAIZ) {
  return fs.readdirSync(path.join(raiz, 'tests'), { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.test.mjs'))
    .map((d) => `tests/${d.name}`)
    .sort();
}

/** Los ficheros del trozo k de n, con la regla de `--test-shard`: ordenados, índice mod n. PURO. */
export function listaDelTrozo(ficheros, k, n = TROZOS) {
  return [...ficheros].sort().filter((_, i) => i % n === k - 1);
}

/** «k/N» → { k, n } o null si no casa con `TROZOS` (fail-closed: un N distinto deja ficheros fuera). */
export function leerTrozo(texto, n = TROZOS) {
  const m = /^(\d+)\/(\d+)$/.exec(String(texto ?? '').trim());
  if (!m) return null;
  const k = Number(m[1]);
  const de = Number(m[2]);
  if (de !== n || k < 1 || k > n) return null;
  return { k, n: de };
}

/**
 * SCRUM-1934 · LA ORDEN DE LA TANDA, RECORTADA A UN TROZO. La usa `tanda-con-veredicto.mjs` cuando
 * `TANDA_TROZO=k/N`: así el paso del CI sigue siendo `npm test` (con su `pretest`, su build y su
 * vigilante) y sólo cambia que `node --test` recibe `--test-shard=k/N` justo detrás de `--test`. PURO.
 *   · `{ ok: false }` si `k/N` no casa con TROZOS; si la orden no es `node --test` con ficheros o
 *     patrón de test (no es la tanda: no se recorta a ciegas); si ya trae un `--test-shard` (dos
 *     repartos a la vez dejarían ficheros fuera), o si el trozo sale vacío.
 */
export function argsDelTrozo(args, textoTrozo, ficheros) {
  const t = leerTrozo(textoTrozo);
  if (!t) return { ok: false, motivo: `TANDA_TROZO=«${textoTrozo}» no es k/${TROZOS}` };
  const i = args.indexOf('--test');
  if (i < 0) return { ok: false, motivo: 'la orden no es `node --test`: no es la tanda' };
  const esDeTest = (a) => !String(a).startsWith('-') && (/\.test\.mjs$/.test(a) || String(a).includes('*'));
  if (!args.some(esDeTest)) return { ok: false, motivo: 'la orden no trae ficheros de test ni patrón: no es la tanda' };
  if (args.some((a) => String(a).startsWith('--test-shard'))) return { ok: false, motivo: 'la orden ya trae un `--test-shard`' };
  const lista = listaDelTrozo(ficheros, t.k, t.n);
  if (lista.length === 0) return { ok: false, motivo: `el trozo ${t.k}/${t.n} sale VACÍO` };
  return { ok: true, k: t.k, n: t.n, ficheros: lista.length, total: ficheros.length,
    args: [...args.slice(0, i + 1), `--test-shard=${t.k}/${t.n}`, ...args.slice(i + 1)] };
}

// ── EL TAP JUNTO ─────────────────────────────────────────────────────────────────────────────────
const CLAVES_DEL_RESUMEN = ['tests', 'suites', 'pass', 'fail', 'cancelled', 'skipped', 'todo', 'duration_ms'];
const LINEA_DEL_RESUMEN = /^# (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms) (\d+(?:\.\d+)?)$/;

/**
 * Parte el TAP de UN trozo en cuerpo, plan y resumen. `{ ok: false, motivo }` si no se lee como el de
 * una tanda (mismo criterio que `integridadTap`, más: el plan y el resumen tienen que ir AL FINAL).
 */
export function partirTap(texto) {
  const buf = Buffer.from(String(texto ?? ''), 'utf8');
  const integ = integridadTap(buf);
  if (!integ.ok) return { ok: false, motivo: integ.motivo };
  const lineas = String(texto).split(/\r?\n/);
  while (lineas.length && lineas.at(-1) === '') lineas.pop();
  let iPlan = -1;
  for (let i = lineas.length - 1; i >= 0; i--) if (/^1\.\.\d+$/.test(lineas[i])) { iPlan = i; break; }
  if (iPlan < 0) return { ok: false, motivo: 'el TAP no tiene plan de raíz (`1..N`)' };
  const resumen = {};
  for (const l of lineas.slice(iPlan + 1)) {
    const m = LINEA_DEL_RESUMEN.exec(l);
    if (!m) return { ok: false, motivo: `detrás del plan hay una línea que no es del resumen: «${l.slice(0, 80)}»` };
    resumen[m[1]] = Number(m[2]);
  }
  for (const c of CLAVES_DEL_RESUMEN) {
    if (!(c in resumen)) return { ok: false, motivo: `el resumen no trae \`# ${c}\`` };
  }
  const cuerpo = lineas.slice(0, iPlan);
  if (cuerpo[0] === 'TAP version 13') cuerpo.shift();
  return { ok: true, cuerpo, plan: Number(lineas[iPlan].slice(3)), resumen };
}

/**
 * Junta los TAP partidos en UNO: una cabecera, los cuerpos en orden de trozo con la numeración de
 * raíz corrida, un plan y UN resumen con las cifras sumadas (`duration_ms`: la del trozo más largo,
 * que es lo que tardó la tanda en paralelo). PURO.
 */
export function juntarTaps(partes) {
  const out = ['TAP version 13'];
  let desplazamiento = 0;
  const suma = Object.fromEntries(CLAVES_DEL_RESUMEN.map((c) => [c, 0]));
  for (const p of partes) {
    for (const l of p.cuerpo) {
      const m = /^(not )?ok (\d+)(.*)$/.exec(l);
      out.push(m ? `${m[1] ?? ''}ok ${Number(m[2]) + desplazamiento}${m[3]}` : l);
    }
    desplazamiento += p.plan;
    for (const c of CLAVES_DEL_RESUMEN) {
      suma[c] = c === 'duration_ms' ? Math.max(suma[c], p.resumen[c]) : suma[c] + p.resumen[c];
    }
  }
  out.push(`1..${desplazamiento}`);
  for (const c of CLAVES_DEL_RESUMEN) out.push(`# ${c} ${suma[c]}`);
  return out.join('\n') + '\n';
}

/**
 * El log `spec` junto, para `intermitente-1281.mjs`: cada log SIN su sección de fallos y, al final,
 * UNA sección «✖ failing tests:» con las de todos. Ese guion lee la ÚLTIMA sección: con dos logs
 * pegados tal cual sólo vería los fallos del último trozo, y podría absolver un rojo del primero.
 */
export function juntarSpec(logs) {
  const cuerpos = [];
  const fallos = [];
  for (const { trozo, texto } of logs) {
    const lineas = String(texto ?? '').split(/\r?\n/);
    const i = lineas.findIndex((l) => l.startsWith('✖ failing tests:'));
    cuerpos.push(`── trozo ${trozo} ──`, ...(i < 0 ? lineas : lineas.slice(0, i)));
    if (i >= 0) fallos.push(...lineas.slice(i + 1));
  }
  if (fallos.length) cuerpos.push('✖ failing tests:', ...fallos);
  return cuerpos.join('\n') + '\n';
}

/**
 * EL VEREDICTO DEL AGREGADOR. PURO: recibe lo que había en el disco.
 * @param {object} e
 * @param {number} e.n           los trozos que se esperan
 * @param {Array<{trozo:number, estado:object|null, tap:string|null, spec:string|null}>} e.trozos
 * @param {string|null} e.resultadoTrozos  `needs.<job>.result` (success, failure, cancelled, skipped)
 */
export function veredictoDeLosTrozos({ n, trozos, resultadoTrozos = null }) {
  const filas = [];
  const partes = [];
  let ciego = false;
  let rojo = false;
  for (let k = 1; k <= n; k++) {
    const t = trozos.find((x) => x.trozo === k);
    if (!t || !t.estado) { filas.push({ trozo: k, dice: 'NO LLEGÓ: sin estado (el trozo no terminó o no subió nada)' }); ciego = true; continue; }
    if (t.estado.trozo !== k || t.estado.de !== n) {
      filas.push({ trozo: k, dice: `estado de OTRO reparto (${t.estado.trozo}/${t.estado.de}, se esperaba ${k}/${n})` }); ciego = true; continue;
    }
    if (t.tap == null) { filas.push({ trozo: k, dice: `sin TAP (la tanda salió ${t.estado.codigo})` }); ciego = true; continue; }
    const p = partirTap(t.tap);
    if (!p.ok) { filas.push({ trozo: k, dice: `TAP ilegible: ${p.motivo}` }); ciego = true; continue; }
    partes.push(p);
    const codigo = Number(t.estado.codigo);
    if (codigo !== 0) rojo = true;
    filas.push({ trozo: k, dice: `${t.estado.ficheros ?? '?'} ficheros · tests ${p.resumen.tests} · fail ${p.resumen.fail} · salida ${codigo}` });
  }
  if (!ciego && resultadoTrozos != null && resultadoTrozos !== 'success' && !rojo) {
    // Todos los trozos dicen 0 y el job de los trozos NO salió success: cayó un paso fuera de la tanda
    // (la carrera de tramos, Prisma…) o un trozo se canceló después de escribir su estado.
    filas.push({ trozo: '·', dice: `el job de los trozos salió «${resultadoTrozos}» con todas las tandas en 0: cayó un paso fuera de la tanda` });
    rojo = true;
  }
  // El verde se AFIRMA, no se queda de resto (SCRUM-622: un ternario cuyo «si no» es el verde es
  // la red benigna de la casa, y su censo lo caza). Lo que no es verde probado es CIEGO o ROJO.
  const verde = !ciego && !rojo;
  const codigo = verde ? SALIDA.VERDE : ciego ? SALIDA.CIEGO : SALIDA.ROJO;
  return { codigo, filas, tap: ciego ? null : juntarTaps(partes) };
}

function leerSiExiste(f) {
  try { return fs.readFileSync(f, 'utf8'); } catch { return null; }
}

function leerTrozosDelDisco(dir, n) {
  const trozos = [];
  for (let k = 1; k <= n; k++) {
    const d = path.join(dir, `tanda-trozo-${k}`);
    let estado = null;
    const crudo = leerSiExiste(path.join(d, 'estado.json'));
    if (crudo != null) { try { estado = JSON.parse(crudo); } catch { estado = null; } }
    trozos.push({ trozo: k, estado, tap: leerSiExiste(path.join(d, 'tanda.tap')), spec: leerSiExiste(path.join(d, 'tanda-spec.log')) });
  }
  return trozos;
}

function main(argv) {
  const [modo, ...resto] = argv;
  if (modo === '--lista') {
    const t = leerTrozo(resto[0]);
    if (!t) { console.error(`NO SUPE REPARTIR: «${resto[0] ?? ''}» no es k/${TROZOS} (TROZOS = ${TROZOS})`); return SALIDA.CIEGO; }
    const lista = listaDelTrozo(ficherosDeLaTanda(), t.k, t.n);
    if (lista.length === 0) { console.error(`NO SUPE REPARTIR: el trozo ${t.k}/${t.n} sale VACÍO`); return SALIDA.CIEGO; }
    process.stdout.write(lista.join('\n') + '\n');
    return SALIDA.VERDE;
  }
  if (modo === '--reparto') {
    const todos = ficherosDeLaTanda();
    for (let k = 1; k <= TROZOS; k++) console.log(`trozo ${k}/${TROZOS}: ${listaDelTrozo(todos, k).length} ficheros`);
    console.log(`total: ${todos.length}`);
    return SALIDA.VERDE;
  }
  if (modo === '--juntar') {
    const dir = resto[0];
    const opt = (nombre) => { const i = resto.indexOf(nombre); return i >= 0 ? resto[i + 1] : null; };
    const salidaTap = opt('--tap');
    const salidaSpec = opt('--spec');
    if (!dir || !salidaTap || !salidaSpec) {
      console.error('uso: --juntar <dir> --tap <salida.tap> --spec <salida.log>');
      return SALIDA.CIEGO;
    }
    const trozos = leerTrozosDelDisco(dir, TROZOS);
    const v = veredictoDeLosTrozos({ n: TROZOS, trozos, resultadoTrozos: process.env.RESULTADO_TROZOS || null });
    const spec = juntarSpec(trozos.filter((t) => t.spec != null).map((t) => ({ trozo: t.trozo, texto: t.spec })));
    fs.writeFileSync(salidaSpec, spec);
    if (v.tap) fs.writeFileSync(salidaTap, v.tap);
    // La puerta se mide desde que arrancó el PRIMER trozo: es lo que espera un PR (SCRUM-972).
    const inicios = trozos.map((t) => Number(t.estado?.inicio)).filter((x) => Number.isFinite(x) && x > 0);
    if (inicios.length && process.env.GITHUB_ENV) {
      try { fs.appendFileSync(process.env.GITHUB_ENV, `PUERTA_INICIO=${Math.min(...inicios)}\n`); } catch { /* el paso de la duración dirá «sin marca» */ }
    }
    // Los fallos, en el log de ESTE paso: es el que lee `intermitente-1281.mjs`.
    if (v.codigo !== SALIDA.VERDE) process.stdout.write(spec);
    const rotulo = { 0: 'VERDE', 1: 'ROJO', 2: 'CIEGO — falta un trozo o no se lee: no es un verde' }[v.codigo];
    const tabla = [`### la tanda en ${TROZOS} trozos (SCRUM-1934) — ${rotulo}`, '', '| trozo | qué dice |', '|---|---|',
      ...v.filas.map((f) => `| ${f.trozo} | ${f.dice} |`), ''].join('\n');
    console.log(tabla);
    if (process.env.GITHUB_STEP_SUMMARY) { try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, tabla + '\n'); } catch { /* extra */ } }
    return v.codigo;
  }
  console.error('uso: --lista k/N · --reparto · --juntar <dir> --tap <f> --spec <f>');
  return SALIDA.CIEGO;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
