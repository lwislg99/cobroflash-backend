// scripts/equipo/version-declarada.mjs — SCRUM-1874 (D) · ¿a qué versión pertenece este registro?
//
//   node scripts/equipo/version-declarada.mjs            informe de la rama (sale 0 mientras sea INFORMATIVO)
//   node scripts/equipo/version-declarada.mjs --raiz R   lo mismo, sobre otro repositorio (lo usa el test)
//   node scripts/equipo/version-declarada.mjs --anotar   además, una línea `::warning` por fichero (el paso del CI)
//
// ── QUÉ HUECO CIERRA ─────────────────────────────────────────────────────────────────────────────
// Medido por S5 el 26-nov-2026 (propuesta «PR sin versión»): 373 PR en 15 días, mediana de
// apertura a merge 27 min, y sólo 16 tickets con etiqueta `version-*`. Con esa velocidad, la
// versión de una pieza no se puede reconstruir después: o se declara al escribir el registro, o se
// pierde. El orquestador decidió (SCRUM-1874): la declaración va en el REGISTRO, que lo ven este
// comando en local y el CI, no en el cuerpo del PR.
//
// ── LA REGLA ─────────────────────────────────────────────────────────────────────────────────────
// Todo `docs/master/SCRUM-*.md` que la rama CREA lleva una línea, al principio de línea:
//
//     Versión: 2.1                         ← una de las ABIERTAS de `docs/equipo/version-en-curso`
//     Versión: mantenimiento (SCRUM-1859)  ← lo que no es de ninguna versión
//
// Una versión que no está en el fichero (ni es «mantenimiento») cuenta como NO declarada: una pieza
// atribuida a una versión cerrada falsea el panel igual que una sin atribuir.
//
// El fichero es una LISTA, una versión abierta por línea y SÓLO el número (SCRUM-1874c, 23-dic-2026):
// se construyen varias a la vez, y con una sola en curso se rechazaron 86 registros que sí llevaban
// línea. El nombre largo no se escribe ahí: el repositorio es público.
//
// ── «NUEVO» SE LE PREGUNTA AL CAMBIO, NO AL REGISTRO ───────────────────────────────────────────────
// Lección de SCRUM-1340: si la condición la cumple el propio registro (una fecha, una ruta), el que
// no da datos queda exento. Aquí «nuevo» = git lo da como AÑADIDO desde la base de la rama
// (`baseDeLaRama`, el motor de SCRUM-533/723, no un segundo `merge-base`) + los sin rastrear. En un
// PR el checkout es el commit de mezcla, y la cuenta sale igual (ver `tests/_base-de-la-rama.mjs`).
// Sin base resoluble NO sale «0 registros nuevos»: sale NO PUDE MIRAR, con salida 2 (la familia).
//
// ── 🔴 INFORMATIVO (decisión del orquestador, SCRUM-1874; renovada el 23-dic-2026, SCRUM-1874c) ──
// Cuenta y avisa (en el CI, como `::warning` sobre el fichero), y sale 0 aunque falten líneas. Se
// pasa a obligatorio con 7 días seguidos por encima del 90 % (`sin-version.mjs --semana`) y avisando
// antes al equipo J; lo decide el orquestador. El cambio es `OBLIGATORIO = true`, en su PR. Un «no pude mirar» sale 2 SIEMPRE: el job es `continue-on-error`, así que no bloquea,
// pero se ve distinto de un verde.
// ═════════════════════════════════════════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { baseDeLaRama } from '../../tests/_base-de-la-rama.mjs';

export const OBLIGATORIO = false;
export const FICHERO_EN_CURSO = 'docs/equipo/version-en-curso';
export const MANTENIMIENTO = { nombre: 'mantenimiento', ticket: 'SCRUM-1859' };

/** Un registro de `docs/master/`, por su ruta con `/`. */
export const ES_REGISTRO = /^docs\/master\/SCRUM-[^/]+\.md$/;

/** `1.1 (SCRUM-1835)` → `{ nombre: '1.1', ticket: 'SCRUM-1835' }`; el ticket es opcional. `null` si no casa. */
export function parsearVersion(texto) {
  const m = /^(\S+)(?:\s+\((SCRUM-\d+)\))?$/.exec(String(texto ?? '').trim());
  return m ? { nombre: m[1], ticket: m[2] || null } : null;
}

/**
 * El TEXTO del fichero de versiones abiertas → `{ versiones, texto }` o `{ error }`. Una por línea, sólo
 * el número (`2.1`); el ticket detrás es opcional (así era el fichero hasta el 23-dic-2026). Vacío,
 * repetido o con una línea que no es un número es ERROR: una lista a medias daría por cerradas las otras.
 */
export function parsearAbiertas(contenido) {
  const lineas = String(contenido ?? '').replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lineas.length) return { error: `${FICHERO_EN_CURSO} no nombra ninguna versión abierta` };
  const versiones = [];
  for (const l of lineas) {
    const v = parsearVersion(l);
    if (!v || !/^\d+(\.\d+)*$/.test(v.nombre)) return { error: `${FICHERO_EN_CURSO}: «${l}» no es un número de versión («2.1»), uno por línea` };
    if (versiones.some((o) => o.nombre === v.nombre)) return { error: `${FICHERO_EN_CURSO}: la ${v.nombre} está dos veces` };
    versiones.push(v);
  }
  return { versiones, texto: lineas.join(' · ') };
}

/** Lo mismo, del árbol. Un fichero que falta es un error, nunca una versión por defecto. */
export function leerVersionesAbiertas(raiz) {
  let contenido;
  try { contenido = fs.readFileSync(path.join(raiz, FICHERO_EN_CURSO), 'utf8'); } catch { return { error: `no existe ${FICHERO_EN_CURSO}` }; }
  return parsearAbiertas(contenido);
}

/** Las líneas `Versión:` del texto (también `**Versión:**`), en orden. Parte por líneas: CRLF no la esconde. */
export function lineasDeVersion(texto) {
  const out = [];
  for (const l of String(texto ?? '').split(/\r?\n/)) {
    const m = /^(?:\*\*)?Versión:(?:\*\*)?\s*(.*?)\s*$/.exec(l);
    if (m) out.push(m[1]);
  }
  return out;
}

/**
 * El veredicto de UN registro contra las versiones ABIERTAS.
 * `{ ok: true, como: 'abierta' | 'mantenimiento' }` o `{ ok: false, motivo }`.
 */
export function juzgarRegistro(texto, abiertas) {
  const lineas = lineasDeVersion(texto);
  if (lineas.length === 0) return { ok: false, motivo: 'sin línea «Versión:»' };
  if (lineas.length > 1) return { ok: false, motivo: `${lineas.length} líneas «Versión:» (una pieza es de UNA versión)` };
  const v = parsearVersion(lineas[0]);
  if (!v) return { ok: false, motivo: `«Versión: ${lineas[0]}» no tiene la forma «2.1» ni «mantenimiento (SCRUM-1859)»` };
  if (v.nombre === MANTENIMIENTO.nombre) {
    return !v.ticket || v.ticket === MANTENIMIENTO.ticket
      ? { ok: true, como: 'mantenimiento' }
      : { ok: false, motivo: `«mantenimiento» va con ${MANTENIMIENTO.ticket}, no con ${v.ticket}` };
  }
  const abierta = abiertas.find((a) => a.nombre === v.nombre);
  if (!abierta) return { ok: false, motivo: `nombra la ${v.nombre}, que no está abierta; abiertas: ${abiertas.map((a) => a.nombre).join(' · ')} (${FICHERO_EN_CURSO})` };
  // Si la lista no da ticket (lo normal desde SCRUM-1874c), el que escriba el registro no se puede contrastar.
  if (v.ticket && abierta.ticket && v.ticket !== abierta.ticket) return { ok: false, motivo: `la ${v.nombre} es ${abierta.ticket}, no ${v.ticket}` };
  return { ok: true, como: 'abierta' };
}

const git = (raiz, args) => execFileSync('git', args, { cwd: raiz, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

/**
 * Los registros que la rama CREA: añadidos desde su base (commiteados o no) + sin rastrear.
 * `{ base, ficheros }`, o `{ base: null, motivo }` si no hay base contra la que preguntar.
 */
export function registrosNuevos(raiz) {
  const base = baseDeLaRama(raiz);
  if (!base) return { base: null, motivo: 'sin base de la rama (`baseDeLaRama` no resuelve ninguna de sus referencias): no se sabe qué es nuevo' };
  let anadidos; let sinRastrear;
  try {
    anadidos = git(raiz, ['-c', 'core.quotepath=false', 'diff', '--name-only', '--no-renames', '--diff-filter=A', base.sha, '--', 'docs/master/']);
    sinRastrear = git(raiz, ['-c', 'core.quotepath=false', 'ls-files', '--others', '--exclude-standard', '--', 'docs/master/']);
  } catch (e) {
    return { base: null, motivo: `git no contestó (${String(e.message).split('\n')[0]})` };
  }
  const ficheros = [...new Set(`${anadidos}\n${sinRastrear}`.split(/\r?\n/).map((s) => s.trim()).filter((s) => ES_REGISTRO.test(s)))].sort();
  return { base, ficheros };
}

/** El informe entero, como datos: lo usan la línea de órdenes y el test. */
export function medirRama(raiz) {
  const abiertas = leerVersionesAbiertas(raiz);
  if (abiertas.error) return { ciego: abiertas.error };
  const nuevos = registrosNuevos(raiz);
  if (!nuevos.base) return { ciego: nuevos.motivo };
  const filas = nuevos.ficheros.map((f) => {
    let texto = null;
    try { texto = fs.readFileSync(path.join(raiz, f), 'utf8'); } catch { /* borrado en el disco tras añadirse */ }
    return { fichero: f, ...(texto === null ? { ok: false, motivo: 'no se pudo leer del disco' } : juzgarRegistro(texto, abiertas.versiones)) };
  });
  return { abiertas: abiertas.texto, base: nuevos.base, filas, sinDeclarar: filas.filter((f) => !f.ok) };
}

// ── La cáscara que habla. Lo que decide está arriba y es puro o casi. ─────────────────────────────
function main() {
  // `--raiz` sólo lo usa el test (un repo temporal); por defecto, el árbol de este fichero.
  const iRaiz = process.argv.indexOf('--raiz');
  const raiz = iRaiz > 0 ? path.resolve(process.argv[iRaiz + 1]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  // `--anotar` lo pone el paso del CI: escribe las líneas `::warning` que GitHub enseña en el PR. Va
  // por argumento y no leyendo el entorno (tope de señales del entorno de SCRUM-702).
  const enCi = process.argv.includes('--anotar');
  const modo = OBLIGATORIO ? 'OBLIGATORIO' : 'INFORMATIVO: cuenta y avisa, no bloquea';
  console.log(`VERSIÓN DECLARADA (SCRUM-1874) · ${modo}`);
  const r = medirRama(raiz);
  if (r.ciego) {
    console.log(`🔴 NO PUDE MIRAR · ${r.ciego}. Esto NO es «todos declaran».`);
    if (enCi) console.log(`::warning::versión declarada: NO PUDE MIRAR · ${r.ciego}`);
    process.exit(2);
  }
  console.log(`  versiones abiertas . ${r.abiertas}   (${FICHERO_EN_CURSO})`);
  console.log(`  base de la rama .... ${r.base.sha.slice(0, 12)} (merge-base con ${r.base.ref})`);
  console.log(`  registros NUEVOS ... ${r.filas.length} · declaran ${r.filas.length - r.sinDeclarar.length} · sin declarar ${r.sinDeclarar.length}`);
  for (const f of r.filas) console.log(`   ${f.ok ? '✔' : '⚠️'} ${f.fichero}   ${f.ok ? f.como : f.motivo}`);
  if (!r.filas.length) console.log('   (esta rama no crea ningún registro en docs/master/)');
  for (const f of r.sinDeclarar) {
    if (enCi) console.log(`::warning file=${f.fichero}::SCRUM-1874 · ${f.motivo}. Añade «Versión: <una de: ${r.abiertas}>» o «Versión: mantenimiento (${MANTENIMIENTO.ticket})».`);
  }
  if (r.sinDeclarar.length) {
    console.log(`\n  Se arregla con una línea en el registro: «Versión: <una de: ${r.abiertas}>» o «Versión: mantenimiento (${MANTENIMIENTO.ticket})».`);
    if (OBLIGATORIO) process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
