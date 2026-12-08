#!/usr/bin/env node
// SCRUM-1971 · ROJOS: los PR que llevan más de 2 h en rojo sin que nadie los toque, dichos donde se mira.
//
//   node scripts/equipo/rojos.mjs           → una línea `ROJO|…` por PR; NADA si no hay ninguno
//   node scripts/equipo/rojos.mjs --json    → { codigo, rojos: [...], enCurso: [...], ciegos: [...] } (lo lee sala.mjs --marcador)
//                                             `enCurso` (SCRUM-1968): los PR con un obligatorio corriendo, `enCursoDe`.
//   ROJOS_GH='["node","doble.mjs"]'         → otra orden en lugar de `gh` (así lo doblan los tests)
//
// POR QUÉ EXISTE (AUDITORIA-EQUIPO-8DIC.md, SCRUM-1969). El 4-dic nacieron rojos 9 de 9 PR nuestros, entre
// 25 y 41 min después de empujar, con la sesión ya parada. Los vigías lo vieron TODO: el `@claude` con el
// parche en 7 de 9, el vigía de PR atascados (issue #1241) a las 14:07, el de main (#2641) a las 19:20.
// Escribían donde no mira nadie, y la sala, que sí se mira, «no sabe qué es un rojo»: pintaba igual 15
// abiertos verdes que rojos. Un rojo costaba ~2 h con sesión viva; sin ella costó 93 h.
//
// QUÉ ES UN ROJO AQUÍ, y por qué así:
//   · PR ABIERTO de una rama `scrum-*` (las del equipo; las de otros carriles tienen su propia sala).
//   · Un check OBLIGATORIO en rojo. Cuáles son obligatorios NO se escribe aquí: se LEE del ruleset de
//     `main` en cada pasada. Si cambian, esto no se queda mirando los de ayer. Si no los puede leer, o
//     el ruleset no tiene ninguno, NO SABE qué es un rojo, y lo dice (AVERIA), no «ninguno».
//   · De cada check obligatorio cuenta la ÚLTIMA ejecución (un re-run en curso tras el rojo es alguien
//     curándolo, no un rojo).
//   · «Sin push después»: `statusCheckRollup` es el del commit de la PUNTA. Un push nuevo cambia la punta
//     y trae checks nuevos, así que un rojo que sigue en la punta es un rojo sobre el que nadie ha
//     empujado. La edad se cuenta desde que ese check acabó (`completedAt`), no desde el push.
//   · Más de 2 h (`UMBRAL_MS`): el CI tarda 25-41 min y un dueño vivo cura en 30-35 (el equipo J, 4-dic).
//     A las 2 h ya no hay dueño mirando.
//
// LO QUE NO MIRA, dicho: un PR cuya punta NO tiene el check obligatorio (push de bot, que no dispara el
// CI) no es un rojo y no sale aquí; tampoco entra en `main`. Es otro defecto y otro vigía.
//
// EL FORMATO es el de `sala.mjs` (una línea = una cosa que atender, campos con `|`, los tres primeros
// son la huella con la que el plugin decide si el aviso es nuevo: `ROJO|#3587|scrum-1959-…` no cambia
// de un repintado a otro):
//   ROJO|#3587|scrum-1959-pagina-consultoria|en rojo hace 2.4 h|sin push desde el rojo|build + tests (con banco desechable): FAILURE
//
// SALIDA: 0 = ninguno · 1 = hay rojos · 2 = no pude mirar (va también en líneas `AVERIA|…`).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checksObligatoriosDeReglas } from '../vigia-atascados.mjs';

export const SALIDA_NINGUNO = 0;
export const SALIDA_HAY = 1;
export const SALIDA_AVERIA = 2;
export const UMBRAL_MS = 2 * 60 * 60_000;
export const PREFIJO_RAMA = 'scrum-';
const REPO = 'lwislg99/cobroflash-backend';
const TOPE_MS = 60_000;
/** Conclusiones que dejan un check obligatorio sin pasar, y el PR fuera de `main`. */
const ROJAS = new Set(['FAILURE', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED', 'STARTUP_FAILURE', 'ERROR']);

/** Un campo no puede llevar `|` ni saltos: partiría la línea en el plugin. */
const campo = (s, n = 120) => {
  const t = String(s ?? '').replace(/[|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const horas = (ms) => `${(ms / 3_600_000).toFixed(1)} h`;

/** Una entrada del rollup, en la misma forma sea CheckRun o StatusContext. */
function normalizar(c) {
  if (!c || typeof c !== 'object') return null;
  if (c.__typename === 'StatusContext') {
    return { nombre: c.context, estado: c.state === 'PENDING' || c.state === 'EXPECTED' ? 'EN CURSO' : String(c.state || ''), empezado: Date.parse(c.startedAt || c.createdAt || ''), acabado: Date.parse(c.createdAt || '') };
  }
  const estado = c.status && c.status !== 'COMPLETED' ? 'EN CURSO' : String(c.conclusion || '');
  return { nombre: c.name, estado, empezado: Date.parse(c.startedAt || ''), acabado: Date.parse(c.completedAt || '') };
}

/**
 * Los checks obligatorios del ruleset de `main`, sacados de `gh api repos/<repo>/rules/branches/main`.
 * NO se leen aquí: el lector es UNO (`vigia-atascados.mjs`, censo de SCRUM-853), y una copia es
 * otra lista que puede divergir. Aquí sólo se traduce su `null` («no la pude leer») a `[]`, que
 * `medir` convierte en AVERIA.
 * @returns {string[]}
 */
export const obligatoriosDe = (reglas) => checksObligatoriosDeReglas(reglas) || [];

/**
 * Los PR en rojo de más del umbral. Pura: todo entra por parámetro.
 * @param {object[]} prs  salida de `gh pr list --json number,headRefName,title,statusCheckRollup`
 * @returns {{numero:number, rama:string, titulo:string, desde:number, check:string, estado:string}[]}
 */
export function rojosDe(prs, { obligatorios, ahora, umbralMs = UMBRAL_MS, prefijo = PREFIJO_RAMA }) {
  const fuera = [];
  for (const pr of prs || []) {
    if (!pr || typeof pr.headRefName !== 'string' || !pr.headRefName.startsWith(prefijo)) continue;
    const entradas = (Array.isArray(pr.statusCheckRollup) ? pr.statusCheckRollup : []).map(normalizar).filter(Boolean);
    let peor = null;
    for (const nombre of obligatorios) {
      // La ÚLTIMA ejecución de ese check: un re-run en curso o en verde manda sobre el rojo de antes.
      const suyas = entradas.filter((e) => e.nombre === nombre).sort((a, b) => (b.empezado || 0) - (a.empezado || 0));
      const ultima = suyas[0];
      if (!ultima || !ROJAS.has(ultima.estado) || !Number.isFinite(ultima.acabado)) continue;
      if (ahora - ultima.acabado <= umbralMs) continue;
      if (!peor || ultima.acabado < peor.desde) peor = { desde: ultima.acabado, check: nombre, estado: ultima.estado };
    }
    if (peor) fuera.push({ numero: pr.number, rama: pr.headRefName, titulo: String(pr.title || ''), ...peor });
  }
  return fuera.sort((a, b) => a.desde - b.desde);
}

/**
 * SCRUM-1968 · los PR que ESPERAN AL ROBOT: rama `scrum-*` con algún check OBLIGATORIO cuya última
 * ejecución sigue corriendo (en cola o en marcha) en la punta. Sale de la MISMA lista que los rojos: no
 * es otra pregunta a GitHub, ni otra idea de qué es obligatorio. Un PR cuya punta no tiene el check (push
 * de bot) NO espera a nada: ahí no hay robot trabajando, y no sale.
 * @returns {{numero:number, rama:string, titulo:string, desde:number, check:string}[]}
 */
export function enCursoDe(prs, { obligatorios, prefijo = PREFIJO_RAMA }) {
  const fuera = [];
  for (const pr of prs || []) {
    if (!pr || typeof pr.headRefName !== 'string' || !pr.headRefName.startsWith(prefijo)) continue;
    const entradas = (Array.isArray(pr.statusCheckRollup) ? pr.statusCheckRollup : []).map(normalizar).filter(Boolean);
    let primero = null;
    for (const nombre of obligatorios) {
      const ultima = entradas.filter((e) => e.nombre === nombre).sort((a, b) => (b.empezado || 0) - (a.empezado || 0))[0];
      if (!ultima || ultima.estado !== 'EN CURSO') continue;
      const desde = Number.isFinite(ultima.empezado) ? ultima.empezado : NaN;
      if (!primero || (Number.isFinite(desde) && !(desde >= primero.desde))) primero = { desde, check: nombre };
    }
    if (primero) fuera.push({ numero: pr.number, rama: pr.headRefName, titulo: String(pr.title || ''), ...primero });
  }
  return fuera.sort((a, b) => a.numero - b.numero);
}

/** Un rojo, en la línea de la sala. */
export function lineaDe(r, ahora) {
  return `ROJO|#${r.numero}|${campo(r.rama, 80)}|en rojo hace ${horas(ahora - r.desde)}|sin push desde el rojo|${campo(r.check, 60)}: ${campo(r.estado, 20)}`;
}

function ordenPorDefecto() {
  const windows = 'C:\\Program Files\\GitHub CLI\\gh.exe';
  return [process.platform === 'win32' && fs.existsSync(windows) ? windows : 'gh'];
}

/**
 * Pregunta a GitHub y juzga. Nunca lanza: lo que no pudo mirar va en `ciegos`.
 * @returns {{codigo: 0|1|2, rojos: object[], ciegos: string[], ahora: number}}
 */
export function medir({ orden = ordenPorDefecto(), lanzar = spawnSync, ahora = Date.now(), repo = REPO } = {}) {
  const ciegos = [];
  const gh = (args, que) => {
    const r = lanzar(orden[0], [...orden.slice(1), ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: TOPE_MS, windowsHide: true });
    if (r.error) { ciegos.push(`${que}: no pude correr gh (${r.error.code || r.error.message})`); return undefined; }
    if (r.status !== 0) { ciegos.push(`${que}: gh salió con ${r.status}${r.stderr && String(r.stderr).trim() ? ` (${campo(r.stderr, 120)})` : ''}`); return undefined; }
    try { return JSON.parse(String(r.stdout).replace(/^\uFEFF/, '')); } catch { ciegos.push(`${que}: gh no devolvió JSON`); return undefined; }
  };
  const reglas = gh(['api', `repos/${repo}/rules/branches/main`], 'los checks obligatorios de main');
  const obligatorios = obligatoriosDe(reglas);
  if (reglas !== undefined && !obligatorios.length) ciegos.push('los checks obligatorios de main: el ruleset no tiene ninguno, no sé qué es un rojo');
  const prs = gh(['pr', 'list', '--repo', repo, '--state', 'open', '--limit', '500', '--json', 'number,headRefName,title,statusCheckRollup'], 'los PR abiertos');
  if (prs !== undefined && !Array.isArray(prs)) ciegos.push('los PR abiertos: gh no devolvió una lista');
  if (ciegos.length) return { codigo: SALIDA_AVERIA, rojos: [], enCurso: [], ciegos, ahora };
  const rojos = rojosDe(prs, { obligatorios, ahora });
  // 1968: lo que espera al robot no cambia la salida (no es un aviso); va en el informe para la sala.
  return { codigo: rojos.length ? SALIDA_HAY : SALIDA_NINGUNO, rojos, enCurso: enCursoDe(prs, { obligatorios }), ciegos, ahora };
}

/** El informe de `medir`, en líneas de la sala. */
export function aLineas(inf) {
  return [
    ...inf.ciegos.map((c) => `AVERIA|no pude mirar los PR en rojo: ${campo(c, 240)}`),
    ...inf.rojos.map((r) => lineaDe(r, inf.ahora)),
  ];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let inf;
  try {
    let orden;
    if (process.env.ROJOS_GH) {
      try {
        orden = JSON.parse(process.env.ROJOS_GH);
        if (!Array.isArray(orden) || !orden.length || orden.some((x) => typeof x !== 'string')) throw new Error('no es una lista de textos');
      } catch (e) { inf = { codigo: SALIDA_AVERIA, rojos: [], enCurso: [], ciegos: [`ROJOS_GH no se deja leer (${e.message})`], ahora: Date.now() }; }
    }
    if (!inf) inf = medir(orden ? { orden } : {});
  } catch (e) {
    inf = { codigo: SALIDA_AVERIA, rojos: [], enCurso: [], ciegos: [`rojos.mjs reventó: ${e && e.message ? e.message : e}`], ahora: Date.now() };
  }
  if (process.argv.includes('--json')) process.stdout.write(`${JSON.stringify(inf)}\n`);
  else { const l = aLineas(inf); if (l.length) process.stdout.write(`${l.join('\n')}\n`); }
  process.exitCode = inf.codigo;
}
