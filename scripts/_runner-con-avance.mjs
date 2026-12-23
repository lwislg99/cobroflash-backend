// scripts/_runner-con-avance.mjs — SCRUM-2129 · un `node --test` con plazo POR AVANCE, no por tiempo total.
//
// ── POR QUÉ EXISTE ────────────────────────────────────────────────────────────────────────────
// `guards:entrada` y el paso 2 de `pre-push` cortaban al runner a los 90 s de reloj, acabara lo que
// acabara. El plazo existe para que un COLGADO no pase por verde, y ese corte no distinguía un colgado
// de una máquina cargada: con otras sesiones trabajando salía CIEGO sobre un árbol sano. Además el
// runner escribe en el ORDEN de la lista: si se cuelga el primero, stdout está vacío y se pierde
// también lo que los demás ya habían dicho. Mediciones en `docs/master/SCRUM-2129.md`.
//
// Aquí el número es el mismo y lo que cuenta es otra cosa: cuánto lleva el runner SIN QUE ACABE NINGÚN
// TEST. Un lento avanza y termina con su veredicto; un colgado deja de avanzar y se corta, con nombre.
//
// ⚠️ Lo que NO acota es el tiempo total: eso es el PRESUPUESTO, y se juzga en CI (scrum976 ④).
//
// Este fichero es dos procesos. Como programa, el VIGILANTE: los comandos lo lanzan con su `spawnSync` de
// siempre (`argumentosDelVigilante`), repite la salida del runner, sale con su estado y deja en la última
// línea de stderr lo que sabe del avance (`leerPasada` la separa). Y por su `export default`, el REPORTER
// que el runner carga para contar por IPC qué fichero empieza y cuál acaba: esos avisos salen al momento,
// no en el orden de la lista. El informe legible sigue siendo el `spec`, por stdout.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const YO = fileURLToPath(import.meta.url);

/** De un evento del runner, lo que hace falta contar; `null` si no es avance ni arranque de fichero. */
export function avisoDelEvento({ type, data = {} }) {
  if (type !== 'test:dequeue' && type !== 'test:complete') return null;
  const esFichero = Boolean(data.file) && data.nesting === 0 && path.resolve(data.name) === path.resolve(data.file);
  if (type === 'test:dequeue') return esFichero ? { que: 'empieza', fichero: data.file } : null;
  // Un `todo` que falla no es un fallo para el runner: tampoco aquí.
  const paso = data.details?.passed !== false || Boolean(data.todo) || Boolean(data.skip);
  if (esFichero) return { que: 'acaba', fichero: data.file, paso };
  return { que: 'avanza', fichero: data.file, cae: !paso && data.nesting === 0 ? data.name : null };
}

export default async function* avisar(eventos) {
  for await (const e of eventos) {
    const aviso = avisoDelEvento(e);
    if (aviso && process.send) process.send(aviso);
  }
  yield '';
}

/** El estado de la pasada, aviso a aviso. Las rutas salen como se pidieron, no absolutas. */
export function cuadernoDeAvance(cwd, ficheros) {
  const pedido = new Map(ficheros.map((f) => [path.resolve(cwd, f), f]));
  const nombre = (f) => pedido.get(path.resolve(cwd, f)) || f;
  const empezados = new Set();
  const acabados = new Set();
  const caidos = [];
  return {
    apunta(aviso) {
      if (aviso.que === 'empieza') empezados.add(nombre(aviso.fichero));
      if (aviso.que === 'acaba') acabados.add(nombre(aviso.fichero));
      if (aviso.cae) caidos.push({ fichero: nombre(aviso.fichero), test: aviso.cae });
    },
    resumen: () => ({
      acabados: ficheros.filter((f) => acabados.has(f)),
      enCurso: ficheros.filter((f) => empezados.has(f) && !acabados.has(f)),
      sinEmpezar: ficheros.filter((f) => !empezados.has(f)),
      caidos: [...caidos],
    }),
  };
}

// Al cortar se mata el ÁRBOL: matando sólo al runner, el fichero colgado seguía vivo y cargando la
// máquina, que es justo lo que hace lento al siguiente intento. `taskkill` es de Windows; fuera de ahí no
// existe, la llamada no hace nada y queda el SIGKILL al runner, que es lo que había.
function cortarArbol(hijo) {
  if (hijo.pid) spawnSync('taskkill', ['/PID', String(hijo.pid), '/T', '/F'], { stdio: 'ignore' });
  hijo.kill('SIGKILL');
}

/**
 * Corre `node --test` sobre `ficheros` y lo corta si pasan `plazoMs` sin que acabe ningún test.
 * Devuelve lo mismo que daba `spawnSync` (`status`, `signal`, `error`, `stdout`, `stderr`) más `agotado`
 * y `avance`. Nada de lo que llegue DESPUÉS del corte cuenta: los hijos matados parecerían caídos.
 */
export async function correrConPlazo({ ficheros, cwd, plazoMs, env }) {
  const cuaderno = cuadernoDeAvance(cwd, ficheros);
  const partes = { stdout: [], stderr: [] };
  let agotado = false;
  let error = null;
  let reloj = null;
  const hijo = spawn(process.execPath, [
    '--test',
    '--test-reporter=spec', '--test-reporter-destination=stdout',
    `--test-reporter=${pathToFileURL(YO).href}`, '--test-reporter-destination=stderr',
    ...ficheros,
  ], { cwd, env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });

  const rearma = () => {
    clearTimeout(reloj);
    reloj = setTimeout(() => {
      agotado = true;
      cortarArbol(hijo);
    }, plazoMs);
  };
  for (const canal of ['stdout', 'stderr']) {
    hijo[canal].on('data', (trozo) => { if (!agotado) partes[canal].push(trozo); });
  }
  hijo.on('message', (aviso) => {
    if (agotado) return;
    cuaderno.apunta(aviso);
    if (aviso.que !== 'empieza') rearma();
  });
  rearma();
  const [status, signal] = await new Promise((resolve) => {
    hijo.on('error', (e) => { error = e; if (hijo.pid === undefined) resolve([null, null]); });
    hijo.on('close', (codigo, senal) => resolve([codigo, senal]));
  });
  clearTimeout(reloj);
  return {
    status, signal, error, agotado,
    stdout: Buffer.concat(partes.stdout).toString('utf8'),
    stderr: Buffer.concat(partes.stderr).toString('utf8'),
    avance: cuaderno.resumen(),
  };
}

/** Qué se sabe de cada fichero cuando se cortó. Una línea por cosa; el colgado, con su nombre. */
export function lineasDelAvance({ acabados, enCurso, sinEmpezar }) {
  const total = acabados.length + enCurso.length + sinEmpezar.length;
  const lineas = [`  Habían acabado ${acabados.length} de ${total} ficheros.`];
  if (enCurso.length) {
    lineas.push('  Seguían corriendo al cortar (si algo está colgado, es de aquí; con la máquina al límite pueden ser sólo lentos):');
    for (const f of enCurso) lineas.push(`   · ${f}  →  a solas: node --test ${f}`);
  }
  if (sinEmpezar.length) lineas.push(`  Sin empezar: ${sinEmpezar.join(', ')}`);
  return lineas;
}

const MARCA = '@@avance ';
/** El vigilante sale con esto cuando corta: el runner sólo sale 0 o 1. */
export const SALIDA_CORTADO = 124;

/** Lo que se le pasa a `spawnSync(process.execPath, …)` para correr `ficheros` con el plazo por avance. */
export function argumentosDelVigilante(plazoMs, ficheros) {
  return [YO, String(plazoMs), ...ficheros];
}

/**
 * Separa, de la stderr del vigilante, su última línea. Sin ella (lo mataron, o no arrancó) no se inventa
 * nada: ni cortado ni avance, y quien llama ve un runner sin resumen, que ya es CIEGO (SCRUM-1386).
 */
export function leerPasada(stderr) {
  const texto = String(stderr || '');
  const en = texto.lastIndexOf(MARCA);
  if (en === -1) return { agotado: false, avance: null, stderr: texto };
  const { agotado, avance } = JSON.parse(texto.slice(en + MARCA.length));
  return { agotado, avance, stderr: texto.slice(0, en) };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [plazo, ...ficheros] = process.argv.slice(2);
  const r = await correrConPlazo({ ficheros, cwd: process.cwd(), plazoMs: Number(plazo), env: process.env });
  process.stdout.write(r.stdout);
  process.stderr.write(`${r.stderr}${MARCA}${JSON.stringify({ agotado: r.agotado, avance: r.avance })}\n`);
  // `exitCode` y no `exit()`: en Windows una tubería se vacía después, y `exit()` cortaría la salida.
  process.exitCode = r.agotado ? SALIDA_CORTADO : (r.status ?? 1);
}
