#!/usr/bin/env node
// scripts/auditoria-dependencias.mjs — SCRUM-2022
//
// ═════════════════════════════════════════════════════════════════════════════════════════════
// ¿TRAE ESTE CAMBIO UNA VULNERABILIDAD NUEVA EN LAS DEPENDENCIAS DE PRODUCCIÓN?
//
// `npm audit --omit=dev` sobre el lockfile del árbol y sobre el de `main`, y se comparan los
// AVISOS (paquete + identificador GHSA), no los totales. Es un TRINQUETE contra `main`, no un
// «cero vulnerabilidades»:
//
//   · ROJO (sale 1) si el árbol trae un aviso que `main` no tiene: alguien añadió o bajó de
//     versión una dependencia vulnerable. Eso es culpa del cambio, y es lo que se puede arreglar
//     en el propio PR.
//   · ROJO (sale 2) si NO PUDO MIRAR: npm no respondió, el JSON no se lee, o la población
//     auditada es sospechosamente corta. «No pude mirar» jamás se lee como verde.
//   · VERDE (sale 0) en lo demás. La DEUDA que ya está en `main` se lista entera en el resumen,
//     pero no tiñe el PR: un check rojo en todos los PR por algo que ningún PR ha hecho enseña a
//     desconfiar de los rojos (la lección de `zona-roja.yml`, SCRUM-168).
//
// Un aviso PUBLICADO HOY contra una dependencia que ya estaba sale en las dos auditorías a la
// vez: no es nuevo de este PR, y va a la deuda. Lo que lo saca a la luz es el resumen del push a
// `main`, no el rojo de un PR ajeno.
//
// ── CONTRA QUÉ SE COMPARA (SCRUM-2022d) ─────────────────────────────────────────────────────
// Nunca contra la punta de `main`: contra el main que este árbol YA lleva dentro. Comparar con la
// punta acusa a una rama que no ha tocado nada en cuanto `main` arregla un aviso (dos rojos falsos,
// el 23 y el 24-dic-2026: el PR se fusionó sobre un main y se comparó con otro más nuevo).
//   · `--base fusion` → el primer padre del commit de fusión que GitHub prepara para el PR: el main
//     exacto sobre el que se montó. Lo que queda es solo lo que pone el PR. El punto de bifurcación
//     no vale aquí: el árbol ya trae lo que `main` metió después, y se le cargaría al PR.
//   · `--base <ref>` → el punto común de HEAD y esa ref. Es lo que vale en local, sin fusión hecha.
//
// ── POR QUÉ `--package-lock-only` ───────────────────────────────────────────────────────────
// Audita el lockfile sin instalar nada: no corre scripts de paquetes, no necesita
// `node_modules` y tarda segundos. Mide lo que se DESPLEGARÍA (el lock), que es la pregunta.
//
// ── ⛔ LO QUE ESTO **NO** CUBRE ───────────────────────────────────────────────────────────────
//   ① Las dependencias de DESARROLLO (`--omit=dev`): no llegan a producción. El 11-dic-2026
//      eran 26 de los 44 avisos totales. Se miden aparte si alguien lo pide.
//   ② Vulnerabilidades sin aviso publicado en la base de npm/GitHub. Audit sabe lo que se sabe.
//   ③ Si el código USA la parte vulnerable. Un aviso es «esta versión tiene el fallo», no «esta
//      app es explotable».
//   ④ Secretos: eso lo vigila SCRUM-835 (`tests/scrum835-credenciales-en-el-historial.test.mjs`),
//      en la tanda obligatoria, sobre el historial entero.
//
// Uso:
//   node scripts/auditoria-dependencias.mjs --base fusion         # en el CI de un PR
//   node scripts/auditoria-dependencias.mjs --base <ref>          # en local, contra el punto común
//   node scripts/auditoria-dependencias.mjs --autoprueba          # control positivo y ciego
// ═════════════════════════════════════════════════════════════════════════════════════════════
import { spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * SUELO de la población: dependencias de producción que audit dice haber mirado. `main` tenía
 * 231 el 11-dic-2026. Por debajo de esto el lockfile no se leyó entero (o se leyó otro), y un
 * «0 avisos» medido así no dice nada.
 */
export const SUELO_DEPENDENCIAS = 100;

const ORDEN = { critical: 0, high: 1, moderate: 2, low: 3, info: 4 };

/** GHSA-xxxx-xxxx-xxxx de la URL del aviso; si no lo hay, el id numérico o el título. */
function idDelAviso(v) {
  const m = /GHSA-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}/i.exec(String(v.url ?? ''));
  return m ? m[0].toUpperCase() : String(v.source ?? v.title ?? '?');
}

/**
 * Lee la salida JSON de `npm audit` (informe v2). Devuelve
 * `{ ciego: false, avisos: Map<clave, aviso>, poblacion, totales }` o `{ ciego: true, motivo }`.
 * Falla CERRADO: lo que no entiende es ciego, nunca «sin avisos».
 */
export function leerInforme(texto) {
  let j;
  try { j = JSON.parse(String(texto ?? '')); } catch { return { ciego: true, motivo: 'la salida de npm audit no es JSON' }; }
  if (!j || typeof j !== 'object') return { ciego: true, motivo: 'la salida de npm audit está vacía' };
  // Medido el 11-dic-2026 con el registro caído: `{ message: "request to … failed, reason: …",
  // error: { summary: "", detail: "" } }` — el motivo viene FUERA de `error`, y `error` va vacío.
  if (j.error) return { ciego: true, motivo: `npm audit dio error: ${[j.error.code, j.error.summary, j.message].filter(Boolean).join(' · ').slice(0, 200) || JSON.stringify(j.error).slice(0, 200)}` };
  if (j.auditReportVersion !== 2) return { ciego: true, motivo: `informe de npm audit en formato desconocido (auditReportVersion=${j.auditReportVersion})` };
  const deps = j.metadata?.dependencies;
  const poblacion = Number(deps?.prod);
  if (!Number.isFinite(poblacion)) return { ciego: true, motivo: 'el informe no dice cuántas dependencias miró' };
  if (poblacion < SUELO_DEPENDENCIAS) return { ciego: true, motivo: `solo ${poblacion} dependencias de producción auditadas (suelo ${SUELO_DEPENDENCIAS}): no se leyó el lockfile entero` };
  const avisos = new Map();
  for (const [paquete, vul] of Object.entries(j.vulnerabilities ?? {})) {
    for (const v of vul.via ?? []) {
      // Un `via` de texto es «vulnerable POR esta otra dependencia»: el aviso ya sale en ella.
      if (!v || typeof v !== 'object') continue;
      const nombre = v.name ?? paquete;
      const id = idDelAviso(v);
      avisos.set(`${nombre}|${id}`, { paquete: nombre, id, severidad: v.severity ?? vul.severity, titulo: v.title ?? '', rango: v.range ?? '', directa: Boolean(j.vulnerabilities[nombre]?.isDirect) });
    }
  }
  return { ciego: false, avisos, poblacion, totales: j.metadata.vulnerabilities ?? {} };
}

/** Lo que trae el árbol y no tiene la base, y lo que la base tenía y el árbol ya no. */
export function comparar(base, arbol) {
  const nuevos = [...arbol.avisos].filter(([k]) => !base.avisos.has(k)).map(([, a]) => a);
  const resueltos = [...base.avisos].filter(([k]) => !arbol.avisos.has(k)).map(([, a]) => a);
  return { nuevos, resueltos };
}

/** `npm audit` sobre una carpeta con package.json + package-lock.json. Devuelve su stdout. */
export function npmAudit(dir) {
  const r = spawnSync('npm', ['audit', '--package-lock-only', '--omit=dev', '--json'], {
    cwd: dir, encoding: 'utf8', maxBuffer: 64 << 20, timeout: 120_000,
    // Con shell SIEMPRE: npm es un .cmd en Windows, y así no se lee la plataforma (scrum702: cada
    // señal del entorno cuenta). Los argumentos son fijos, sin nada que venga de fuera.
    shell: true,
    windowsHide: true,
  });
  if (r.error) return JSON.stringify({ error: { code: r.error.code ?? 'SPAWN', summary: r.error.message } });
  return r.stdout;
}

/**
 * Audita el lockfile de un commit: copia package.json y package-lock.json a una carpeta temporal
 * FUERA del árbol (SCRUM-864: un temporal dentro del repo es un rojo intermitente), y la borra aquí mismo.
 */
function auditarCommit(sha, raiz, auditar) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auditoria-base-'));
  try {
    for (const f of ['package.json', 'package-lock.json']) {
      fs.writeFileSync(path.join(dir, f), execFileSync('git', ['show', `${sha}:${f}`], { cwd: raiz, maxBuffer: 64 << 20 }));
    }
    return leerInforme(auditar(dir));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** El sha contra el que se compara (ver «CONTRA QUÉ SE COMPARA»). Si no se puede saber, lanza: es CIEGO, no verde. */
export function shaDeLaBase(refBase, raiz) {
  const git = (...a) => execFileSync('git', a, { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  if (refBase !== 'fusion') return git('merge-base', 'HEAD', refBase);
  const padres = git('rev-list', '--parents', '-n', '1', 'HEAD').split(' ').slice(1);
  if (padres.length !== 2) throw new Error(`HEAD no es una fusión a la vista (${padres.length} padres): el checkout necesita fetch-depth 2`);
  return padres[0];
}

/** La auditoría entera: resuelve la base UNA vez, audita los dos lockfiles y da el veredicto. */
export function examinar({ raiz, refBase, auditar = npmAudit }) {
  let base, sha = null;
  try {
    sha = shaDeLaBase(refBase, raiz);
    base = auditarCommit(sha, raiz, auditar);
  } catch (e) { base = { ciego: true, motivo: `no pude leer el lockfile de ${refBase}: ${String(e.message).split('\n')[0]}` }; }
  return veredicto(base, leerInforme(auditar(raiz)), sha ? `${refBase} = ${sha.slice(0, 12)}` : refBase);
}

const fila = (a) => `| ${a.severidad} | \`${a.paquete}\`${a.directa ? ' (directa)' : ''} | ${a.id} | ${a.titulo.replace(/\|/g, '\\|').slice(0, 120)} |`;
const tabla = (lista) => ['| gravedad | paquete | aviso | qué |', '|---|---|---|---|',
  ...lista.slice().sort((x, y) => (ORDEN[x.severidad] ?? 9) - (ORDEN[y.severidad] ?? 9) || x.paquete.localeCompare(y.paquete)).map(fila)].join('\n');

// El fichero del resumen del job llega por ARGUMENTO (`--resumen "$GITHUB_STEP_SUMMARY"` en el
// workflow), no leyendo el entorno: así el script hace lo mismo en CI y en local (scrum702).
function escribirResumen(md, fichero) {
  if (fichero) fs.appendFileSync(fichero, md + '\n');
  console.log(md);
}

export function veredicto(base, arbol, refBase) {
  if (base.ciego || arbol.ciego) {
    const md = ['## 🔴 Auditoría de dependencias: NO PUDE MIRAR', '',
      base.ciego ? `- base (\`${refBase}\`): ${base.motivo}` : null,
      arbol.ciego ? `- este árbol: ${arbol.motivo}` : null, '',
      'Esto NO es «sin vulnerabilidades»: es que no se sabe.'].filter((l) => l !== null).join('\n');
    return { codigo: 2, md };
  }
  const { nuevos, resueltos } = comparar(base, arbol);
  const t = arbol.totales;
  const cab = nuevos.length
    ? `## 🔴 Auditoría de dependencias: este cambio trae ${nuevos.length} aviso(s) NUEVO(S) que \`${refBase}\` no tiene`
    : `## ✅ Auditoría de dependencias: ningún aviso nuevo respecto a \`${refBase}\``;
  const md = [cab, '',
    `Población: ${arbol.poblacion} dependencias de producción (\`npm audit --omit=dev --package-lock-only\`).`,
    `Deuda total de este árbol: crítica ${t.critical ?? 0} · alta ${t.high ?? 0} · moderada ${t.moderate ?? 0} · baja ${t.low ?? 0}.`, '',
    nuevos.length ? '### Nuevos en este cambio (esto es lo que pone el rojo)\n\n' + tabla(nuevos) + '\n' : null,
    resueltos.length ? `### Resueltos por este cambio: ${resueltos.length}\n\n` + tabla(resueltos) + '\n' : null,
    arbol.avisos.size ? `<details><summary>Deuda que ya estaba en ${refBase}: ${arbol.avisos.size - nuevos.length} aviso(s) (no tiñe este PR)</summary>\n\n` + tabla([...arbol.avisos.values()].filter((a) => !nuevos.includes(a))) + '\n\n</details>' : null,
  ].filter((l) => l !== null).join('\n');
  return { codigo: nuevos.length ? 1 : 0, md };
}

// ── Autoprueba: el comparador se ve en ROJO y en CIEGO antes de creerle un verde ──────────────
function informe({ prod = 231, avisos = [], ...resto } = {}) {
  const vulnerabilities = {};
  for (const [paquete, id, severity, isDirect = false] of avisos) {
    const v = (vulnerabilities[paquete] ??= { name: paquete, severity, isDirect, via: [] });
    v.via.push({ source: 1, name: paquete, title: `fallo en ${paquete}`, url: `https://github.com/advisories/${id}`, severity, range: '<9' });
  }
  return JSON.stringify({ auditReportVersion: 2, vulnerabilities, metadata: { vulnerabilities: { critical: 0, high: avisos.length }, dependencies: { prod, dev: 0, total: prod } }, ...resto });
}

export function autoprueba() {
  const fallos = [];
  const ok = (cond, msg) => { if (!cond) fallos.push(msg); };
  const A = ['axios', 'GHSA-aaaa-bbbb-cccc', 'high', true];
  const B = ['lodash', 'GHSA-dddd-eeee-ffff', 'critical'];
  const base = leerInforme(informe({ avisos: [A] }));

  // ✅ verde: la misma deuda no es culpa del PR
  ok(veredicto(base, leerInforme(informe({ avisos: [A] })), 'la base').codigo === 0, 'la misma deuda que la base debería salir VERDE');
  // 🔴 control positivo: un aviso nuevo se ve
  const r = veredicto(base, leerInforme(informe({ avisos: [A, B] })), 'la base');
  ok(r.codigo === 1 && r.md.includes('GHSA-DDDD-EEEE-FFFF') && r.md.includes('lodash'), 'un aviso NUEVO debería salir ROJO y nombrarse');
  // un aviso resuelto no pone rojo
  ok(veredicto(base, leerInforme(informe({ avisos: [] })), 'la base').codigo === 0, 'resolver un aviso debería salir VERDE');
  // un `via` de texto (vulnerable por otra dependencia) no cuenta como aviso propio
  const conTexto = JSON.parse(informe({ avisos: [A] })); conTexto.vulnerabilities.express = { name: 'express', severity: 'high', isDirect: true, via: ['axios'] };
  ok(leerInforme(JSON.stringify(conTexto)).avisos.size === 1, 'un via de texto no es un aviso nuevo');
  // ⛔ ciego, en todas sus formas: nunca verde
  for (const [nombre, texto] of [
    ['vacío', ''], ['no-JSON', 'npm ERR! network'], ['error de npm', JSON.stringify({ error: { code: 'ENOTFOUND', summary: 'registry' } })],
    ['registro caído (forma real)', JSON.stringify({ message: 'request to http://127.0.0.1:9/ failed, reason: connect ECONNREFUSED', error: { summary: '', detail: '' } })],
    ['formato v1', JSON.stringify({ auditReportVersion: 1, advisories: {} })], ['sin metadata', JSON.stringify({ auditReportVersion: 2, vulnerabilities: {} })],
    ['población corta', informe({ prod: 3 })],
  ]) {
    const l = leerInforme(texto);
    ok(l.ciego === true, `«${nombre}» debería ser CIEGO`);
    ok(veredicto(base, l, 'la base').codigo === 2 && veredicto(l, base, 'la base').codigo === 2, `«${nombre}» debería salir 2 (no pude mirar), en el árbol y en la base`);
  }
  return fallos;
}

// ── Línea de órdenes ─────────────────────────────────────────────────────────────────────────
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--autoprueba')) {
    const fallos = autoprueba();
    if (fallos.length) { for (const f of fallos) console.error('✗ ' + f); process.exit(1); }
    console.log('✔ autoprueba: verde con la misma deuda · rojo con un aviso nuevo · ciego (7 formas) sale 2');
    process.exit(0);
  }
  const i = args.indexOf('--base');
  const refBase = i >= 0 ? args[i + 1] : null;
  if (!refBase) { console.error('uso: node scripts/auditoria-dependencias.mjs --base <ref> | --autoprueba'); process.exit(2); }
  // La base se resuelve UNA vez a un sha congelado (SCRUM-753/723), y ese sha sale en el informe.
  const { codigo, md } = examinar({ raiz: process.cwd(), refBase });
  const r = args.indexOf('--resumen');
  escribirResumen(md, r >= 0 ? args[r + 1] : null);
  if (codigo === 1) console.log('::error title=Dependencia vulnerable nueva::Este cambio trae un aviso de seguridad que su base no tiene (ver el resumen del job).');
  if (codigo === 2) console.log('::error title=Auditoría ciega::No se pudo auditar: esto NO es «sin vulnerabilidades».');
  process.exit(codigo);
}
