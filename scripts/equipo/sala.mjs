#!/usr/bin/env node
// SCRUM-1357d · SALA — lo que necesita el panel «La sala» del fundador, sacado de `parados.mjs`.
//
//   node scripts/equipo/sala.mjs                    → una línea por cosa que atender; NADA si no hay ninguna
//   node scripts/equipo/sala.mjs --jobs <carpeta>   → otro registro (así lo doblan los tests)
//   node scripts/equipo/sala.mjs --aparcados <fichero>  → otras marcas de aparcado (se pasa a parados.mjs)
//   node scripts/equipo/sala.mjs --marcador          → además, MARCADOR y ROBOT (SCRUM-1968; lo pide el plugin)
//
// POR QUÉ EXISTE. El plugin `yaqu-sala` corría un vigía que vivía en el scratchpad de UNA sesión del
// orquestador (muere con su relevo) y que sólo conocía los nombres `sN-…`. El 16-oct-2026 hubo que lanzar
// por `sesion.mjs`, cuya lista blanca sólo admite `sesion-0`…`sesion-5`, y el panel enseñó los SEIS puestos
// «SIN CUBRIR» con los seis trabajando. A la vez, ese vigía dijo «ningún puesto que atender» mientras
// `parados.mjs` cazaba a `sesion-3` bloqueada en un permiso.
//
// ES UNA TRADUCCIÓN, NO OTRO VIGÍA. Se LLAMA a `parados.mjs --json` como proceso (no se importa ni se
// copia): lo que él sabe —sesión y no puesto, las dos fuentes, «te espera», puestos vacíos, y decir que no
// pudo mirar— es lo que sale aquí. Los nombres de puesto los resuelve `puestoDe` (`latido.mjs`):
// `sN`, `sN-…`, `sesion-N` y `sesion-N-…`.
//
// EL FORMATO es el que el plugin ya lee: una línea = una cosa que atender, campos separados por `|`, y los
// tres primeros son la huella con la que el plugin decide si el aviso es nuevo.
//   AVERIA|no pude mirar <qué>                                  (parados.mjs no pudo mirar algo)
//   PREGUNTA|S2|sesion-2|hace 83 min|sin proceso|«falta tu firma…»|su puesto está SIN CUBRIR   (SCRUM-1357f)
//   VACIO|S3|ninguna sesión suya con proceso|su puesto está SIN CUBRIR
//   BLOQUEADA|S3|sesion-3|hace 8 min|pid 14304|«approve Entering worktree»
//   TE ESPERA|S2|sesion-2|hace 39 min|pid 4100|«lo último que dijo»
//   HUÉRFANAS|2 sesión(es) VIVA(S) que no son de ningún puesto: a, b|¿han cambiado los nombres?
//   APARCADO|S3|hasta 2026-10-18T09:00Z|«gasto»|aparcado a las 2026-10-17T13:00Z   (SCRUM-1357e)
// APARCADO NO ES UN AVISO: lo escribió el orquestador a propósito (`aparcar.mjs`) y su marca vale. Por
// eso no cuenta para la salida (sólo APARCADO → 0) y el plugin debe pintarlo aparte, no como «que
// atender». Su huella (tres primeros campos) lleva el `hasta`, no un «hace N min»: no cambia cada vez.
// Una marca que NO vale (vencida, puesto relanzado después, registro ilegible) deja el VACIO como estaba
// y le añade un quinto campo: «estaba aparcado, pero <por qué ya no vale>».
// Una sesión VIVA que no casa con ningún puesto NO se calla: si el equipo cambia de nombres otra vez, aquí
// sale como huérfana en vez de desaparecer.
//
// PREGUNTA (SCRUM-1357f): una sesión SIN PROCESO que conserva una pregunta en su `needs`. Medido el
// 17-oct-2026: `sesion-2` pasó a `blocked` a las 20:07:56Z pidiendo una firma y nadie la contestó hasta
// pararla a las 21:32:58Z, 85 minutos. El panel enseñaba «VACIO|S2|…»: un puesto vacío se cubre cuando
// se pueda, una pregunta se contesta YA, y se pintaban igual. Esto ya salía como BLOQUEADA «sin proceso»,
// pero DEBAJO de un VACIO del mismo puesto que lo contradecía. Ahora sale PRIMERO, con su propio rótulo,
// y SUSTITUYE al VACIO de su puesto (que viaja en el último campo). La pregunta sobrevive a la sesión:
// se lee del registro aunque el proceso haya muerto. Una muerta SIN `needs` sigue dando VACIO.
// La huella (`PREGUNTA|S2|sesion-2`) no cambia de un repintado a otro: el aviso suena una vez.
//
// 🔴 LA SALIDA VACÍA ES UNA AFIRMACIÓN. El plugin pinta «los 6 trabajando» cuando no lee ninguna línea, y
// hoy no mira el código de salida. Por eso este guion no puede reventar en silencio: cualquier fallo se
// imprime como `AVERIA|…` y sale 2.
//
// ROJO (SCRUM-1971): un PR de rama `scrum-*` con un check OBLIGATORIO en rojo hace más de 2 h y sin push
// después. Lo mide `rojos.mjs` (se LLAMA como proceso, igual que `parados.mjs`) y sale PRIMERO: un puesto
// vacío se cubre cuando se pueda; un rojo sin dueño no entra nunca en `main` (el 4-dic costó 93 h).
//   ROJO|#3586|scrum-1954-ficha-silencio|en rojo hace 92.9 h|sin push desde el rojo|build + tests (…): FAILURE
// Cuenta como aviso (salida 1). Si `rojos.mjs` no pudo mirar, sale su AVERIA (salida 2): «no pude mirar los
// rojos» no es «no hay rojos». No hay opción para no mirarlos: los tests doblan `gh` con `ROJOS_GH`.
//
// MARCADOR y ROBOT (SCRUM-1968, sólo con `--marcador`). Pedido del fundador el 8-dic: «siempre nos liamos, o
// dejas sesiones por atender que en verdad están a la espera de subir a main o pusheando». Con `--marcador`:
//   MARCADOR|3 trabajando|2 esperando-robot|1 aparcada(s)|1 aviso(s)        (primera línea, siempre que haya informe)
//   ROBOT|S3|#3583|scrum-1934-shards-tanda|checks corriendo hace 12 min|sesion-3 acabó su turno (pid 22424)
// ROBOT sustituye al TE ESPERA o al VACIO de un puesto que tiene un PR ABIERTO con un check obligatorio
// corriendo (`enCursoDe` de `rojos.mjs`, de la MISMA lista de PR que los rojos). La rama se ata a su puesto por
// el worktree donde vive (`git worktree list`: `C:/yaqu-wt/s3-4dic-1934` → S3, con `puestoDe`). Como APARCADO,
// ROBOT no es un aviso (no cuenta para la salida). Lo que no se pudo atar (sin worktree, nombre sin puesto,
// `gh` o `git` que no contestan) NO se calla: el TE ESPERA o el VACIO se quedan como estaban —más ruido, nunca
// un verde— y el marcador escribe «? esperando-robot».
// «Trabajando» = sesiones de un puesto que el PANEL da por `working` CON proceso y que el REGISTRO no da por
// terminada ni bloqueada (`parados.mjs`, las dos fuentes; ver docs/master/SCRUM-1968.md, qué fuente miente menos).
// Si `parados.mjs` no pudo mirar algo, el número va con «?»: contadas no son todas.
// POR QUÉ DETRÁS DE UNA OPCIÓN: el plugin comprueba que la salida cuadra con las líneas (0 sin avisos). Un
// plugin viejo leyendo MARCADOR o ROBOT los contaría como avisos con salida 0 → «NO SÉ cómo está el equipo».
// Con la opción, plugin viejo + guion nuevo da lo de siempre, y plugin nuevo + guion viejo no ve MARCADOR y
// lo dice («? trabajando»).
//
// SALIDA: 0 = nada que atender (ninguna línea, o sólo APARCADO/ROBOT/MARCADOR) · 1 = hay algo que atender ·
// 2 = alguna AVERIA (va también en líneas).
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { puestoDe } from './latido.mjs';
import { aLineas as lineasDeRojos } from './rojos.mjs';

export const SALIDA_NADA = 0;
export const SALIDA_HAY = 1;
export const SALIDA_AVERIA = 2;
const PARADOS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'parados.mjs');
const ROJOS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'rojos.mjs');
/** La raíz del árbol donde vive este guion: de ahí se piden los worktrees (1968). */
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
/** Lo que se espera a `parados.mjs`: él espera hasta 60 s al panel. */
const TOPE_MS = 120_000;
const MIN = 60_000;

/** Un campo no puede llevar `|` ni saltos: partiría la línea en el plugin. */
const campo = (s, n = 200) => {
  const t = String(s ?? '').replace(/[|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const hace = (ahora, desde) => {
  if (!Number.isFinite(ahora) || !Number.isFinite(desde)) return 'desde no se sabe';
  const min = Math.max(0, Math.round((ahora - desde) / MIN));
  return min < 120 ? `hace ${min} min` : `hace ${(min / 60).toFixed(1)} h`;
};
const averia = (motivo) => ({ codigo: SALIDA_AVERIA, lineas: [`AVERIA|${campo(motivo, 300)}`] });
const horaDe = (ms) => (Number.isFinite(ms) ? `${new Date(ms).toISOString().slice(0, 16)}Z` : 'no se sabe');

/**
 * El informe de `parados.mjs --json` (su `datos`), traducido a las líneas del plugin.
 * `rojos`: las líneas que dio `rojos.mjs` (ya juzgadas por `correrRojos`); sin él, sólo los puestos.
 * `robot` (SCRUM-1968): `null` = sin marcador, la salida de siempre. Si no, `{ enCurso, puestoDeRama, motivo }`:
 * los PR que esperan al robot (`null` = no se pudo mirar), qué puesto tiene cada rama (`Map`, `null` = no se
 * pudo mirar) y por qué no, si no.
 * @returns {{codigo: 0|1|2, lineas: string[]}}
 */
export function aLineas(datos, rojos = [], robot = null) {
  if (!datos || typeof datos !== 'object' || !Array.isArray(datos.filas) || !Array.isArray(datos.ciegos)) {
    return averia('parados.mjs devolvió algo que no es su informe');
  }
  const lineas = [];
  for (const c of datos.ciegos) lineas.push(`AVERIA|no pude mirar ${campo(c, 300)}`);
  const averiasRojas = rojos.filter((l) => l.startsWith('AVERIA|'));
  lineas.push(...averiasRojas);
  // 1971: lo que nunca entra en `main` mientras nadie lo toque, delante de todo lo demás.
  lineas.push(...rojos.filter((l) => l.startsWith('ROJO|')));
  const noValen = datos.marcasQueNoValen || {};
  const vacios = datos.vacios || [];
  // 1357f: muerta con su pregunta dentro. Va antes que los vacíos y se come el VACIO de su puesto.
  const preguntas = (datos.bloqueadas || []).filter((f) => !f.pid && f.pregunta);
  for (const f of preguntas) {
    lineas.push(`PREGUNTA|${f.puesto || 'sin puesto'}|${campo(f.nombre, 60)}|${hace(datos.ahora, f.desde)}|sin proceso|«${campo(f.pregunta)}»${vacios.includes(f.puesto) ? '|su puesto está SIN CUBRIR' : ''}`);
  }
  const conPregunta = new Set(preguntas.map((f) => f.puesto));
  // 1968: qué puesto tiene un PR esperando al robot. Sin `robot`, o sin poder mirarlo, ninguno: nada se calla.
  const prDe = robotPorPuesto(robot);
  const robotLineas = [];
  const alRobot = (p, quien) => {
    const pr = prDe.get(p);
    robotLineas.push(`ROBOT|${campo(p)}|#${pr.numero}|${campo(pr.rama, 80)}|checks corriendo ${hace(datos.ahora, pr.desde)}|${quien}`);
  };
  for (const p of vacios) {
    if (conPregunta.has(p)) continue;
    if (prDe.has(p)) { alRobot(p, 'su puesto no tiene sesión viva'); continue; }
    lineas.push(`VACIO|${campo(p)}|ninguna sesión suya con proceso|su puesto está SIN CUBRIR${noValen[p] ? `|estaba aparcado, pero ${campo(noValen[p])}` : ''}`);
  }
  for (const f of datos.bloqueadas || []) {
    if (preguntas.includes(f)) continue;
    lineas.push(`BLOQUEADA|${f.puesto || 'sin puesto'}|${campo(f.nombre, 60)}|${hace(datos.ahora, f.desde)}|${f.pid ? `pid ${f.pid}` : 'sin proceso'}|${f.pregunta ? `«${campo(f.pregunta)}»` : '(no dice qué espera)'}`);
  }
  for (const f of datos.esperan || []) {
    if (f.puesto && prDe.has(f.puesto)) { alRobot(f.puesto, `${campo(f.nombre, 60)} acabó su turno (pid ${f.pid})`); continue; }
    lineas.push(`TE ESPERA|${f.puesto || 'sin puesto'}|${campo(f.nombre, 60)}|${hace(datos.ahora, f.desde)}|pid ${f.pid}|${f.detalle ? `«${campo(f.detalle)}»` : '(no dice qué hizo)'}`);
  }
  const huerfanas = datos.filas.filter((f) => f && !f.puesto && f.pid).map((f) => campo(f.nombre, 60));
  if (huerfanas.length) lineas.push(`HUÉRFANAS|${huerfanas.length} sesión(es) VIVA(S) que no son de ningún puesto: ${huerfanas.join(', ')}|¿han cambiado los nombres?`);
  const avisos = lineas.length;
  for (const a of datos.aparcados || []) {
    lineas.push(`APARCADO|${campo(a.puesto)}|hasta ${horaDe(a.hasta)}|${a.motivo ? `«${campo(a.motivo)}»` : '(sin motivo)'}|aparcado a las ${horaDe(a.desde)}`);
  }
  lineas.push(...robotLineas);
  if (robot) lineas.unshift(marcador({ datos, robot, enRobot: robotLineas.length, avisos }));
  const codigo = datos.ciegos.length || averiasRojas.length ? SALIDA_AVERIA : avisos ? SALIDA_HAY : SALIDA_NADA;
  return { codigo, lineas };
}

/** 1968: `Map` puesto → el PR suyo que espera al robot (el más antiguo). Vacío si no hay o no se pudo mirar. */
function robotPorPuesto(robot) {
  const m = new Map();
  if (!robot || !Array.isArray(robot.enCurso) || !(robot.puestoDeRama instanceof Map)) return m;
  for (const pr of robot.enCurso) {
    const p = robot.puestoDeRama.get(pr.rama);
    if (!p) continue;
    const ya = m.get(p);
    if (!ya || (Number.isFinite(pr.desde) && !(pr.desde >= ya.desde))) m.set(p, pr);
  }
  return m;
}

/**
 * 1968 · la primera línea con `--marcador`: cuántas sesiones TRABAJAN, cuántas ESPERAN AL ROBOT, cuántos puestos
 * están APARCADOS y cuántos AVISOS piden atención. Un número que no se pudo medir entero lleva «?».
 */
export function marcador({ datos, robot, enRobot, avisos }) {
  const trabajan = datos.filas.filter((f) => f && f.puesto && f.clase === 'trabajando').length;
  const t = datos.ciegos.length ? `? trabajando (contadas ${trabajan}, no pude mirarlo todo)` : `${trabajan} trabajando`;
  const r = !Array.isArray(robot.enCurso) || !(robot.puestoDeRama instanceof Map)
    ? `? esperando-robot (${campo(robot.motivo || 'no pude mirarlo', 120)})`
    : `${enRobot} esperando-robot`;
  return `MARCADOR|${t}|${r}|${(datos.aparcados || []).length} aparcada(s)|${avisos} aviso(s)`;
}

/**
 * 1968 · qué puesto tiene cada rama, por el worktree donde vive: `git worktree list --porcelain` y el nombre de
 * la carpeta (`s3-4dic-1934` → S3, con `puestoDe`). Una rama en dos worktrees de puestos distintos no se ata a
 * ninguno: no se sabe de quién es.
 * @returns {{mapa: Map<string,string>} | {motivo: string}}
 */
export function ramasDePuestos({ lanzar = spawnSync, orden = ['git'], cwd = RAIZ } = {}) {
  const r = lanzar(orden[0], [...orden.slice(1), '-C', cwd, 'worktree', 'list', '--porcelain'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: TOPE_MS, windowsHide: true });
  if (r.error) return { motivo: `no pude correr git (${r.error.code || r.error.message})` };
  if (r.status !== 0) return { motivo: `git worktree list salió con ${r.status}` };
  const mapa = new Map();
  const dudosas = new Set();
  let carpeta = null;
  for (const l of String(r.stdout || '').split(/\r?\n/)) {
    if (l.startsWith('worktree ')) carpeta = l.slice('worktree '.length).trim();
    else if (l.startsWith('branch refs/heads/') && carpeta) {
      const rama = l.slice('branch refs/heads/'.length).trim();
      const n = puestoDe(path.basename(carpeta));
      if (typeof n !== 'number') continue;
      const p = `S${n}`;
      if (mapa.has(rama) && mapa.get(rama) !== p) dudosas.add(rama);
      mapa.set(rama, p);
    } else if (!l.trim()) carpeta = null;
  }
  for (const d of dudosas) mapa.delete(d);
  if (!mapa.size) return { motivo: 'git worktree list no dio ninguna rama en un worktree de puesto' };
  return { mapa };
}

/**
 * 1968 · `rojos.mjs --json`: las líneas de rojos (las mismas que en modo línea) y los PR que esperan al robot.
 * Lo que no cuadra (salida que no casa con el informe, JSON roto, sin `enCurso`) es AVERIA y `enCurso: null`.
 * @returns {{lineas: string[], enCurso: object[]|null, motivo?: string}}
 */
export function correrRojosJson({ lanzar = spawnSync, env = process.env } = {}) {
  const r = lanzar(process.execPath, [ROJOS, '--json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: TOPE_MS, windowsHide: true, env });
  const no = (motivo) => ({ lineas: [`AVERIA|no pude mirar los PR en rojo: ${campo(motivo, 240)}`], enCurso: null, motivo: 'no pude mirar los PR' });
  if (r.error) return no(`no pude correr rojos.mjs (${r.error.code || r.error.message})`);
  let inf;
  try { inf = JSON.parse(String(r.stdout || '')); } catch { return no(`rojos.mjs salió con ${r.status} sin un informe legible${r.stderr && r.stderr.trim() ? `: ${campo(r.stderr, 120)}` : ''}`); }
  if (!inf || !Array.isArray(inf.rojos) || !Array.isArray(inf.ciegos) || !Array.isArray(inf.enCurso) || inf.codigo !== r.status) {
    return no(`rojos.mjs salió con ${r.status} y su informe dice ${inf && inf.codigo}: no cuadran`);
  }
  const lineas = lineasDeRojos(inf);
  if (inf.ciegos.length) return { lineas, enCurso: null, motivo: 'no pude mirar los PR' };
  return { lineas, enCurso: inf.enCurso };
}

/**
 * Corre `rojos.mjs` y comprueba que lo que dice y su salida cuadran: 0 sin líneas, 1 con líneas `ROJO|`,
 * 2 con líneas `AVERIA|`. Lo que no cuadra es que NO SÉ si hay rojos, y se devuelve como AVERIA.
 * @returns {string[]} las líneas para `aLineas`
 */
export function correrRojos({ lanzar = spawnSync, env = process.env } = {}) {
  const r = lanzar(process.execPath, [ROJOS], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: TOPE_MS, windowsHide: true, env });
  const no = (motivo) => [`AVERIA|no pude mirar los PR en rojo: ${campo(motivo, 240)}`];
  if (r.error) return no(`no pude correr rojos.mjs (${r.error.code || r.error.message})`);
  const lineas = String(r.stdout || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const rojas = lineas.filter((l) => l.startsWith('ROJO|')).length;
  const averias = lineas.filter((l) => l.startsWith('AVERIA|')).length;
  const extranas = lineas.length - rojas - averias;
  const cuadra = !extranas && ((r.status === 0 && !lineas.length) || (r.status === 1 && rojas && !averias) || (r.status === 2 && averias));
  if (!cuadra) return no(`rojos.mjs salió con ${r.status} y ${rojas} rojo(s), ${averias} avería(s), ${extranas} línea(s) que no entiendo: no cuadra${r.stderr && r.stderr.trim() ? ` (${campo(r.stderr, 120)})` : ''}`);
  return lineas;
}

/**
 * Corre `parados.mjs --json` y comprueba que su informe y su salida cuadran.
 * @returns {{datos: object} | {averia: string}}
 */
export function correrParados({ jobs, aparcados, lanzar = spawnSync, env = process.env } = {}) {
  const r = lanzar(process.execPath, [PARADOS, '--json', ...(jobs ? ['--jobs', jobs] : []), ...(aparcados ? ['--aparcados', aparcados] : [])],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: TOPE_MS, windowsHide: true, env });
  if (r.error) return { averia: `no pude correr parados.mjs (${r.error.code || r.error.message})` };
  let datos;
  try { datos = JSON.parse(String(r.stdout)); } catch {
    return { averia: `parados.mjs salió con ${r.status} sin un informe legible${r.stderr && r.stderr.trim() ? `: ${campo(r.stderr, 160)}` : ''}` };
  }
  if (!datos || datos.codigo !== r.status) return { averia: `parados.mjs salió con ${r.status} y su informe dice ${datos ? datos.codigo : 'nada'}: no cuadran` };
  return { datos };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const fin = ({ codigo, lineas }) => {
    if (lineas.length) process.stdout.write(`${lineas.join('\n')}\n`);
    process.exitCode = codigo;
  };
  try {
    const i = process.argv.indexOf('--jobs');
    const k = process.argv.indexOf('--aparcados');
    const r = correrParados({ jobs: i >= 0 ? process.argv[i + 1] : undefined, aparcados: k >= 0 ? process.argv[k + 1] : undefined });
    let rojos; let robot = null;
    if (process.argv.includes('--marcador')) {
      // 1968. `SALA_GIT`: la orden de git como lista JSON (así lo doblan los tests), como `ROJOS_GH`.
      const rj = correrRojosJson();
      let orden = ['git']; let ordenRota = null;
      if (process.env.SALA_GIT) {
        try { orden = JSON.parse(process.env.SALA_GIT); if (!Array.isArray(orden) || !orden.length || orden.some((x) => typeof x !== 'string')) throw new Error('no es una lista de textos'); } catch (e) { ordenRota = `SALA_GIT no se deja leer (${e.message})`; }
      }
      const ramas = ordenRota ? { motivo: ordenRota } : ramasDePuestos({ orden });
      rojos = rj.lineas;
      robot = { enCurso: rj.enCurso, puestoDeRama: ramas.mapa || null, motivo: rj.motivo || ramas.motivo };
    } else rojos = correrRojos();
    if (r.averia) {
      // Sin puestos, los rojos se siguen diciendo: una avería no se come lo que sí se vio.
      const a = averia(r.averia);
      fin({ codigo: SALIDA_AVERIA, lineas: [...a.lineas, ...rojos] });
    } else fin(aLineas(r.datos, rojos, robot));
  } catch (e) {
    fin(averia(`sala.mjs reventó: ${e && e.message ? e.message : e}`));
  }
}
