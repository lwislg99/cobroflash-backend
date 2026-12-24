// scripts/_publicar-juntas.mjs — SCRUM-2073b
//
// Las decisiones de «publicar juntas las subidas» (diseño: SCRUM-2073 c.24334), sin red y sin reloj.
// La idea: todo sigue entrando en `main`, y una rama aparte, `publicado`, dice qué se sirve.
//
// 🔴 LA RAMA `publicado` NO EXISTE TODAVÍA, y crearla es ENCENDER: desde ese momento el vigía del
// despliegue y la constancia del ALTER comparan con ella. Mientras no exista, los dos se comportan
// como siempre. Quién la crea y cuándo lo decide el fundador (docs/master/SCRUM-2073.md).
import { AL_DIA, ATRASADO, NO_SUPE_MIRAR, SALIDA_ATRASADO, SALIDA_NO_SUPE_MIRAR } from './_vigilante-de-despliegue.mjs';
import { DIR_DESPLIEGUE, NOMBRE_VALIDO } from './_sql-despliegue.mjs';

export const RAMA_PUBLICADA = 'publicado';
export const REF_PUBLICADA = 'refs/heads/' + RAMA_PUBLICADA;
export const HORA_DE_PUBLICAR = '22:30';

/** Los dos checks obligatorios de `main`, por el nombre de su job en ci.yml (lo ata scrum2073b). */
export const OBLIGATORIOS = Object.freeze([
  'build + tests (con banco desechable)',
  'guards de navegador (fuera de la tanda)',
]);

/** Quién y por qué se publica fuera de hora: punto 3 del diseño. */
export const URGENCIAS = Object.freeze([
  'decision-del-fundador', 'web-caida', 'no-se-puede-cobrar-o-firmar', 'importe-mal', 'datos-de-otro-cliente',
]);

const SHA40 = /^[0-9a-f]{40}$/;
const esSha = (s) => typeof s === 'string' && SHA40.test(s);
const dirSql = DIR_DESPLIEGUE.replace(/\\/g, '/');

// ── EL ROBOT ────────────────────────────────────────────────────────────────────────────────

const FALLOS = new Set(['failure', 'timed_out', 'action_required', 'startup_failure']);

/**
 * ¿Pasaron los obligatorios EN ESTE commit? Un rojo manda sobre un verde del mismo job: el
 * intermitente se relanza en su propio run, no se elige la corrida que conviene. Un cancelado no
 * es un veredicto, así que no tapa el verde del CI lanzado a mano.
 */
export function juzgarCommit(checks) {
  if (!Array.isArray(checks)) return { estado: 'ciego' };
  const porJob = OBLIGATORIOS.map((nombre) => {
    const suyos = checks.filter((c) => c && c.name === nombre && c.app && c.app.slug === 'github-actions');
    if (suyos.some((c) => FALLOS.has(c.conclusion))) return 'rojo';
    if (suyos.some((c) => c.conclusion === 'success')) return 'verde';
    if (suyos.some((c) => c.status !== 'completed')) return 'en-marcha';
    return 'sin-juicio';
  });
  if (porJob.includes('rojo')) return { estado: 'rojo' };
  if (porJob.includes('sin-juicio')) return { estado: 'sin-juicio' };
  if (porJob.includes('en-marcha')) return { estado: 'en-marcha' };
  return { estado: 'verde' };
}

/**
 * Qué se publicaría.
 *
 * @param entradas  lo que `main` tiene y lo publicado no, por primer padre, de la más nueva a la más vieja
 * @param juicios   `{ [sha]: { estado } }`; el que falta es `sin-mirar`
 */
export function decidirPublicacion({ publicado, produccion, hayRamaPublicada, urgente = '', entradas, juicios }) {
  const con = (accion, motivo, mas = {}) => ({
    accion, motivo, publicado, produccion, urgente, candidato: null, entran: [], seQuedan: entradas || [], juicios, ...mas,
  });
  if (urgente && !URGENCIAS.includes(urgente)) return con('ciego', `«${urgente}» no es una de las urgencias previstas`);
  if (!esSha(produccion)) return con('ciego', 'no se pudo leer qué versión sirve producción');
  if (!esSha(publicado) || !Array.isArray(entradas)) return con('ciego', 'no se pudo saber qué hay publicado o qué ha entrado después');
  if (hayRamaPublicada && produccion !== publicado && !urgente) {
    return con('pausa', `producción sirve ${produccion.slice(0, 8)} y lo último publicado es ${publicado.slice(0, 8)}: `
      + 'la publicación anterior no llegó o se volvió atrás');
  }
  if (entradas.length === 0) return con('nada', 'no ha entrado nada en `main` desde lo publicado');
  const estado = (e) => (juicios[e.sha] || {}).estado || 'sin-mirar';
  const i = entradas.findIndex((e) => estado(e) === 'verde');
  if (i === -1) {
    const ciegos = entradas.filter((e) => ['ciego', 'sin-mirar'].includes(estado(e))).length;
    if (ciegos) return con('ciego', `no hay ningún commit en verde, pero ${ciegos} de ${entradas.length} no se pudieron mirar`);
    return con('sin-verde', `ninguno de los ${entradas.length} commits tiene los dos obligatorios en verde: falta un CI completo sobre \`main\``);
  }
  return con('publicaria', '', { candidato: entradas[i].sha, entran: entradas.slice(i), seQuedan: entradas.slice(0, i) });
}

/** ¿Son las 22:30-23:29 en Madrid? Con dos avisos UTC (20:30 y 21:30) acierta uno solo en cada estación. */
export function enVentana(ahora) {
  const [h, m] = horaDeMadrid(ahora).split(':').map(Number);
  const minutos = h * 60 + m;
  return minutos >= 22 * 60 + 30 && minutos < 23 * 60 + 30;
}

export function horaDeMadrid(ahora) {
  return new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ahora);
}

/** Lo que dice el robot, en Markdown. */
export function informe(d, { sql = [], ahora }) {
  const corto = (s) => String(s || '?').slice(0, 8);
  const fila = (e) => `- ${e.pr ? '#' + e.pr : corto(e.sha)} · ${e.titulo}`;
  const l = ['**ENSAYO: no se ha movido ninguna rama y no se ha publicado nada.**', ''];
  l.push(`Hora de Madrid: ${horaDeMadrid(ahora)}. ` + (d.urgente
    ? `Urgencia declarada: ${d.urgente}.`
    : enVentana(ahora) ? 'Está dentro de la hora de publicar.' : `Está fuera de la hora de publicar (${HORA_DE_PUBLICAR}).`), '');
  if (d.accion !== 'publicaria') {
    const titulo = { nada: 'No publicaría nada', 'sin-verde': '🔴 No publicaría', pausa: '🔴 En pausa', ciego: '⚠️ NO PUDE MIRAR' }[d.accion];
    l.push(`${titulo}: ${d.motivo}.`);
    if (d.seQuedan.length) {
      l.push('', `En \`main\`, sin publicar (${d.seQuedan.length}):`,
        ...d.seQuedan.map((e) => `${fila(e)} (${((d.juicios || {})[e.sha] || {}).estado || 'sin mirar'})`));
    }
    return l.join('\n');
  }
  l.push(`Publicaría \`${corto(d.candidato)}\` (hoy se sirve \`${corto(d.produccion)}\`). Los dos obligatorios están en verde en ese commit.`, '');
  l.push(`Entran ${d.entran.length}:`, ...d.entran.map(fila), '');
  l.push(sql.length ? `Cambios de base de datos que se aplicarían, en este orden: ${sql.join(', ')}.` : 'Sin cambios de base de datos.');
  if (d.seQuedan.length) l.push('', `Se quedan para la siguiente, por no tener un commit en verde (${d.seQuedan.length}):`, ...d.seQuedan.map(fila));
  return l.join('\n');
}

// ── EL VIGÍA DEL DESPLIEGUE ─────────────────────────────────────────────────────────────────

/**
 * ¿Contra qué se compara producción? `salida` es la de `git ls-remote origin refs/heads/publicado`:
 * vacía = la rama no existe; `null` = no se pudo preguntar, que es otra cosa.
 */
export function referenciaDeProduccion(salida, shaDeMain) {
  if (salida === '') return { referencia: 'main', sha: shaDeMain };
  const sha = String(salida == null ? '' : salida).split(/\s/)[0];
  if (!esSha(sha)) return { referencia: RAMA_PUBLICADA, sha: null, ciego: true };
  return { referencia: RAMA_PUBLICADA, sha };
}

/**
 * Cuándo se movió `publicado` desde lo que sirve producción (API `activity` de GitHub), en segundos.
 * La hora de ENTRADA en `main` no sirve aquí: un PR de las 10:00 publicado a las 22:30 parecería
 * llevar doce horas esperando en cuanto se mueve la rama.
 */
export function fechaDelMovimiento(actividad, produccion) {
  if (!Array.isArray(actividad)) return null;
  const m = actividad.find((a) => a && a.before === produccion);
  const ms = m ? Date.parse(m.timestamp) : NaN;
  return Number.isFinite(ms) ? Math.trunc(ms / 1000) : null;
}

/** Una publicación al día más una noche que falla de madrugada; por debajo de 25 cantaría a diario. */
export const MARGEN_SIN_PUBLICAR_H = 30;

/**
 * La otra mitad: producción al día con `publicado` no dice nada si `publicado` ya no avanza.
 * `null` = nada que decir. `horas: null` a propósito: el ritmo (SCRUM-716) no califica este caso.
 */
export function publicadoParado({ publicado, commits, epochDelPrimero, ahoraEpoch }) {
  if (commits === 0) return null;
  if (!Number.isFinite(commits) || !Number.isFinite(epochDelPrimero) || !Number.isFinite(ahoraEpoch)) {
    return {
      veredicto: NO_SUPE_MIRAR, salida: SALIDA_NO_SUPE_MIRAR, horas: null,
      titulo: '⚠️ NO SUPE MIRAR: no se pudo medir cuánto lleva `publicado` sin avanzar.',
      detalle: '   Esto NO es «producción está al día»: es que no se ha podido comprobar.',
    };
  }
  const horas = (ahoraEpoch - epochDelPrimero) / 3600;
  if (horas <= MARGEN_SIN_PUBLICAR_H) return null;
  return {
    veredicto: ATRASADO, salida: SALIDA_ATRASADO, horas: null,
    titulo: `🔴 \`publicado\` sigue en ${String(publicado).slice(0, 8)} y lo primero que espera lleva ${horas.toFixed(1)} h en \`main\` (margen ${MARGEN_SIN_PUBLICAR_H} h)`,
    detalle: `   ${commits} commit(s) de \`main\` sin publicar. Railway no tiene la culpa: no le ha llegado nada.\n`
      + '   Mirar la última corrida de «Publicar juntas»: sin verde, en pausa o sin correr.',
  };
}

/** El veredicto que manda: si producción casa con `publicado`, decide si `publicado` está parado. */
export function veredictoConPublicado(v, parado) {
  return v.veredicto === AL_DIA && parado ? parado : v;
}

// ── LA CONSTANCIA DEL ALTER ─────────────────────────────────────────────────────────────────

/** Las columnas que AÑADE un SQL de despliegue, como `tabla.columna`. */
export function columnasDelSql(sql) {
  const limpio = String(sql).split(/\r?\n/).map((l) => l.replace(/--.*/, '')).join('\n');
  const fuera = [];
  for (const orden of limpio.split(';')) {
    const alter = /^\s*ALTER TABLE\s+(?:IF EXISTS\s+)?(?:ONLY\s+)?"([^"]+)"/i.exec(orden);
    if (alter) {
      for (const m of orden.matchAll(/\bADD COLUMN\s+(?:IF NOT EXISTS\s+)?"([^"]+)"/gi)) fuera.push(`${alter[1]}.${m[1]}`);
    }
    const crea = /^\s*CREATE TABLE\s+(?:IF NOT EXISTS\s+)?"([^"]+)"\s*\(/i.exec(orden);
    if (crea) {
      // Solo las comas de primer nivel separan columnas: `DECIMAL(10,2)` lleva una dentro.
      let hondo = 0; let trozo = ''; const trozos = [];
      for (const c of orden.slice(crea[0].length)) {
        if (c === '(') hondo++;
        if (c === ')' && hondo-- === 0) break;
        if (c === ',' && hondo === 0) { trozos.push(trozo); trozo = ''; } else trozo += c;
      }
      trozos.push(trozo);
      for (const x of trozos) { const m = /^\s*"([^"]+)"/.exec(x); if (m) fuera.push(`${crea[1]}.${m[1]}`); }
    }
  }
  return fuera;
}

/** Lo que falta en producción, separado: lo que ya viene de camino y lo que nadie ha aplicado. */
export function repartirFaltantes(faltan, ficheros) {
  const deDonde = new Map(ficheros.flatMap((f) => columnasDelSql(f.sql).map((c) => [c, f.nombre])));
  const enEspera = []; const deVerdad = [];
  for (const columna of faltan) {
    const fichero = deDonde.get(columna);
    if (fichero) enEspera.push({ columna, fichero });
    else deVerdad.push(columna);
  }
  return { enEspera, deVerdad };
}

/**
 * Los SQL de despliegue que están en `main` y no en `publicado`.
 * @param git  `(...args) => salida | null`; `null` = la orden falló
 */
export function sqlSinPublicar(git) {
  const ciego = { leido: false, ficheros: [] };
  const hay = git('ls-remote', 'origin', REF_PUBLICADA);
  if (hay === null) return ciego;
  if (hay === '') return { leido: true, ficheros: [] };
  // `--depth` SOLO si el clon ya es superficial (el del CI): en uno completo recortaría su historia.
  const hondo = git('rev-parse', '--is-shallow-repository') === 'true' ? ['--depth=1'] : [];
  const refs = ['main', RAMA_PUBLICADA].map((r) => `+refs/heads/${r}:refs/remotes/origin/${r}`);
  if (git('fetch', '--no-tags', '-q', ...hondo, 'origin', ...refs) === null) return ciego;
  const lista = (ref) => {
    const s = git('ls-tree', '--name-only', ref, dirSql + '/');
    return s === null ? null : s.split('\n').map((r) => r.slice(r.lastIndexOf('/') + 1)).filter((n) => NOMBRE_VALIDO.test(n));
  };
  const enMain = lista('refs/remotes/origin/main'); const publicados = lista('refs/remotes/origin/' + RAMA_PUBLICADA);
  if (!enMain || !publicados) return ciego;
  const ficheros = enMain.filter((n) => !publicados.includes(n))
    .map((nombre) => ({ nombre, sql: git('show', `refs/remotes/origin/main:${dirSql}/${nombre}`) }));
  return ficheros.some((f) => f.sql === null) ? ciego : { leido: true, ficheros };
}
