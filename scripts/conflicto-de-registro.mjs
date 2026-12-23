// scripts/conflicto-de-registro.mjs — SCRUM-839d · fase 2, pieza A
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// UN PR QUE SOLO CHOCA EN EL REGISTRO SE ARREGLA SOLO. UNO QUE CHOCA EN CÓDIGO, NO.
//
// Medido el 16-sep-2026 sobre los 1.928 merges de `main`: 34 merges tuvieron conflicto SOLO en
// `docs/master/`, casi siempre por dos entradas que añadían líneas en el mismo sitio. Con
// `merge=union` salen todos limpios. El caso que lo motivó, el #1318: abierto 05:58Z, choque solo en
// `docs/master/SCRUM-609.md`, resuelto a mano 08:53Z. Tres horas por dos entradas de registro.
//
// 🔴 PERO GITHUB NO RESPETA `merge=union`. Medido con dos PR gemelos (#1353 con la regla, #1354
// sin ella): los dos CONFLICTING. Git por línea de comandos, con las MISMAS ramas, sí la respeta.
// Así que la línea de `.gitattributes` sola no arregla ningún PR: hace falta alguien que haga el
// merge con git y lo empuje. Ese alguien es `.github/workflows/conflicto-de-registro.yml`, y la
// DECISIÓN de si empujar vive aquí, fuera del YAML, donde la tanda la puede ejecutar.
//
// ── DOS CERRADURAS, INDEPENDIENTES, PARA NO EMPUJAR NUNCA SOBRE CÓDIGO ───────────────────────
//
//   1 · LA LISTA. Se mira el merge COMO LO VE GITHUB —sin ningún atributo— y se exige que TODOS
//       los ficheros en conflicto casen `docs/master/<algo>.md` o, desde SCRUM-1734,
//       `docs/equipo/cicatrices/<puesto>.md`. Uno fuera, y no se empuja.
//   2 · EL MERGE. Se rehace con los atributos de `main` y tiene que salir LIMPIO. Como el guard
//       de `.gitattributes` (SCRUM-839d) impide `merge=union` fuera de esas dos listas, un
//       conflicto de código SIGUE siendo conflicto aquí aunque la cerradura 1 fallara.
//
// ── 🔴 LA TRAMPA DE LOS ATRIBUTOS, MEDIDA ANTES DE ESCRIBIR ESTO ─────────────────────────────
// `git merge-tree` NO lee los atributos de los commits que mezcla: lee los del ÁRBOL DE TRABAJO,
// es decir, los de la rama que haya sacada. Medido en un repo de prueba con la regla solo en
// `main`: sacada `main` → limpio; sacada la rama del PR → conflicto. Mismo merge, dos veredictos.
// Por eso aquí la fuente de atributos se FIJA siempre con `--attr-source`: el árbol vacío para
// ver lo que ve GitHub, y `main` para resolver. Y `core.attributesFile` se anula, para que el
// fichero de atributos de la máquina de nadie decida un merge.
//
// ── 🔴 EL SUELO: «SALIDA 1» NO SIGNIFICA «HAY CONFLICTO» ─────────────────────────────────────
// Medido: `git merge-tree` con una ref que no existe sale con 1 —el MISMO código que un
// conflicto— y la salida vacía. Así que un conflicto solo se cree con un árbol válido Y una
// lista de ficheros no vacía. Sin lista, «no pude mirar», y no se empuja.
//
// ── 🔴 LA CERRADURA 0, Y VA PRIMERO: SOLO PR QUE YA ESTABAN ARMADOS (SCRUM-839e) ─────────────
// La primera pasada real (16-sep-2026, 14:37Z) empujó a #880 y #399, dos PR de semanas SIN
// auto-merge. Su push disparó `pr-automatico.yml`, que los armó, y entraron en `main` a las 14:44Z
// y 14:45Z. Un PR sin auto-merge es uno que nadie prometió mergear —el criterio del vigía—, y
// arreglarle el conflicto es empujarlo hacia `main`. Así que se mira ANTES que nada, con el dato
// de la lista que el workflow lee al empezar la pasada: armado → se sigue; sin armar → no se
// toca; y si el dato falta o tiene una forma que no se conoce → «no pude mirar».
//
// ── 🔴 LA CERRADURA 3: SIN CONFLICTO NO ES BIEN JUNTADO (SCRUM-2039, parte 2) ────────────────
// `union` junta dos apéndices sin marcas y, si comparten líneas («## Medido», la cabecera de una
// tabla…), los ENTRELAZA. Pasó con 1956o (`2a61774a6`) y 1956q (`6b13c009c`): con sus padres
// reales, este fichero devolvía EMPUJAR (medido el 11-dic-2026). Ahora, después del merge y antes
// del commit, cada registro en conflicto tiene que ser «main entero + el apéndice del PR detrás»:
// la comprobación de S0, `apendiceAlFinal()`. Si no lo es, no se empuja y el job dice cuál y dónde.
// Y el merge se hace con MAIN como «ours» (decisión del orquestador, 11-dic): union pone primero
// las líneas de «ours», y con el PR delante el apéndice quedaba ANTES del de main. Medido sobre los
// 130 merges que había empujado el job: con el PR delante pasan la comprobación 1; con main
// delante, 98 (el detalle, en `docs/master/SCRUM-2039.md`). Fuera de los registros, invertir no
// cambia ningún árbol (0 de 130). El merge sigue siendo hijo de la cabeza del PR.
// ═════════════════════════════════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/**
 * Lo único que se deja resolver solo: el registro (`docs/master/*.md`) y, desde SCRUM-1734, las
 * fichas de cicatrices (`docs/equipo/cicatrices/*.md`), las dos listas a las que solo se añade.
 * Tiene que casar EXACTAMENTE con las rutas que `.gitattributes` declara `merge=union`; lo
 * comprueba `tests/scrum839d-union-solo-en-el-registro.test.mjs` por la declaración y por el
 * efecto. `*` de gitattributes no cruza `/`, y esto tampoco.
 */
export const RUTA_DE_REGISTRO = /^docs\/(?:master|equipo\/cicatrices)\/[^/]+\.md$/;

const OID = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;

/**
 * ¿Tenía el PR el auto-merge armado? Lee `autoMergeRequest` tal como lo da `gh pr list --json`:
 * `null` si no lo tiene, un objeto con `enabledAt` si lo tiene. Que el campo NO ESTÉ no es «no
 * armado»: es que la lista no lo pidió o la API no lo dio.
 *
 * @returns {{estado:'ARMADO'|'SIN-ARMAR'} | {estado:'NO-PUDE-MIRAR', motivo:string}}
 */
export function armadoAntesDeLaPasada(pr) {
  if (!pr || typeof pr !== 'object' || !Object.hasOwn(pr, 'autoMergeRequest')) {
    return { estado: 'NO-PUDE-MIRAR', motivo: 'no pude mirar si el PR tenía el auto-merge armado: la lista no trae autoMergeRequest' };
  }
  const a = pr.autoMergeRequest;
  if (a === null) return { estado: 'SIN-ARMAR' };
  if (typeof a === 'object' && typeof a.enabledAt === 'string' && a.enabledAt) return { estado: 'ARMADO' };
  return { estado: 'NO-PUDE-MIRAR', motivo: `no pude mirar si el PR tenía el auto-merge armado: autoMergeRequest con forma desconocida (${JSON.stringify(a)})` };
}

/**
 * El `git` de verdad. Se inyecta para poder darle al suelo salidas que git no da a voluntad.
 *
 * `core.attributesFile=` VACÍO anula el fichero de atributos de la máquina sin tocar ninguna
 * configuración ni dejar nada en disco. Medido el 16-sep-2026 con un global de `* merge=union`:
 * sin la opción, `merge: union`; con ella, `merge: unspecified`.
 */
export function gitReal(cwd) {
  return (args, input) => {
    const r = spawnSync('git', ['-c', 'core.attributesFile=', ...args], {
      cwd, encoding: 'utf8', input, maxBuffer: 64 * 1024 * 1024,
    });
    return { status: r.error ? null : r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
  };
}

/**
 * Qué ficheros chocan al mezclar `cabeza` con `main`, leyendo los atributos de `fuente`.
 *
 * @returns {{estado:'LIMPIO', arbol:string}
 *          |{estado:'CONFLICTO', arbol:string, ficheros:string[]}
 *          |{estado:'NO-PUDE-MIRAR', motivo:string}}
 */
export function mezclar(git, { cabeza, main, fuente }) {
  const r = git(['--attr-source=' + fuente, 'merge-tree', '--write-tree', '-z', '--name-only',
    '--no-messages', cabeza, main]);
  const trozos = r.stdout.split('\0');
  if (trozos.at(-1) === '') trozos.pop();
  const [arbol, ...ficheros] = trozos;

  if (r.status !== 0 && r.status !== 1) {
    return { estado: 'NO-PUDE-MIRAR', motivo: `merge-tree salió con ${r.status}: ${r.stderr.trim()}` };
  }
  if (!OID.test(arbol || '')) {
    return { estado: 'NO-PUDE-MIRAR', motivo: `merge-tree no devolvió un árbol (salida ${r.status}): ${r.stderr.trim()}` };
  }
  if (r.status === 0) {
    return ficheros.length
      ? { estado: 'NO-PUDE-MIRAR', motivo: 'merge-tree dice limpio y aun así lista ficheros en conflicto' }
      : { estado: 'LIMPIO', arbol };
  }
  if (!ficheros.length || ficheros.some((f) => !f)) {
    return { estado: 'NO-PUDE-MIRAR', motivo: 'merge-tree dice conflicto pero no dio la lista de ficheros' };
  }
  return { estado: 'CONFLICTO', arbol, ficheros };
}

/** Las líneas de un texto como las cuenta `grep -c ''`: una última sin salto también cuenta. */
export function contarLineas(texto) {
  const t = String(texto || '');
  return (t.match(/\n/g) || []).length + (t && !t.endsWith('\n') ? 1 : 0);
}

/**
 * El blob de `fichero` en `ref` (commit o árbol). `{blob: null}` = leído, y el fichero no está ahí;
 * `{motivo}` = no se pudo leer. Son dos cosas distintas y no se mezclan.
 */
function blobEn(git, ref, fichero) {
  const r = git(['ls-tree', '-z', '--full-tree', ref, '--', fichero]);
  if (r.status !== 0) return { motivo: `no pude leer ${fichero} en ${ref}: ${r.stderr.trim()}` };
  if (r.stdout === '') return { blob: null };
  const m = r.stdout.match(/^\d+ blob ([0-9a-f]+)\t/);
  return m ? { blob: m[1] } : { motivo: `${fichero} en ${ref}: salida de ls-tree que no sé leer` };
}

/** Las mejores bases comunes de dos commits (en una historia cruzada hay más de una), o `{motivo}`. */
function basesDe(git, x, y) {
  const r = git(['merge-base', '--all', x, y]);
  const bases = r.stdout.split('\n').filter(Boolean);
  if (r.status !== 0 || !bases.length || !bases.every((b) => OID.test(b))) {
    return { motivo: `no pude leer el merge-base de ${x} y ${y} (salió con ${r.status}): ${r.stderr.trim()}` };
  }
  return { bases };
}

/**
 * SCRUM-2173b · el blob de `fichero` del que partieron `x` e `y`. Con dos bases distintas vale la que lo
 * cambió respecto a la base de las dos, que es lo que hace git al mezclar. Quedarse con una cualquiera
 * perdonaría a la rama que revirtió el registro. Si no se puede decidir: `{indeciso: true}`.
 */
function blobDePartida(git, x, y, fichero) {
  const { bases, motivo } = basesDe(git, x, y);
  if (motivo) return { motivo };
  const vistos = bases.map((b) => blobEn(git, b, fichero));
  const ciego = vistos.find((v) => v.motivo);
  if (ciego) return ciego;
  const uno = vistos[0];
  if (bases.length === 1) return uno;
  if (vistos.every((v) => v.blob === uno.blob)) return uno;
  if (bases.length > 2) return { indeciso: true };
  const o = blobDePartida(git, bases[0], bases[1], fichero);
  if (o.motivo || o.indeciso) return o;
  if (o.blob === vistos[0].blob) return vistos[1];
  if (o.blob === vistos[1].blob) return vistos[0];
  return { indeciso: true };
}

/** El blob de una rama antes de mezclar. Con `{rama, de}` dice además si no aportó nada sobre lo que partió. */
function blobDeRama(git, r, fichero) {
  if (typeof r === 'string') return blobEn(git, r, fichero);
  const v = blobEn(git, r.rama, fichero);
  if (v.motivo) return v;
  const b = blobDePartida(git, r.rama, r.de, fichero);
  if (b.motivo) return { motivo: b.motivo };
  v.sinAporte = v.blob === b.blob;
  return v;
}

/**
 * SCRUM-2039 · ¿es el registro `fichero` de `resultado` «main entero + algo DETRÁS»?
 *
 * La comprobación de S0 (`docs/equipo/nunca-mas.md`, entrada 8): `git diff -U0 <main> <resultado>`
 * da UN solo tramo y empieza por `@@ -N,0`, con N = las líneas del registro en main. `resultado`
 * puede ser un commit o un árbol.
 *
 * Diff fijado a mano para que la configuración de nadie mueva los tramos: sin color, sin diff ni
 * textconv externos, `myers` y SIN la heurística de sangría (con ella, git puede subir un bloque
 * añadido por encima de una línea igual a su última y partirlo de su sitio).
 *
 * EXCEPCIÓN, una y medida: si main acaba SIN salto de línea, un apéndice detrás obliga a ponérselo,
 * y el tramo es `@@ -N +N,M @@` (el `-` es la última línea de main, el primer `+` la misma). Caso
 * real: `baa127332`. Pasa SOLO si esa línea no cambia. 64 de los 1.522 registros de `main` acababan
 * así el 11-dic-2026: sin la excepción, ninguno se podría juntar solo.
 *
 * SCRUM-2173 · `rama` (un commit, o varios si la rama trajo main varias veces) es la rama ANTES de
 * mezclar. Sin ningún tramo contra main hay dos historias: el apéndice se perdió, o la rama no traía
 * ninguno (caso real: #3877, que salía de la rama de #3867). Solo se da por la segunda si el registro
 * es el MISMO blob en main, en el resultado y en TODAS las `rama`. Sin `rama`, sigue siendo MAL.
 *
 * SCRUM-2173b · una `rama` dada como `{rama, de}` (`de` = el main que se le mezcló) vale también si traía el
 * registro tal como lo cogió de main (`blobDePartida`), aunque main haya seguido. Caso real: #3880.
 *
 * @returns {{estado:'BIEN', tramos:string[], n:number, porque?:string}
 *          |{estado:'MAL', tramos:string[], n:number, porque:string}
 *          |{estado:'NO-PUDE-MIRAR', motivo:string}}
 */
export function apendiceAlFinal(git, { main, resultado, fichero, rama = [] }) {
  const enMain = git(['cat-file', 'blob', `${main}:${fichero}`]);
  if (enMain.status !== 0) {
    return { estado: 'NO-PUDE-MIRAR', motivo: `no pude leer ${fichero} en ${main}: ${enMain.stderr.trim()}` };
  }
  const n = contarLineas(enMain.stdout);
  const d = git(['diff', '--no-color', '--no-ext-diff', '--no-textconv', '--diff-algorithm=myers',
    '--no-indent-heuristic', '-U0', main, resultado, '--', fichero]);
  if (d.status !== 0) {
    return { estado: 'NO-PUDE-MIRAR', motivo: `git diff salió con ${d.status}: ${d.stderr.trim()}` };
  }
  const lineas = d.stdout.split('\n');
  const donde = lineas.findIndex((l) => l.startsWith('@@ '));
  const tramos = lineas.filter((l) => l.startsWith('@@ ')).map((l) => (l.match(/^@@ [^@]* @@/) || [l])[0]);
  const ramas = [rama].flat();
  if (tramos.length === 0 && ramas.length) {
    const vistos = [main, resultado, ...ramas].map((ref) => blobDeRama(git, ref, fichero));
    const ciego = vistos.find((v) => v.motivo);
    if (ciego) return { estado: 'NO-PUDE-MIRAR', motivo: ciego.motivo };
    if (vistos.every((v) => v.blob === vistos[0].blob || v.sinAporte)) {
      return { estado: 'BIEN', tramos, n, porque: 'la rama no añadía nada: traía el registro igual que main, o como lo cogió de main' };
    }
  }
  if (tramos.length !== 1) {
    const porque = tramos.length
      ? `${tramos.length} tramos contra main: el apéndice no está entero al final (entrelazado)`
      : 'ningún tramo contra main: el resultado no añade nada (el apéndice se perdió, o la rama había revertido el registro: compruébalo)';
    return { estado: 'MAL', tramos, n, porque };
  }
  const m = tramos[0].match(/^@@ -(\d+)(?:,(\d+))? \+\d+(?:,\d+)? @@$/);
  if (!m) return { estado: 'NO-PUDE-MIRAR', motivo: `cabecera de tramo que no sé leer: ${tramos[0]}` };
  const ini = Number(m[1]);
  const cnt = m[2] === undefined ? 1 : Number(m[2]);
  if (ini === n && cnt === 0) return { estado: 'BIEN', tramos, n };

  const sinSalto = enMain.stdout !== '' && !enMain.stdout.endsWith('\n');
  const ultima = enMain.stdout.slice(enMain.stdout.lastIndexOf('\n') + 1);
  const cuerpo = lineas.slice(donde + 1);
  if (sinSalto && ini === n && cnt === 1
      && cuerpo[0] === '-' + ultima && (cuerpo[1] || '').startsWith('\\') && cuerpo[2] === '+' + ultima
      && cuerpo.slice(3).every((l) => l === '' || l.startsWith('+') || l.startsWith('\\'))) {
    return { estado: 'BIEN', tramos, n, porque: 'main acababa sin salto de línea: se le puso y el apéndice va detrás' };
  }
  return {
    estado: 'MAL', tramos, n,
    porque: ini === 0 && n > 0 ? 'un tramo, pero DELANTE de main entero (@@ -0,0)' : `un tramo, pero no al final (main tiene ${n} líneas)`,
  };
}

/**
 * SCRUM-2039 · para `npm run pre-push`: los merges de main que la rama trae y aún no ha empujado.
 *
 * Merges = los de `cabeza` que no están en `excluir` (por defecto, en ningún remoto de origin) y
 * cuyo segundo padre ya está en `main`. Registros = los que tocaron los dos lados de alguno de
 * ellos (los únicos que `union` pudo juntar). Y cada uno se mira en la PUNTA contra el último main
 * que la rama trae (`merge-base cabeza main`): así un registro rehecho después del merge cuenta
 * como rehecho, que es lo que pide la entrada 8 de `nunca-mas.md`.
 *
 * @returns {{estado:'NADA'|'BIEN'|'MAL', merges:string[], referencia?:string,
 *            ficheros:{fichero:string, estado:string, tramos?:string[], porque?:string, motivo?:string}[]}
 *          |{estado:'NO-PUDE-MIRAR', motivo:string, merges:string[], ficheros:[]}}
 */
export function registrosTraidosDeMain(git, { cabeza: refCabeza = 'HEAD', main: refMain = 'origin/main', excluir = ['--remotes=origin'] } = {}) {
  const ciego = (motivo) => ({ estado: 'NO-PUDE-MIRAR', motivo, merges: [], ficheros: [] });
  const sha = (ref) => {
    const r = git(['rev-parse', '--verify', '--quiet', ref + '^{commit}']);
    return r.status === 0 && OID.test(r.stdout.trim()) ? r.stdout.trim() : null;
  };
  const cabeza = sha(refCabeza);
  const main = sha(refMain);
  if (!cabeza || !main) return ciego(`no pude resolver ${cabeza ? refMain : refCabeza}`);

  const rl = git(['rev-list', '--merges', '--topo-order', cabeza, '--not', ...excluir]);
  if (rl.status !== 0) return ciego(`rev-list salió con ${rl.status}: ${rl.stderr.trim()}`);
  const merges = [];
  const ficheros = new Map(); // registro → la rama antes de cada merge que lo juntó (SCRUM-2173)
  for (const m of rl.stdout.split('\n').filter(Boolean)) {
    const p1 = sha(m + '^1');
    const p2 = sha(m + '^2');
    if (!p1 || !p2) return ciego(`no pude leer los padres de ${m}`);
    const deMain = git(['merge-base', '--is-ancestor', p2, main]);
    if (deMain.status === 1) continue;
    if (deMain.status !== 0) return ciego(`merge-base --is-ancestor salió con ${deMain.status}`);
    const { bases, motivo } = basesDe(git, p1, p2);
    if (motivo) return ciego(`${m}: ${motivo}`);
    const tocados = (p, contra) => {
      const vistos = new Set();
      for (const base of contra) {
        const r = git(['diff', '--no-renames', '--name-only', '-z', base, p]);
        if (r.status !== 0) return null;
        for (const f of r.stdout.split('\0')) if (RUTA_DE_REGISTRO.test(f)) vistos.add(f);
      }
      return [...vistos];
    };
    // SCRUM-2173b · la rama, contra TODAS las bases: contra una sola, una reversión a esa base no se lista.
    const a = tocados(p1, bases);
    const b = tocados(p2, bases.slice(0, 1));
    if (!a || !b) return ciego(`${m}: no pude listar lo que tocó cada lado`);
    merges.push(m);
    for (const f of a) if (b.includes(f)) ficheros.set(f, [...(ficheros.get(f) || []), { rama: p1, de: p2 }]);
  }
  if (!merges.length) return { estado: 'NADA', merges, ficheros: [] };

  const ref = git(['merge-base', cabeza, main]);
  const referencia = ref.stdout.trim();
  if (ref.status !== 0 || !OID.test(referencia)) return ciego('no pude calcular el último main que trae la rama');
  const vistos = [...ficheros.keys()].sort().map((fichero) => ({
    fichero, ...apendiceAlFinal(git, { main: referencia, resultado: cabeza, fichero, rama: ficheros.get(fichero) }),
  }));
  if (vistos.some((v) => v.estado === 'NO-PUDE-MIRAR')) {
    return { estado: 'NO-PUDE-MIRAR', motivo: vistos.filter((v) => v.motivo).map((v) => v.motivo).join(' · '), merges, ficheros: vistos };
  }
  return { estado: vistos.some((v) => v.estado === 'MAL') ? 'MAL' : 'BIEN', merges, referencia, ficheros: vistos };
}

/**
 * LA DECISIÓN. No escribe nada en ninguna rama: como mucho crea un commit suelto, que el
 * workflow empuja solo si `accion === 'EMPUJAR'`.
 *
 * Acciones: NADA (no hay conflicto) · EMPUJAR · NO-EMPUJA (con `causa`) · NO-PUDE-MIRAR.
 *
 * `pr` es la entrada del PR en la lista leída al empezar la pasada (con `autoMergeRequest`).
 */
export function decidir(git, { pr, cabeza, main, mensaje }) {
  // ── CERRADURA 0 · ¿alguien prometió mergearlo? Antes de mirar ningún fichero ──
  const armado = armadoAntesDeLaPasada(pr);
  if (armado.estado === 'NO-PUDE-MIRAR') return { accion: 'NO-PUDE-MIRAR', motivo: armado.motivo };
  if (armado.estado === 'SIN-ARMAR') return { accion: 'NO-EMPUJA', causa: 'SIN-AUTO-MERGE' };

  // El árbol vacío, escrito de verdad: `--attr-source` necesita un objeto que resuelva.
  const vacio = git(['hash-object', '-t', 'tree', '-w', '--stdin'], '');
  const arbolVacio = vacio.stdout.trim();
  if (vacio.status !== 0 || !OID.test(arbolVacio)) {
    return { accion: 'NO-PUDE-MIRAR', motivo: 'no pude escribir el árbol vacío para leer sin atributos' };
  }

  // Unos atributos locales del repositorio (`info/attributes`) mandan sobre todo lo demás, también
  // sobre `--attr-source`. Si alguno toca `merge`, lo que se mida aquí no es lo que ve GitHub.
  const info = git(['rev-parse', '--path-format=absolute', '--git-path', 'info/attributes']);
  const rutaInfo = info.stdout.trim();
  if (info.status !== 0 || !rutaInfo) {
    return { accion: 'NO-PUDE-MIRAR', motivo: 'no pude localizar info/attributes del repositorio' };
  }
  if (fs.existsSync(rutaInfo) && /\bmerge\b/.test(fs.readFileSync(rutaInfo, 'utf8'))) {
    return { accion: 'NO-PUDE-MIRAR', motivo: `${rutaInfo} declara un driver de merge: pisaría a los del repositorio` };
  }

  // ── CERRADURA 1 · la lista, tal como la ve GitHub ──
  const visto = mezclar(git, { cabeza, main, fuente: arbolVacio });
  if (visto.estado === 'NO-PUDE-MIRAR') return { accion: 'NO-PUDE-MIRAR', motivo: visto.motivo };
  if (visto.estado === 'LIMPIO') return { accion: 'NADA', motivo: 'sin conflicto' };

  const fuera = visto.ficheros.filter((f) => !RUTA_DE_REGISTRO.test(f));
  if (fuera.length) {
    return { accion: 'NO-EMPUJA', causa: 'FUERA-DE-REGISTRO', ficheros: visto.ficheros, fuera };
  }

  // ── CERRADURA 2 · el merge, con los atributos de `main` ──
  // 🔴 MAIN como «ours» (SCRUM-2039): union escribe primero lo de «ours», y así el apéndice del PR
  // queda DETRÁS del de main. Solo cambia el orden de los dos argumentos; los padres del commit, no.
  const resuelto = mezclar(git, { cabeza: main, main: cabeza, fuente: main });
  if (resuelto.estado === 'NO-PUDE-MIRAR') return { accion: 'NO-PUDE-MIRAR', motivo: resuelto.motivo };
  if (resuelto.estado === 'CONFLICTO') {
    return { accion: 'NO-EMPUJA', causa: 'UNION-NO-RESUELVE', ficheros: visto.ficheros, quedan: resuelto.ficheros };
  }

  // ── CERRADURA 3 · cada registro que juntó union, «main entero + lo del PR detrás» (SCRUM-2039) ──
  const mezclados = [];
  for (const fichero of visto.ficheros) {
    const v = apendiceAlFinal(git, { main, resultado: resuelto.arbol, fichero, rama: cabeza });
    if (v.estado === 'NO-PUDE-MIRAR') return { accion: 'NO-PUDE-MIRAR', motivo: `${fichero}: ${v.motivo}` };
    if (v.estado !== 'BIEN') mezclados.push({ fichero, tramos: v.tramos, porque: v.porque });
  }
  if (mezclados.length) {
    return { accion: 'NO-EMPUJA', causa: 'APENDICE-MEZCLADO', ficheros: visto.ficheros, mezclados };
  }

  const commit = git(['commit-tree', resuelto.arbol, '-p', cabeza, '-p', main, '-m', mensaje]);
  const sha = commit.stdout.trim();
  if (commit.status !== 0 || !OID.test(sha)) {
    return { accion: 'NO-PUDE-MIRAR', motivo: `commit-tree falló: ${commit.stderr.trim()}` };
  }
  return { accion: 'EMPUJAR', ficheros: visto.ficheros, commit: sha };
}

// ── CLI, para el workflow ────────────────────────────────────────────────────────────────
//   node scripts/conflicto-de-registro.mjs <pr> <sha-cabeza> <ref-main> <prs.json>
// `prs.json` es la lista de PR que el workflow leyó al empezar la pasada, con `autoMergeRequest`.
// Escribe el veredicto en JSON por stdout. Sale en 0 siempre que haya veredicto: qué hacer con
// él lo decide el workflow, y NO-PUDE-MIRAR es un veredicto, no un fallo del proceso.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [pr, cabeza, main, lista] = process.argv.slice(2);
  if (!/^\d+$/.test(pr || '') || !cabeza || !main || !lista) {
    console.error('uso: node scripts/conflicto-de-registro.mjs <pr> <sha-cabeza> <ref-main> <prs.json>');
    process.exit(2);
  }
  // Una lista ilegible, o sin este PR, deja `entrada` sin definir: la cerradura 0 lo convierte en
  // «no pude mirar». Nunca en «no está armado» ni, peor, en «da igual».
  let entrada;
  try {
    const prs = JSON.parse(fs.readFileSync(lista, 'utf8'));
    entrada = Array.isArray(prs) ? prs.find((p) => p && p.number === Number(pr)) : undefined;
  } catch { entrada = undefined; }
  const mainSha = execFileSync('git', ['rev-parse', '--verify', main + '^{commit}'], { encoding: 'utf8' }).trim();
  // El mensaje no lleva el nombre de la rama: es texto que escribe otra persona.
  const mensaje = `Merge main (${mainSha.slice(0, 8)}) en el PR #${pr}\n\n`
    + 'SCRUM-839d: el conflicto era solo de registro (docs/master/*.md o, desde SCRUM-1734,\n'
    + 'docs/equipo/cicatrices/*.md) y se resolvió con merge=union. Ningún otro fichero\n'
    + 'estaba en conflicto.';
  const v = decidir(gitReal(process.cwd()), { pr: entrada, cabeza, main: mainSha, mensaje });
  process.stdout.write(JSON.stringify({ pr: Number(pr), ...v }) + '\n');
}
